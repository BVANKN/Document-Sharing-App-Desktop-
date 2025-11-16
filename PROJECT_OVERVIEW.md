# Shelf + Gallery Desktop PoC - Project Overview

## 🎯 Project Goal
Create a bare-bones desktop application where users can upload local files/images and arrange them by priority or preference using a visual shelf interface.

## 📦 What's Included

### Core Application Files
```
shelf-gallery-app/
├── electron/               # Electron process files
│   ├── main.js            # Main process with IPC handlers
│   └── preload.js         # Preload script for secure IPC
├── src/                   # React application
│   ├── components/
│   │   ├── Gallery.jsx    # File gallery component
│   │   └── Shelf.jsx      # Drag-and-drop shelf canvas
│   ├── App.jsx            # Main app with state management
│   ├── main.jsx           # React entry point
│   └── index.css          # Tailwind CSS imports
├── index.html             # HTML entry point
├── vite.config.js         # Vite + Electron configuration
├── tailwind.config.js     # Tailwind CSS configuration
└── package.json           # Dependencies and scripts
```

### Documentation Files
- **README.md**: Complete project documentation
- **QUICKSTART.md**: Step-by-step user guide
- **REQUIREMENTS_CHECKLIST.md**: Verification of all requirements
- **PROJECT_OVERVIEW.md**: This file

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Run the app
npm run dev
```

The Electron window will open with the application running.

## 🎨 Features Implemented

### Shelf (Left Side - 2/3 width)
- ✅ Drag-and-drop canvas for file arrangement
- ✅ Items can be positioned anywhere
- ✅ Editable file names (click to edit)
- ✅ Visual feedback during dragging
- ✅ Remove items from shelf

### Gallery (Right Side - 1/3 width)
- ✅ File upload via button (JPG, PNG, ZIP)
- ✅ Folder upload via button
- ✅ Drag-and-drop file upload
- ✅ File cards with icons and metadata
- ✅ Three actions per file:
  - Add to Shelf
  - Share (disabled in PoC)
  - Remove from gallery

### Device Settings
- ✅ User-defined device name
- ✅ Associated email address
- ✅ Persistent storage

### File Validation
- ✅ Type validation (JPG, PNG, ZIP, folders only)
- ✅ Size validation (max 10MB)
- ✅ Automatic filtering of invalid files

### Data Persistence
- ✅ Reference-only storage (no file copying)
- ✅ localStorage for session persistence
- ✅ Maintains shelf positions across restarts
- ✅ Preserves device settings

## 🛠 Technology Stack

| Component | Technology |
|-----------|-----------|
| Desktop Framework | Electron 39.x |
| UI Library | React 19.x |
| Styling | Tailwind CSS 4.x |
| Build Tool | Vite 7.x |
| Language | JavaScript (ES6+) |

## 📋 Business Rules Compliance

✅ **File Types**: JPG, PNG, ZIP, Folders  
✅ **Max Size**: 10MB per file  
✅ **Storage**: Reference-only (no cloning)  
✅ **Metadata**: File name (editable), size, type  
✅ **Device ID**: User-defined name + email  
✅ **Upload**: Local storage with drag-and-drop  

## 🎯 Use Cases

1. **Add Files to Gallery**
   - Click "Add Files" or "Add Folder"
   - Or drag files into Gallery area
   - Files appear as cards with metadata

2. **Organize on Shelf**
   - Click "Add to Shelf" on any gallery item
   - Drag item to desired position on shelf
   - Edit name by clicking on it

3. **Manage Files**
   - Remove from Gallery (also removes from Shelf)
   - Remove from Shelf only
   - All changes persist automatically

4. **Configure Device**
   - Click Settings button
   - Enter device name and email
   - Settings saved automatically

## 🔒 Security & Privacy

- No file contents are copied or stored
- Only file references (paths) are stored locally
- All data stays on the user's machine
- No network requests or cloud sync

## 🧪 Testing the App

After running `npm run dev`:

1. **Test File Upload**
   - Try all three upload methods (file button, folder button, drag-drop)
   - Verify only valid files are accepted
   - Test with files over 10MB (should be rejected)

2. **Test Shelf Functionality**
   - Add multiple items to shelf
   - Drag them to different positions
   - Edit file names
   - Remove items

3. **Test Persistence**
   - Add files and arrange on shelf
   - Close and reopen the app
   - Verify everything is preserved

4. **Test Device Settings**
   - Set device name and email
   - Close and reopen
   - Verify settings are saved

## 📊 Performance Notes

- Lightweight: Only stores file references
- Fast: No file copying or processing
- Efficient: Uses native Electron file dialogs
- Responsive: React with optimized re-renders

## 🔄 Development Workflow

1. **Make changes** to files in `src/` or `electron/`
2. **Save** - Changes hot-reload automatically
3. **Test** - See changes immediately in the Electron window
4. **Build** - Run `npm run build` for production

## 📝 PoC Limitations

As per requirements, this is a Proof of Concept with:
- Basic UI (functional over fancy)
- No cloud sync or multi-device support
- Share feature present but disabled
- Simple file validation
- Local-only storage

## 🎓 Learning Resources

- [Electron Documentation](https://www.electronjs.org/docs)
- [React Documentation](https://react.dev)
- [Tailwind CSS Documentation](https://tailwindcss.com/docs)
- [Vite Documentation](https://vitejs.dev)

## 💡 Future Enhancements (Beyond PoC)

Potential additions for a full product:
- Image thumbnails/previews
- Grid layout option for shelf
- Search and filter in gallery
- Export/import shelf arrangements
- Keyboard shortcuts
- Multi-select operations
- Undo/redo functionality
- Cloud sync capability
- Share functionality implementation
- More file type support

## 🙏 Support

For questions or issues:
1. Check **QUICKSTART.md** for common solutions
2. Review **README.md** for detailed information
3. Verify **REQUIREMENTS_CHECKLIST.md** for feature status

---

**Status**: ✅ Complete and Ready to Use  
**Last Updated**: November 15, 2025  
**Version**: 1.0.0 (PoC)
