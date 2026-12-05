// js/merch.js
// Auto-populates [data-merch-slot] cards on raveyns.com from /api/merch
// Keeps existing '???' + caution tape 'Coming Soon' state for any unfilled slots.

(async function initMerchSync() {
  const slots = Array.from(document.querySelectorAll('[data-merch-slot]'));
  if (!slots.length) return;

  try {
    const res = await fetch('/api/merch');
    if (!res.ok) return;

    const data = await res.json();
    const products = Array.isArray(data.products) ? data.products : [];
    if (!products.length) return;

    slots.forEach((slot, index) => {
      const product = products[index];
      // Leave slot in mystery '???' / Coming Soon state if no product exists for this index
      if (!product || !product.image) return;

      slot.classList.remove('is-locked', 'coming-soon');
      slot.dataset.merchLive = 'true';

      // Update or inject product image
      let img = slot.querySelector('[data-merch-image], img');
      if (!img) {
        img = document.createElement('img');
        slot.prepend(img);
      }
      img.src = product.image;
      img.alt = product.title || 'raveyn merch';
      img.loading = 'lazy';
      img.classList.remove('hidden', 'opacity-0');

      // Update product title (replaces '???')
      const titleEl = slot.querySelector('[data-merch-title]');
      if (titleEl) {
        titleEl.textContent = product.title;
      }

      // Update price if element exists
      const priceEl = slot.querySelector('[data-merch-price]');
      if (priceEl && product.price) {
        priceEl.textContent = product.price;
      }

      // Hide caution tape / Coming Soon overlays & timers for live items
      slot.querySelectorAll('[data-merch-overlay], [data-merch-timer], .caution-tape').forEach((el) => {
        el.style.display = 'none';
      });

      // Wire link to Fourthwall product page
      const linkEl = slot.tagName === 'A' ? slot : slot.querySelector('[data-merch-link], a');
      if (linkEl && product.url) {
        linkEl.href = product.url;
        linkEl.target = '_blank';
        linkEl.rel = 'noopener noreferrer';
      }
    });
  } catch (err) {
    // Fail silently so mystery '???' placeholders remain intact
    console.warn('[merch-sync] Using fallback Coming Soon state:', err);
  }
})();
