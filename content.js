// Observer to watch for DOM changes
let observer = null;
const BUTTON_ID = "custom-injected-button";

chrome.runtime.onMessage.addListener(function(request) {
  console.log("Content script received message:", request);

  if (request && request.type === 'pageRendered') {
    setupButtonInjection();
  }
});

function setupButtonInjection() {
  // Try to inject immediately
  injectButton();

  // Set up observer to watch for YouTube re-rendering the buttons area
  setupObserver();
}

function setupObserver() {
  // Disconnect existing observer if any
  if (observer) {
    observer.disconnect();
  }

  // Create a new observer
  observer = new MutationObserver((mutations) => {
    // Check if our button still exists
    const existingButton = document.getElementById(BUTTON_ID);
    const buttonsContainer = document.querySelector("#above-the-fold #top-level-buttons-computed");

    // If container exists but our button doesn't, re-inject
    if (buttonsContainer && !existingButton) {
      console.log("Buttons area re-rendered, re-injecting button");
      injectButton();
    }
  });

  // Start observing the entire document for changes
  // We watch the parent container that YouTube updates
  const targetNode = document.querySelector("#above-the-fold");

  if (targetNode) {
    observer.observe(targetNode, {
      childList: true,
      subtree: true
    });
    console.log("MutationObserver set up successfully");
  } else {
    // If target not found yet, try again after a delay
    console.log("Target node not found, will retry...");
    setTimeout(setupObserver, 1000);
  }
}

function injectButton() {
  const buttonsContainer = document.querySelector("#above-the-fold #top-level-buttons-computed");

  console.log("Attempting to inject button, container:", buttonsContainer);

  if (!buttonsContainer) {
    console.error("Could not find buttons container");
    return;
  }

  // Check if button already exists to avoid duplicates
  const existingButton = document.getElementById(BUTTON_ID);
  if (existingButton) {
    console.log("Button already exists, skipping injection");
    return;
  }

  // Create button with proper styling
  const button = document.createElement("button");
  button.id = BUTTON_ID; // Add unique ID to track our button
  button.textContent = "AAAAAAA";

  button.classList.add(
    "yt-spec-button-shape-next",
    "yt-spec-button-shape-next--tonal",
    "yt-spec-button-shape-next--mono",
    "yt-spec-button-shape-next--size-m",
    "yt-spec-button-shape-next--icon-leading",
    "yt-spec-button-shape-next--enable-backdrop-filter-experiment"
  );

  buttonsContainer.appendChild(button);
  console.log("Button injected successfully!");
}
