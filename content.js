// Observer to watch for DOM changes
let observer = null;
const BUTTON_ID = "custom-injected-button";
const PANEL_ID = "custom-injected-panel";
let currentVideoId = null;

// ============================================================================
// UTILITY FUNCTIONS
// ============================================================================

// Extract YouTube video ID from URL
function getVideoId() {
  const urlParams = new URLSearchParams(window.location.search);
  return urlParams.get('v');
}

// ============================================================================
// STORAGE MODULE
// ============================================================================

// Get storage key for a video ID
function getStorageKey(videoId) {
  return `segments_${videoId}`;
}

// Get all segments for a video
async function getSegments(videoId) {
  if (!videoId) {
    console.error("Cannot get segments: no video ID provided");
    return [];
  }

  const storageKey = getStorageKey(videoId);
  const result = await chrome.storage.local.get(storageKey);
  return result[storageKey] || [];
}

// Save a new segment for a video
async function saveSegment(videoId, segment) {
  if (!videoId) {
    console.error("Cannot save segment: no video ID provided");
    return false;
  }

  const segments = await getSegments(videoId);
  segments.push(segment);

  const storageKey = getStorageKey(videoId);
  await chrome.storage.local.set({ [storageKey]: segments });

  console.log(`Saved segment [${segment.start}, ${segment.end}] for video ${videoId}`);
  return true;
}

// Delete a segment by index
async function deleteSegmentByIndex(videoId, index) {
  if (!videoId) {
    console.error("Cannot delete segment: no video ID provided");
    return false;
  }

  const segments = await getSegments(videoId);
  segments.splice(index, 1);

  const storageKey = getStorageKey(videoId);
  await chrome.storage.local.set({ [storageKey]: segments });

  console.log(`Deleted segment at index ${index} for video ${videoId}`);
  return true;
}

// ============================================================================
// YOUTUBE PLAYER MODULE
// ============================================================================

// Get reference to YouTube video player
function getVideoPlayer() {
  return document.querySelector('video');
}

// ============================================================================
// UI COMPONENTS MODULE
// ============================================================================

// Create a segment card DOM element
function createSegmentCard(segment, index) {
  const segmentDiv = document.createElement("div");
  segmentDiv.className = "segment-card";
  segmentDiv.dataset.index = index;

  segmentDiv.innerHTML = `
    <span class="segment-time">Segment ${index + 1}: ${segment.start}s - ${segment.end}s</span>
    <button data-index="${index}" class="delete-segment">Delete</button>
  `;

  return segmentDiv;
}

// Render the segments list
function renderSegmentsList(segments) {
  const segmentsList = document.getElementById("segments-list");
  if (!segmentsList) {
    return;
  }

  // Clear current list
  segmentsList.innerHTML = "";

  if (segments.length === 0) {
    segmentsList.innerHTML = '<p class="no-segments">No segments saved yet.</p>';
    return;
  }

  // Create and append each segment card
  segments.forEach((segment, index) => {
    const card = createSegmentCard(segment, index);
    segmentsList.appendChild(card);
  });

  // Attach delete event listeners
  attachDeleteListeners();
}

// Attach event listeners to delete buttons
function attachDeleteListeners() {
  const deleteButtons = document.querySelectorAll(".delete-segment");
  deleteButtons.forEach(button => {
    button.addEventListener("click", async (e) => {
      const index = parseInt(e.target.dataset.index);
      const videoId = getVideoId();

      await deleteSegmentByIndex(videoId, index);
      await loadSegments();
    });
  });
}

chrome.runtime.onMessage.addListener(function(request) {
  console.log("Content script received message:", request);

  if (request && request.type === 'pageRendered') {
    const newVideoId = getVideoId();

    // If video ID changed, just reload segments instead of re-injecting everything
    if (newVideoId && newVideoId !== currentVideoId) {
      console.log(`Video navigation detected: ${currentVideoId} -> ${newVideoId}`);
      currentVideoId = newVideoId;

      // If panel exists and is visible, reload segments
      const panel = document.getElementById(PANEL_ID);
      if (panel) {
        loadSegments();
      } else {
        // Panel doesn't exist yet, do full setup
        setupButtonInjection();
      }
    } else if (!currentVideoId) {
      // First time setup
      setupButtonInjection();
    }
  }
});

function setupButtonInjection() {
  // Inject CSS styles first
  injectStyles();

  // Update current video ID
  currentVideoId = getVideoId();

  // Try to inject immediately
  injectButton();
  injectPanel();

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
    // Check if video ID has changed (user navigated to different video)
    const newVideoId = getVideoId();
    if (newVideoId && newVideoId !== currentVideoId) {
      console.log(`Video changed from ${currentVideoId} to ${newVideoId}`);
      currentVideoId = newVideoId;
      // Reload segments for the new video
      loadSegments();
    }

    // Check if our button still exists
    const existingButton = document.getElementById(BUTTON_ID);
    const buttonsContainer = document.querySelector("#above-the-fold #top-level-buttons-computed");

    // If container exists but our button doesn't, re-inject
    if (buttonsContainer && !existingButton) {
      console.log("Buttons area re-rendered, re-injecting button");
      injectButton();
    }

    // Check if our panel still exists
    const existingPanel = document.getElementById(PANEL_ID);
    const bottomRow = document.querySelector("#bottom-row");

    // If bottom-row exists but our panel doesn't, re-inject
    if (bottomRow && !existingPanel) {
      console.log("Bottom row re-rendered, re-injecting panel");
      injectPanel();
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
  button.textContent = "Segment";

	button.style = "margin-left: 8px"
  button.classList.add(
    "yt-spec-button-shape-next",
    "yt-spec-button-shape-next--tonal",
    "yt-spec-button-shape-next--mono",
    "yt-spec-button-shape-next--size-m",
    "yt-spec-button-shape-next--icon-leading",
    "yt-spec-button-shape-next--enable-backdrop-filter-experiment"
  );

  // Add click event to toggle panel visibility
  button.addEventListener("click", () => {
    const panel = document.getElementById(PANEL_ID);
    if (panel) {
      panel.classList.toggle("panel-visible");
      console.log("Panel visibility toggled");
    }
  });

  buttonsContainer.appendChild(button);
  console.log("Button injected successfully!");
}

function injectPanel() {
  const bottomRow = document.querySelector("#bottom-row");

  console.log("Attempting to inject panel, bottom-row:", bottomRow);

  if (!bottomRow) {
    console.error("Could not find #bottom-row element");
    return;
  }

  // Check if panel already exists to avoid duplicates
  const existingPanel = document.getElementById(PANEL_ID);
  if (existingPanel) {
    console.log("Panel already exists, skipping injection");
    return;
  }

  // Create panel element
  const panel = document.createElement("div");
  panel.id = PANEL_ID;

  // Build the panel content with CSS classes
  panel.innerHTML = `
    <div style="margin-bottom: 16px;">
      <h3 style="margin: 0 0 12px 0; font-size: 16px; font-weight: 600;">Video Segments</h3>
      <div style="display: flex; gap: 8px; margin-bottom: 12px;">
        <input type="number" id="segment-start" placeholder="Start (seconds)" class="segment-input" />
        <input type="number" id="segment-end" placeholder="End (seconds)" class="segment-input" />
        <button id="save-segment" class="save-segment-btn">Save</button>
      </div>
      <div id="segments-list"></div>
    </div>
  `;

  // Insert as first child of bottom-row
  bottomRow.insertBefore(panel, bottomRow.firstChild);

  // Add event listener for save button
  const saveButton = panel.querySelector("#save-segment");
  saveButton.addEventListener("click", handleSaveSegment);

  // Load and display existing segments
  loadSegments();

  console.log("Panel injected successfully as first child of #bottom-row!");
}

// Handle saving a segment
async function handleSaveSegment() {
  const startInput = document.getElementById("segment-start");
  const endInput = document.getElementById("segment-end");

  const start = parseFloat(startInput.value);
  const end = parseFloat(endInput.value);

  if (isNaN(start) || isNaN(end)) {
    console.error("Invalid start or end time");
    return;
  }

  const videoId = getVideoId();
  if (!videoId) {
    console.error("Could not get video ID");
    return;
  }

  // Use the storage module
  await saveSegment(videoId, { start, end });

  // Clear inputs
  startInput.value = "";
  endInput.value = "";

  // Reload the segments list
  await loadSegments();
}

// Load and display segments (refactored to separate data from rendering)
async function loadSegments() {
  const videoId = getVideoId();
  if (!videoId) {
    console.error("Could not get video ID");
    return;
  }

  // Fetch segments using storage module
  const segments = await getSegments(videoId);

  // Render using UI components module
  renderSegmentsList(segments);
}

// Inject CSS for panel visibility toggle
function injectStyles() {
  // Check if styles already exist
  if (document.getElementById("custom-panel-styles")) {
    return;
  }

  const style = document.createElement("style");
  style.id = "custom-panel-styles";
  style.textContent = `
    /* Panel visibility toggle */
    #${PANEL_ID} {
      padding: 16px;
      background-color: var(--yt-spec-raised-background);
      color: var(--yt-spec-text-primary);
      border-radius: 12px;
      margin-top: 12px;
      width: 100%;
      display: none;
      opacity: 0;
      transition: opacity 0.3s ease;
    }

    #${PANEL_ID}.panel-visible {
      display: block !important;
      opacity: 1 !important;
    }

    /* Segment form inputs */
    .segment-input {
      flex: 1;
      padding: 8px;
      border: 1px solid #ccc;
      border-radius: 4px;
    }

    .save-segment-btn {
      padding: 8px 16px;
      background-color: #065fd4;
      color: white;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-weight: 500;
    }

    .save-segment-btn:hover {
      background-color: #0456b8;
    }

    /* Segments list */
    #segments-list {
      max-height: 200px;
      overflow-y: auto;
      display: flex;
      flex-wrap: wrap;
      gap: 8px;
    }

    /* Segment card */
    .segment-card {
      display: flex;
      justify-content: space-between;
      align-items: center;
      padding: 8px;
      border: 1px solid #e0e0e0;
      border-radius: 12px;
      margin-bottom: 8px;
      width: 25%;
    }

    .segment-time {
      font-size: 14px;
    }

    .delete-segment {
      padding: 4px 12px;
      background-color: #cc0000;
      color: white;
      border: none;
      border-radius: 4px;
      cursor: pointer;
      font-size: 12px;
    }

    .delete-segment:hover {
      background-color: #a00000;
    }

    .no-segments {
      color: #666;
      font-size: 14px;
      margin: 0;
    }
  `;
  document.head.appendChild(style);
}
