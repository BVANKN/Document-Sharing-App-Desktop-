# Quick Start Guide

## Prerequisites
- Node.js (v16 or higher)
- npm (v7 or higher)

## Getting Started

### 1. Install Dependencies
```bash
npm install
```

### 2. Run the Application
```bash
npm run dev
```

The Electron window will open automatically with the app running.

## First Steps

### Setting Up Your Device
1. Click the **⚙️ Settings** button in the top-right corner
2. Enter a unique **Device Name** for your device
3. Enter your **Email** address
4. These settings will be saved automatically

### Adding Files to Gallery
There are three ways to add files:

**Option 1: File Picker**
- Click the **"Add Files"** button in the Gallery section
- Select one or multiple files (JPG, PNG, ZIP)
- Files must be under 10MB each

**Option 2: Folder Picker**
- Click the **"Add Folder"** button
- Select a folder from your system

**Option 3: Drag & Drop**
- Drag files directly from your file explorer into the Gallery area
- Only valid files (JPG, PNG, ZIP under 10MB) will be added

### Using the Shelf
1. In the Gallery, find the file you want to add to the Shelf
2. Click **"Add to Shelf"** button on the file card
3. The file will appear in the Shelf canvas on the left
4. **Drag** the file card around to position it anywhere on the shelf
5. **Click on the file name** to edit it
6. Click **"Remove"** to take it off the shelf

### File Actions in Gallery
Each file card has three buttons:
- **Add to Shelf**: Adds the file to the Shelf canvas
- **Share**: (Disabled in this PoC version)
- **Remove**: Deletes the file from the Gallery (and Shelf if present)

## Features Demonstrated

✅ Drag-and-drop file upload  
✅ File validation (type and size)  
✅ Visual shelf with drag-to-arrange  
✅ Editable file names  
✅ Reference-only storage (no file copying)  
✅ Device configuration  
✅ Persistent storage using localStorage  

## Supported File Types
- Images: `.jpg`, `.jpeg`, `.png`
- Archives: `.zip`
- Folders

## File Size Limit
Maximum 10MB per file

## Data Storage
All data is stored locally in your browser's localStorage:
- File references (paths only, not file contents)
- Shelf item positions
- Device name and email
- Gallery file list

## Stopping the Application
1. Close the Electron window, or
2. Press `Ctrl+C` in the terminal where you ran `npm run dev`

## Troubleshooting

**App won't start:**
- Make sure all dependencies are installed: `npm install`
- Check that no other process is using the same ports

**Files not uploading:**
- Check file size (must be under 10MB)
- Verify file type is supported (JPG, PNG, ZIP, or folder)
- Try using the file picker instead of drag-and-drop

**Drag-and-drop not working:**
- Make sure you're dropping files in the Gallery area (right side)
- Ensure files meet the type and size requirements

## Development

To modify the app:
1. Edit files in `src/` for React components
2. Edit `electron/main.js` for Electron main process
3. Changes will hot-reload automatically

## Building for Production
```bash
npm run build
```

This will create optimized production builds in the `dist/` folder.
