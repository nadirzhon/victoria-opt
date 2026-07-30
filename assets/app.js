/* ============================================================
   Виктория Групп — логика сайта.
   Каталог, поиск, заявка, движение. Без сборки и зависимостей.
   ============================================================ */
(() => {
  'use strict';

  const CFG = window.VG || {};
  const CART_KEY = 'vg_order_v1';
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
  let DB = window.VG_DATA;
  DB.products.forEach((p) => { p._s = norm([p.name, p.brand || '', p.cat].join(' ')); });
  const byId = (id) => DB.products.find((p) => p.id === id);
  const match = (p, tokens) => tokens.every((t) => p._s.includes(t));
  const tokenize = (q) => norm(q).split(' ').filter(Boolean);

  const packBox = (pack) => pack
    ? `<span class="pack"><b>${pack}</b><i>в коробе</i></span>`
    : `<span class="pack pack--none"><b>—</b><i>поштучно</i></span>`;

  /* ── контакты из config.js ──────────────────────────────── */
  function fillConfig() {
    $$('[data-vg]').forEach((el) => {
      const key = el.dataset.vg;
      const val = CFG[key];
      if (!val) return;
      if (el.tagName === 'A') {
        if (key === 'phone') el.href = 'tel:+' + CFG.phoneDigits;
        if (key === 'email') el.href = 'mailto:' + val;
        if (key === 'whatsapp') el.href = 'https://wa.me/' + val;
        if (key === 'telegram') el.href = 'https://t.me/' + val;
      }
      el.textContent = val;
    });
    $$('[data-vg-need]').forEach((el) => { if (!CFG[el.dataset.vgNeed]) el.remove(); });
  }

  function initBurger() {
    const btn = $('.burger'), nav = $('.top nav');
    if (!btn || !nav) return;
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
    localStorage.setItem(CART_KEY, JSON.stringify(cart));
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
      { transform: `translate(${dx * 0.45}px, ${dy * 0.45 - 70}px) scale(1.15) rotate(-14deg)`, opacity: 1, offset: 0.55 },
      { transform: `translate(${dx}px, ${dy}px) scale(.3) rotate(8deg)`, opacity: 0 },
    ], { duration: 720, easing: 'cubic-bezier(.5,.05,.35,1)' }).onfinish = () => chip.remove();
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
          ${packBox(p.pack)}
          <a class="hit__link hit__name" href="catalog.html?q=${q}#${p.id}">${esc(p.name)}</a>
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
      catsWrap.innerHTML = DB.categories.map((c) => `
        <a class="cat" href="catalog.html?cat=${encodeURIComponent(c.name)}">
          <span class="cat__top">
            <h3>${esc(c.name)}</h3>
            <span class="cat__n">${c.count}</span>
          </span>
          <p>${esc(c.note)}</p>
        </a>`).join('');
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
    $$('[data-stock-count]').forEach((el) => {
      el.textContent = DB.products.filter((p) => p.stock).length;
    });
  }

  /* ── наклон карточек под курсором ───────────────────────── */
  function initTilt(root) {
    if (CALM) return;
    $$('.brand', root).forEach((card) => {
      card.addEventListener('pointermove', (e) => {
        const r = card.getBoundingClientRect();
        const px = (e.clientX - r.left) / r.width;
        const py = (e.clientY - r.top) / r.height;
        card.style.transform =
          `rotateY(${(px - 0.5) * 9}deg) rotateX(${(0.5 - py) * 9}deg) translateZ(6px)`;
        card.style.setProperty('--mx', px * 100 + '%');
        card.style.setProperty('--my', py * 100 + '%');
      });
      card.addEventListener('pointerleave', () => { card.style.transform = ''; });
    });
  }

  /* ── появление при прокрутке ────────────────────────────── */
  function initReveal() {
    $$('[data-reveal-kids]').forEach((wrap) => {
      Array.from(wrap.children).forEach((kid, i) => {
        kid.setAttribute('data-reveal', '');
        kid.style.setProperty('--d', Math.min(i, 8) * 70 + 'ms');
      });
    });
    $$('.band__head, .finder, .hero__facts').forEach((el) => el.setAttribute('data-reveal', ''));

    if (CALM || !('IntersectionObserver' in window)) {
      $$('[data-reveal]').forEach((el) => el.classList.add('is-in'));
      return;
    }
    const io = new IntersectionObserver((entries) => {
      entries.forEach((en) => {
        if (en.isIntersecting) { en.target.classList.add('is-in'); io.unobserve(en.target); }
      });
    }, { rootMargin: '0px 0px -8% 0px', threshold: 0.06 });
    $$('[data-reveal]').forEach((el) => io.observe(el));
  }

  /* ── цифры считаются вверх ──────────────────────────────── */
  function initCount() {
    const nums = $$('[data-count]');
    if (!nums.length) return;
    if (CALM || !('IntersectionObserver' in window)) return;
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
    }, { threshold: 0.6 });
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

    // после экрана «отправлено» разметка тела перерисовывается,
    // поэтому узлы ищем каждый раз заново, а не запоминаем
    const picked = () => $('.picked', modal);
    const sumBox = () => $('.order-sum', modal);
    const form = () => $('.form', modal);
    const sumHTML = () => {
      const t = totals();
      return `
        <span><b>${t.positions}</b>${plural(t.positions, 'позиция', 'позиции', 'позиций')}</span>
        <span><b>${t.boxes}</b>${plural(t.boxes, 'короб', 'короба', 'коробов')}</span>
        <span><b>${t.units}</b>${plural(t.units, 'штука', 'штуки', 'штук')} всего</span>`;
    };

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
        form().hidden = true;
        return;
      }
      form().hidden = false;
      picked().innerHTML = ids.map((id, i) => {
        const p = byId(id);
        const units = cart[id] * (p.pack || 1);
        return `
          <div class="picked__row" style="--d:${Math.min(i, 10) * 45}ms">
            <span>${esc(p.name)}</span>
            <span class="qty">
              <button type="button" data-dec="${id}" aria-label="Убрать короб">−</button>
              <input type="number" min="1" max="999" value="${cart[id]}" data-qty="${id}" aria-label="Коробов">
              <button type="button" data-inc="${id}" aria-label="Добавить короб">+</button>
            </span>
            <span class="picked__units">${p.pack ? `× ${p.pack} = ${units} шт` : `${units} шт`}</span>
            <button class="picked__del" type="button" data-del="${id}" aria-label="Удалить позицию">×</button>
          </div>`;
      }).join('');

      sumBox().innerHTML = sumHTML();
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
          u.textContent = p.pack ? `× ${p.pack} = ${units} шт` : `${units} шт`;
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
        return `${i + 1}. ${p.name} — ${cart[id]} ${p.pack ? `кор. × ${p.pack} = ${units} шт` : 'шт'}`;
      });
      return [
        'ЗАЯВКА С САЙТА',
        `Имя: ${f.name}`,
        `Телефон: ${f.phone}`,
        f.company ? `Компания: ${f.company}` : '',
        f.comment ? `Комментарий: ${f.comment}` : '',
        '',
        `Итого: ${t.positions} поз. · ${t.boxes} кор. · ${t.units} шт`,
        ...lines,
      ].filter(Boolean).join('\n');
    }

    function showDone(text) {
      body.innerHTML = `
        <div class="done">
          <svg viewBox="0 0 100 100" fill="none" stroke="#1F7A3D" stroke-width="5" stroke-linecap="round">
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
        m.textContent = 'Заполните имя и телефон — без них мы не сможем перезвонить.';
        m.className = 'form__msg form__msg--err';
        return;
      }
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
          showDone('Заявка отправлена. Перезвоним в рабочее время и назовём цену на весь список.');
          setTimeout(closeModal, 2600);
        } catch {
          m.textContent = 'Не получилось отправить. Заявка скопирована в буфер обмена — пришлите её нам напрямую.';
          m.className = 'form__msg form__msg--err';
          try { navigator.clipboard.writeText(text); } catch {}
          btn.disabled = false;
        }
        return;
      }

      const url = CFG.whatsapp
        ? `https://wa.me/${CFG.whatsapp}?text=${encodeURIComponent(text)}`
        : CFG.telegram
          ? `https://t.me/${CFG.telegram}?text=${encodeURIComponent(text)}`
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

  /* ── короб в герое следит за курсором ───────────────────── */
  function initCrate() {
    const crate = $('.crate');
    const tilt = $('.crate__tilt');
    if (!crate || !tilt || CALM) return;
    const area = $('.hero') || crate;
    area.addEventListener('pointermove', (e) => {
      const r = area.getBoundingClientRect();
      tilt.style.setProperty('--ty', ((e.clientX - r.left) / r.width - 0.5) * 22 + 'deg');
      tilt.style.setProperty('--tx', (0.5 - (e.clientY - r.top) / r.height) * 16 + 'deg');
    });
    area.addEventListener('pointerleave', () => {
      tilt.style.setProperty('--ty', '0deg');
      tilt.style.setProperty('--tx', '0deg');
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
    initCrate();
    initReveal();
    initCount();
    paintCart();
    const y = $('[data-year]');
    if (y) y.textContent = new Date().getFullYear();
  });
})();
