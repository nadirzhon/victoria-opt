/* ============================================================
   Виктория Групп — логика сайта.
   Каталог, поиск, заявка. Без сборки и зависимостей.
   ============================================================ */
(() => {
  'use strict';

  const CFG = window.VG || {};
  const CART_KEY = 'vg_order_v1';
  const FEATURED = ['Tytan', 'Kudo', 'Rich', 'Момент'];

  const $ = (sel, root = document) => root.querySelector(sel);
  const $$ = (sel, root = document) => Array.from(root.querySelectorAll(sel));
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) =>
    ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const norm = (s) => String(s).toLowerCase().replace(/ё/g, 'е').replace(/\s+/g, ' ').trim();

  /* ── контакты из config.js в разметку ───────────────────── */
  function fillConfig() {
    $$('[data-vg]').forEach((el) => {
      const key = el.dataset.vg;
      const val = CFG[key];
      if (!val) { el.closest('[data-vg-hide]')?.remove(); return; }
      if (el.tagName === 'A') {
        if (key === 'phone') el.href = 'tel:+' + CFG.phoneDigits;
        if (key === 'email') el.href = 'mailto:' + val;
        if (key === 'whatsapp') el.href = 'https://wa.me/' + val;
        if (key === 'telegram') el.href = 'https://t.me/' + val;
      }
      el.textContent = val;
    });
    $$('[data-vg-need]').forEach((el) => {
      if (!CFG[el.dataset.vgNeed]) el.remove();
    });
  }

  /* ── бургер ─────────────────────────────────────────────── */
  function initBurger() {
    const btn = $('.burger'), nav = $('.top nav');
    if (!btn || !nav) return;
    btn.addEventListener('click', () => {
      const open = nav.hasAttribute('data-open');
      nav.toggleAttribute('data-open', !open);
      btn.setAttribute('aria-expanded', String(!open));
    });
  }

  /* ── данные ─────────────────────────────────────────────── */
  let DB = null;
  const loadDB = () => {
    if (!DB) {
      DB = window.VG_DATA;
      DB.products.forEach((p) => {
        p._s = norm([p.name, p.brand || '', p.cat].join(' '));
      });
    }
    return Promise.resolve(DB);
  };

  const match = (p, tokens) => tokens.every((t) => p._s.includes(t));
  const tokenize = (q) => norm(q).split(' ').filter(Boolean);

  const packBox = (pack) => pack
    ? `<span class="pack"><b>${pack}</b><i>в коробе</i></span>`
    : `<span class="pack pack--none"><b>—</b><i>поштучно</i></span>`;

  /* ── корзина заявки ─────────────────────────────────────── */
  const readCart = () => {
    try { return JSON.parse(localStorage.getItem(CART_KEY)) || {}; }
    catch { return {}; }
  };
  let cart = readCart();
  const saveCart = () => {
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
    paintCart();
  };
  const cartIds = () => Object.keys(cart);
  const cartCount = () => cartIds().length;

  function paintCart() {
    const tray = $('.tray');
    if (tray) {
      const n = cartCount();
      tray.toggleAttribute('data-open', n > 0);
      $('.tray__count').textContent = n;
      $('.tray__label').textContent = n === 1 ? 'позиция в заявке' :
        (n >= 2 && n <= 4 ? 'позиции в заявке' : 'позиций в заявке');
    }
    $$('.add').forEach((b) => {
      const inCart = !!cart[b.dataset.id];
      b.toggleAttribute('data-in', inCart);
      b.textContent = inCart ? '✓ в заявке' : 'В заявку';
    });
    const badge = $('[data-cart-badge]');
    if (badge) badge.textContent = cartCount() ? ` (${cartCount()})` : '';
  }

  function toggleItem(id) {
    if (cart[id]) delete cart[id]; else cart[id] = 1;
    saveCart();
  }

  /* ── живой поиск на главной ─────────────────────────────── */
  function initFinder() {
    const box = $('.finder');
    if (!box) return;
    const input = $('input', box);
    const hits = $('.finder__hits', box);
    const counter = $('.finder__count', box);

    const render = () => {
      const tokens = tokenize(input.value);
      if (!DB || tokens.length === 0) { hits.removeAttribute('data-open'); return; }
      const found = DB.products.filter((p) => match(p, tokens));
      if (!found.length) {
        hits.innerHTML = `<div class="finder__more">Ничего не нашлось. Попробуйте короче: «пена», «скотч», «tytan».</div>`;
        hits.setAttribute('data-open', '');
        return;
      }
      const top = found.slice(0, 7);
      hits.innerHTML = top.map((p) => `
        <a class="hit" href="catalog.html?q=${encodeURIComponent(input.value.trim())}#${p.id}">
          ${packBox(p.pack)}
          <span class="hit__name">${esc(p.name)}</span>
          <span class="hit__meta">${esc(p.cat)}</span>
        </a>`).join('') +
        (found.length > top.length
          ? `<a class="finder__more" href="catalog.html?q=${encodeURIComponent(input.value.trim())}">Показать все ${found.length} — в каталоге →</a>`
          : '');
      hits.setAttribute('data-open', '');
    };

    input.addEventListener('input', render);
    input.addEventListener('focus', render);
    document.addEventListener('click', (e) => {
      if (!box.contains(e.target)) hits.removeAttribute('data-open');
    });
    input.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') { hits.removeAttribute('data-open'); input.blur(); }
      if (e.key === 'Enter' && input.value.trim()) {
        location.href = 'catalog.html?q=' + encodeURIComponent(input.value.trim());
      }
    });
    loadDB().then((d) => { counter.textContent = d.total + ' позиций'; });
  }

  /* ── блоки главной: бренды и категории ──────────────────── */
  const BRAND_DESC = {
    'Tytan': 'Профессиональные пены, клей-пены для кладки и гипсокартона, Classic Fix, кровельные и полиуретановые герметики, химический анкер.',
    'Kudo': 'Пены Prof и STD, аэрозольные эмали и грунты, очистители пены, ПВХ и силикона, санитарные герметики.',
    'Rich': 'Пены и клей-пены всесезонные, силиконы, десять оттенков герметика для паркета, каучуковая кровля, жидкие гвозди.',
    'Момент': 'Монтаж МВ, жидкие гвозди, столярные ПВА, обойные клеи, секундные клеи, санитарные герметики.',
  };

  function initHome() {
    const brandsWrap = $('[data-brands]');
    const catsWrap = $('[data-cats]');
    const otherWrap = $('[data-otherbrands]');
    if (!brandsWrap && !catsWrap) return;

    loadDB().then((d) => {
      if (brandsWrap) {
        brandsWrap.innerHTML = FEATURED.map((name) => {
          const b = d.brands.find((x) => x.name === name);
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
      }

      if (otherWrap) {
        otherWrap.innerHTML = d.brands
          .filter((b) => !b.featured && b.count >= 5)
          .map((b) => `<a href="catalog.html?brand=${encodeURIComponent(b.name)}">${esc(b.name)} · ${b.count}</a>`)
          .join('');
      }

      if (catsWrap) {
        catsWrap.innerHTML = d.categories.map((c) => `
          <a class="cat" href="catalog.html?cat=${encodeURIComponent(c.name)}">
            <span class="cat__top">
              <h3>${esc(c.name)}</h3>
              <span class="cat__n">${c.count}</span>
            </span>
            <p>${esc(c.note)}</p>
          </a>`).join('');
      }

      $$('[data-total]').forEach((el) => { el.textContent = d.total; });
      $$('[data-cats-count]').forEach((el) => { el.textContent = d.categories.length; });
      $$('[data-stock-count]').forEach((el) => {
        el.textContent = d.products.filter((p) => p.stock).length;
      });
    });
  }

  /* ── каталог ────────────────────────────────────────────── */
  const state = { q: '', cat: '', brand: '', stockOnly: false };

  function readURL() {
    const u = new URLSearchParams(location.search);
    state.q = u.get('q') || '';
    state.cat = u.get('cat') || '';
    state.brand = u.get('brand') || '';
    state.stockOnly = u.get('stock') === '1';
  }

  function writeURL() {
    const u = new URLSearchParams();
    if (state.q) u.set('q', state.q);
    if (state.cat) u.set('cat', state.cat);
    if (state.brand) u.set('brand', state.brand);
    if (state.stockOnly) u.set('stock', '1');
    const qs = u.toString();
    history.replaceState(null, '', qs ? '?' + qs : location.pathname);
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

  function initCatalog() {
    const list = $('[data-list]');
    if (!list) return;

    readURL();

    const input = $('.search input');
    const clearBtn = $('.search button');
    const catSel = $('[data-cat-select]');
    const chipsWrap = $('[data-brand-chips]');
    const stockBox = $('[data-stock-only]');
    const bar = $('.result-bar');

    loadDB().then((d) => {
      catSel.innerHTML = `<option value="">Все категории — ${d.total}</option>` +
        d.categories.map((c) => `<option value="${esc(c.name)}">${esc(c.name)} — ${c.count}</option>`).join('');

      const shown = d.brands.filter((b) => b.featured || b.count >= 5);
      chipsWrap.innerHTML = shown.map((b) => `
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

      const measure = () => {
        const h = $('.tools__in')?.offsetHeight || 152;
        document.documentElement.style.setProperty('--tools-h', h + 'px');
      };
      measure();
      window.addEventListener('resize', measure);

      paint();
      if (location.hash) {
        const target = document.getElementById(location.hash.slice(1));
        if (target) target.scrollIntoView({ block: 'center' });
      }
    });

    function paint() {
      writeURL();
      $$('.chip', chipsWrap).forEach((c) =>
        c.setAttribute('aria-pressed', String(c.dataset.brand === state.brand)));

      const items = filtered();
      $('[data-found]').textContent = items.length;
      $('[data-reset]').hidden = !(state.q || state.cat || state.brand || state.stockOnly);

      const h1 = $('[data-title]');
      if (h1) {
        h1.textContent = state.brand ? state.brand
          : state.cat ? state.cat
          : 'Каталог';
      }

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
            <h2>${esc(cat)}</h2>
            <span>${prods.length}</span>
          </div>
          <div class="rows">
            ${prods.map((p) => `
              <div class="row" id="${p.id}">
                ${packBox(p.pack)}
                <span class="row__name">${esc(p.name)}</span>
                <span class="row__brand${p.brand && FEATURED.includes(p.brand) ? ' row__brand--star' : ''}">${esc(p.brand || 'без бренда')}</span>
                <span class="row__stock${p.stock ? '' : ' row__stock--order'}">${p.stock ? 'на складе' : 'под заказ'}</span>
                <span class="row__act"><button class="add" type="button" data-id="${p.id}">В заявку</button></span>
              </div>`).join('')}
          </div>
        </section>`).join('');

      paintCart();
    }

    list.addEventListener('click', (e) => {
      const btn = e.target.closest('.add');
      if (btn) toggleItem(btn.dataset.id);
    });
  }

  /* ── заявка ─────────────────────────────────────────────── */
  function initOrder() {
    const modal = $('.modal');
    if (!modal) return;
    const picked = $('.picked');
    const form = $('.form');
    const msg = $('.form__msg');
    let lastFocus = null;

    const byId = (id) => DB.products.find((p) => p.id === id);

    function paintPicked() {
      const ids = cartIds();
      if (!ids.length) { closeModal(); return; }
      picked.innerHTML = ids.map((id) => {
        const p = byId(id);
        if (!p) return '';
        return `
          <div class="picked__row">
            <span>${esc(p.name)}</span>
            <span class="qty">
              <button type="button" data-dec="${id}" aria-label="Убрать короб">−</button>
              <input type="number" min="1" max="999" value="${cart[id]}" data-qty="${id}" aria-label="Коробов">
              <button type="button" data-inc="${id}" aria-label="Добавить короб">+</button>
            </span>
            <button class="picked__del" type="button" data-del="${id}" aria-label="Удалить позицию">×</button>
          </div>`;
      }).join('');
    }

    function openModal() {
      lastFocus = document.activeElement;
      paintPicked();
      msg.textContent = '';
      msg.className = 'form__msg';
      modal.setAttribute('data-open', '');
      document.body.style.overflow = 'hidden';
      $('#f-name').focus();
    }
    function closeModal() {
      modal.removeAttribute('data-open');
      document.body.style.overflow = '';
      lastFocus?.focus();
    }

    $('[data-open-order]')?.addEventListener('click', openModal);
    $('.modal__close').addEventListener('click', closeModal);
    modal.addEventListener('click', (e) => { if (e.target === modal) closeModal(); });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && modal.hasAttribute('data-open')) closeModal();
    });

    $('.tray__clear')?.addEventListener('click', () => {
      cart = {}; saveCart();
    });

    picked.addEventListener('click', (e) => {
      const t = e.target;
      const inc = t.dataset?.inc, dec = t.dataset?.dec, del = t.dataset?.del;
      if (inc) cart[inc] = Math.min(999, cart[inc] + 1);
      else if (dec) cart[dec] = Math.max(1, cart[dec] - 1);
      else if (del) delete cart[del];
      else return;
      saveCart();
      paintPicked();
    });
    picked.addEventListener('change', (e) => {
      const id = e.target.dataset?.qty;
      if (!id) return;
      cart[id] = Math.min(999, Math.max(1, parseInt(e.target.value, 10) || 1));
      saveCart();
      paintPicked();
    });

    function composeText(fields) {
      const lines = cartIds().map((id, i) => {
        const p = byId(id);
        return `${i + 1}. ${p.name} — ${cart[id]} ${p.pack ? 'кор.' : 'шт'}${p.pack ? ` (по ${p.pack} шт)` : ''}`;
      });
      return [
        'ЗАЯВКА С САЙТА',
        `Имя: ${fields.name}`,
        `Телефон: ${fields.phone}`,
        fields.company ? `Компания: ${fields.company}` : '',
        fields.comment ? `Комментарий: ${fields.comment}` : '',
        '',
        `Позиций: ${lines.length}`,
        ...lines,
      ].filter(Boolean).join('\n');
    }

    form.addEventListener('submit', async (e) => {
      e.preventDefault();
      const fields = {
        name: $('#f-name').value.trim(),
        phone: $('#f-phone').value.trim(),
        company: $('#f-company').value.trim(),
        comment: $('#f-comment').value.trim(),
      };
      if (!fields.name || !fields.phone) {
        msg.textContent = 'Заполните имя и телефон — без них мы не сможем перезвонить.';
        msg.className = 'form__msg form__msg--err';
        return;
      }
      const text = composeText(fields);
      const btn = $('button[type="submit"]', form);
      btn.disabled = true;

      if (CFG.orderEndpoint) {
        try {
          const res = await fetch(CFG.orderEndpoint, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ ...fields, text, items: cartIds().map((id) => ({
              name: byId(id).name, qty: cart[id], pack: byId(id).pack })) }),
          });
          if (!res.ok) throw new Error(res.status);
          msg.textContent = 'Заявка отправлена. Перезвоним в рабочее время и назовём цены.';
          msg.className = 'form__msg form__msg--ok';
          cart = {}; saveCart();
          form.reset();
          setTimeout(closeModal, 2200);
        } catch {
          msg.innerHTML = 'Не получилось отправить. Напишите нам напрямую — заявка уже скопирована в буфер обмена.';
          msg.className = 'form__msg form__msg--err';
          navigator.clipboard?.writeText(text);
        } finally {
          btn.disabled = false;
        }
        return;
      }

      // резервный путь: открываем готовое сообщение в мессенджере
      const url = CFG.whatsapp
        ? `https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent(text)}`
        : CFG.telegram
          ? `https://t.me/${CFG.telegram}?text=${encodeURIComponent(text)}`
          : '';
      if (url) {
        window.open(url, '_blank', 'noopener');
        msg.textContent = 'Заявка собрана и открыта в мессенджере — осталось нажать «Отправить».';
        msg.className = 'form__msg form__msg--ok';
      } else {
        await navigator.clipboard?.writeText(text);
        msg.textContent = 'Заявка скопирована в буфер обмена. Пришлите её нам любым удобным способом.';
        msg.className = 'form__msg form__msg--ok';
      }
      btn.disabled = false;
    });

    // модалку можно открыть, только когда данные уже есть
    loadDB().then(paintCart);
  }

  /* ── старт ──────────────────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', () => {
    fillConfig();
    initBurger();
    initFinder();
    initHome();
    initCatalog();
    initOrder();
    paintCart();
    const y = $('[data-year]');
    if (y) y.textContent = new Date().getFullYear();
  });
})();
