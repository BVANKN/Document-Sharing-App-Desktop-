import { useState, useEffect } from 'react'
import Shelf from './components/Shelf'
import Gallery from './components/Gallery'

function App() {
  const [galleryFiles, setGalleryFiles] = useState([])
  const [shelfItems, setShelfItems] = useState([])
  const [deviceName, setDeviceName] = useState('')
  const [deviceEmail, setDeviceEmail] = useState('')
  const [showSettings, setShowSettings] = useState(false)

  // Load data from localStorage on mount
  useEffect(() => {
    const savedGallery = localStorage.getItem('galleryFiles')
    const savedShelf = localStorage.getItem('shelfItems')
    const savedDeviceName = localStorage.getItem('deviceName')
    const savedDeviceEmail = localStorage.getItem('deviceEmail')

    if (savedGallery) setGalleryFiles(JSON.parse(savedGallery))
    if (savedShelf) setShelfItems(JSON.parse(savedShelf))
    if (savedDeviceName) setDeviceName(savedDeviceName)
    if (savedDeviceEmail) setDeviceEmail(savedDeviceEmail)
  }, [])

  // Save to localStorage whenever data changes
  useEffect(() => {
    localStorage.setItem('galleryFiles', JSON.stringify(galleryFiles))
  }, [galleryFiles])

  useEffect(() => {
    localStorage.setItem('shelfItems', JSON.stringify(shelfItems))
  }, [shelfItems])

  useEffect(() => {
    if (deviceName) localStorage.setItem('deviceName', deviceName)
  }, [deviceName])

  useEffect(() => {
    if (deviceEmail) localStorage.setItem('deviceEmail', deviceEmail)
  }, [deviceEmail])

  const handleFilesAdded = (newFiles) => {
    const filesWithIds = newFiles.map(file => ({
      ...file,
      id: `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`
    }))
    setGalleryFiles(prev => [...prev, ...filesWithIds])
  }

  const handleRemoveFromGallery = (fileId) => {
    setGalleryFiles(prev => prev.filter(f => f.id !== fileId))
    // Also remove from shelf if present
    setShelfItems(prev => prev.filter(item => item.id !== fileId))
  }

  const handleAddToShelf = (file) => {
    // Check if already in shelf
    if (shelfItems.find(item => item.id === file.id)) {
      return
    }

    // Add to shelf with initial position
    const newItem = {
      ...file,
      position: {
        x: Math.random() * 300,
        y: Math.random() * 200
      }
    }
    setShelfItems(prev => [...prev, newItem])
  }

  const handleRemoveFromShelf = (itemId) => {
    setShelfItems(prev => prev.filter(item => item.id !== itemId))
  }

  const handleUpdatePosition = (itemId, position, newName) => {
    setShelfItems(prev => prev.map(item => {
      if (item.id === itemId) {
        const updates = { position }
        if (newName !== undefined) {
          updates.name = newName
          // Also update in gallery
          setGalleryFiles(gFiles => gFiles.map(f => 
            f.id === itemId ? { ...f, name: newName } : f
          ))
        }
        return { ...item, ...updates }
      }
      return item
    }))
  }

  return (
    <div className="h-screen flex flex-col bg-gray-100">
      {/* Header */}
      <header className="bg-blue-600 text-white p-4 shadow-md">
        <div className="flex items-center justify-between">
          <div>
            <h1 className="text-2xl font-bold">Shelf + Gallery PoC</h1>
            {deviceName && (
              <p className="text-sm text-blue-100">
                Device: {deviceName} {deviceEmail && `(${deviceEmail})`}
              </p>
            )}
          </div>
          <button
            onClick={() => setShowSettings(!showSettings)}
            className="px-4 py-2 bg-blue-700 rounded hover:bg-blue-800 transition"
          >
            ⚙️ Settings
          </button>
        </div>
      </header>

      {/* Settings Panel */}
      {showSettings && (
        <div className="bg-yellow-50 border-b border-yellow-200 p-4">
          <h3 className="font-bold mb-3">Device Settings</h3>
          <div className="grid grid-cols-2 gap-4 max-w-2xl">
            <div>
              <label className="block text-sm font-medium mb-1">Device Name</label>
              <input
                type="text"
                value={deviceName}
                onChange={(e) => setDeviceName(e.target.value)}
                placeholder="Enter unique device name"
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
            <div>
              <label className="block text-sm font-medium mb-1">Email</label>
              <input
                type="email"
                value={deviceEmail}
                onChange={(e) => setDeviceEmail(e.target.value)}
                placeholder="Enter email"
                className="w-full px-3 py-2 border border-gray-300 rounded focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>
          </div>
        </div>
      )}

      {/* Main Content */}
      <div className="flex-1 flex overflow-hidden">
        {/* Shelf - Takes 2/3 of the space */}
        <div className="flex-[2] overflow-hidden">
          <Shelf
            items={shelfItems}
            onRemoveFromShelf={handleRemoveFromShelf}
            onUpdatePosition={handleUpdatePosition}
          />
        </div>

        {/* Gallery - Takes 1/3 of the space */}
        <div className="flex-[1] overflow-hidden">
          <Gallery
            files={galleryFiles}
            onAddToShelf={handleAddToShelf}
            onRemove={handleRemoveFromGallery}
            onFilesAdded={handleFilesAdded}
          />
        </div>
      </div>

      {/* Footer */}
      <footer className="bg-gray-800 text-white text-center py-2 text-sm">
        <p>Desktop PoC - File types: JPG, PNG, ZIP, Folders • Max size: 10MB • Reference-only storage</p>
      </footer>
    </div>
  )
}

export default App
