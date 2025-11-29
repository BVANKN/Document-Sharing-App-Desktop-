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
  const stageLabel = shareState?.stage ? shareState.stage.charAt(0).toUpperCase() + shareState.stage.slice(1) : ''

  return (
    <div className="fixed inset-0 z-30 flex items-center justify-center bg-black/70 px-4">
      <div className="share-modal max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl p-6 shadow-2xl">
        <div className="share-header">
          <div>
            <p className="badge-soft">Share item</p>
            <h3 className="text-2xl font-bold text-gray-50">{file.name}</h3>
            <p className="text-sm text-gray-200">{file.type} • {formatBytes(file.size)}</p>
          </div>
          <div className="share-header-actions">
            <span className="pill pill-muted">Ready to send</span>
            <button className="chip-ghost" onClick={onClose} disabled={busy}>
              Close
            </button>
          </div>
        </div>

        <div className="mt-6 share-grid">
          <div className="share-card">
            <div className="card-head">
              <div>
                <p className="card-title">Online devices ({onlineDevices.length})</p>
                <p className="card-sub">Registered with {currentEmail || 'this email'}</p>
              </div>
            </div>

            {onlineDevices.length === 0 && (
              <div className="empty-card">No other devices are online right now</div>
            )}

            <div className="space-y-3">
              {onlineDevices.map((device) => (
                <div
                  key={device.deviceName}
                  className="share-list-item"
                >
                  <div>
                    <p className="item-title">{device.deviceName}</p>
                    <p className="item-sub">Last seen {device.lastSeen ? new Date(device.lastSeen).toLocaleString() : '–'}</p>
                  </div>
                  <button
                    className="action-btn action-share"
                    onClick={() => onSelectDevice(device.deviceName)}
                    disabled={busy}
                  >
                    Share
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="share-card">
            <p className="card-title">Share with a different device</p>
            <p className="card-sub">
              Enter any registered device name. Useful when sharing with a trusted device tied to a different email.
            </p>

            <div className="mt-4 space-y-3">
              <input
                type="text"
                placeholder="device-name"
                value={manualTarget}
                onChange={(e) => onManualTargetChange(e.target.value)}
                className="share-input"
              />
              <button
                className="action-btn action-primary w-full"
                onClick={() => onSelectDevice(manualTarget.trim())}
                disabled={!manualTarget.trim() || busy}
              >
                Share with device
              </button>
            </div>
          </div>
        </div>

        {shareState && shareState.stage !== 'idle' && (
          <div className="mt-6 share-card">
            <div className="flex items-center justify-between">
              <div>
                <p className="card-title capitalize">{stageLabel}</p>
                <p className="card-sub">{shareState.message}</p>
              </div>
              {typeof shareState.progress === 'number' && (
                <p className="text-sm font-semibold text-gray-100">{Math.round(shareState.progress)}%</p>
              )}
            </div>
            {typeof shareState.progress === 'number' && (
              <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-white/12">
                <div
                  className="h-full rounded-full bg-purple-400 transition-all"
                  style={{ width: `${Math.round(shareState.progress)}%` }}
                />
              </div>
            )}

            {Array.isArray(shareState.reasons) && shareState.reasons.length > 0 && (
              <ul className="mt-3 list-disc space-y-1 pl-5 text-sm text-gray-200">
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
