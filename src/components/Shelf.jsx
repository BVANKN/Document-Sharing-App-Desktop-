import { useState, useRef } from 'react'

function Shelf({ items, onRemoveFromShelf, onUpdatePosition }) {
  const [draggedItem, setDraggedItem] = useState(null)
  const [isDragging, setIsDragging] = useState(false)
  const shelfRef = useRef(null)

  const handleDragStart = (e, item) => {
    setDraggedItem(item)
    setIsDragging(true)
    e.dataTransfer.effectAllowed = 'move'
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    e.dataTransfer.dropEffect = 'move'
  }

  const handleDrop = (e) => {
    e.preventDefault()
    
    if (!draggedItem || !shelfRef.current) return

    const shelfRect = shelfRef.current.getBoundingClientRect()
    const x = e.clientX - shelfRect.left
    const y = e.clientY - shelfRect.top

    // Update item position
    onUpdatePosition(draggedItem.id, { x, y })
    
    setDraggedItem(null)
    setIsDragging(false)
  }

  const handleDragEnd = () => {
    setDraggedItem(null)
    setIsDragging(false)
  }

  const getFileIcon = (type) => {
    const icons = {
      'JPG': '🖼️',
      'JPEG': '🖼️',
      'PNG': '🖼️',
      'ZIP': '📦',
      'FOLDER': '📁'
    }
    return icons[type.toUpperCase()] || '📄'
  }

  return (
    <div className="flex flex-col h-full bg-white">
      <div className="p-4 bg-gray-100 border-b border-gray-300">
        <h2 className="text-xl font-bold">Shelf</h2>
        <p className="text-sm text-gray-600 mt-1">
          Drag items to arrange them ({items.length} items)
        </p>
      </div>

      <div
        ref={shelfRef}
        className={`flex-1 relative overflow-auto p-4 ${
          isDragging ? 'bg-blue-50' : 'bg-gray-50'
        }`}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
        style={{ minHeight: '300px' }}
      >
        {items.length === 0 && (
          <div className="flex items-center justify-center h-full">
            <div className="text-center text-gray-400">
              <p className="text-lg mb-2">Shelf is empty</p>
              <p className="text-sm">Add items from the Gallery</p>
            </div>
          </div>
        )}

        {items.map((item) => (
          <div
            key={item.id}
            draggable
            onDragStart={(e) => handleDragStart(e, item)}
            onDragEnd={handleDragEnd}
            className={`absolute cursor-move bg-white rounded-lg shadow-md border-2 border-gray-300 p-3 hover:shadow-lg transition ${
              draggedItem?.id === item.id ? 'opacity-50' : ''
            }`}
            style={{
              left: `${item.position?.x || 0}px`,
              top: `${item.position?.y || 0}px`,
              width: '160px'
            }}
          >
            <div className="flex flex-col items-center">
              <div className="text-4xl mb-2">{getFileIcon(item.type)}</div>
              <div className="w-full">
                <input
                  type="text"
                  value={item.name}
                  onChange={(e) => {
                    // Update name functionality
                    const updatedItem = { ...item, name: e.target.value }
                    onUpdatePosition(item.id, item.position, updatedItem.name)
                  }}
                  className="w-full text-sm font-semibold text-center border-b border-transparent hover:border-gray-300 focus:border-blue-500 focus:outline-none px-1 py-1 truncate"
                  title={item.name}
                />
                <p className="text-xs text-gray-500 text-center mt-1">{item.type}</p>
              </div>
              <button
                onClick={() => onRemoveFromShelf(item.id)}
                className="mt-3 w-full px-2 py-1 text-xs bg-red-500 text-white rounded hover:bg-red-600 transition"
              >
                Remove
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  )
}

export default Shelf
