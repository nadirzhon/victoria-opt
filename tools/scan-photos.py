# -*- coding: utf-8 -*-
"""Собирает список фотографий товаров из папки assets/photos/.

Запуск:
    python3 tools/scan-photos.py

Ничего устанавливать не нужно — только стандартный Python 3.

КАК КЛАСТЬ ФАЙЛЫ
────────────────
1. Фото конкретной позиции — имя файла совпадает с её номером:
       p001.webp, p137.jpg, p512.png
   Номер позиции виден в адресе каталога, когда открываешь товар
   (…/catalog.html#p137), и печатается этим скриптом в справочник
   tools/photo-list.txt.

2. Фото на всю товарную группу — префикс cat- и адрес группы:
       cat-montazhnye-peny.webp
       cat-skotchi.jpg
   Такая картинка достаётся всем позициям группы, у которых нет
   собственного фото. Девятнадцать файлов закрывают весь каталог.

3. Файл с произвольным именем скрипт попробует опознать сам по
   названию товара: «tytan-65-professional.jpg» найдёт нужную позицию.
   Если совпадений несколько или ни одного — файл пропускается,
   об этом будет сказано в отчёте.

Скрипт перезаписывает data/photos.js и обновляет tools/photo-list.txt.
"""
import json
import os
import re
import sys

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
PHOTOS_DIR = os.path.join(ROOT, 'assets', 'photos')
DATA = os.path.join(ROOT, 'data', 'products.js')
OUT = os.path.join(ROOT, 'data', 'photos.js')
LIST = os.path.join(ROOT, 'tools', 'photo-list.txt')

EXT = ('.webp', '.jpg', '.jpeg', '.png', '.avif')

TR = {'а': 'a', 'б': 'b', 'в': 'v', 'г': 'g', 'д': 'd', 'е': 'e', 'ё': 'e', 'ж': 'zh',
      'з': 'z', 'и': 'i', 'й': 'y', 'к': 'k', 'л': 'l', 'м': 'm', 'н': 'n', 'о': 'o',
      'п': 'p', 'р': 'r', 'с': 's', 'т': 't', 'у': 'u', 'ф': 'f', 'х': 'h', 'ц': 'c',
      'ч': 'ch', 'ш': 'sh', 'щ': 'sch', 'ъ': '', 'ы': 'y', 'ь': '', 'э': 'e',
      'ю': 'yu', 'я': 'ya'}


def slug(s):
    out = ''.join(TR.get(ch, ch) for ch in s.strip().lower())
    return re.sub(r'[^a-z0-9]+', '-', out).strip('-')


def load_products():
    if not os.path.exists(DATA):
        sys.exit('Не нашёл data/products.js — сначала соберите каталог из прайса.')
    with open(DATA, encoding='utf-8') as f:
        text = f.read()
    start = text.find('{')
    end = text.rfind('}')
    if start < 0 or end < 0:
        sys.exit('Не разобрал data/products.js.')
    return json.loads(text[start:end + 1])


def main():
    db = load_products()
    products = db['products']
    by_id = {p['id']: p for p in products}
    cat_slugs = {c['slug'] for c in db['categories']}

    # справочник «номер — название», чтобы было понятно, как назвать файл
    with open(LIST, 'w', encoding='utf-8') as f:
        f.write('Номера позиций для имён файлов в assets/photos/\n')
        f.write('Кладите файл с именем вида p001.webp\n\n')
        for p in products:
            f.write('%s  %s\n' % (p['id'], p['name']))

    if not os.path.isdir(PHOTOS_DIR):
        os.makedirs(PHOTOS_DIR, exist_ok=True)

    files = sorted(n for n in os.listdir(PHOTOS_DIR)
                   if n.lower().endswith(EXT) and not n.startswith('.'))

    photos, cat_photos, guessed, skipped = {}, {}, [], []

    # для нечёткого опознания: slug названия товара
    name_slugs = [(slug(p['name']), p['id']) for p in products]

    for name in files:
        stem = os.path.splitext(name)[0]
        low = stem.lower()

        if low in by_id:
            photos[low] = name
            continue

        if low.startswith('cat-'):
            s = low[4:]
            if s in cat_slugs:
                cat_photos[s] = name
            else:
                skipped.append((name, 'нет группы с адресом «%s»' % s))
            continue

        key = slug(stem)
        hits = [pid for ns, pid in name_slugs if ns == key]
        if not hits:
            hits = [pid for ns, pid in name_slugs if key and (key in ns or ns in key)]
        if len(hits) == 1:
            photos[hits[0]] = name
            guessed.append((name, hits[0], by_id[hits[0]]['name']))
        elif len(hits) > 1:
            skipped.append((name, 'подходит сразу к %d позициям' % len(hits)))
        else:
            skipped.append((name, 'не нашёл подходящей позиции'))

    with open(OUT, 'w', encoding='utf-8') as f:
        f.write('/* Фотографии товаров.\n'
                '   Генерируется скриптом tools/scan-photos.py — вручную не править. */\n')
        f.write('window.SF_PHOTOS = ' + json.dumps(photos, ensure_ascii=False,
                                                   sort_keys=True, separators=(',', ':')) + ';\n')
        f.write('window.SF_CAT_PHOTOS = ' + json.dumps(cat_photos, ensure_ascii=False,
                                                       sort_keys=True, separators=(',', ':')) + ';\n')

    covered = sum(1 for p in products
                  if p['id'] in photos or p.get('catSlug') in cat_photos)

    print('Файлов в assets/photos: %d' % len(files))
    print('Фото позиций: %d, фото групп: %d' % (len(photos), len(cat_photos)))
    print('Позиций с картинкой: %d из %d' % (covered, len(products)))

    if guessed:
        print('\nОпознал по названию:')
        for name, pid, title in guessed:
            print('  %-34s → %s  %s' % (name, pid, title))

    if skipped:
        print('\nПропустил:')
        for name, why in skipped:
            print('  %-34s — %s' % (name, why))

    print('\nЗаписано в', OUT)
    print('Справочник номеров:', LIST)


if __name__ == '__main__':
    main()
