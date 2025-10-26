/* global chrome */
const MessageType = {
  PAGE_RENDERED: 'pageRendered'
};

/**
 * Track main frame document loads and notify content scripts when page is ready
 */
chrome.webRequest.onCompleted.addListener(
  function(details) {
    // Only process main frame requests (actual page loads, not images/scripts/etc)
    if (details.type === 'main_frame' && details.tabId > 0) {
      console.log("Page loaded:", details.url);

      // Send message to content script
      chrome.tabs.sendMessage(details.tabId, { type: MessageType.PAGE_RENDERED })
        .catch(err => {
          // Ignore errors if content script isn't ready yet
          console.log("Could not send message to tab", details.tabId, err);
        });
    }
  },
  { urls: ['<all_urls>'] }
);

/**
 * Handle SPA navigation (client-side route changes without full page reload)
 * This fires when the URL changes via history.pushState/replaceState
 */
chrome.webNavigation.onHistoryStateUpdated.addListener(
  details => {
    console.log("SPA navigation detected:", details.url);

    // Send message to content script for SPA navigation
    chrome.tabs.sendMessage(details.tabId, { type: MessageType.PAGE_RENDERED })
      .catch(err => {
        console.log("Could not send message to tab", details.tabId, err);
      });
  },
  { urls: ['<all_urls>'] }
);
