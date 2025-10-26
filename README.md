# YouTube Segment Manager

A Chrome extension that allows you to save, replay, and loop specific time segments in YouTube videos.

## Features

- **Save Time Segments**: Easily save specific portions of YouTube videos with custom names
- **Quick Playback**: Click any saved segment to instantly jump to and play that section
- **Loop Controls**: Play segments once or loop them continuously
- **Replay Functionality**: Restart the current segment from the beginning
- **Visual Feedback**: Active segments are highlighted with a modern, clean UI
- **Persistent Storage**: All segments are saved and synced across your browser sessions

## Installation

### From Source
1. Download or clone this repository
2. Open Chrome and navigate to `chrome://extensions/`
3. Enable "Developer mode" in the top right corner
4. Click "Load unpacked" and select the extension directory
5. The extension icon will appear in your browser toolbar

### From Chrome Web Store
*(Coming soon)*

## Usage

1. **Navigate to any YouTube video**
   - The segment manager panel will appear on the right side of the video

2. **Save a segment**
   - Enter the start time (in seconds) in the first input field
   - Enter the end time (in seconds) in the second input field
   - Click the "Save" button
   - Optionally, rename the segment by clicking the edit icon

3. **Play a segment**
   - Click the play button (▶) on any saved segment
   - The video will jump to the start time and play until the end time
   - The active segment will be highlighted

4. **Loop a segment**
   - Click the loop button (🔁) to toggle looping on/off
   - When enabled, the segment will replay continuously

5. **Replay current segment**
   - Click the replay button (↻) to restart the current segment from the beginning

6. **Stop playback**
   - Click the stop button (⏹) to stop the current segment

7. **Delete a segment**
   - Click the delete button (🗑) to remove a saved segment

## Permissions

This extension requires the following permissions:

- **storage**: To save your segments across browser sessions
- **webNavigation**: To detect when you navigate to different YouTube videos
- **tabs**: To interact with YouTube video pages
- **host_permissions**: Access to `*.youtube.com` to inject the segment manager interface

## Privacy

This extension:
- Only runs on YouTube.com pages
- Stores all data locally in your browser
- Does not collect or transmit any personal information
- Does not track your browsing activity

## Development

### Project Structure
- `manifest.json` - Extension configuration
- `content.js` - Main content script for YouTube integration
- `background.js` - Service worker for extension lifecycle
- `popup.html` / `popup.js` - Extension popup interface
- `icon/` - Extension icons in various sizes

### Building from Source
No build process required - this is a pure JavaScript extension.

## Support

If you encounter any issues or have suggestions for improvements, please file an issue on the project repository.

## License

*(Add your license information here)*

## Version History

### 1.0.0
- Initial release
- Save and play time segments
- Loop and replay controls
- Modern UI with orange theme
- Persistent segment storage
