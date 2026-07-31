# -*- coding: utf-8 -*-
"""Пересобирает каталог сайта из прайса Оптовики.xlsx.

Запуск:
    python3 tools/build-catalog.py путь/к/Оптовики.xlsx

Что делает: читает лист прайса, разбивает на категории, определяет бренды,
помечает наличие (прочерк в колонке цены = «под заказ») и перезаписывает
data/products.js. Цены на сайт НЕ попадают — они остаются только в Excel.

Требуется библиотека openpyxl:  pip3 install openpyxl
"""
import json
import os
import re
import sys
import collections

try:
    import openpyxl
except ImportError:
    sys.exit('Нужна библиотека openpyxl. Установите: pip3 install openpyxl')

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'data', 'products.js')

# Четыре бренда, которые показываются на главной крупными блоками.
FEATURED = ['Tytan', 'Kudo', 'Rich', 'Момент']

# Порядок важен: сначала более длинные и специфичные названия.
BRAND_RULES = [
    ('Titan Wild', ['titan wild']),
    ('Tytan',      ['tytan']),
    ('Kudo',       ['kudo', 'кудо']),
    ('Rich',       ['rich', 'рич']),
    ('Момент',     ['момент', 'moment']),
    ('Soudal',     ['soudal', 'soudaflex']),
    ('Технониколь', ['технониколь']),
    ('Titebond',   ['titebond']),
    ('DoneWell',   ['donewell']),
    ('Ultima',     ['ultima']),
    ('UNIBOB',     ['unibob']),
    ('Penosil',    ['penosil']),
    ('Fidess',     ['fidess']),
    ('Proflex',    ['proflex']),
    ('ArmFix',     ['armfix']),
    ('Kim Tec',    ['kim tec']),
    ('Metylan',    ['metylan']),
    ('Cosmofen',   ['cosmofen', 'космофен']),
    ('Akfix',      ['akfix']),
    ('Poxipol',    ['poxipol']),
    ('Sila PRO',   ['sila pro']),
    ('OXISS',      ['oxiss']),
    ('ALVAR',      ['alvar']),
    ('MASKPRO',    ['maskpro']),
    ('Profitto',   ['profitto']),
    ('BOXER',      ['boxer']),
    ('Irfix',      ['irfix']),
    ('Gasolina',   ['gasolina']),
    ('VIRTUOSO',   ['virtuoso']),
    ('4WALLS',     ['4walls']),
    ('Стронг',     ['стронг']),
]

# Подписи к категориям на главной. Новую категорию можно просто дописать сюда.
CAT_NOTES = {
    'Монтажные пены': 'Профессиональные и бытовые, летние, зимние и всесезонные. Клей-пена и пена-цемент.',
    'Монтажный клей': 'Жидкие гвозди, монтажные клеи в тубах и тюбиках, клей-герметики.',
    'Герметики силиконовые': 'Санитарные силиконы для ванной и кухни: белые, прозрачные, аквариумные.',
    'Акриловые и универсальные герметики': 'Акрил под покраску, герметики для паркета в десяти оттенках, цветные силиконы.',
    'Битумные и каучуковые герметики': 'Кровельные составы, битумные мастики, термостойкие герметики для печей.',
    'Полиуретановые герметики и химические анкера': 'Колбасы 600 мл в пяти цветах и химические анкера.',
    'Клей': 'Двухкомпонентные, эпоксидные, секундные, столярные ПВА, обойные.',
    'Растворители': '646-й, уайт-спирит, ацетон, керосин, обезжириватель. Фасовки от 0,5 до 10 л.',
    'Аэрозоли': 'Эмали, грунты, лаки, смывки, очистители пены и ПВХ, силиконовые смазки.',
    'Укрывные Плёнки': 'Укрывные с малярной лентой, парниковые, армированные, пузырчатые, геотекстиль.',
    'Стрейч-пленки': 'Прозрачная и чёрная, от 1 до 2,7 кг в рулоне.',
    'Тенты': 'Тарпаулин от 2×3 до 20×20 м.',
    'Сетки и серпянки': 'Малярная, фасадная, москитная сетка, стеклохолст, серпянка.',
    'Малярные ленты': 'Обычные и слабоклеящие, для деликатных и наружных работ, бордюрные ленты.',
    'Скотчи': 'Упаковочный, армированный, двусторонний, сигнальный.',
    'Уплотнители': 'Самоклеящиеся профили для окон и дверей.',
    'Перчатки': 'Х/б с ПВХ, нейлон, латекс, нитрил, спилковые.',
    'Мешки и тряпки': 'Мешки для мусора и строительные, ветошь, салфетки.',
    'Пистолеты и газовые баллоны': 'Пистолеты для пены и герметика, газ для монтажных пистолетов.',
}

TR = {'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'e', 'ж': 'zh',
      'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o',
      'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'h', 'ц': 'c',
      'ч': 'ch', 'ш': 'sh', 'щ': 'sch', 'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e',
      'ю': 'yu', 'я': 'ya'}


def slug(s):
    out = ''.join(TR.get(ch, ch) for ch in s.strip().lower())
    return re.sub(r'[^a-z0-9]+', '-', out).strip('-')


def detect_brand(name):
    low = name.lower()
    for brand, keys in BRAND_RULES:
        if any(k in low for k in keys):
            return brand
    return None


def main(path):
    ws = openpyxl.load_workbook(path).worksheets[0]

    cat = None
    products, cats, seen = [], [], {}
    n = 0
    for r in range(1, ws.max_row + 1):
        b = ws.cell(row=r, column=2).value
        c = ws.cell(row=r, column=3).value
        d = ws.cell(row=r, column=4).value
        if not b:
            continue
        # строка-заголовок категории: заполнено только название
        if c is None and d is None:
            title = str(b).strip()
            if r > 2:                      # первая строка — название компании
                cat = title
            continue
        if cat is None:
            continue
        n += 1
        name = re.sub(r'\s+', ' ', str(b)).strip()
        if cat not in seen:
            seen[cat] = slug(cat)
            cats.append({'name': cat, 'slug': seen[cat], 'note': CAT_NOTES.get(cat, '')})
        products.append({
            'id': 'p%03d' % n,
            'name': name,
            'cat': cat,
            'catSlug': seen[cat],
            'brand': detect_brand(name),
            'pack': int(c) if isinstance(c, (int, float)) else None,
            'stock': isinstance(d, (int, float)) and d > 0,
        })

    counts = collections.Counter(p['brand'] for p in products if p['brand'])
    brands = [{'name': b, 'slug': slug(b), 'count': k, 'featured': b in FEATURED}
              for b, k in counts.most_common()]
    for c in cats:
        c['count'] = sum(1 for p in products if p['cat'] == c['name'])

    data = {
        'updated': __import__('datetime').date.today().isoformat(),
        'total': len(products),
        'categories': cats,
        'brands': brands,
        'products': products,
    }
    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('/* Каталог. Генерируется из прайса — вручную не править. */\n')
        f.write('window.SF_DATA = ' + json.dumps(data, ensure_ascii=False, separators=(',', ':')) + ';\n')

    print('Готово: %d позиций, %d категорий' % (len(products), len(cats)))
    print('На складе: %d, под заказ: %d' % (
        sum(1 for p in products if p['stock']), sum(1 for p in products if not p['stock'])))
    print('Записано в', OUT)


if __name__ == '__main__':
    if len(sys.argv) < 2:
        sys.exit('Укажите путь к прайсу: python3 tools/build-catalog.py Оптовики.xlsx')
    main(sys.argv[1])
