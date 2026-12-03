/**
 * ============================================================================
 * js/merch.js — OFFICIAL MERCH STOREFRONT MODULE
 * Renders mystery ??? slots with live countdown timers behind the Coming Soon
 * caution tape overlay, plus the animated MERCH DROP IN banner on the home page.
 * ============================================================================
 */
import { MERCH_CATALOG, MERCH_DROP_TIMESTAMP, CHECKOUT_API_URL } from "./config.js";
import { showToast } from "./ui.js";

const selectedSizes = new Map();
let activeCategory = "all";
let countdownInterval = null;

function formatPrice(cents) {
  if (typeof cents !== "number" || Number.isNaN(cents)) return "???";
  return `$${(cents / 100).toFixed(2)}`;
}

function formatCountdown(targetTimestamp) {
  if (!targetTimestamp) {
    return "??D : ??H : ??M : ??S";
  }

  const targetMs = new Date(targetTimestamp).getTime();
  if (Number.isNaN(targetMs)) {
    return "??D : ??H : ??M : ??S";
  }

  const diff = Math.max(0, targetMs - Date.now());
  if (diff === 0) {
    return "00D : 00H : 00M : 00S";
  }

  const days = Math.floor(diff / (1000 * 60 * 60 * 24));
  const hours = Math.floor((diff / (1000 * 60 * 60)) % 24);
  const minutes = Math.floor((diff / (1000 * 60)) % 60);
  const seconds = Math.floor((diff / 1000) % 60);

  const pad = (n) => String(n).padStart(2, "0");
  return `${pad(days)}D : ${pad(hours)}H : ${pad(minutes)}M : ${pad(seconds)}S`;
}

function updateAllTimers() {
  const homeBannerTimer = document.getElementById("homeMerchDropTimer");
  if (homeBannerTimer) {
    homeBannerTimer.textContent = formatCountdown(MERCH_DROP_TIMESTAMP);
  }

  document.querySelectorAll("[data-merch-timer]").forEach((el) => {
    const target = el.getAttribute("data-merch-timer") || "";
    el.textContent = formatCountdown(target || null);
  });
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
        <p class="mt-2 text-sm font-medium text-zinc-200">???</p>
        <p class="mt-1 text-xs text-zinc-500">???</p>
      </div>
    `;
    return;
  }

  grid.innerHTML = items
    .map((item, idx) => {
      const activeSize = selectedSizes.get(item.id) ?? idx;
      const sizeButtons = (item.variants || [])
        .map((v, vIdx) => {
          const isSelected = vIdx === activeSize;
          return `
            <button
              type="button"
              data-item-id="${item.id}"
              data-merch-size-idx="${vIdx}"
              class="px-2.5 py-1 rounded-lg text-xs font-mono border transition-all cursor-pointer ${
                isSelected
                  ? "bg-fuchsia-500/25 border-fuchsia-400/60 text-white shadow-neon-purple"
                  : "bg-white/[0.04] border-white/10 text-zinc-400 hover:text-white hover:border-white/25"
              }"
            >
              ???
            </button>
          `;
        })
        .join("");

      const timerText = formatCountdown(item.dropTimestamp);

      return `
        <article class="group relative overflow-hidden rounded-3xl bg-white/[0.03] backdrop-blur-xl border border-white/10 hover:border-fuchsia-400/40 transition-all flex flex-col justify-between p-5 space-y-4">
          <div class="space-y-3.5">
            <div class="relative aspect-square rounded-2xl overflow-hidden bg-zinc-950/90 border border-white/10">
              <img
                src="${item.image}"
                alt="???"
                class="w-full h-full object-cover blur-md scale-105 opacity-45"
              />
              <div class="absolute inset-0 flex flex-col items-center justify-center bg-zinc-950/50 p-3 text-center">
                <span class="font-mono text-2xl sm:text-3xl font-extrabold tracking-widest text-fuchsia-200">???</span>
              </div>
              <span class="absolute top-3 left-3 px-2.5 py-0.5 rounded-md text-[10px] font-mono uppercase tracking-wider bg-pink-500/25 text-pink-200 border border-pink-400/40 backdrop-blur-md">
                ???
              </span>

              <!-- Slot Countdown Timer Pill -->
              <div class="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2 px-3 py-1.5 rounded-xl bg-zinc-950/90 border border-yellow-400/35 backdrop-blur-md">
                <span class="font-mono text-[10px] uppercase tracking-wider text-yellow-300/90">???</span>
                <span
                  data-merch-timer="${item.dropTimestamp || ""}"
                  class="font-mono text-[11px] font-bold tracking-wider text-white"
                >
                  ${timerText}
                </span>
              </div>
            </div>

            <div class="flex items-start justify-between gap-3">
              <div>
                <h2 class="text-base font-bold text-white">
                  ???
                </h2>
                <p class="mt-1 text-xs text-zinc-400 leading-relaxed">
                  ???
                </p>
              </div>
              <span class="px-2.5 py-1 rounded-xl font-mono text-xs font-semibold text-fuchsia-200 bg-fuchsia-500/15 border border-fuchsia-400/30 shrink-0">
                ${formatPrice(item.priceCents)}
              </span>
            </div>
          </div>

          <div class="space-y-3 pt-3 border-t border-white/10">
            <div class="flex items-center justify-between gap-2">
              <span class="font-mono text-[10px] uppercase tracking-wider text-zinc-500">???</span>
              <div class="flex items-center gap-1.5 flex-wrap justify-end">${sizeButtons}</div>
            </div>

            <button
              type="button"
              data-merch-buy="${item.id}"
              class="w-full py-3 rounded-2xl text-xs font-semibold text-white bg-gradient-to-r from-purple-600 via-fuchsia-600 to-pink-600 hover:from-purple-500 hover:via-fuchsia-500 hover:to-pink-500 shadow-neon-pink active:scale-[0.99] transition-all cursor-pointer"
            >
              ???
            </button>
          </div>
        </article>
      `;
    })
    .join("");
}

export function initMerch() {
  MERCH_CATALOG.forEach((item) => {
    selectedSizes.set(item.id, 0);
  });

  updateFilterPills();
  renderMerchGrid();
  updateAllTimers();

  if (countdownInterval) clearInterval(countdownInterval);
  countdownInterval = setInterval(updateAllTimers, 1000);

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
      selectedSizes.set(itemId, sizeIdx);
      renderMerchGrid();
      return;
    }

    const buyBtn = e.target.closest("[data-merch-buy]");
    if (buyBtn) {
      const itemId = buyBtn.getAttribute("data-merch-buy");
      const item = MERCH_CATALOG.find((m) => m.id === itemId);
      if (!item) return;

      const variantIdx = selectedSizes.get(item.id) || 0;
      const variant = item.variants?.[variantIdx] || item.variants?.[0];

      if (!variant?.syncVariantId) {
        showToast("??? — Coming Soon!");
        return;
      }

      const originalText = buyBtn.textContent;
      buyBtn.disabled = true;
      buyBtn.textContent = "???";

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