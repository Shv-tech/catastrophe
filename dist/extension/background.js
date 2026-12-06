// Clicking the toolbar icon (or Alt+Shift+C) injects catastrophe into the
// current tab. Clicking again removes it. Uses activeTab, so the extension can
// only touch a page at the moment you click it, and never reads anything.

const BLOCKED = /^(chrome|edge|brave|about|devtools|chrome-extension|view-source):/;

chrome.action.onClicked.addListener(async (tab) => {
  if (!tab.id || !tab.url || BLOCKED.test(tab.url) || tab.url.startsWith("https://chromewebstore.google.com")) {
    return;
  }
  try {
    await chrome.scripting.executeScript({
      target: { tabId: tab.id },
      files: ["catastrophe.js"],
    });
  } catch (err) {
    console.warn("catastrophe could not run on this page:", err);
  }
});
