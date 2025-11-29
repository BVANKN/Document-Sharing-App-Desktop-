function IncomingTransferPrompt({ request, onAccept, onDecline, isProcessing }) {
  if (!request) {
    return null
  }

  const { fromDevice, fileMeta } = request

  const formatFileSize = (bytes) => {
    if (!bytes) return 'N/A'
    if (bytes < 1024) return `${bytes} B`
    if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
  }

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-black/70 px-4">
      <div className="incoming-modal">
        <div className="incoming-head">
          <div>
            <p className="badge-soft">Incoming request</p>
            <h3 className="incoming-title">File transfer from {fromDevice}</h3>
            <p className="incoming-sub">Accept to download this file to this device.</p>
          </div>
        </div>

        <div className="incoming-card">
          <p className="card-title">File details</p>
          <p className="item-title mt-1">{fileMeta?.name}</p>
          <p className="item-sub">
            {fileMeta?.type || 'Unknown'} • {formatFileSize(fileMeta?.size)}
          </p>
        </div>

        <div className="incoming-actions">
          <button
            className="action-btn action-primary"
            onClick={onAccept}
            disabled={isProcessing}
          >
            {isProcessing ? 'Preparing…' : 'Accept'}
          </button>
          <button
            className="action-btn action-danger"
            onClick={onDecline}
            disabled={isProcessing}
          >
            Decline
          </button>
        </div>
      </div>
    </div>
  )
}

export default IncomingTransferPrompt
