const FORMATS = { original: 'Original', png: 'PNG', jpg: 'JPG', webp: 'WEBP', pdf: 'PDF' };

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({ id: 'root', title: 'ছবি download করুন', contexts: ['image'] });
    for (const [id, title] of Object.entries(FORMATS)) {
      chrome.contextMenus.create({ id, parentId: 'root', title, contexts: ['image'] });
    }
  });
});

function openGallery(params, tab) {
  const url = chrome.runtime.getURL('gallery.html') + '?' + new URLSearchParams(params);
  chrome.tabs.create({ url, index: tab.index + 1, openerTabId: tab.id });
}

chrome.action.onClicked.addListener((tab) => openGallery({ tabId: tab.id }, tab));

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (!(info.menuItemId in FORMATS) || !tab) return;
  // The URL goes through session storage: data: URLs can be too long for a query string.
  const key = 'job-' + crypto.randomUUID();
  await chrome.storage.session.set({ [key]: { url: info.srcUrl, format: info.menuItemId, tabId: tab.id } });
  openGallery({ job: key }, tab);
});
