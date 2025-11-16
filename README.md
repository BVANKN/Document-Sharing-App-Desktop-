# Shelf + Gallery Desktop PoC

A desktop application built with Electron, React, and Tailwind CSS for managing and organizing files visually.

## Features

### Shelf
- Drag-and-drop canvas for arranging files/images
- Flexible layout supporting 1-3 rows of items
- Editable file names
- Visual positioning with drag-to-place functionality

### Gallery
- Add files via file picker or drag-and-drop
- Support for JPG, PNG, ZIP files and folders
- File validation (max 10MB per file)
- File cards with icons and metadata
- Actions: Add to Shelf, Share (disabled in PoC), Remove

### Device Settings
- User-defined device name
- Associated email address
- Persistent storage using localStorage

## Business Rules Implemented

- **File Types**: JPG, PNG, ZIP, and folders
- **Max File Size**: 10MB
- **Upload Source**: Local storage with drag-and-drop support
- **Persistence**: Reference-only (stores file paths, not copies)
- **Metadata**: File name (editable), size, type

## Installation

```bash
npm install
```

## Running the App

```bash
npm run dev
```

This will start the Electron app in development mode with hot-reload enabled.

> **Note on Node.js versions**  
> Vite 7 expects either Node 20.19+ or 22.12+. macOS often ships with Node 21, which previously caused the dev server to hang during startup. The scripts now auto-load `scripts/polyfill-crypto-hash.cjs` so Node 21 users can run the app without manually switching Node versions.

## Building for Production

```bash
npm run build
```

## Project Structure

```
shelf-gallery-app/
├── electron/
│   ├── main.js          # Electron main process
│   └── preload.js       # Preload script for IPC
├── src/
│   ├── components/
│   │   ├── Gallery.jsx  # Gallery component
│   │   └── Shelf.jsx    # Shelf component
│   ├── App.jsx          # Main app component
│   ├── main.jsx         # React entry point
│   └── index.css        # Tailwind CSS imports
├── index.html           # HTML entry point
├── vite.config.js       # Vite configuration
├── tailwind.config.js   # Tailwind CSS configuration
└── package.json         # Dependencies and scripts
```

## Usage

1. **Configure Device Settings**: Click the Settings button in the header to set your device name and email
2. **Add Files**: 
   - Click "Add Files" or "Add Folder" in the Gallery
   - Or drag-and-drop files directly into the Gallery area
3. **Organize on Shelf**: Click "Add to Shelf" on any gallery item to add it to the shelf
4. **Arrange Items**: Drag items around on the shelf canvas to position them as desired
5. **Edit Names**: Click on file names in the shelf to edit them
6. **Remove Items**: Use the Remove button to delete items from Gallery or Shelf

## Technologies

- **Electron**: Desktop app framework
- **React**: UI library
- **Vite**: Build tool and dev server
- **Tailwind CSS**: Utility-first CSS framework
- **localStorage**: Client-side persistence

## Notes

- This is a Proof of Concept (PoC) implementation
- Share functionality is present but disabled
- Files are stored by reference only (no file copying)
- All data persists in browser localStorage
