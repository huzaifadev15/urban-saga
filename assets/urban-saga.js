/* ============================================================
   Urban Saga Theme — Main JavaScript
   ============================================================ */

(function () {
  'use strict';

  /* ── Utilities ───────────────────────────────────────────── */
  const $ = (sel, ctx = document) => ctx.querySelector(sel);
  const $$ = (sel, ctx = document) => [...ctx.querySelectorAll(sel)];
  const on = (el, ev, fn, opts) => el && el.addEventListener(ev, fn, opts);

  function formatMoney(cents) {
    const amount = (cents / 100).toFixed(2);
    return `$${amount}`;
  }

  function debounce(fn, ms = 300) {
    let t;
    return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
  }

  /* ── Sticky Header ───────────────────────────────────────── */
  function initStickyHeader() {
    const header = $('.site-header');
    if (!header) return;
    const onScroll = () => header.classList.toggle('is-scrolled', window.scrollY > 50);
    on(window, 'scroll', onScroll, { passive: true });
  }

  /* ── Mobile Nav ──────────────────────────────────────────── */
  function initMobileNav() {
    const toggle = $('.header__menu-toggle');
    const nav = $('.mobile-nav');
    const overlay = $('#site-overlay');
    const closeBtn = $('.mobile-nav__close');
    if (!toggle || !nav) return;

    function open() {
      nav.classList.add('is-open');
      overlay && overlay.classList.add('is-active');
      toggle.setAttribute('aria-expanded', 'true');
      document.body.style.overflow = 'hidden';
    }
    function close() {
      nav.classList.remove('is-open');
      overlay && overlay.classList.remove('is-active');
      toggle.setAttribute('aria-expanded', 'false');
      document.body.style.overflow = '';
    }

    on(toggle, 'click', () => nav.classList.contains('is-open') ? close() : open());
    on(closeBtn, 'click', close);
    on(overlay, 'click', close);
    on(document, 'keydown', e => e.key === 'Escape' && close());
  }

  /* ── Cart Drawer ─────────────────────────────────────────── */
  function initCartDrawer() {
    const drawer = $('#cart-drawer');
    const overlay = $('#site-overlay');
    if (!drawer) return;

    function openDrawer() {
      drawer.classList.add('is-open');
      overlay && overlay.classList.add('is-active');
      document.body.style.overflow = 'hidden';
      drawer.querySelector('[tabindex="-1"], button')?.focus();
    }
    function closeDrawer() {
      drawer.classList.remove('is-open');
      if (!$('.mobile-nav.is-open')) {
        overlay && overlay.classList.remove('is-active');
        document.body.style.overflow = '';
      }
    }

    $$('[data-cart-open]').forEach(btn => on(btn, 'click', openDrawer));
    $$('[data-cart-close]').forEach(btn => on(btn, 'click', closeDrawer));
    on(overlay, 'click', closeDrawer);
    on(document, 'keydown', e => e.key === 'Escape' && closeDrawer());

    window.CartDrawer = { open: openDrawer, close: closeDrawer };
  }

  /* ── Cart Operations ─────────────────────────────────────── */
  async function fetchCart() {
    const r = await fetch('/cart.js');
    return r.json();
  }

  async function addToCart(variantId, qty = 1) {
    const r = await fetch('/cart/add.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: variantId, quantity: qty })
    });
    if (!r.ok) throw new Error('Could not add item');
    return r.json();
  }

  async function updateCartItem(key, qty) {
    const r = await fetch('/cart/change.js', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ id: key, quantity: qty })
    });
    return r.json();
  }

  function updateCartBadge(count) {
    $$('[data-cart-count]').forEach(el => {
      el.textContent = count;
      el.setAttribute('data-count', count);
    });
  }

  function renderCartItem(item) {
    return `
      <div class="cart-item" data-key="${item.key}">
        <div class="cart-item__image">
          ${item.image ? `<img src="${item.image}" alt="${item.title}" loading="lazy" width="80" height="107">` : ''}
        </div>
        <div class="cart-item__details">
          <div class="cart-item__title">${item.product_title}</div>
          ${item.variant_title && item.variant_title !== 'Default Title'
            ? `<div class="cart-item__variant">${item.variant_title}</div>` : ''}
          <div class="cart-item__qty" style="margin-top:.5rem">
            <button class="cart-qty-btn" data-action="decrease" data-key="${item.key}" aria-label="Decrease quantity">−</button>
            <span style="padding:0 .5rem;font-size:.875rem">${item.quantity}</span>
            <button class="cart-qty-btn" data-action="increase" data-key="${item.key}" aria-label="Increase quantity">+</button>
            <button class="cart-qty-btn" data-action="remove" data-key="${item.key}" aria-label="Remove item" style="margin-left:.5rem;font-size:.7rem;color:var(--color-text-muted)">Remove</button>
          </div>
        </div>
        <div class="cart-item__price">${formatMoney(item.final_line_price)}</div>
      </div>`;
  }

  async function refreshCartDrawer() {
    const drawer = $('#cart-drawer');
    if (!drawer) return;
    const cart = await fetchCart();
    updateCartBadge(cart.item_count);

    const body = drawer.querySelector('.cart-drawer__body');
    const subtotalEl = drawer.querySelector('.cart-subtotal__amount');
    const shippingFill = drawer.querySelector('.shipping-progress__fill');
    const shippingText = drawer.querySelector('.shipping-progress__text');

    if (subtotalEl) subtotalEl.textContent = formatMoney(cart.total_price);

    if (shippingFill && shippingText) {
      const FREE_THRESHOLD = 10000; // $100 in cents
      const pct = Math.min((cart.total_price / FREE_THRESHOLD) * 100, 100);
      shippingFill.style.width = pct + '%';
      if (cart.total_price >= FREE_THRESHOLD) {
        shippingText.textContent = 'You\'ve unlocked free shipping!';
      } else {
        const remaining = formatMoney(FREE_THRESHOLD - cart.total_price);
        shippingText.innerHTML = `Add <strong>${remaining}</strong> more for free shipping`;
      }
    }

    if (!body) return;
    if (cart.item_count === 0) {
      body.innerHTML = `
        <div class="cart-drawer__empty">
          <svg viewBox="0 0 24 24"><path d="M6 2L3 6v14a2 2 0 002 2h14a2 2 0 002-2V6l-3-4z"/><line x1="3" y1="6" x2="21" y2="6"/><path d="M16 10a4 4 0 01-8 0"/></svg>
          <p>Your cart is empty</p>
          <a href="/collections/all" class="btn btn--dark btn--sm">Start Shopping</a>
        </div>`;
    } else {
      body.innerHTML = cart.items.map(renderCartItem).join('');
      body.querySelectorAll('.cart-qty-btn').forEach(btn => {
        on(btn, 'click', async () => {
          const key = btn.dataset.key;
          const action = btn.dataset.action;
          const item = cart.items.find(i => i.key === key);
          if (!item) return;
          let newQty = item.quantity;
          if (action === 'increase') newQty++;
          else if (action === 'decrease') newQty = Math.max(0, newQty - 1);
          else if (action === 'remove') newQty = 0;
          await updateCartItem(key, newQty);
          await refreshCartDrawer();
        });
      });
    }
  }

  /* ── Add to Cart Form ────────────────────────────────────── */
  function initProductForm() {
    const form = $('[data-product-form]');
    if (!form) return;

    on(form, 'submit', async e => {
      e.preventDefault();
      const btn = form.querySelector('[data-atc-btn]');
      const variantInput = form.querySelector('[name="id"]');
      if (!variantInput) return;
      const variantId = variantInput.value;
      const qty = parseInt(form.querySelector('[name="quantity"]')?.value || 1);

      if (btn) {
        btn.disabled = true;
        btn.textContent = 'Adding…';
      }
      try {
        await addToCart(variantId, qty);
        await refreshCartDrawer();
        window.CartDrawer?.open();
        if (btn) { btn.textContent = 'Added!'; setTimeout(() => { btn.disabled = false; btn.textContent = 'Add to Cart'; }, 1800); }
      } catch {
        if (btn) { btn.disabled = false; btn.textContent = 'Add to Cart'; }
      }
    });
  }

  /* ── Variant Selector ────────────────────────────────────── */
  function initVariantSelector() {
    const form = $('[data-product-form]');
    if (!form) return;

    const variantData = JSON.parse($('[data-variant-json]')?.textContent || '[]');
    const variantInput = form.querySelector('[name="id"]');
    const priceEl = form.querySelector('[data-product-price]');
    const comparePriceEl = form.querySelector('[data-compare-price]');
    const atcBtn = form.querySelector('[data-atc-btn]');

    function getSelectedOptions() {
      return $$('[data-option-btn].is-selected', form).map(b => b.dataset.value);
    }

    function findVariant(opts) {
      return variantData.find(v => v.options.every((o, i) => o === opts[i]));
    }

    function updateGallery(variant) {
      if (!variant?.featured_image) return;
      const mainImg = $('.product-gallery__main img');
      if (mainImg) {
        mainImg.src = variant.featured_image.src.replace(/(\.\w+)$/, '_800x$1');
        mainImg.srcset = '';
      }
    }

    function updateSticky(variant) {
      const stickyPrice = $('.sticky-atc__price');
      if (stickyPrice && variant) stickyPrice.textContent = formatMoney(variant.price);
    }

    $$('[data-option-btn]', form).forEach(btn => {
      on(btn, 'click', () => {
        const group = btn.dataset.option;
        $$(`[data-option-btn][data-option="${group}"]`, form).forEach(b => b.classList.remove('is-selected'));
        btn.classList.add('is-selected');

        const selected = getSelectedOptions();
        const variant = findVariant(selected);

        if (variantInput && variant) variantInput.value = variant.id;

        if (priceEl && variant) priceEl.textContent = formatMoney(variant.price);
        if (comparePriceEl && variant) {
          comparePriceEl.textContent = variant.compare_at_price > variant.price ? formatMoney(variant.compare_at_price) : '';
          comparePriceEl.style.display = variant.compare_at_price > variant.price ? '' : 'none';
        }

        if (atcBtn && variant) {
          atcBtn.disabled = !variant.available;
          atcBtn.textContent = variant.available ? 'Add to Cart' : 'Sold Out';
        }

        updateGallery(variant);
        updateSticky(variant);
      });
    });
  }

  /* ── Product Gallery ─────────────────────────────────────── */
  function initProductGallery() {
    const gallery = $('.product-gallery');
    if (!gallery) return;
    const mainImg = gallery.querySelector('.product-gallery__main img');
    const thumbs = $$('.product-gallery__thumb', gallery);

    thumbs.forEach(thumb => {
      on(thumb, 'click', () => {
        const src = thumb.dataset.src;
        const srcset = thumb.dataset.srcset || '';
        if (mainImg && src) {
          mainImg.src = src;
          if (srcset) mainImg.srcset = srcset;
        }
        thumbs.forEach(t => t.classList.remove('is-active'));
        thumb.classList.add('is-active');
      });
    });
  }

  /* ── Product Tabs ────────────────────────────────────────── */
  function initProductTabs() {
    const tabNavs = $$('[data-tab-btn]');
    const tabPanels = $$('[data-tab-panel]');
    if (!tabNavs.length) return;

    tabNavs.forEach(btn => {
      on(btn, 'click', () => {
        const target = btn.dataset.tabBtn;
        tabNavs.forEach(b => { b.classList.remove('is-active'); b.setAttribute('aria-selected', 'false'); });
        tabPanels.forEach(p => { p.classList.remove('is-active'); p.hidden = true; });
        btn.classList.add('is-active');
        btn.setAttribute('aria-selected', 'true');
        const panel = $(`[data-tab-panel="${target}"]`);
        if (panel) { panel.classList.add('is-active'); panel.hidden = false; }
      });
    });
  }

  /* ── Sticky ATC (mobile) ─────────────────────────────────── */
  function initStickyAtc() {
    const sticky = $('.sticky-atc');
    const form = $('[data-product-form]');
    if (!sticky || !form) return;
    const atcBtn = form.querySelector('[data-atc-btn]');
    if (!atcBtn) return;

    const observer = new IntersectionObserver(([entry]) => {
      sticky.classList.toggle('is-visible', !entry.isIntersecting);
    }, { threshold: 0 });
    observer.observe(atcBtn);

    const stickyBtn = sticky.querySelector('[data-sticky-atc]');
    on(stickyBtn, 'click', () => atcBtn.click());
  }

  /* ── Search Modal ────────────────────────────────────────── */
  function initSearch() {
    const modal = $('#search-modal');
    const openBtns = $$('[data-search-open]');
    const closeBtn = modal?.querySelector('[data-search-close]');
    const input = modal?.querySelector('.search-modal__input');
    const results = modal?.querySelector('.search-modal__results');
    if (!modal) return;

    function open() {
      modal.classList.add('is-open');
      document.body.style.overflow = 'hidden';
      setTimeout(() => input?.focus(), 50);
    }
    function close() {
      modal.classList.remove('is-open');
      document.body.style.overflow = '';
    }

    openBtns.forEach(btn => on(btn, 'click', open));
    on(closeBtn, 'click', close);
    on(document, 'keydown', e => {
      if (e.key === 'Escape') close();
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') { e.preventDefault(); open(); }
    });
    on(modal, 'click', e => { if (e.target === modal) close(); });

    const doSearch = debounce(async (q) => {
      if (!results) return;
      if (q.length < 2) { results.innerHTML = ''; return; }
      results.innerHTML = '<div style="padding:1rem;text-align:center"><div class="loading-spinner" style="margin:auto"></div></div>';
      try {
        const r = await fetch(`/search/suggest.json?q=${encodeURIComponent(q)}&resources[type]=product&resources[limit]=6&resources[options][unavailable_products]=last`);
        const data = await r.json();
        const products = data?.resources?.results?.products || [];
        if (!products.length) {
          results.innerHTML = '<p style="padding:1.25rem;text-align:center;color:var(--color-text-muted)">No results found</p>';
          return;
        }
        results.innerHTML = products.map(p => `
          <a class="search-result-item" href="${p.url}">
            <div class="search-result-item__image">
              ${p.image ? `<img src="${p.image}" alt="${p.title}" loading="lazy" width="52" height="52">` : ''}
            </div>
            <div>
              <div class="search-result-item__title">${p.title}</div>
              <div class="search-result-item__price">${p.price ? formatMoney(p.price) : ''}</div>
            </div>
          </a>`).join('');
      } catch { results.innerHTML = ''; }
    }, 350);

    on(input, 'input', e => doSearch(e.target.value));
  }

  /* ── Hero Slider ─────────────────────────────────────────── */
  function initHeroSlider() {
    const hero = $('.hero[data-slider]');
    if (!hero) return;
    const slides = $$('.hero__slide', hero);
    const dots = $$('.hero__dot', hero);
    const prevBtn = hero.querySelector('.hero__arrow--prev');
    const nextBtn = hero.querySelector('.hero__arrow--next');
    if (slides.length < 2) return;

    let current = 0;
    let timer;
    const AUTO_PLAY = parseInt(hero.dataset.autoplay || 5000);

    function goTo(idx) {
      slides[current].classList.remove('is-active');
      dots[current]?.classList.remove('is-active');
      current = (idx + slides.length) % slides.length;
      slides[current].classList.add('is-active');
      dots[current]?.classList.add('is-active');
    }

    function startAuto() {
      clearInterval(timer);
      timer = setInterval(() => goTo(current + 1), AUTO_PLAY);
    }

    on(prevBtn, 'click', () => { goTo(current - 1); startAuto(); });
    on(nextBtn, 'click', () => { goTo(current + 1); startAuto(); });
    dots.forEach((dot, i) => on(dot, 'click', () => { goTo(i); startAuto(); }));

    let touchStartX = 0;
    on(hero, 'touchstart', e => { touchStartX = e.changedTouches[0].clientX; }, { passive: true });
    on(hero, 'touchend', e => {
      const dx = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) > 40) { goTo(dx < 0 ? current + 1 : current - 1); startAuto(); }
    }, { passive: true });

    goTo(0);
    startAuto();
  }

  /* ── Wishlist (local) ────────────────────────────────────── */
  function initWishlist() {
    const STORAGE_KEY = 'urban-saga-wishlist';
    const list = JSON.parse(localStorage.getItem(STORAGE_KEY) || '[]');

    function toggle(id) {
      const idx = list.indexOf(id);
      idx === -1 ? list.push(id) : list.splice(idx, 1);
      localStorage.setItem(STORAGE_KEY, JSON.stringify(list));
      updateButtons();
    }

    function updateButtons() {
      $$('[data-wishlist-btn]').forEach(btn => {
        const id = btn.dataset.wishlistBtn;
        btn.classList.toggle('is-wishlisted', list.includes(id));
        btn.setAttribute('aria-label', list.includes(id) ? 'Remove from wishlist' : 'Add to wishlist');
      });
    }

    $$('[data-wishlist-btn]').forEach(btn => {
      on(btn, 'click', e => { e.preventDefault(); toggle(btn.dataset.wishlistBtn); });
    });
    updateButtons();
  }

  /* ── Quantity Selector ───────────────────────────────────── */
  function initQtySelectors() {
    $$('.qty-selector').forEach(selector => {
      const input = selector.querySelector('.qty-selector__input');
      const dec = selector.querySelector('[data-qty-dec]');
      const inc = selector.querySelector('[data-qty-inc]');
      if (!input) return;

      on(dec, 'click', () => { const v = parseInt(input.value) - 1; if (v >= 1) input.value = v; });
      on(inc, 'click', () => { input.value = parseInt(input.value) + 1; });
    });
  }

  /* ── Newsletter Form ─────────────────────────────────────── */
  function initNewsletter() {
    $$('[data-newsletter-form]').forEach(form => {
      on(form, 'submit', async e => {
        e.preventDefault();
        const email = form.querySelector('[type="email"]')?.value;
        const btn = form.querySelector('button[type="submit"]');
        const msg = form.querySelector('[data-newsletter-msg]');
        if (!email) return;
        if (btn) { btn.disabled = true; btn.textContent = 'Subscribing…'; }
        try {
          const r = await fetch('/contact', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ form_type: 'customer', utf8: '✓', 'contact[email]': email, 'contact[tags]': 'newsletter' })
          });
          if (msg) { msg.textContent = 'Thank you for subscribing!'; msg.className = 'notice notice--success'; msg.style.display = 'flex'; }
          form.reset();
        } catch {
          if (msg) { msg.textContent = 'Something went wrong. Please try again.'; msg.className = 'notice notice--error'; msg.style.display = 'flex'; }
        } finally {
          if (btn) { btn.disabled = false; btn.textContent = 'Subscribe'; }
        }
      });
    });
  }

  /* ── Lazy Images ─────────────────────────────────────────── */
  function initLazyImages() {
    if (!('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver((entries) => {
      entries.forEach(entry => {
        if (!entry.isIntersecting) return;
        const img = entry.target;
        if (img.dataset.src) img.src = img.dataset.src;
        if (img.dataset.srcset) img.srcset = img.dataset.srcset;
        img.removeAttribute('data-src');
        img.removeAttribute('data-srcset');
        observer.unobserve(img);
      });
    }, { rootMargin: '200px' });

    $$('img[data-src]').forEach(img => observer.observe(img));
  }

  /* ── Filter Drawer (mobile) ──────────────────────────────── */
  function initFilterDrawer() {
    const filterBtn = $('[data-filter-toggle]');
    const sidebar = $('.filters-sidebar');
    if (!filterBtn || !sidebar) return;
    on(filterBtn, 'click', () => sidebar.classList.toggle('is-open'));
  }

  /* ── Announcement Bar Close ──────────────────────────────── */
  function initAnnouncementBar() {
    const bar = $('.announcement-bar');
    const closeBtn = bar?.querySelector('[data-announcement-close]');
    if (!bar || !closeBtn) return;
    on(closeBtn, 'click', () => {
      bar.style.maxHeight = bar.offsetHeight + 'px';
      requestAnimationFrame(() => {
        bar.style.transition = 'max-height .3s ease, opacity .3s ease';
        bar.style.maxHeight = '0';
        bar.style.opacity = '0';
        bar.style.overflow = 'hidden';
      });
    });
  }

  /* ── Init ────────────────────────────────────────────────── */
  document.addEventListener('DOMContentLoaded', () => {
    initStickyHeader();
    initMobileNav();
    initCartDrawer();
    initProductForm();
    initVariantSelector();
    initProductGallery();
    initProductTabs();
    initStickyAtc();
    initSearch();
    initHeroSlider();
    initWishlist();
    initQtySelectors();
    initNewsletter();
    initLazyImages();
    initFilterDrawer();
    initAnnouncementBar();
    refreshCartDrawer();
  });

})();
