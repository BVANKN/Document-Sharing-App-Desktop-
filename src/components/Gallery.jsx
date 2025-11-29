import { useEffect, useRef, useState } from 'react'

const VALID_EXTENSIONS = ['jpg', 'jpeg', 'png', 'zip']
const MAX_FILE_SIZE = 10 * 1024 * 1024

const getElectronAPI = () =>
  typeof window !== 'undefined' && window.electronAPI ? window.electronAPI : null

const isValidExtension = (name = '') => {
  const ext = name.includes('.') ? name.split('.').pop().toLowerCase() : ''
  return VALID_EXTENSIONS.includes(ext)
}

const normalizeWebFile = (file) => {
  if (!file) return null

  if (!isValidExtension(file.name) || file.size > MAX_FILE_SIZE) {
    return null
  }

  const ext = file.name.split('.').pop().toUpperCase()

  return {
    path: file.path || file.webkitRelativePath || file.name,
    name: file.name,
    size: file.size,
    type: ext,
    rawFile: file,
  }
}

function Gallery({ files, onAddToShelf, onRemove, onFilesAdded, onShare, canShare }) {
  const [isDragging, setIsDragging] = useState(false)
  const fileInputRef = useRef(null)
  const folderInputRef = useRef(null)

  useEffect(() => {
    if (folderInputRef.current) {
      folderInputRef.current.setAttribute('webkitdirectory', 'true')
      folderInputRef.current.setAttribute('directory', 'true')
    }
  }, [])

  const electronAPI = getElectronAPI()

  const handleReveal = async (file) => {
    if (!file?.path) {
      alert('No file path stored for this item. Please re-import it on this device.')
      return
    }
    if (electronAPI?.revealFilePath) {
      const result = await electronAPI.revealFilePath(file.path)
      if (!result?.opened && result?.error) {
        alert(result.error)
      }
      return
    }
    // Fallback for cases where electron bridge is unavailable
    try {
      const encoded = file.path.startsWith('file://') ? file.path : `file://${file.path}`
      window.open(encoded)
    } catch (error) {
      alert('Unable to reveal this file. Please re-import it on this device.')
    }
  }

  const handleFileUpload = async () => {
    if (electronAPI?.openFileDialog) {
      try {
        const newFiles = await electronAPI.openFileDialog()
        if (newFiles && newFiles.length > 0) {
          onFilesAdded(newFiles)
        }
      } catch (error) {
        console.error('Error uploading files:', error)
      }
      return
    }

    fileInputRef.current?.click()
  }

  const handleFolderUpload = async () => {
    if (electronAPI?.openFolderDialog) {
      try {
        const folder = await electronAPI.openFolderDialog()
        if (folder) {
          onFilesAdded([folder])
        }
      } catch (error) {
        console.error('Error uploading folder:', error)
      }
      return
    }

    folderInputRef.current?.click()
  }

  const handleFileInputChange = (event) => {
    const selectedFiles = Array.from(event.target.files || [])
      .map(normalizeWebFile)
      .filter(Boolean)

    if (selectedFiles.length > 0) {
      onFilesAdded(selectedFiles)
    }

    event.target.value = ''
  }

  const handleFolderInputChange = (event) => {
    const folderFiles = Array.from(event.target.files || [])

    if (folderFiles.length === 0) {
      return
    }

    const relativePath = folderFiles[0].webkitRelativePath || folderFiles[0].name
    const folderName = relativePath.split('/')[0] || folderFiles[0].name || 'Folder'

    onFilesAdded([
      {
        path: folderName,
        name: folderName,
        size: 0,
        type: 'FOLDER',
      },
    ])

    event.target.value = ''
  }

  const handleDragOver = (e) => {
    e.preventDefault()
    setIsDragging(true)
  }

  const handleDragLeave = (e) => {
    e.preventDefault()
    setIsDragging(false)
  }

  const handleDrop = (e) => {
    e.preventDefault()
    setIsDragging(false)
    const normalizedFiles = Array.from(e.dataTransfer.files || [])
      .map(normalizeWebFile)
      .filter(Boolean)

    if (normalizedFiles.length > 0) {
      onFilesAdded(normalizedFiles)
    }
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

  const formatFileSize = (bytes) => {
    if (bytes === 0) return 'N/A'
    const k = 1024
    const sizes = ['Bytes', 'KB', 'MB']
    const i = Math.floor(Math.log(bytes) / Math.log(k))
    return Math.round(bytes / Math.pow(k, i) * 100) / 100 + ' ' + sizes[i]
  }

  return (
    <div className="flex flex-col h-full bg-gray-50 border-l border-gray-300">
      <div className="p-4 bg-white border-b border-gray-300">
        <h2 className="text-xl font-bold mb-3">Gallery</h2>
        <div className="flex gap-2">
          <button
            onClick={handleFileUpload}
            className="px-4 py-2 bg-blue-600 text-white rounded hover:bg-blue-700 transition"
          >
            Add Files
          </button>
          <button
            onClick={handleFolderUpload}
            className="px-4 py-2 bg-green-600 text-white rounded hover:bg-green-700 transition"
          >
            Add Folder
          </button>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          multiple
          onChange={handleFileInputChange}
          style={{ display: 'none' }}
        />
        <input
          ref={folderInputRef}
          type="file"
          onChange={handleFolderInputChange}
          style={{ display: 'none' }}
        />
      </div>

      <div
        className={`flex-1 overflow-y-auto p-4 ${
          isDragging ? 'bg-blue-50 border-2 border-dashed border-blue-400' : ''
        }`}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
      >
        {isDragging && (
          <div className="flex items-center justify-center h-full">
            <p className="text-xl text-gray-500">Drop files here...</p>
          </div>
        )}
        
        {!isDragging && files.length === 0 && (
          <div className="flex flex-col items-center justify-center h-full text-gray-400">
            <p className="text-lg mb-2">No files yet</p>
            <p className="text-sm">Click "Add Files" or drag files here</p>
          </div>
        )}

        {!isDragging && files.length > 0 && (
          <div className="grid grid-cols-1 gap-3">
            {files.map((file) => (
              <div
                key={file.id}
                className="bg-white p-3 rounded-lg shadow-sm border border-gray-200 hover:shadow-md transition"
              >
                <div className="flex items-start gap-3">
                  <div className="text-3xl">{getFileIcon(file.type)}</div>
                  <div className="flex-1 min-w-0">
                    <h3 className="font-semibold text-sm truncate">{file.name}</h3>
                    <p className="text-xs text-gray-500">
                      {file.type} • {formatFileSize(file.size)}
                    </p>
                    {file.path && (
                      <button
                        onClick={() => handleReveal(file)}
                        className="mt-1 text-xs text-blue-600 underline hover:text-blue-700"
                      >
                        Open in folder
                      </button>
                    )}
                  </div>
                </div>
                <div className="card-actions">
                  <button
                    onClick={() => onAddToShelf(file)}
                    className="action-btn action-primary"
                  >
                    Add to Shelf
                  </button>
                  {onShare && (
                    <button
                      onClick={() => canShare && onShare(file)}
                      disabled={!canShare}
                      className={`action-btn action-share ${
                        canShare ? '' : 'action-disabled'
                      }`}
                      title={
                        canShare
                          ? 'Share file with another registered device'
                          : 'Register this device before sharing files'
                      }
                    >
                      Share
                    </button>
                  )}
                  <button
                    onClick={() => onRemove(file.id)}
                    className="action-btn action-danger"
                  >
                    Remove
                  </button>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  )
}

Gallery.defaultProps = {
  canShare: false,
  onShare: null,
}

export default Gallery
