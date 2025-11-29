const formatBytes = (bytes) => {
  if (!bytes) return 'N/A'
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`
}

function ShareModal({
  file,
  devices,
  currentDeviceName,
  currentEmail,
  manualTarget,
  onManualTargetChange,
  onSelectDevice,
  onClose,
  shareState,
}) {
  if (!file) {
    return null
  }

  const onlineDevices = (devices || []).filter(
    (device) => device.deviceName !== currentDeviceName && device.online,
  )

  const busy = ['checking', 'connecting', 'transferring'].includes(shareState?.stage)

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/60 px-4">
      <div className="max-h-[90vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white p-6 shadow-2xl">
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">Share item</p>
            <h3 className="text-2xl font-bold text-gray-900">{file.name}</h3>
            <p className="text-sm text-gray-500">
              {file.type} • {formatBytes(file.size)}
            </p>
          </div>
          <button
            className="rounded-full bg-gray-100 px-3 py-1 text-sm text-gray-500 transition hover:bg-gray-200"
            onClick={onClose}
            disabled={busy}
          >
            Close
          </button>
        </div>

        <div className="mt-6 grid gap-6 md:grid-cols-2">
          <div className="rounded-xl border border-gray-200 p-4">
            <div className="mb-3 flex items-center justify-between">
              <div>
                <p className="font-semibold text-gray-900">Online devices ({onlineDevices.length})</p>
                <p className="text-xs text-gray-500">Registered with {currentEmail || 'this email'}</p>
              </div>
            </div>

            {onlineDevices.length === 0 && (
              <div className="rounded-lg border border-dashed border-gray-300 px-3 py-8 text-center text-sm text-gray-500">
                No other devices are online right now
              </div>
            )}

            <div className="space-y-3">
              {onlineDevices.map((device) => (
                <div
                  key={device.deviceName}
                  className="flex items-center justify-between rounded-lg border border-gray-200 px-3 py-2"
                >
                  <div>
                    <p className="font-semibold text-gray-900">{device.deviceName}</p>
                    <p className="text-xs text-gray-500">
                      Last seen {device.lastSeen ? new Date(device.lastSeen).toLocaleString() : '–'}
                    </p>
                  </div>
                  <button
                    className="rounded-lg bg-purple-600 px-3 py-1.5 text-sm text-white transition hover:bg-purple-700 disabled:bg-purple-400"
                    onClick={() => onSelectDevice(device.deviceName)}
                    disabled={busy}
                  >
                    Share
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="rounded-xl border border-gray-200 p-4">
            <p className="font-semibold text-gray-900">Share with a different device</p>
            <p className="text-xs text-gray-500">
              Enter any registered device name. Useful when sharing with a trusted device tied to a different email.
            </p>

            <div className="mt-4 space-y-3">
              <input
                type="text"
                placeholder="device-name"
                value={manualTarget}
                onChange={(e) => onManualTargetChange(e.target.value)}
                className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
              />
              <button
                className="w-full rounded-lg bg-blue-600 px-4 py-2 text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
                onClick={() => onSelectDevice(manualTarget.trim())}
                disabled={!manualTarget.trim() || busy}
              >
                Share with device
              </button>
            </div>
          </div>
        </div>

        {shareState && shareState.stage !== 'idle' && (
          <div className="mt-6 rounded-xl border border-gray-200 bg-gray-50 p-4">
            <div className="flex items-center justify-between">
              <div>
                <p className="font-semibold text-gray-900 capitalize">{shareState.stage}</p>
                <p className="text-sm text-gray-600">{shareState.message}</p>
              </div>
              {typeof shareState.progress === 'number' && (
                <p className="text-sm font-semibold text-gray-700">{Math.round(shareState.progress)}%</p>
              )}
            </div>
            {typeof shareState.progress === 'number' && (
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-gray-200">
                <div
                  className="h-full rounded-full bg-purple-600 transition-all"
                  style={{ width: `${Math.round(shareState.progress)}%` }}
                />
              </div>
            )}

            {Array.isArray(shareState.reasons) && shareState.reasons.length > 0 && (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-gray-600">
                {shareState.reasons.map((reason) => (
                  <li key={reason}>{reason}</li>
                ))}
              </ul>
            )}
          </div>
        )}
      </div>
    </div>
  )
}

export default ShareModal
