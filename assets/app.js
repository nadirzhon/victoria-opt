/* ============================================================
   СТРОЙФЛЕКС — логика сайта.
   Каталог, поиск, заявка, 3D-сцена, движение.
   Без сборки и без библиотек: один файл, открывается с диска.
   ============================================================ */
(() => {
  'use strict';

  const CFG = window.SF || {};
  const CART_KEY = 'sf_order_v1';
  const FEATURED = ['Tytan', 'Kudo', 'Rich', 'Момент'];
  const CALM = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = (s) => String(s).toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();

  const plural = (n, one, few, many) => {
    const m10 = n % 10, m100 = n % 100;
    if (m10 === 1 && m100 !== 11) return one;
    if (m10 >= 2 && m10 <= 4 && (m100 < 12 || m100 > 14)) return few;
    return many;
  };

  /* ── данные ─────────────────────────────────────────────── */
  const DB = window.SF_DATA;
  DB.products.forEach((p) => { p._s = norm([p.name, p.brand || '', p.cat].join(' ')); });
  const byId = (id) => DB.products.find((p) => p.id === id);
  const match = (p, tokens) => tokens.every((t) => p._s.includes(t));
  const tokenize = (q) => norm(q).split(' ').filter(Boolean);

  /* ============================================================
     КАРТИНКА ПОЗИЦИИ

     Фотографий пока нет, поэтому каждая позиция получает
     «этикетку» своей товарной группы: пиктограмма + цвет.
     Как только фото появятся — они автоматически встанут на это
     место. Достаточно положить файлы в assets/photos/ и
     пересобрать список: python3 tools/scan-photos.py
     ============================================================ */
  const PHOTOS = window.SF_PHOTOS || {};
  const CAT_PHOTOS = window.SF_CAT_PHOTOS || {};

  const I = (d) =>
    `<svg viewBox="0 0 32 32" fill="none" stroke="currentColor" stroke-width="1.9"
          stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

  const ICONS = {
    /* баллон монтажной пены */
    foam: I('<path d="M11 12h10v16a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2z"/><path d="M14 12V8h4v4M16 8V4"/><path d="M11 18h10"/>'),
    /* картридж герметика */
    cartridge: I('<path d="M8 9h16v18H8z"/><path d="M24 13h4l-1 6h-3"/><path d="M8 14h16"/>'),
    /* тюбик клея */
    glue: I('<path d="M13 11h6l2 17a2 2 0 0 1-2 2h-6a2 2 0 0 1-2-2z"/><path d="M14 11V7h4v4M16 7V4"/>'),
    /* канистра растворителя */
    canister: I('<path d="M9 11h14v19H9z"/><path d="M14 11V7h5v4"/><path d="M19 4h5v5"/><path d="M9 17h14"/>'),
    /* аэрозольный баллон */
    spray: I('<path d="M11 12h9v18h-9z"/><path d="M13 12V8h5v4"/><path d="M23 6h3M23 10h4M24 14h3"/>'),
    /* рулон плёнки */
    film: I('<ellipse cx="11" cy="16" rx="4" ry="10"/><path d="M11 6h11v20H11"/><ellipse cx="22" cy="16" rx="4" ry="10"/>'),
    /* тент с люверсами */
    tarp: I('<path d="M4 8h24v16H4z"/><circle cx="8" cy="12" r="1.4"/><circle cx="24" cy="12" r="1.4"/><circle cx="8" cy="20" r="1.4"/><circle cx="24" cy="20" r="1.4"/><path d="M4 28l24-4"/>'),
    /* сетка */
    mesh: I('<path d="M5 6h22v22H5z"/><path d="M12 6v22M19 6v22M5 13h22M5 20h22"/>'),
    /* рулон ленты */
    tape: I('<circle cx="16" cy="16" r="11"/><circle cx="16" cy="16" r="4"/><path d="M25 10l4-2M25 22l4 2"/>'),
    /* профиль уплотнителя */
    seal: I('<path d="M6 9h20v6H12v12H6z"/><path d="M12 15h14v12H12"/>'),
    /* перчатка */
    glove: I('<path d="M10 14V8a2 2 0 0 1 4 0v6M14 14V6a2 2 0 0 1 4 0v8M18 14V8a2 2 0 0 1 4 0v10c0 6-3 10-6 10h-4c-3 0-6-3-6-7v-4a2 2 0 0 1 4 0"/>'),
    /* мешок */
    bag: I('<path d="M11 4h10l-2 4H13z"/><path d="M13 8c-3 4-5 9-5 13 0 4 3 7 8 7s8-3 8-7c0-4-2-9-5-13"/>'),
    /* пистолет для пены */
    gun: I('<path d="M8 8h14v6H8z"/><path d="M22 11h6"/><path d="M12 14l-2 9h5l2-9"/><path d="M13 20c-3 1-5 3-5 6"/>'),
    /* короб — общий случай */
    box: I('<path d="M16 3 29 9v14l-13 6-13-6V9z"/><path d="M3 9l13 6 13-6M16 15v14"/>'),
  };

  /* Правила подбора: первое совпадение выигрывает.
     Новая товарная группа без правила получит обычный короб. */
  const CAT_LOOK = [
    // \w в JS не знает кириллицы, поэтому окончание описываем точками
    [/монтажн.{0,3}\s+кле/i, 'cartridge', '#2E7DB8', '#E4EFF7'],
    [/пен/i,              'foam',      '#D2601A', '#FBEDE2'],
    [/герметик|анкер/i,   'cartridge', '#2E7DB8', '#E4EFF7'],
    [/кле[йя]/i,          'glue',      '#6C4FB8', '#EDE9F8'],
    [/растворител/i,      'canister',  '#3E8E6B', '#E6F2EC'],
    [/аэрозол/i,          'spray',     '#C0392B', '#FAE9E7'],
    [/пл[её]нк/i,         'film',      '#4A90A4', '#E7F1F4'],
    [/тент/i,             'tarp',      '#7C6A46', '#F1EDE3'],
    [/сетк|серпянк/i,     'mesh',      '#5A7D2A', '#EDF3E2'],
    [/скотч/i,            'tape',      '#C99700', '#FAF2DA'],
    [/лент/i,             'tape',      '#B07A20', '#F7EEDD'],
    [/уплотнител/i,       'seal',      '#6E7681', '#EDEFF1'],
    [/перчатк/i,          'glove',     '#A8437A', '#F8E8F0'],
    [/мешк|тряпк/i,       'bag',       '#4A5058', '#EBEDEF'],
    [/пистолет|баллон/i,  'gun',       '#37474F', '#E9ECEE'],
  ];

  const lookCache = new Map();
  function lookOf(cat) {
    if (lookCache.has(cat)) return lookCache.get(cat);
    const hit = CAT_LOOK.find(([re]) => re.test(cat));
    const look = hit
      ? { ico: hit[1], hue: hit[2], tint: hit[3] }
      : { ico: 'box', hue: '#8A6B45', tint: '#F2EDE5' };
    lookCache.set(cat, look);
    return look;
  }

  // своё фото позиции важнее общего фото товарной группы
  const photoOf = (p) => p.photo || PHOTOS[p.id] || CAT_PHOTOS[p.catSlug] || '';

  function thumb(p) {
    const look = lookOf(p.cat);
    const src = photoOf(p);
    const inner = src
      ? `<img src="assets/photos/${esc(src)}" alt="" loading="lazy" decoding="async">`
      : ICONS[look.ico];
    return `<span class="thumb${p.pack > 1 ? "" : " thumb--none"}"
                  style="--hue:${look.hue};--tint:${look.tint}">${inner}<span
                  class="thumb__pack">${p.pack > 1 ? "×" + p.pack : "шт"}</span></span>`;
  }

  /* ── контакты из config.js ──────────────────────────────── */
  function fillConfig() {
    $$('[data-sf]').forEach((el) => {
      const key = el.dataset.sf;
      const val = CFG[key];
      if (!val) return;
      if (el.tagName === 'A') {
        if (key === 'phone') el.href = 'tel:+' + CFG.phoneDigits;
        if (key === 'email') el.href = 'mailto:' + val;
        if (key === 'whatsapp') el.href = 'https://wa.me/' + val;
        if (key === 'telegram') el.href = 'https://t.me/' + val;
      }
      el.textContent = key === 'telegram' ? '@' + val : val;
    });

    // кнопки «написать»: ведут в мессенджер, а если его нет — на почту
    $$('[data-sf-link]').forEach((el) => {
      const want = el.dataset.sfLink;
      if (want === 'telegram' && CFG.telegram) { el.href = 'https://t.me/' + CFG.telegram; }
      else if (want === 'whatsapp' && CFG.whatsapp) { el.href = 'https://wa.me/' + CFG.whatsapp; }
      else if (CFG.telegram) { el.href = 'https://t.me/' + CFG.telegram; el.textContent = 'Написать в Telegram'; }
      else if (CFG.whatsapp) { el.href = 'https://wa.me/' + CFG.whatsapp; el.textContent = 'Написать в WhatsApp'; }
      else if (CFG.email) { el.href = 'mailto:' + CFG.email; el.textContent = 'Написать на почту'; }
      else if (CFG.phoneDigits) { el.href = 'tel:+' + CFG.phoneDigits; el.textContent = 'Позвонить'; }
      else { el.remove(); return; }
      if (el.href.startsWith('http')) { el.target = '_blank'; el.rel = 'noopener'; }
    });

    $$('[data-sf-need]').forEach((el) => { if (!CFG[el.dataset.sfNeed]) el.remove(); });

    const title = $('.top__phone');
    if (title && !CFG.phone) title.remove();
  }

  function initBurger() {
    const btn = $('.burger'), nav = $('.top nav');
    if (!btn || !nav) return;

    // на узкой шапке номер не помещается — дублируем его первым пунктом меню
    if (CFG.phone && CFG.phoneDigits && !$('.nav__phone', nav)) {
      const tel = document.createElement('a');
      tel.className = 'nav__phone';
      tel.href = 'tel:+' + CFG.phoneDigits;
      tel.textContent = CFG.phone;
      nav.prepend(tel);
    }

    btn.addEventListener('click', () => {
      const open = nav.hasAttribute('data-open');
      nav.toggleAttribute('data-open', !open);
      btn.setAttribute('aria-expanded', String(!open));
    });
  }

  /* ============================================================
     ЗАЯВКА
     ============================================================ */
  let cart = (() => {
    try { return JSON.parse(localStorage.getItem(CART_KEY)) || {}; } catch { return {}; }
  })();

  const cartIds = () => Object.keys(cart).filter(byId);

  function totals() {
    const ids = cartIds();
    let boxes = 0, units = 0;
    ids.forEach((id) => {
      const p = byId(id);
      boxes += cart[id];
      units += cart[id] * (p.pack || 1);
    });
    return { positions: ids.length, boxes, units };
  }

  function saveCart() {
    try { localStorage.setItem(CART_KEY, JSON.stringify(cart)); } catch {}
    paintCart();
  }

  function paintCart() {
    const t = totals();

    const tray = $('.tray');
    if (tray) {
      tray.toggleAttribute('data-open', t.positions > 0);
      $('.tray__count').textContent = t.positions;
      $('.tray__label').textContent =
        plural(t.positions, 'позиция в заявке', 'позиции в заявке', 'позиций в заявке');
      const sum = $('.tray__sum');
      if (sum) {
        sum.textContent = t.boxes
          ? `${t.boxes} ${plural(t.boxes, 'короб', 'короба', 'коробов')} · ${t.units} шт`
          : '';
      }
    }

    const btn = $('.cartbtn');
    if (btn) {
      btn.toggleAttribute('data-has', t.positions > 0);
      $('b', btn).textContent = t.positions;
    }

    $$('.add').forEach((b) => {
      const inCart = !!cart[b.dataset.id];
      b.toggleAttribute('data-in', inCart);
      b.textContent = inCart ? '✓ в заявке' : 'В заявку';
    });
    $$('.hit__add').forEach((b) => {
      const inCart = !!cart[b.dataset.id];
      b.toggleAttribute('data-in', inCart);
      b.textContent = inCart ? '✓' : '+ в заявку';
    });
  }

  /* ── короб, летящий в заявку ────────────────────────────── */
  function flyToCart(fromEl, pack) {
    if (CALM) return;
    const target = $('.tray')?.hasAttribute('data-open') ? $('.tray__count') : $('.cartbtn');
    if (!target || !fromEl) return;
    const a = fromEl.getBoundingClientRect();
    const b = target.getBoundingClientRect();

    const chip = document.createElement('div');
    chip.className = 'fly';
    chip.textContent = pack || '1';
    chip.style.left = a.left + a.width / 2 - 23 + 'px';
    chip.style.top = a.top + a.height / 2 - 17 + 'px';
    document.body.appendChild(chip);

    const dx = b.left + b.width / 2 - (a.left + a.width / 2);
    const dy = b.top + b.height / 2 - (a.top + a.height / 2);

    chip.animate([
      { transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1 },
      { transform: `translate(${dx * .45}px, ${dy * .45 - 74}px) scale(1.18) rotate(-14deg)`, opacity: 1, offset: .55 },
      { transform: `translate(${dx}px, ${dy}px) scale(.28) rotate(10deg)`, opacity: 0 },
    ], { duration: 740, easing: 'cubic-bezier(.5,.05,.35,1)' }).onfinish = () => chip.remove();
  }

  function bumpCounter() {
    if (CALM) return;
    const c = $('.tray__count');
    if (!c) return;
    c.classList.remove('is-bump');
    void c.offsetWidth;
    c.classList.add('is-bump');
  }

  function toggleItem(id, sourceEl) {
    const adding = !cart[id];
    if (adding) cart[id] = 1; else delete cart[id];
    saveCart();
    if (adding) {
      flyToCart(sourceEl, byId(id)?.pack);
      setTimeout(bumpCounter, 520);
    }
  }

  /* ============================================================
     ЖИВОЙ ПОИСК НА ГЛАВНОЙ
     ============================================================ */
  function initFinder() {
    const box = $('.finder');
    if (!box) return;
    const input = $('input', box);
    const hits = $('.finder__hits', box);
    const counter = $('.finder__count', box);
    counter.textContent = DB.total + ' позиций';

    const render = () => {
      const tokens = tokenize(input.value);
      if (!tokens.length) { hits.removeAttribute('data-open'); return; }
      const found = DB.products.filter((p) => match(p, tokens));
      if (!found.length) {
        hits.innerHTML = '<div class="finder__more">Ничего не нашлось. Попробуйте короче: «пена», «скотч», «tytan».</div>';
        hits.setAttribute('data-open', '');
        return;
      }
      const q = encodeURIComponent(input.value.trim());
      hits.innerHTML = found.slice(0, 6).map((p) => `
        <div class="hit">
          ${thumb(p)}
          <a class="hit__link" href="catalog.html?q=${q}#${p.id}">${esc(p.name)}</a>
          <span class="hit__meta">${esc(p.cat)}</span>
          <button class="hit__add" type="button" data-id="${p.id}">+ в заявку</button>
        </div>`).join('') +
        (found.length > 6
          ? `<a class="finder__more" href="catalog.html?q=${q}">Показать все ${found.length} — в каталоге →</a>`
          : '');
      hits.setAttribute('data-open', '');
      paintCart();
    };

    input.addEventListener('input', render);
    input.addEventListener('focus', render);
    hits.addEventListener('click', (e) => {
      const btn = e.target.closest('.hit__add');
      if (btn) toggleItem(btn.dataset.id, btn);
    });
    document.addEventListener('click', (e) => {
      if (!box.contains(e.target)) hits.removeAttribute('data-open');
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { hits.removeAttribute('data-open'); input.blur(); }
      if (e.key === 'Enter' && input.value.trim()) {
        location.href = 'catalog.html?q=' + encodeURIComponent(input.value.trim());
      }
    });
  }

  /* ============================================================
     ГЛАВНАЯ: БРЕНДЫ, ГРУППЫ, ЛЕНТА
     ============================================================ */
  const BRAND_DESC = {
    'Tytan': 'Профессиональные пены, клей-пены для кладки и гипсокартона, Classic Fix, кровельные и полиуретановые герметики, химический анкер.',
    'Kudo': 'Пены Prof и STD, аэрозольные эмали и грунты, очистители пены, ПВХ и силикона, санитарные герметики.',
    'Rich': 'Пены и клей-пены всесезонные, силиконы, десять оттенков герметика для паркета, каучуковая кровля, жидкие гвозди.',
    'Момент': 'Монтаж МВ, жидкие гвозди, столярные ПВА, обойные клеи, секундные клеи, санитарные герметики.',
  };

  function initHome() {
    const brandsWrap = $('[data-brands]');
    const catsWrap = $('[data-cats]');
    if (!brandsWrap && !catsWrap) return;

    if (brandsWrap) {
      brandsWrap.innerHTML = FEATURED.map((name) => {
        const b = DB.brands.find((x) => x.name === name);
        if (!b) return '';
        return `
          <a class="brand" href="catalog.html?brand=${encodeURIComponent(name)}">
            <div>
              <div class="brand__mark">${esc(name)}</div>
              <p class="brand__desc">${esc(BRAND_DESC[name] || '')}</p>
            </div>
            <div class="brand__foot"><span>позиций</span><b>${b.count}</b></div>
          </a>`;
      }).join('');
      initTilt(brandsWrap);
    }

    const otherWrap = $('[data-otherbrands]');
    if (otherWrap) {
      otherWrap.innerHTML = DB.brands
        .filter((b) => !b.featured && b.count >= 5)
        .map((b) => `<a href="catalog.html?brand=${encodeURIComponent(b.name)}">${esc(b.name)} · ${b.count}</a>`)
        .join('');
    }

    if (catsWrap) {
      catsWrap.innerHTML = DB.categories.map((c) => {
        const look = lookOf(c.name);
        return `
        <a class="cat" href="catalog.html?cat=${encodeURIComponent(c.name)}"
           style="--hue:${look.hue};--tint:${look.tint}">
          <span class="cat__ico">${ICONS[look.ico]}</span>
          <span class="cat__top">
            <h3>${esc(c.name)}</h3>
            <span class="cat__n">${c.count}</span>
          </span>
          <p>${esc(c.note)}</p>
        </a>`;
      }).join('');
    }

    const ticker = $('[data-ticker]');
    if (ticker) {
      const words = DB.brands.slice(0, 12).map((b) => b.name)
        .concat(DB.categories.map((c) => c.name));
      const line = words.map((w) => `<span>${esc(w)}</span>`).join('');
      ticker.innerHTML = line + line;
    }

    $$('[data-total]').forEach((el) => { el.textContent = DB.total; });
    $$('[data-cats-count]').forEach((el) => { el.textContent = DB.categories.length; });
    $$('[data-brands-count]').forEach((el) => { el.textContent = DB.brands.length; });
    $$('[data-stock-count]').forEach((el) => {
      el.textContent = DB.products.filter((p) => p.stock).length;
    });
  }

  /* ============================================================
     3D: ПАЛЛЕТА КОРОБОВ В ГЕРОЕ
     Шесть коробов складываются в штабель при загрузке страницы,
     штабель медленно вращается и наклоняется вслед за курсором.
     ============================================================ */
  function topPacks(n) {
    const counts = new Map();
    DB.products.forEach((p) => {
      if (!p.pack) return;
      counts.set(p.pack, (counts.get(p.pack) || 0) + 1);
    });
    const list = Array.from(counts, ([pack, k]) => ({ pack, k }))
      .sort((a, b) => b.k - a.k).slice(0, n).map((x) => x.pack);
    while (list.length < n) list.push(12);
    return list;
  }

  function initRig() {
    const rig = $('[data-rig]');
    if (!rig) return;

    const packs = topPacks(6);
    const name = esc(CFG.company || 'Стройфлекс');

    // нижний ряд — четыре короба, верхний — два по центру
    const spots = [
      ['-.5', '.5', '-.5'], ['.5', '.5', '-.5'],
      ['-.5', '.5', '.5'],  ['.5', '.5', '.5'],
      ['-.5', '-.5', '0'],  ['.5', '-.5', '0'],
    ];

    const front = (i) => {
      if (i % 3 === 1) {
        return `<span class="bx__warn"></span>
                <span class="bx__mark">не кантовать</span>
                <span class="bx__sub">хранить в сухом месте</span>`;
      }
      if (i % 3 === 2) {
        return `<span class="bx__bars">${'<s></s>'.repeat(13)}</span>
                <span class="bx__sub">партия · склад · опт</span>`;
      }
      return `<span class="bx__mark">${name}</span>
              <span class="bx__n">${packs[i]}</span>
              <span class="bx__sub">штук в коробе</span>`;
    };

    const boxes = spots.map(([x, y, z], i) => `
      <div class="bx" style="
        --x:calc(var(--w) * ${x}); --y:calc(var(--h) * ${y}); --z:calc(var(--d) * ${z});
        --dly:${140 + i * 120}ms">
        <span class="bx__f bx__f--fr">${front(i)}</span>
        <span class="bx__f bx__f--bk"><span class="bx__mark">${name}</span><span class="bx__sub">строительная химия</span></span>
        <span class="bx__f bx__f--rt"><span class="bx__sub">оптом · коробами</span></span>
        <span class="bx__f bx__f--lf"><span class="bx__sub">пена · герметик · скотч</span></span>
        <span class="bx__f bx__f--tp"><span class="bx__tape"></span></span>
        <span class="bx__f bx__f--bt"></span>
      </div>`).join('');

    rig.innerHTML = `
      <div class="rig__shadow"></div>
      <div class="pal">
        <div class="pal__deck"></div>
        <div class="pal__rail pal__rail--a"></div>
        <div class="pal__rail pal__rail--b"></div>
      </div>${boxes}`;

    // наклон вслед за курсором
    const tilt = $('.rig__tilt');
    const area = $('.hero') || rig;
    if (!tilt || CALM) return;
    area.addEventListener('pointermove', (e) => {
      const r = area.getBoundingClientRect();
      tilt.style.setProperty('--ty', ((e.clientX - r.left) / r.width - .5) * 24 + 'deg');
      tilt.style.setProperty('--tx', (.5 - (e.clientY - r.top) / r.height) * 18 + 'deg');
    });
    area.addEventListener('pointerleave', () => {
      tilt.style.setProperty('--ty', '0deg');
      tilt.style.setProperty('--tx', '0deg');
    });
  }

  /* ── наклон карточек брендов под курсором ───────────────── */
  function initTilt(root) {
    if (CALM) return;
    $$('.brand', root).forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        card.style.transform =
          `rotateY(${(px - .5) * 10}deg) rotateX(${(.5 - py) * 10}deg) translateZ(8px)`;
        card.style.setProperty('--mx', px * 100 + '%');
        card.style.setProperty('--my', py * 100 + '%');
      });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
  }

  /* ── кнопки притягиваются к курсору ─────────────────────── */
  function initMagnet() {
    if (CALM) return;
    $$('[data-magnet]').forEach((el) => {
      el.addEventListener('pointermove', (e) => {
        const r = el.getBoundingClientRect();
        const dx = (e.clientX - r.left - r.width / 2) / r.width;
        const dy = (e.clientY - r.top - r.height / 2) / r.height;
        el.style.transform = `translate(${dx * 12}px, ${dy * 7}px)`;
      });
      el.addEventListener('pointerleave', () => { el.style.transform = ''; });
    });
  }

  /* ── полоса прочтения страницы ──────────────────────────── */
  function initProgress() {
    const bar = $('.progress');
    if (!bar) return;
    const paint = () => {
      const h = document.documentElement.scrollHeight - window.innerHeight;
      bar.style.setProperty('--p', h > 0 ? Math.min(1, window.scrollY / h) : 0);
    };
    window.addEventListener('scroll', paint, { passive: true });
    window.addEventListener('resize', paint);
    paint();
  }

  /* ── сцена героя уезжает при прокрутке ──────────────────── */
  function initParallax() {
    if (CALM) return;
    const hero = $('.hero');
    if (!hero) return;
    const floor = $('.hero__floor', hero);
    const beam = $('.hero__beam', hero);
    const rig = $('.rig', hero);
    let queued = false;

    const paint = () => {
      queued = false;
      const y = Math.min(window.scrollY, 900);
      if (floor) floor.style.transform = `perspective(760px) rotateX(75deg) translateY(${y * -.14}px)`;
      if (beam) beam.style.transform = `translateY(${y * .1}px)`;
      if (rig) rig.style.transform = `translateY(${y * .09}px)`;
    };

    window.addEventListener('scroll', () => {
      if (queued) return;
      queued = true;
      requestAnimationFrame(paint);
    }, { passive: true });
  }

  /* ── появление при прокрутке ────────────────────────────── */
  function initReveal() {
    $$('[data-reveal-kids]').forEach((wrap) => {
      Array.from(wrap.children).forEach((kid, i) => {
        kid.setAttribute('data-reveal', '');
        kid.style.setProperty('--d', Math.min(i, 6) * 45 + 'ms');
      });
    });
    $$('.band__head, .finder, .hero__facts, .cta-card').forEach((el) => el.setAttribute('data-reveal', ''));

    if (CALM || !('IntersectionObserver' in window)) {
      $$('[data-reveal]').forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
      // запас снизу: блок проявляется до того, как въедет в экран
    }, { rootMargin: '0px 0px 14% 0px', threshold: .01 });
    $$('[data-reveal]').forEach((el) => io.observe(el));
  }

  /* ── цифры считаются вверх ──────────────────────────────── */
  function initCount() {
    const nums = $$('[data-count]');
    if (!nums.length || CALM || !('IntersectionObserver' in window)) return;
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (!en.isIntersecting) return;
        io.unobserve(en.target);
        const el = en.target;
        const to = parseInt(el.textContent, 10) || 0;
        const t0 = performance.now();
        const tick = (now) => {
          const k = Math.min(1, (now - t0) / 1100);
          el.textContent = Math.round(to * (1 - Math.pow(1 - k, 3)));
          if (k < 1) requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
    }, { threshold: .6 });
    nums.forEach((n) => io.observe(n));
  }

  /* ============================================================
     КАТАЛОГ
     ============================================================ */
  const state = { q: '', cat: '', brand: '', stockOnly: false };

  function initCatalog() {
    const list = $('[data-list]');
    if (!list) return;

    const u = new URLSearchParams(location.search);
    state.q = u.get('q') || '';
    state.cat = u.get('cat') || '';
    state.brand = u.get('brand') || '';
    state.stockOnly = u.get('stock') === '1';

    const input = $('.search input');
    const clearBtn = $('.search button');
    const catSel = $('[data-cat-select]');
    const chipsWrap = $('[data-brand-chips]');
    const stockBox = $('[data-stock-only]');
    const bar = $('.result-bar');

    catSel.innerHTML = `<option value="">Все категории — ${DB.total}</option>` +
      DB.categories.map((c) => `<option value="${esc(c.name)}">${esc(c.name)} — ${c.count}</option>`).join('');

    chipsWrap.innerHTML = DB.brands.filter((b) => b.featured || b.count >= 5).map((b) => `
      <button class="chip${b.featured ? ' chip--star' : ''}" type="button"
              data-brand="${esc(b.name)}" aria-pressed="false">${esc(b.name)} ${b.count}</button>`).join('');

    input.value = state.q;
    catSel.value = state.cat;
    stockBox.checked = state.stockOnly;

    chipsWrap.addEventListener('click', (e) => {
      const btn = e.target.closest('.chip');
      if (!btn) return;
      state.brand = state.brand === btn.dataset.brand ? '' : btn.dataset.brand;
      paint();
    });
    input.addEventListener('input', () => { state.q = input.value; paint(); });
    clearBtn.addEventListener('click', () => { state.q = ''; input.value = ''; input.focus(); paint(); });
    catSel.addEventListener('change', () => { state.cat = catSel.value; paint(); });
    stockBox.addEventListener('change', () => { state.stockOnly = stockBox.checked; paint(); });
    bar.addEventListener('click', (e) => {
      if (!e.target.closest('[data-reset]')) return;
      state.q = ''; state.cat = ''; state.brand = ''; state.stockOnly = false;
      input.value = ''; catSel.value = ''; stockBox.checked = false;
      paint();
    });
    list.addEventListener('click', (e) => {
      const btn = e.target.closest('.add');
      if (btn) toggleItem(btn.dataset.id, btn);
    });

    const measure = () => {
      const h = $('.tools__in')?.offsetHeight || 152;
      document.documentElement.style.setProperty('--tools-h', h + 'px');
    };
    measure();
    window.addEventListener('resize', measure);

    paint();
    if (location.hash) {
      const t = document.getElementById(location.hash.slice(1));
      if (t) t.scrollIntoView({ block: 'center' });
    }

    function filtered() {
      const tokens = tokenize(state.q);
      return DB.products.filter((p) => {
        if (state.cat && p.cat !== state.cat) return false;
        if (state.brand && p.brand !== state.brand) return false;
        if (state.stockOnly && !p.stock) return false;
        if (tokens.length && !match(p, tokens)) return false;
        return true;
      });
    }

    function paint() {
      const q = new URLSearchParams();
      if (state.q) q.set('q', state.q);
      if (state.cat) q.set('cat', state.cat);
      if (state.brand) q.set('brand', state.brand);
      if (state.stockOnly) q.set('stock', '1');
      history.replaceState(null, '', q.toString() ? '?' + q : location.pathname);

      $$('.chip', chipsWrap).forEach((c) =>
        c.setAttribute('aria-pressed', String(c.dataset.brand === state.brand)));

      const items = filtered();
      $('[data-found]').textContent = items.length;
      $('[data-reset]').hidden = !(state.q || state.cat || state.brand || state.stockOnly);

      const h1 = $('[data-title]');
      if (h1) h1.textContent = state.brand || state.cat || 'Каталог';

      if (!items.length) {
        list.innerHTML = `
          <div class="empty">
            <h3>Ничего не нашлось</h3>
            <p>Попробуйте запрос короче — «пена», «силикон», «скотч» — или сбросьте фильтры.</p>
            <button class="btn btn--ghost" type="button" data-reset-inline>Сбросить фильтры</button>
          </div>`;
        $('[data-reset-inline]').addEventListener('click', () => $('[data-reset]').click());
        return;
      }

      const groups = new Map();
      items.forEach((p) => {
        if (!groups.has(p.cat)) groups.set(p.cat, []);
        groups.get(p.cat).push(p);
      });

      list.innerHTML = Array.from(groups, ([cat, prods]) => `
        <section class="group">
          <div class="group__head">
            <span class="group__ico">${ICONS[lookOf(cat).ico]}</span>
            <h2>${esc(cat)}</h2>
            <span class="group__n">${prods.length}</span>
          </div>
          <div class="rows">
            ${prods.map((p) => `
              <div class="row" id="${p.id}">
                ${thumb(p)}
                <span class="row__name">${esc(p.name)}</span>
                <span class="row__brand${p.brand && FEATURED.includes(p.brand) ? ' row__brand--star' : ''}">${esc(p.brand || 'без бренда')}</span>
                <span class="row__stock${p.stock ? '' : ' row__stock--order'}">${p.stock ? 'на складе' : 'под заказ'}</span>
                <span class="row__act"><button class="add" type="button" data-id="${p.id}">В заявку</button></span>
              </div>`).join('')}
          </div>
        </section>`).join('');

      paintCart();
    }
  }

  /* ============================================================
     ОКНО ЗАЯВКИ
     ============================================================ */
  function initOrder() {
    const modal = $('.modal');
    if (!modal) return;
    const body = $('.modal__body');
    const bodyHTML = body.innerHTML;
    let lastFocus = null;

    // после экрана «отправлено» тело перерисовывается,
    // поэтому узлы ищем каждый раз заново, а не запоминаем
    const picked = () => $('.picked', modal);
    const sumBox = () => $('.order-sum', modal);
    const termsBox = () => $('.order-terms', modal);
    const form = () => $('.form', modal);

    const sumHTML = () => {
      const t = totals();
      return `
        <span><b>${t.positions}</b>${plural(t.positions, 'позиция', 'позиции', 'позиций')}</span>
        <span><b>${t.boxes}</b>${plural(t.boxes, 'короб', 'короба', 'коробов')}</span>
        <span><b>${t.units}</b>${plural(t.units, 'штука', 'штуки', 'штук')} всего</span>`;
    };

    const termsHTML = () => [
      CFG.minOrder && `Минимальный заказ ${CFG.minOrder}`,
      CFG.minUnit && `Отгрузка ${CFG.minUnit}`,
      CFG.delivery && `Доставка ${CFG.delivery}`,
    ].filter(Boolean).map((s) => `<span>${esc(s)}</span>`).join('');

    function paintPicked() {
      const ids = cartIds();
      if (!ids.length) {
        picked().innerHTML = `
          <div class="empty" style="padding:34px 20px">
            <h3>Заявка пуста</h3>
            <p>Откройте каталог и отметьте нужные позиции кнопкой «В заявку».</p>
            <a class="btn btn--ghost" href="catalog.html">Открыть каталог</a>
          </div>`;
        sumBox().innerHTML = '';
        termsBox().innerHTML = '';
        form().hidden = true;
        return;
      }
      form().hidden = false;
      picked().innerHTML = ids.map((id, i) => {
        const p = byId(id);
        const units = cart[id] * (p.pack || 1);
        return `
          <div class="picked__row" style="--d:${Math.min(i, 10) * 45}ms">
            ${thumb(p)}
            <span>${esc(p.name)}</span>
            <span class="qty">
              <button type="button" data-dec="${id}" aria-label="Убрать короб">−</button>
              <input type="number" min="1" max="999" value="${cart[id]}" data-qty="${id}" aria-label="Коробов">
              <button type="button" data-inc="${id}" aria-label="Добавить короб">+</button>
            </span>
            <span class="picked__units">${p.pack > 1 ? `× ${p.pack} = ${units} шт` : `${units} шт`}</span>
            <button class="picked__del" type="button" data-del="${id}" aria-label="Удалить позицию">×</button>
          </div>`;
      }).join('');

      sumBox().innerHTML = sumHTML();
      termsBox().innerHTML = termsHTML();
    }

    function openModal() {
      lastFocus = document.activeElement;
      if (body.innerHTML !== bodyHTML) body.innerHTML = bodyHTML;
      paintPicked();
      const m = $('.form__msg');
      if (m) { m.textContent = ''; m.className = 'form__msg'; }
      modal.setAttribute('data-open', '');
      document.body.style.overflow = 'hidden';
      if (cartIds().length) $('#f-name')?.focus();
    }
    function closeModal() {
      modal.removeAttribute('data-open');
      document.body.style.overflow = '';
      lastFocus?.focus();
    }

    $$('[data-open-order]').forEach((b) => b.addEventListener('click', openModal));
    $('.modal__close').addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.hasAttribute('data-open')) closeModal();
      if (e.key === 'Tab' && modal.hasAttribute('data-open')) trap(e);
    });

    function trap(e) {
      const f = $$('a[href], button, input, textarea, select', modal)
        .filter((el) => !el.disabled && el.offsetParent !== null);
      if (!f.length) return;
      const first = f[0], last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
      else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
    }

    $('.tray__clear')?.addEventListener('click', () => { cart = {}; saveCart(); });

    modal.addEventListener('click', (e) => {
      const t = e.target;
      const inc = t.dataset?.inc, dec = t.dataset?.dec, del = t.dataset?.del;
      if (inc) { cart[inc] = Math.min(999, cart[inc] + 1); bumpQty(inc); }
      else if (dec) { cart[dec] = Math.max(1, cart[dec] - 1); bumpQty(dec); }
      else if (del) {
        const row = t.closest('.picked__row');
        delete cart[del];
        if (CALM) { saveCart(); paintPicked(); return; }
        row.classList.add('is-out');
        setTimeout(() => { saveCart(); paintPicked(); }, 240);
        return;
      } else return;
      saveCart();
      refreshQty();
    });

    function bumpQty(id) {
      const el = $(`[data-qty="${id}"]`, modal);
      if (!el || CALM) return;
      el.classList.remove('is-bump'); void el.offsetWidth; el.classList.add('is-bump');
    }
    function refreshQty() {
      cartIds().forEach((id) => {
        const p = byId(id);
        const el = $(`[data-qty="${id}"]`, modal);
        if (el) el.value = cart[id];
        const u = el?.closest('.picked__row')?.querySelector('.picked__units');
        if (u) {
          const units = cart[id] * (p.pack || 1);
          u.textContent = p.pack > 1 ? `× ${p.pack} = ${units} шт` : `${units} шт`;
        }
      });
      sumBox().innerHTML = sumHTML();
    }

    modal.addEventListener('change', (e) => {
      const id = e.target.dataset?.qty;
      if (!id) return;
      cart[id] = Math.min(999, Math.max(1, parseInt(e.target.value, 10) || 1));
      saveCart();
      refreshQty();
    });

    function composeText(f) {
      const t = totals();
      const lines = cartIds().map((id, i) => {
        const p = byId(id);
        const units = cart[id] * (p.pack || 1);
        return `${i + 1}. ${p.name} — ${cart[id]} ${p.pack > 1 ? `кор. × ${p.pack} = ${units} шт` : "шт"}`;
      });
      return [
        `ЗАЯВКА С САЙТА · ${CFG.company || ''}`.trim(),
        `Имя: ${f.name}`,
        `Телефон: ${f.phone}`,
        f.company ? `Компания: ${f.company}` : '',
        f.comment ? `Комментарий: ${f.comment}` : '',
        `Согласие на обработку персональных данных: дано ${new Date().toLocaleString('ru-RU')}`,
        '',
        `Итого: ${t.positions} поз. · ${t.boxes} кор. · ${t.units} шт`,
        ...lines,
      ].filter(Boolean).join('\n');
    }

    function showDone(text) {
      body.innerHTML = `
        <div class="done">
          <svg viewBox="0 0 100 100" fill="none" stroke="#17A05A" stroke-width="5" stroke-linecap="round">
            <circle cx="50" cy="50" r="42"/>
            <path d="M30 52 L44 66 L71 37"/>
          </svg>
          <p>${esc(text)}</p>
        </div>`;
    }

    document.addEventListener('submit', async (e) => {
      if (!e.target.classList.contains('form')) return;
      e.preventDefault();
      const f = {
        name: $('#f-name').value.trim(),
        phone: $('#f-phone').value.trim(),
        company: $('#f-company').value.trim(),
        comment: $('#f-comment').value.trim(),
      };
      const m = $('.form__msg');
      if (!f.name || !f.phone) {
        m.textContent = 'Заполните имя и телефон — без них мы не сможем ответить.';
        m.className = 'form__msg form__msg--err';
        return;
      }
      // согласие на обработку данных обязательно: 152-ФЗ
      const consent = $('#f-consent');
      if (consent && !consent.checked) {
        m.textContent = 'Отметьте согласие на обработку персональных данных — без него мы не вправе принять заявку.';
        m.className = 'form__msg form__msg--err';
        consent.closest('.consent')?.classList.add('is-err');
        consent.focus();
        return;
      }
      consent?.closest('.consent')?.classList.remove('is-err');
      const text = composeText(f);
      const btn = $('button[type="submit"]', e.target);
      btn.disabled = true;

      if (CFG.orderEndpoint) {
        try {
          const res = await fetch(CFG.orderEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...f, text }),
          });
          if (!res.ok) throw new Error(res.status);
          cart = {}; saveCart();
          showDone('Заявка отправлена. Ответим в рабочее время и назовём цену на весь список.');
          setTimeout(closeModal, 2600);
        } catch {
          m.textContent = 'Не получилось отправить. Заявка скопирована в буфер обмена — пришлите её нам напрямую.';
          m.className = 'form__msg form__msg--err';
          try { navigator.clipboard.writeText(text); } catch {}
          btn.disabled = false;
        }
        return;
      }

      const url = CFG.telegram
        ? `https://t.me/${CFG.telegram}?text=${encodeURIComponent(text)}`
        : CFG.whatsapp
          ? `https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent(text)}`
          : '';
      if (url) {
        window.open(url, '_blank', 'noopener');
        showDone('Заявка открыта в мессенджере — осталось нажать «Отправить».');
      } else {
        let copied = false;
        try { await navigator.clipboard.writeText(text); copied = true; } catch { copied = false; }
        showDone(copied
          ? 'Заявка скопирована в буфер обмена. Пришлите её нам любым удобным способом.'
          : 'Заявка собрана. Позвоните нам — продиктуем цены по всему списку.');
      }
      setTimeout(closeModal, 2600);
    });
  }

  /* ── старт ──────────────────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', () => {
    fillConfig();
    initBurger();
    initHome();
    initFinder();
    initCatalog();
    initOrder();
    initRig();
    initMagnet();
    initProgress();
    initParallax();
    initReveal();
    initCount();
    paintCart();
    const y = $('[data-year]');
    if (y) y.textContent = new Date().getFullYear();
  });
})();
