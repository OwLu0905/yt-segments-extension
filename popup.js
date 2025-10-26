// Get references to elements
const enableToggle = document.getElementById('enableToggle');
const statusEl = document.getElementById('status');

// Load current state
chrome.storage.local.get(['extensionEnabled'], (result) => {
  const isEnabled = result.extensionEnabled !== false; // Default to true
  enableToggle.checked = isEnabled;
  updateStatus(isEnabled);
});

// Handle toggle change
enableToggle.addEventListener('change', async (e) => {
  const isEnabled = e.target.checked;

  // Save to storage
  await chrome.storage.local.set({ extensionEnabled: isEnabled });

  // Update UI
  updateStatus(isEnabled);

  // Notify all YouTube tabs to update their state
  const tabs = await chrome.tabs.query({ url: '*://*.youtube.com/*' });
  tabs.forEach(tab => {
    chrome.tabs.sendMessage(tab.id, {
      type: 'toggleExtension',
      enabled: isEnabled
    }).catch(() => {
      // Ignore errors if content script isn't ready
    });
  });
});

function updateStatus(isEnabled) {
  if (isEnabled) {
    statusEl.textContent = '✓ Extension is enabled';
    statusEl.className = 'status enabled';
  } else {
    statusEl.textContent = '○ Extension is disabled';
    statusEl.className = 'status disabled';
  }
}
