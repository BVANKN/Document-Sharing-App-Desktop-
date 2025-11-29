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
      <div className="w-full max-w-lg rounded-2xl bg-white p-6 shadow-2xl">
        <p className="text-sm font-semibold uppercase tracking-wide text-purple-600">Incoming request</p>
        <h3 className="mt-1 text-2xl font-bold text-gray-900">
          There is a file transfer request from {fromDevice}
        </h3>
        <p className="mt-3 text-sm text-gray-600">Accept the request to download the file to this device.</p>

        <div className="mt-4 rounded-xl border border-gray-200 bg-gray-50 p-4">
          <p className="text-sm font-semibold text-gray-800">File details</p>
          <p className="mt-1 text-gray-900">{fileMeta?.name}</p>
          <p className="text-sm text-gray-500">
            {fileMeta?.type || 'Unknown'} • {formatFileSize(fileMeta?.size)}
          </p>
        </div>

        <div className="mt-6 flex flex-wrap gap-3">
          <button
            className="flex-1 rounded-lg bg-green-600 px-4 py-2 text-white transition hover:bg-green-700 disabled:cursor-not-allowed disabled:bg-green-300"
            onClick={onAccept}
            disabled={isProcessing}
          >
            {isProcessing ? 'Preparing…' : 'Accept'}
          </button>
          <button
            className="flex-1 rounded-lg bg-gray-200 px-4 py-2 text-gray-700 transition hover:bg-gray-300 disabled:cursor-not-allowed disabled:bg-gray-200"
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
