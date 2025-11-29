function RegistrationGate({
  deviceName,
  deviceEmail,
  onDeviceNameChange,
  onDeviceEmailChange,
  onRegister,
  isRegistering,
  errorMessage,
}) {
  const isDisabled = !deviceName.trim() || !deviceEmail.trim() || isRegistering

  return (
    <div className="fixed inset-0 z-40 flex items-center justify-center bg-slate-900/80 px-4">
      <div className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-2xl">
        <div className="mb-5 text-center">
          <p className="text-sm font-semibold uppercase tracking-wide text-blue-600">Shelf + Gallery</p>
          <h2 className="text-2xl font-bold text-gray-900">Register this device</h2>
          <p className="mt-2 text-sm text-gray-600">
            Device access is locked until you provide an email and unique device name and register successfully
            with the Shelf Gallery server.
          </p>
        </div>

        <div className="space-y-4">
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Email address</label>
            <input
              type="email"
              value={deviceEmail}
              onChange={(e) => onDeviceEmailChange(e.target.value)}
              placeholder="user@example.com"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
            />
          </div>
          <div>
            <label className="mb-1 block text-sm font-medium text-gray-700">Device name</label>
            <input
              type="text"
              value={deviceName}
              onChange={(e) => onDeviceNameChange(e.target.value)}
              placeholder="e.g. bharath-iphone, bharath-macbook"
              className="w-full rounded-lg border border-gray-300 px-3 py-2 text-gray-900 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-200"
            />
          </div>
        </div>

        {errorMessage && (
          <div className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
            {errorMessage}
          </div>
        )}

        <button
          className="mt-6 w-full rounded-lg bg-blue-600 px-4 py-2.5 text-white transition hover:bg-blue-700 disabled:cursor-not-allowed disabled:bg-blue-300"
          onClick={onRegister}
          disabled={isDisabled}
        >
          {isRegistering ? 'Registering…' : 'Register & Continue'}
        </button>

        <p className="mt-4 text-center text-xs text-gray-500">
          Server: https://shelf-gallery-app-server.onrender.com
        </p>
      </div>
    </div>
  )
}

export default RegistrationGate
