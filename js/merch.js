/**
 * ============================================================================
 * js/merch.js — OFFICIAL MERCH STOREFRONT MODULE
 * Renders MERCH_CATALOG, handles category filtering, size selection,
 * and initiates Stripe Checkout sessions when Printful variants are linked.
 * ============================================================================
 */
import { MERCH_CATALOG, CHECKOUT_API_URL } from "./config.js";
import { showToast } from "./ui.js";

const selectedSizes = new Map();
let activeCategory = "all";

function formatPrice(cents) {
  return `$${(cents / 100).toFixed(2)}`;
}

function updateFilterPills() {
  document.querySelectorAll("[data-merch-filter]").forEach((btn) => {
    const isSelected = btn.getAttribute("data-merch-filter") === activeCategory;
    btn.classList.toggle("bg-fuchsia-500/25", isSelected);
    btn.classList.toggle("text-white", isSelected);
    btn.classList.toggle("border-fuchsia-400/50", isSelected);
    btn.classList.toggle("shadow-neon-purple", isSelected);
    btn.classList.toggle("bg-white/[0.03]", !isSelected);
    btn.classList.toggle("text-zinc-400", !isSelected);
    btn.classList.toggle("border-white/10", !isSelected);
  });
}

function renderMerchGrid() {
  const grid = document.getElementById("merchGrid");
  if (!grid) return;

  const items =
    activeCategory === "all"
      ? MERCH_CATALOG
      : MERCH_CATALOG.filter((item) => item.category === activeCategory);

  if (!items.length) {
    grid.innerHTML = `
      <div class="col-span-full rounded-3xl bg-white/[0.02] border border-white/10 py-12 px-6 text-center">
        <span class="text-2xl text-fuchsia-400/80">✦</span>
        <p class="mt-2 text-sm font-medium text-zinc-200">No items in this category yet</p>
        <p class="mt-1 text-xs text-zinc-500">Check back soon for new drops.</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = items
    .map((item) => {
      const activeSize = selectedSizes.get(item.id) || item.variants?.[0]?.size;
      const sizeButtons = (item.variants || [])
        .map((v) => {
          const isSelected = v.size === activeSize;
          return `
            <button
              type="button"
              data-item-id="${item.id}"
              data-merch-size="${v.size}"
              class="px-2.5 py-1 rounded-lg text-xs font-mono border transition-all cursor-pointer ${
                isSelected
                  ? "bg-fuchsia-500/25 border-fuchsia-400/60 text-white shadow-neon-purple"
                  : "bg-white/[0.04] border-white/10 text-zinc-400 hover:text-white hover:border-white/25"
              }"
            >
              ${v.size}
            </button>
          `;
        })
        .join("");

      return `
        <article class="group relative overflow-hidden rounded-3xl bg-white/[0.03] backdrop-blur-xl border border-white/10 hover:border-fuchsia-400/40 transition-all flex flex-col justify-between p-5 space-y-4">
          <div class="space-y-3.5">
            <div class="relative aspect-square rounded-2xl overflow-hidden bg-zinc-950/90 border border-white/10">
              <img
                src="${item.image}"
                alt="${item.name}"
                class="w-full h-full object-cover group-hover:scale-[1.03] transition-transform duration-500"
              />
              ${
                item.tag
                  ? `<span class="absolute top-3 left-3 px-2.5 py-0.5 rounded-md text-[10px] font-mono uppercase tracking-wider bg-pink-500/25 text-pink-200 border border-pink-400/40 backdrop-blur-md">${item.tag}</span>`
                  : ""
              }
            </div>

            <div class="flex items-start justify-between gap-3">
              <div>
                <h2 class="text-base font-bold text-white group-hover:text-fuchsia-200 transition-colors">
                  ${item.name}
                </h2>
                <p class="mt-1 text-xs text-zinc-400 leading-relaxed">
                  ${item.description}
                </p>
              </div>
              <span class="px-2.5 py-1 rounded-xl font-mono text-xs font-semibold text-fuchsia-200 bg-fuchsia-500/15 border border-fuchsia-400/30 shrink-0">
                ${formatPrice(item.priceCents)}
              </span>
            </div>
          </div>

          <div class="space-y-3 pt-3 border-t border-white/10">
            <div class="flex items-center justify-between gap-2">
              <span class="font-mono text-[10px] uppercase tracking-wider text-zinc-500">Size</span>
              <div class="flex items-center gap-1.5 flex-wrap justify-end">${sizeButtons}</div>
            </div>

            <button
              type="button"
              data-merch-buy="${item.id}"
              class="w-full py-3 rounded-2xl text-xs font-semibold text-white bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-600 hover:from-purple-500 hover:via-fuchsia-500 hover:to-pink-500 shadow-neon-pink active:scale-[0.99] transition-all cursor-pointer"
            >
              Buy Now · ${formatPrice(item.priceCents)} ✦
            </button>
          </div>
        </article>
      `;
    })
    .join("");
}

export function initMerch() {
  const grid = document.getElementById("merchGrid");
  if (!grid) return;

  MERCH_CATALOG.forEach((item) => {
    if (item.variants?.length) {
      selectedSizes.set(item.id, item.variants[0].size);
    }
  });

  updateFilterPills();
  renderMerchGrid();

  document.querySelectorAll("[data-merch-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCategory = btn.getAttribute("data-merch-filter") || "all";
      updateFilterPills();
      renderMerchGrid();
    });
  });

  grid.addEventListener("click", async (e) => {
    const sizeBtn = e.target.closest("[data-merch-size]");
    if (sizeBtn) {
      const itemId = sizeBtn.getAttribute("data-item-id");
      const size = sizeBtn.getAttribute("data-merch-size");
      selectedSizes.set(itemId, size);
      renderMerchGrid();
      return;
    }

    const buyBtn = e.target.closest("[data-merch-buy]");
    if (buyBtn) {
      const itemId = buyBtn.getAttribute("data-merch-buy");
      const item = MERCH_CATALOG.find((m) => m.id === itemId);
      if (!item) return;

      const chosenSize = selectedSizes.get(item.id) || item.variants?.[0]?.size;
      const variant = item.variants?.find((v) => v.size === chosenSize) || item.variants?.[0];

      if (!variant?.syncVariantId) {
        showToast(`Preview mode: ${item.name} (${chosenSize}) selected!`);
        return;
      }

      const originalText = buyBtn.textContent;
      buyBtn.disabled = true;
      buyBtn.textContent = "Opening Checkout...";

      try {
        const res = await fetch(CHECKOUT_API_URL, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            name: item.name,
            size: variant.size,
            priceCents: item.priceCents,
            image: item.image,
            syncVariantId: variant.syncVariantId,
          }),
        });

        const data = await res.json();
        if (!res.ok || !data.url) {
          throw new Error(data.error || "Unable to start checkout.");
        }

        window.location.href = data.url;
      } catch (err) {
        showToast(err.message || "Checkout error. Try again.");
        buyBtn.disabled = false;
        buyBtn.textContent = originalText;
      }
    }
  });
}