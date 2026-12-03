/**
 * ============================================================================
 * js/main.js — APPLICATION ENTRY POINT
 * Boots each module independently so an error in one file never blocks others.
 * Manages the animated page loader on initial boot & returning to Artist Hub.
 * ============================================================================
 */

const PAGE_CONTAINER_IDS = [
  "top",
  "merchPage",
  "merchSuccessPage",
  "socialsPage",
  "chatPage",
  "vaultPage",
  "signupPage",
];

const LOADER_EMBLEM_SRC = "./assets/PFP_v1.png";
const LOADER_LABEL_TEXT = "raveyn's club";

let loaderToken = 0;
let hideTimer = null;

/**
 * Injects the animated loader overlay and its keyframes once into the document.
 */
function ensurePageLoader() {
  if (!document.getElementById("raveynsPageLoaderStyle")) {
    const style = document.createElement("style");
    style.id = "raveynsPageLoaderStyle";
    style.textContent = `
      @keyframes raveynsLoaderSpin {
        to { transform: rotate(360deg); }
      }
      @keyframes raveynsLoaderSpinReverse {
        to { transform: rotate(-360deg); }
      }
      @keyframes raveynsLoaderPulse {
        0%, 100% { opacity: 0.72; transform: scale(0.95); }
        50% { opacity: 1; transform: scale(1.03); }
      }
      #raveynsPageLoader {
        position: fixed;
        inset: 0;
        z-index: 9999;
        display: flex;
        flex-direction: column;
        align-items: center;
        justify-content: center;
        gap: 18px;
        background: rgba(9, 9, 13, 0.93);
        backdrop-filter: blur(16px);
        -webkit-backdrop-filter: blur(16px);
        opacity: 1;
        visibility: visible;
        transition: opacity 0.32s ease, visibility 0.32s ease;
        pointer-events: all;
      }
      #raveynsPageLoader.is-hidden {
        opacity: 0;
        visibility: hidden;
        pointer-events: none;
      }
      .raveyns-loader-orb {
        position: relative;
        width: 76px;
        height: 76px;
        display: grid;
        place-items: center;
      }
      .raveyns-loader-ring-outer {
        position: absolute;
        inset: 0;
        border-radius: 9999px;
        border: 2px solid transparent;
        border-top-color: #e879f9;
        border-right-color: #a855f7;
        box-shadow: 0 0 26px rgba(217, 70, 239, 0.4);
        animation: raveynsLoaderSpin 0.95s linear infinite;
      }
      .raveyns-loader-ring-inner {
        position: absolute;
        inset: 7px;
        border-radius: 9999px;
        border: 2px solid transparent;
        border-bottom-color: #f472b6;
        border-left-color: rgba(255, 255, 255, 0.25);
        animation: raveynsLoaderSpinReverse 1.4s linear infinite;
      }
      .raveyns-loader-emblem {
        width: 46px;
        height: 46px;
        border-radius: 9999px;
        object-fit: cover;
        border: 1px solid rgba(232, 121, 249, 0.45);
        box-shadow: 0 0 18px rgba(217, 70, 239, 0.45);
        animation: raveynsLoaderPulse 1.5s ease-in-out infinite;
      }
      .raveyns-loader-glyph {
        font-size: 18px;
        color: #f5d0fe;
        text-shadow: 0 0 14px rgba(232, 121, 249, 0.9);
        animation: raveynsLoaderPulse 1.4s ease-in-out infinite;
      }
      .raveyns-loader-label {
        font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
        font-size: 11px;
        letter-spacing: 0.28em;
        text-transform: uppercase;
        color: rgba(244, 244, 245, 0.85);
        text-shadow: 0 0 12px rgba(232, 121, 249, 0.35);
      }
    `;
    document.head.appendChild(style);
  }

  let loader = document.getElementById("raveynsPageLoader");
  if (!loader) {
    loader = document.createElement("div");
    loader.id = "raveynsPageLoader";
    loader.setAttribute("aria-live", "polite");
    loader.setAttribute("aria-label", "Loading raveyn's club");
    loader.innerHTML = `
      <div class="raveyns-loader-orb">
        <div class="raveyns-loader-ring-outer"></div>
        <div class="raveyns-loader-ring-inner"></div>
        <img
          src="${LOADER_EMBLEM_SRC}"
          alt="raveyn emblem"
          class="raveyns-loader-emblem"
          onerror="this.style.display='none'; this.nextElementSibling.style.display='inline';"
        />
        <span class="raveyns-loader-glyph" style="display:none;">✦</span>
      </div>
      <span class="raveyns-loader-label">${LOADER_LABEL_TEXT}</span>
    `;
    (document.body || document.documentElement).appendChild(loader);
  }

  return loader;
}

/**
 * Finds the currently visible page container so we only wait on active media.
 */
function getActivePageContainer() {
  for (const id of PAGE_CONTAINER_IDS) {
    const el = document.getElementById(id);
    if (el && !el.classList.contains("hidden") && el.offsetParent !== null) {
      return el;
    }
  }
  return document.body || document.documentElement;
}

/**
 * Checks whether the Artist Hub (#top) is currently visible.
 */
function isArtistHubVisible() {
  const topEl = document.getElementById("top");
  return Boolean(topEl && !topEl.classList.contains("hidden") && topEl.offsetParent !== null);
}

/**
 * Waits for all <img>, <video>, and <iframe> elements inside the active view
 * (plus web fonts on initial boot) to finish loading before hiding the overlay.
 */
function waitForVisibleAssets(container, { includeFonts = false } = {}) {
  const tasks = [];

  if (includeFonts && document.fonts && document.fonts.ready) {
    tasks.push(document.fonts.ready.catch(() => {}));
  }

  if (container) {
    // Wait for visible images
    container.querySelectorAll("img").forEach((img) => {
      if (img.loading === "lazy" && img.getBoundingClientRect().top > window.innerHeight * 1.5) {
        return;
      }
      if (!img.complete) {
        tasks.push(
          new Promise((resolve) => {
            img.addEventListener("load", resolve, { once: true });
            img.addEventListener("error", resolve, { once: true });
          })
        );
      }
    });

    // Wait for visible video metadata
    container.querySelectorAll("video").forEach((video) => {
      if (video.preload === "none") return;
      if (video.readyState < 1) {
        tasks.push(
          new Promise((resolve) => {
            video.addEventListener("loadedmetadata", resolve, { once: true });
            video.addEventListener("error", resolve, { once: true });
          })
        );
      }
    });

    // Wait for embeds/iframes (e.g., Spotify)
    container.querySelectorAll("iframe").forEach((frame) => {
      tasks.push(
        new Promise((resolve) => {
          frame.addEventListener("load", resolve, { once: true });
          frame.addEventListener("error", resolve, { once: true });
        })
      );
    });
  }

  if (!tasks.length) return Promise.resolve();
  return Promise.all(tasks);
}

/**
 * Shows the animated loading screen, waits for the active page's content & media
 * to settle, and fades out smoothly (with a max timeout fallback).
 */
function triggerPageLoader({ minDurationMs = 260, maxTimeoutMs = 2400, includeFonts = false } = {}) {
  const loader = ensurePageLoader();
  const currentToken = ++loaderToken;

  if (hideTimer) {
    clearTimeout(hideTimer);
    hideTimer = null;
  }

  loader.classList.remove("is-hidden");

  const startTime = performance.now();

  // Wait two animation frames so router DOM visibility swaps finish first
  requestAnimationFrame(() => {
    requestAnimationFrame(() => {
      const activeContainer = getActivePageContainer();
      const assetsPromise = waitForVisibleAssets(activeContainer, { includeFonts });
      const timeoutPromise = new Promise((resolve) => setTimeout(resolve, maxTimeoutMs));

      Promise.race([assetsPromise, timeoutPromise]).then(() => {
        if (currentToken !== loaderToken) return;

        const elapsed = performance.now() - startTime;
        const remainingMin = Math.max(0, minDurationMs - elapsed);

        hideTimer = setTimeout(() => {
          if (currentToken === loaderToken) {
            loader.classList.add("is-hidden");
          }
        }, remainingMin);
      });
    });
  });
}

// Show loader immediately while scripts & initial page assets boot
ensurePageLoader();

/**
 * Ensures sub-routes like "#archive/post/<id>" activate the Archive view (#vaultPage)
 * even if the primary router only checks for exact "#archive".
 */
function syncArchiveSubroute() {
  const hash = window.location.hash || "";
  if (!hash.startsWith("#archive/post/")) return;

  // 1. Click the Archive hotbar link (uses data-nav-view="archive" in index.html)
  const archiveNav = document.querySelector('[data-nav-view="archive"]');
  if (archiveNav) {
    archiveNav.click();
  }

  // 2. Fallback: explicitly ensure #vaultPage is visible and other views are hidden
  const vaultPage = document.getElementById("vaultPage");
  if (vaultPage && vaultPage.classList.contains("hidden")) {
    ["top", "merchPage", "merchSuccessPage", "socialsPage", "chatPage", "signupPage"].forEach((id) => {
      document.getElementById(id)?.classList.add("hidden");
    });
    vaultPage.classList.remove("hidden");
  }

  // 3. Restore the full #archive/post/<id> hash if the nav click reset it to #archive
  if (window.location.hash !== hash) {
    window.history.replaceState(null, "", hash);
  }

  // 4. Notify vault.js so it fetches/renders the solo post
  window.dispatchEvent(
    new CustomEvent("raveyns:view-changed", { detail: { view: "archive" } })
  );
}

async function bootApp() {
  ensurePageLoader();

  const yearEl = document.getElementById("currentYear");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

  // Only show the loader when returning back to the Artist Hub (#top)
  document.addEventListener("click", (event) => {
    const navTrigger = event.target.closest("[data-nav-view]");
    if (!navTrigger) return;

    const targetView = (navTrigger.getAttribute("data-nav-view") || "").toLowerCase();
    if ((targetView === "hub" || targetView === "home" || targetView === "top") && !isArtistHubVisible()) {
      triggerPageLoader({ minDurationMs: 240, maxTimeoutMs: 2000 });
    }
  });

  window.addEventListener("hashchange", () => {
    const hash = (window.location.hash || "").toLowerCase();
    const isHubHash = hash === "" || hash === "#" || hash === "#top" || hash === "#hub";
    if (isHubHash && !isArtistHubVisible()) {
      triggerPageLoader({ minDurationMs: 240, maxTimeoutMs: 2000 });
    }
  });

  window.addEventListener("raveyns:view-changed", (event) => {
    const view = String(event.detail?.view || "").toLowerCase();
    if ((view === "hub" || view === "home" || view === "top") && !isArtistHubVisible()) {
      triggerPageLoader({ minDurationMs: 240, maxTimeoutMs: 2000 });
    }
  });

  // 1. Load Music & Socials cards first so they always render
  try {
    const { renderMusicPlatforms, renderSocials } = await import("./hub.js");
    renderMusicPlatforms();
    renderSocials();
  } catch (error) {
    console.error("Failed to load hub.js (Music & Socials):", error);
  }

  // 2. Load Avatar & Share button
  try {
    const { handleShareClick, renderArtistAvatar } = await import("./ui.js");
    const shareBtn = document.getElementById("shareBtn");
    if (shareBtn) shareBtn.addEventListener("click", handleShareClick);
    renderArtistAvatar();
  } catch (error) {
    console.error("Failed to load ui.js:", error);
  }

  // 3. Load Sign Up / Log In module independently (contains the primary page router)
  try {
    const { initSignup } = await import("./signup.js");
    initSignup();
  } catch (error) {
    console.error("Failed to load signup.js:", error);
  }

  // 4. Load Club Chat module independently
  try {
    const { initChat } = await import("./chat.js");
    initChat();
  } catch (error) {
    console.error("Failed to load chat.js:", error);
  }

  // 5. Load Members-Only Vault module independently
  try {
    const { initVault } = await import("./vault.js");
    initVault();
  } catch (error) {
    console.error("Failed to load vault.js:", error);
  }

  // 6. Load Merch Storefront module independently
  try {
    const { initMerch } = await import("./merch.js");
    initMerch();
  } catch (error) {
    console.error("Failed to load merch.js:", error);
  }

  // 7. Activate Archive view if opened via a shared #archive/post/<id> link
  syncArchiveSubroute();
  window.addEventListener("hashchange", syncArchiveSubroute);

  // 8. Dismiss initial page loader once visible assets & fonts finish loading
  triggerPageLoader({ minDurationMs: 320, maxTimeoutMs: 2600, includeFonts: true });
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootApp);
} else {
  bootApp();
}