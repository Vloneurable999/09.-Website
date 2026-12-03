/**
 * ============================================================================
 * js/main.js — APPLICATION ENTRY POINT
 * Boots each module independently so an error in one file never blocks others.
 * ============================================================================
 */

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
  const yearEl = document.getElementById("currentYear");
  if (yearEl) yearEl.textContent = new Date().getFullYear();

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
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", bootApp);
} else {
  bootApp();
}