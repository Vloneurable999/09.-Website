/**
 * ============================================================================
 * js/merch.js — OFFICIAL MERCH STOREFRONT MODULE
 * Syncs live Fourthwall product images, prices & sizes via /api/fourthwall,
 * and opens a Stripe Checkout page directly on click (never redirects to Fourthwall).
 * ============================================================================
 */
import {
  MERCH_CATALOG,
  FOURTHWALL_API_URL,
  CHECKOUT_API_URL,
} from "./config.js";
import { showToast } from "./ui.js";

const selectedVariants = new Map();
let activeCategory = "all";
let liveCatalog = [...MERCH_CATALOG];
let isLoadingCatalog = false;

function formatPrice(cents) {
  if (typeof cents !== "number" || Number.isNaN(cents) || cents <= 0) return "$0.00";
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

  if (isLoadingCatalog && !liveCatalog.length) {
    grid.innerHTML = Array.from({ length: 6 })
      .map(
        () => `
        <div class="rounded-2xl sm:rounded-3xl bg-white/[0.03] border border-white/10 p-3 sm:p-4 space-y-3 animate-pulse">
          <div class="aspect-square rounded-xl sm:rounded-2xl bg-zinc-900/90"></div>
          <div class="h-4 w-2/3 rounded bg-white/10"></div>
          <div class="h-8 w-full rounded-xl bg-white/10"></div>
        </div>
      `
      )
      .join("");
    return;
  }

  const items =
    activeCategory === "all"
      ? liveCatalog
      : liveCatalog.filter((item) => item.category === activeCategory);

  if (!items.length) {
    grid.innerHTML = `
      <div class="col-span-full rounded-3xl bg-white/[0.02] border border-white/10 py-10 px-4 text-center">
        <span class="text-xl text-fuchsia-400/80">✦</span>
        <p class="mt-2 text-xs sm:text-sm font-medium text-zinc-200">No items in this category yet</p>
        <p class="mt-1 text-[11px] sm:text-xs text-zinc-500">Check "All" to view the full raveyn collection.</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = items
    .map((item) => {
      const variants =
        Array.isArray(item.variants) && item.variants.length
          ? item.variants
          : (item.sizes || ["One Size"]).map((size) => ({
              id: null,
              size,
              priceCents: item.priceCents,
              inStock: true,
            }));

      const activeIdx = selectedVariants.get(item.id) ?? 0;
      const chosenVariant = variants[activeIdx] || variants[0];
      const displayPriceCents = chosenVariant?.priceCents ?? item.priceCents;

      const sizeButtons = variants
        .map((v, vIdx) => {
          const isSelected = vIdx === activeIdx;
          const outOfStock = v.inStock === false;
          return `
            <button
              type="button"
              data-item-id="${item.id}"
              data-merch-size-idx="${vIdx}"
              ${outOfStock ? "disabled" : ""}
              class="px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-md sm:rounded-lg text-[10px] sm:text-xs font-mono border transition-all ${
                outOfStock
                  ? "opacity-40 line-through border-white/10 text-zinc-500 cursor-not-allowed"
                  : isSelected
                  ? "bg-fuchsia-500/25 border-fuchsia-400/60 text-white shadow-neon-purple cursor-pointer"
                  : "bg-white/[0.04] border-white/10 text-zinc-400 hover:text-white hover:border-white/25 cursor-pointer"
              }"
            >
              ${v.size}
            </button>
          `;
        })
        .join("");

      return `
        <article class="group relative overflow-hidden rounded-2xl sm:rounded-3xl bg-white/[0.03] backdrop-blur-xl border border-white/10 hover:border-fuchsia-400/40 hover:shadow-neon-purple transition-all flex flex-col justify-between p-2.5 sm:p-4 space-y-2.5 sm:space-y-3.5">
          <div class="space-y-2 sm:space-y-3">
            <!-- Clickable Product Image -> Instant Stripe Checkout -->
            <button
              type="button"
              data-merch-buy="${item.id}"
              aria-label="Buy ${item.name} via Stripe"
              class="relative block w-full aspect-square rounded-xl sm:rounded-2xl overflow-hidden bg-zinc-950/90 border border-white/10 group-hover:border-fuchsia-400/30 transition-colors cursor-pointer text-left"
            >
              <img
                src="${item.image}"
                alt="${item.name}"
                loading="lazy"
                class="w-full h-full object-cover group-hover:scale-105 transition-transform duration-300"
              />
              <span class="absolute top-2 left-2 px-1.5 py-0.5 sm:px-2.5 rounded-md text-[9px] sm:text-[10px] font-mono uppercase tracking-wider bg-zinc-950/80 text-fuchsia-200 border border-fuchsia-400/30 backdrop-blur-md">
                ${item.tag || "MERCH"}
              </span>
              <span class="absolute bottom-2 right-2 px-2 py-0.5 rounded-lg font-mono text-[10px] sm:text-xs font-bold text-white bg-zinc-950/85 border border-fuchsia-400/40 backdrop-blur-md">
                ${formatPrice(displayPriceCents)}
              </span>
            </button>

            <!-- Product Title, Description & Price -->
            <div class="flex items-start justify-between gap-1.5 sm:gap-3">
              <div class="min-w-0">
                <h2 class="text-xs sm:text-base font-bold text-white truncate">
                  ${item.name}
                </h2>
                <p class="mt-0.5 text-[10px] sm:text-xs text-zinc-400 leading-snug line-clamp-2">
                  ${item.description || "Official raveyn merch"}
                </p>
              </div>
              <span class="px-1.5 py-0.5 sm:px-2.5 sm:py-1 rounded-lg sm:rounded-xl font-mono text-[10px] sm:text-xs font-semibold text-fuchsia-200 bg-fuchsia-500/15 border border-fuchsia-400/30 shrink-0">
                ${formatPrice(displayPriceCents)}
              </span>
            </div>
          </div>

          <!-- Size Selector & Direct Stripe Checkout Button -->
          <div class="space-y-2 sm:space-y-3 pt-2 sm:pt-3 border-t border-white/10">
            <div class="flex items-center justify-between gap-1">
              <span class="font-mono text-[9px] sm:text-[10px] uppercase tracking-wider text-zinc-500 shrink-0">Size</span>
              <div class="flex items-center gap-1 flex-wrap justify-end">${sizeButtons}</div>
            </div>

            <button
              type="button"
              data-merch-buy="${item.id}"
              class="w-full py-2 sm:py-2.5 rounded-xl sm:rounded-2xl text-[11px] sm:text-xs font-semibold text-white bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-600 hover:from-purple-500 hover:via-fuchsia-500 hover:to-pink-500 shadow-neon-pink active:scale-[0.99] transition-all cursor-pointer"
            >
              Buy Now &bull; ${formatPrice(displayPriceCents)}
            </button>
          </div>
        </article>
      `;
    })
    .join("");
}

async function syncFourthwallProducts() {
  isLoadingCatalog = true;
  renderMerchGrid();

  try {
    const res = await fetch(FOURTHWALL_API_URL);
    if (!res.ok) throw new Error("Unable to sync Fourthwall catalog.");

    const data = await res.json();
    if (Array.isArray(data.products) && data.products.length > 0) {
      liveCatalog = data.products;
      liveCatalog.forEach((item) => {
        if (!selectedVariants.has(item.id)) {
          const firstAvailable = (item.variants || []).findIndex((v) => v.inStock !== false);
          selectedVariants.set(item.id, firstAvailable >= 0 ? firstAvailable : 0);
        }
      });
    }
  } catch (err) {
    console.warn("Using fallback MERCH_CATALOG:", err);
  } finally {
    isLoadingCatalog = false;
    renderMerchGrid();
  }
}

async function startStripeCheckout(item, triggerBtn) {
  const variants = Array.isArray(item.variants) ? item.variants : [];
  const variantIdx = selectedVariants.get(item.id) ?? 0;
  const chosenVariant = variants[variantIdx] || variants[0];

  const sizeLabel = chosenVariant?.size || (item.sizes && item.sizes[0]) || "One Size";
  const priceCents = chosenVariant?.priceCents ?? item.priceCents;

  const originalHtml = triggerBtn ? triggerBtn.innerHTML : "";
  if (triggerBtn) {
    triggerBtn.disabled = true;
    if (triggerBtn.tagName === "BUTTON" && !triggerBtn.querySelector("img")) {
      triggerBtn.textContent = "Opening Stripe...";
    }
  }

  try {
    const res = await fetch(CHECKOUT_API_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        productId: item.id,
        variantId: chosenVariant?.id || "",
        name: item.name,
        size: sizeLabel,
        priceCents,
        currency: item.currency || "usd",
        image: item.image,
        quantity: 1,
      }),
    });

    const data = await res.json();
    if (!res.ok || !data.url) {
      throw new Error(data.error || "Unable to open Stripe Checkout.");
    }

    // Redirect directly to checkout.stripe.com (never to Fourthwall)
    window.location.href = data.url;
  } catch (err) {
    showToast(err.message || "Stripe checkout error. Please try again.");
    if (triggerBtn) {
      triggerBtn.disabled = false;
      triggerBtn.innerHTML = originalHtml;
    }
  }
}

export function initMerch() {
  liveCatalog.forEach((item) => {
    selectedVariants.set(item.id, 0);
  });

  updateFilterPills();
  renderMerchGrid();
  syncFourthwallProducts();

  const grid = document.getElementById("merchGrid");
  if (!grid) return;

  document.querySelectorAll("[data-merch-filter]").forEach((btn) => {
    btn.addEventListener("click", () => {
      activeCategory = btn.getAttribute("data-merch-filter") || "all";
      updateFilterPills();
      renderMerchGrid();
    });
  });

  grid.addEventListener("click", async (e) => {
    const sizeBtn = e.target.closest("[data-merch-size-idx]");
    if (sizeBtn) {
      const itemId = sizeBtn.getAttribute("data-item-id");
      const sizeIdx = Number(sizeBtn.getAttribute("data-merch-size-idx") || 0);
      selectedVariants.set(itemId, sizeIdx);
      renderMerchGrid();
      return;
    }

    const buyBtn = e.target.closest("[data-merch-buy]");
    if (buyBtn) {
      const itemId = buyBtn.getAttribute("data-merch-buy");
      const item = liveCatalog.find((m) => String(m.id) === String(itemId));
      if (!item) return;

      await startStripeCheckout(item, buyBtn);
    }
  });
}
