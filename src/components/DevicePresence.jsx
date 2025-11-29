function DevicePresence({ devices, loading, lastUpdated }) {
  return (
    <div className="rounded-2xl border border-gray-200 bg-white p-4 shadow-sm">
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm font-semibold uppercase tracking-wide text-gray-500">Devices</p>
          <h3 className="text-xl font-bold text-gray-900">Same email</h3>
        </div>
        <p className="text-xs text-gray-500">
          {loading ? 'Refreshing…' : lastUpdated ? `Refreshed ${new Date(lastUpdated).toLocaleTimeString()}` : 'Not synced'}
        </p>
      </div>

      <div className="mt-4 space-y-3">
        {devices.length === 0 && (
          <div className="rounded-lg border border-dashed border-gray-300 px-3 py-6 text-center text-sm text-gray-500">
            No other devices registered yet.
          </div>
        )}
        {devices.map((device) => (
          <div
            key={device.deviceName}
            className="flex items-center justify-between rounded-lg border border-gray-100 bg-gray-50 px-3 py-2"
          >
            <div>
              <p className="font-semibold text-gray-900">{device.deviceName}</p>
              <p className="text-xs text-gray-500">
                {device.lastSeen ? `Last seen ${new Date(device.lastSeen).toLocaleString()}` : 'No activity yet'}
              </p>
            </div>
            <span
              className={`flex items-center gap-1 rounded-full px-2 py-1 text-xs font-semibold ${
                device.online ? 'bg-green-100 text-green-800' : 'bg-gray-200 text-gray-600'
              }`}
            >
              <span className={`h-2 w-2 rounded-full ${device.online ? 'bg-green-500' : 'bg-gray-400'}`} />
              {device.online ? 'Online' : 'Offline'}
            </span>
          </div>
        ))}
      </div>
    </div>
  )
}

export default DevicePresence
