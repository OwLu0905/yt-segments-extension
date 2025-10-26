// Observer to watch for DOM changes
let observer = null;
const BUTTON_ID = "custom-injected-button";
const PANEL_ID = "custom-injected-panel";
let currentVideoId = null;

// Playback state management
let activeSegmentIndex = null;
let playbackMonitorInterval = null;
let loopStates = new Map(); // Map<segmentIndex, boolean>
let isProgrammaticSeek = false; // Flag to differentiate programmatic seeks from manual seeks
let videoListenersSetup = false; // Flag to track if video listeners are already set up
let seekedListener = null; // Store reference to the seeked listener for cleanup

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

// Play a segment with optional looping
function playSegment(segmentIndex, start, end) {
  const video = getVideoPlayer();
  if (!video) {
    console.error("Video player not found");
    return;
  }

  // Stop any currently playing segment
  stopSegment();

  // Set active segment
  activeSegmentIndex = segmentIndex;

  // Seek to start time and play (mark as programmatic seek)
  isProgrammaticSeek = true;
  video.currentTime = start;
  video.play();

  // Monitor playback
  playbackMonitorInterval = setInterval(() => {
    monitorSegmentPlayback(start, end, segmentIndex);
  }, 100);

  // Update UI
  updateSegmentCardsUI();

  console.log(`Playing segment ${segmentIndex}: ${start}s - ${end}s`);
}

// Stop current segment playback
function stopSegment() {
  if (playbackMonitorInterval) {
    clearInterval(playbackMonitorInterval);
    playbackMonitorInterval = null;
  }

  // Only pause if there was an active segment playing
  if (activeSegmentIndex !== null) {
    const video = getVideoPlayer();
    if (video) {
      video.pause();
    }
  }

  activeSegmentIndex = null;

  // Update UI
  updateSegmentCardsUI();

  console.log("Segment playback stopped");
}

// Monitor segment playback and handle looping/stopping
function monitorSegmentPlayback(start, end, segmentIndex) {
  const video = getVideoPlayer();
  if (!video) {
    stopSegment();
    return;
  }

  // Check if we've reached or passed the end time
  if (video.currentTime >= end) {
    const isLooping = loopStates.get(segmentIndex) || false;

    if (isLooping) {
      // Loop: restart from beginning (mark as programmatic seek)
      isProgrammaticSeek = true;
      video.currentTime = start;
      console.log(`Looping segment ${segmentIndex}`);
    } else {
      // Stop playback
      stopSegment();
      console.log(`Segment ${segmentIndex} finished`);
    }
  }
}

// Setup video event listeners
function setupVideoListeners() {
  const video = getVideoPlayer();
  if (!video) {
    console.log("Video player not found, will retry on next injection");
    return;
  }

  // Remove old listener if it exists
  if (seekedListener && videoListenersSetup) {
    video.removeEventListener('seeked', seekedListener);
    console.log("Removed old seeked listener");
  }

  // Create new listener
  seekedListener = () => {
    // Only stop if this was a manual seek, not a programmatic one
    if (isProgrammaticSeek) {
      isProgrammaticSeek = false; // Reset flag
      console.log("Programmatic seek completed");
    } else if (activeSegmentIndex !== null) {
      console.log("Manual seek detected, stopping segment playback");
      stopSegment();
    }
  };

  // Attach the listener
  video.addEventListener('seeked', seekedListener);

  videoListenersSetup = true;
  console.log("Video listeners set up successfully");
}

// ============================================================================
// UI COMPONENTS MODULE
// ============================================================================

// SVG Icon helpers
function createPlayIcon() {
  return `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
    <path d="M8 5v14l11-7z"/>
  </svg>`;
}

function createStopIcon() {
  return `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
    <path d="M6 6h12v12H6z"/>
  </svg>`;
}

function createReplayIcon() {
  return `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
    <path d="M12 5V1L7 6l5 5V7c3.31 0 6 2.69 6 6s-2.69 6-6 6-6-2.69-6-6H4c0 4.42 3.58 8 8 8s8-3.58 8-8-3.58-8-8-8z"/>
  </svg>`;
}

function createDeleteIcon() {
  return `<svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
    <path d="M6 19c0 1.1.9 2 2 2h8c1.1 0 2-.9 2-2V7H6v12zM19 4h-3.5l-1-1h-5l-1 1H5v2h14V4z"/>
  </svg>`;
}

// Create a segment card DOM element
function createSegmentCard(segment, index) {
  const segmentDiv = document.createElement("div");
  segmentDiv.className = "segment-card";
  segmentDiv.dataset.index = index;

  const isActive = activeSegmentIndex === index;
  const isLooping = loopStates.get(index) || false;

  if (isActive) {
    segmentDiv.classList.add('active');
  }

  segmentDiv.innerHTML = `
    <div class="segment-info">
      <span class="segment-time">Segment ${index + 1}: ${segment.start}s - ${segment.end}s</span>
      <label class="loop-label">
        <input type="checkbox" class="loop-checkbox" data-index="${index}" ${isLooping ? 'checked' : ''} />
        Loop
      </label>
    </div>
    <div class="segment-controls">
      <button data-index="${index}" class="play-segment" title="Play segment" style="display: ${isActive ? 'none' : 'inline-flex'}">${createPlayIcon()}</button>
      <button data-index="${index}" class="stop-segment" title="Stop playback" style="display: ${isActive ? 'inline-flex' : 'none'}">${createStopIcon()}</button>
      <button data-index="${index}" class="replay-segment" title="Replay segment from start">${createReplayIcon()}</button>
      <button data-index="${index}" class="delete-segment" title="Delete segment">${createDeleteIcon()}</button>
    </div>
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

  // Attach all event listeners
  attachSegmentListeners();
}

// Update all segment cards UI based on current playback state
async function updateSegmentCardsUI() {
  const videoId = getVideoId();
  if (!videoId) return;

  const segments = await getSegments(videoId);
  renderSegmentsList(segments);
}

// Attach event listeners to all segment controls
function attachSegmentListeners() {
  // Play buttons
  const playButtons = document.querySelectorAll(".play-segment");
  playButtons.forEach(button => {
    button.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopPropagation();

      const btn = e.currentTarget;
      const index = parseInt(btn.dataset.index);

      if (isNaN(index)) {
        console.error("Invalid index for play button");
        return;
      }

      const videoId = getVideoId();
      const segments = await getSegments(videoId);
      const segment = segments[index];

      if (segment) {
        playSegment(index, segment.start, segment.end);
      }
    });
  });

  // Stop buttons
  const stopButtons = document.querySelectorAll(".stop-segment");
  stopButtons.forEach(button => {
    button.addEventListener("click", () => {
      stopSegment();
    });
  });

  // Replay buttons
  const replayButtons = document.querySelectorAll(".replay-segment");
  replayButtons.forEach(button => {
    button.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopPropagation();

      const btn = e.currentTarget;
      const index = parseInt(btn.dataset.index);

      if (isNaN(index)) {
        console.error("Invalid index for replay button");
        return;
      }

      const videoId = getVideoId();
      const segments = await getSegments(videoId);
      const segment = segments[index];

      if (segment) {
        // Force replay from start, regardless of current state
        playSegment(index, segment.start, segment.end);
      }
    });
  });

  // Loop checkboxes
  const loopCheckboxes = document.querySelectorAll(".loop-checkbox");
  loopCheckboxes.forEach(checkbox => {
    checkbox.addEventListener("change", (e) => {
      const index = parseInt(e.target.dataset.index);
      loopStates.set(index, e.target.checked);
      console.log(`Segment ${index} loop: ${e.target.checked}`);
    });
  });

  // Delete buttons
  const deleteButtons = document.querySelectorAll(".delete-segment");
  deleteButtons.forEach(button => {
    button.addEventListener("click", async (e) => {
      e.preventDefault();
      e.stopPropagation();

      const btn = e.currentTarget;
      const index = parseInt(btn.dataset.index);

      if (isNaN(index)) {
        console.error("Invalid index for delete button");
        return;
      }

      const videoId = getVideoId();

      // Stop if deleting active segment
      if (activeSegmentIndex === index) {
        stopSegment();
      }

      await deleteSegmentByIndex(videoId, index);

      // Clean up loop state for deleted segment
      loopStates.delete(index);

      await loadSegments();
    });
  });
}

chrome.runtime.onMessage.addListener(async function(request) {
  console.log("Content script received message:", request);

  // Handle extension toggle
  if (request && request.type === 'toggleExtension') {
    if (request.enabled) {
      // Extension enabled - inject if not already present
      if (!document.getElementById(BUTTON_ID)) {
        setupButtonInjection();
      }
    } else {
      // Extension disabled - remove injected elements
      removeInjectedElements();
    }
    return;
  }

  // Handle page rendered
  if (request && request.type === 'pageRendered') {
    // Check if extension is enabled
    const result = await chrome.storage.local.get(['extensionEnabled']);
    const isEnabled = result.extensionEnabled !== false; // Default to true

    if (!isEnabled) {
      console.log("Extension is disabled, skipping injection");
      return;
    }

    const newVideoId = getVideoId();

    // If video ID changed, just reload segments instead of re-injecting everything
    if (newVideoId && newVideoId !== currentVideoId) {
      console.log(`Video navigation detected: ${currentVideoId} -> ${newVideoId}`);
      currentVideoId = newVideoId;

      // Stop any active playback when changing videos
      stopSegment();

      // Clear loop states for new video
      loopStates.clear();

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

function removeInjectedElements() {
  // Stop any active playback
  stopSegment();

  // Remove video event listeners
  const video = getVideoPlayer();
  if (video && seekedListener && videoListenersSetup) {
    video.removeEventListener('seeked', seekedListener);
    console.log("Removed seeked listener during cleanup");
  }

  // Remove button
  const button = document.getElementById(BUTTON_ID);
  if (button) {
    button.remove();
  }

  // Remove panel
  const panel = document.getElementById(PANEL_ID);
  if (panel) {
    panel.remove();
  }

  // Remove styles
  const styles = document.getElementById("custom-panel-styles");
  if (styles) {
    styles.remove();
  }

  // Disconnect observer
  if (observer) {
    observer.disconnect();
    observer = null;
  }

  // Reset video listeners flag so they can be set up again
  videoListenersSetup = false;
  seekedListener = null;

  console.log("Extension elements removed");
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

function injectButton(retryCount = 0) {
  const buttonsContainer = document.querySelector("#above-the-fold #top-level-buttons-computed");

  console.log("Attempting to inject button, container:", buttonsContainer);

  if (!buttonsContainer) {
    // Retry up to 5 times with increasing delays
    if (retryCount < 5) {
      const delay = 500 * (retryCount + 1); // 500ms, 1000ms, 1500ms, 2000ms, 2500ms
      console.log(`Buttons container not found, retrying in ${delay}ms (attempt ${retryCount + 1}/5)`);
      setTimeout(() => injectButton(retryCount + 1), delay);
      return;
    } else {
      console.error("Could not find buttons container after 5 retries");
      return;
    }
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

function injectPanel(retryCount = 0) {
  const bottomRow = document.querySelector("#bottom-row");

  console.log("Attempting to inject panel, bottom-row:", bottomRow);

  if (!bottomRow) {
    // Retry up to 5 times with increasing delays
    if (retryCount < 5) {
      const delay = 500 * (retryCount + 1); // 500ms, 1000ms, 1500ms, 2000ms, 2500ms
      console.log(`Bottom-row not found, retrying in ${delay}ms (attempt ${retryCount + 1}/5)`);
      setTimeout(() => injectPanel(retryCount + 1), delay);
      return;
    } else {
      console.error("Could not find #bottom-row element after 5 retries");
      return;
    }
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
      <div style="display: flex; gap: 8px; margin-bottom: 12px; width: 50%">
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

  // Setup video event listeners for manual seeking detection
  setupVideoListeners();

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
			all: unset;
      flex: 1;
			background: #ffffff1c;
			padding: 2px 20px;
			border-radius: 12px;
    }

    .save-segment-btn {
      padding: 8px 16px;
      background-color: #d4750633;
      color: #d47506;
      border: none;
      border-radius: 12px;
      cursor: pointer;
      font-weight: 500;
    }

    .save-segment-btn:hover {
      background-color: #d4750666;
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
      flex-direction: column;
      gap: 8px;
      padding: 12px;
      border: 1px solid #e0e0e033;
      border-radius: 12px;
      margin-bottom: 8px;
      width: 25%;
      background-color: var(--yt-spec-raised-background);
      transition: all 0.2s ease;
    }

    .segment-card.active {
      border-color: #065fd433;
			background: linear-gradient(to bottom, rgba(6, 95, 212, 0.15), transparent);
    }

    .segment-info {
      display: flex;
      flex-direction: column;
      gap: 4px;
    }

    .segment-time {
      font-size: 14px;
      font-weight: 500;
    }

    .loop-label {
      display: flex;
      align-items: center;
      gap: 4px;
      font-size: 12px;
      cursor: pointer;
    }

    .loop-checkbox {
      cursor: pointer;
    }

    .segment-controls {
      display: flex;
      gap: 4px;
    }

    .segment-controls button {
      min-width: 32px;
      width: 32px;
      height: 32px;
      padding: 0;
      border: none;
      border-radius: 50%;
      cursor: pointer;
      display: inline-flex;
      align-items: center;
      justify-content: center;
      transition: all 0.2s ease;
    }

    .segment-controls button svg {
      display: block;
    }

    .play-segment {
      background-color: #28a74533;
      color: #28a745;
    }

    .play-segment:hover {
      background-color: #28a74566;
      transform: scale(1.05);
    }

    .stop-segment {
      background-color: #dc354533;
      color: #dc3545;
    }

    .stop-segment:hover {
      background-color: #dc354566;
      transform: scale(1.05);
    }

    .replay-segment {
      background-color: #007bff33;
      color: #007bff;
    }

    .replay-segment:hover {
      background-color: #007bff66;
      transform: scale(1.05);
    }

    .delete-segment {
      background-color: #6c757d33;
      color: #6c757d;
    }

    .delete-segment:hover {
      background-color: #6c757d66;
      transform: scale(1.05);
    }

    .no-segments {
      color: #666;
      font-size: 14px;
      margin: 0;
    }
  `;
  document.head.appendChild(style);
}
