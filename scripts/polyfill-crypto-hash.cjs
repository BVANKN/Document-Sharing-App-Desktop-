const cryptoModule = require('node:crypto')
const { createHash, webcrypto } = cryptoModule

function ensureCrypto() {
  return globalThis.crypto || webcrypto || null
}

function normalizeInput(data) {
  if (typeof data === 'string') {
    return data
  }

  if (Buffer.isBuffer(data)) {
    return data
  }

  if (ArrayBuffer.isView(data)) {
    return Buffer.from(data.buffer, data.byteOffset, data.byteLength)
  }

  if (data instanceof ArrayBuffer) {
    return Buffer.from(data)
  }

  return Buffer.from(String(data ?? ''))
}

function install() {
  attachHash(cryptoModule)

  const cryptoGlobal = ensureCrypto()
  if (!cryptoGlobal) {
    return
  }

  const proto = Object.getPrototypeOf(cryptoGlobal) || cryptoGlobal
  attachHash(proto)
}

function attachHash(target) {
  if (!target || typeof target !== 'object' || typeof target.hash === 'function') {
    return
  }

  Object.defineProperty(target, 'hash', {
    value(algorithm, data, outputEncoding = 'buffer') {
      const hash = createHash(algorithm)
      hash.update(normalizeInput(data))

      const encoding =
        typeof outputEncoding === 'string' && outputEncoding !== 'buffer'
          ? outputEncoding
          : undefined

      const digest = hash.digest(encoding)

      if (encoding) {
        return digest
      }

      return Buffer.isBuffer(digest) ? digest : Buffer.from(digest)
    },
    configurable: true,
    writable: true,
  })
}

try {
  install()
} catch (error) {
  console.warn('[polyfill-crypto-hash] Failed to install polyfill:', error)
}
