/* global chrome */
const MessageType = {
  PAGE_RENDERED: 'pageRendered'
};

/**
 * Track main frame document loads and notify content scripts when page is ready
 * onCompleted fires after the page has fully loaded
 */
chrome.webNavigation.onCompleted.addListener(
  details => {
    // Only process main frame navigation on YouTube
    if (details.frameId === 0) {
      console.log("YouTube page loaded:", details.url);

      // Send message to content script
      chrome.tabs.sendMessage(details.tabId, { type: MessageType.PAGE_RENDERED })
        .catch(err => {
          // Ignore errors if content script isn't ready yet
          console.log("Could not send message to tab", details.tabId, err);
        });
    }
  },
  { url: [{ hostSuffix: 'youtube.com' }] }
);

/**
 * Handle SPA navigation (client-side route changes without full page reload)
 * This fires when the URL changes via history.pushState/replaceState
 */
chrome.webNavigation.onHistoryStateUpdated.addListener(
  details => {
    console.log("YouTube SPA navigation detected:", details.url);

    // Send message to content script for SPA navigation
    chrome.tabs.sendMessage(details.tabId, { type: MessageType.PAGE_RENDERED })
      .catch(err => {
        console.log("Could not send message to tab", details.tabId, err);
      });
  },
  { url: [{ hostSuffix: 'youtube.com' }] }
);
