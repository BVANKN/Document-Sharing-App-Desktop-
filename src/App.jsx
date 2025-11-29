import { useState, useEffect, useRef, useCallback } from "react";
import Shelf from "./components/Shelf";
import Gallery from "./components/Gallery";
import RegistrationGate from "./components/RegistrationGate";
import ShareModal from "./components/ShareModal";
import IncomingTransferPrompt from "./components/IncomingTransferPrompt";
import DevicePresence from "./components/DevicePresence";

const API_BASE_URL = "https://shelf-gallery-app-server.onrender.com";
const WS_URL = "wss://shelf-gallery-app-server.onrender.com/ws";
const CHUNK_SIZE = 16 * 1024;

const getElectronAPI = () =>
  typeof window !== "undefined" ? window.electronAPI || null : null;

const base64ToArrayBuffer = (base64) => {
  const binary = atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i += 1) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes.buffer;
};

const arrayBufferToBase64 = (buffer) => {
  let binary = "";
  const bytes = new Uint8Array(buffer);
  for (let i = 0; i < bytes.length; i += 1) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
};

const createInitialShareState = () => ({
  stage: "idle",
  message: "",
  targetDevice: null,
  progress: null,
  reasons: [],
  transferId: null,
});

function App() {
  const [galleryFiles, setGalleryFiles] = useState([]);
  const [shelfItems, setShelfItems] = useState([]);
  const [deviceName, setDeviceName] = useState("");
  const [deviceEmail, setDeviceEmail] = useState("");
  const [showSettings, setShowSettings] = useState(false);
  const [isRegistering, setIsRegistering] = useState(false);
  const [registrationError, setRegistrationError] = useState("");
  const [isRegistered, setIsRegistered] = useState(false);

  const [wsConnectionStatus, setWsConnectionStatus] = useState("disconnected");
  const [deviceList, setDeviceList] = useState([]);
  const [devicesLoading, setDevicesLoading] = useState(false);
  const [lastDevicesRefresh, setLastDevicesRefresh] = useState(null);
  const [shareModalFile, setShareModalFile] = useState(null);
  const [manualShareTarget, setManualShareTarget] = useState("");
  const [shareState, setShareState] = useState(createInitialShareState);
  const [incomingRequest, setIncomingRequest] = useState(null);
  const [incomingStatus, setIncomingStatus] = useState({
    stage: "idle",
    message: "",
    progress: 0,
  });
  const [incomingProcessing, setIncomingProcessing] = useState(false);
  const [transferBanner, setTransferBanner] = useState(null);

  const hydratedRef = useRef(false);

  const wsRef = useRef(null);
  const reconnectTimerRef = useRef(null);
  const peerRef = useRef(null);
  const dataChannelRef = useRef(null);
  const fileDataCacheRef = useRef(new Map());
  const currentTransferRef = useRef(null);
  const incomingChunksRef = useRef([]);
  const incomingMetaRef = useRef(null);
  const incomingBytesRef = useRef(0);
  const lastFailedTransferRef = useRef(null);
  const shareStateRef = useRef(shareState);
  const pendingCandidatesRef = useRef(new Map());
  const handshakeTimerRef = useRef(null);
  const handshakeReasonRef = useRef(null);
  const iceDisconnectTimerRef = useRef(null);
  const reconnectAttemptRef = useRef(0);
  const wsStatusRef = useRef(wsConnectionStatus);
  const addReceivedFileToGallery = useCallback(
    (meta, buffer, savedPath = null) => {
      if (!meta?.name) return;
      const id = `rx-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
      const inferredType =
        meta.type ||
        (meta.name.includes(".")
          ? meta.name.split(".").pop().toUpperCase()
          : "FILE");
      const size =
        typeof meta.size === "number"
          ? meta.size
          : buffer?.byteLength || buffer?.length || 0;
      const entry = {
        id,
        name: meta.name,
        size,
        type: inferredType,
        path: savedPath || meta.path || meta.name,
      };
      setGalleryFiles((prev) => [...prev, entry]);
      if (buffer) {
        const arrayBuffer = buffer.buffer ? buffer.buffer : buffer;
        fileDataCacheRef.current.set(id, arrayBuffer);
      }
    },
    []
  );
  const incomingStatusRef = useRef(incomingStatus);
  const shareModalFileRef = useRef(shareModalFile);
  const signalRetryTimersRef = useRef(new Map());

  const queueIceCandidate = useCallback((transferId, candidate) => {
    if (!transferId || !candidate) return;
    const existing = pendingCandidatesRef.current.get(transferId) || [];
    existing.push(candidate);
    pendingCandidatesRef.current.set(transferId, existing);
  }, []);

  const flushPendingCandidates = useCallback((transferId) => {
    const peer = peerRef.current;
    if (!peer || !peer.remoteDescription || !transferId) {
      return;
    }
    const queued = pendingCandidatesRef.current.get(transferId);
    if (!queued || queued.length === 0) {
      return;
    }
    queued.forEach((candidate) => {
      peer
        .addIceCandidate(new RTCIceCandidate(candidate))
        .catch((error) => console.error("ICE_CANDIDATE_FLUSH_ERROR", error));
    });
    pendingCandidatesRef.current.delete(transferId);
  }, []);

  const electronAPI = getElectronAPI();

  useEffect(() => {
    shareStateRef.current = shareState;
  }, [shareState]);

  useEffect(() => {
    wsStatusRef.current = wsConnectionStatus;
  }, [wsConnectionStatus]);

  const clearIceDisconnectTimer = useCallback(() => {
    if (iceDisconnectTimerRef.current) {
      clearTimeout(iceDisconnectTimerRef.current);
      iceDisconnectTimerRef.current = null;
    }
  }, []);

  useEffect(() => {
    incomingStatusRef.current = incomingStatus;
  }, [incomingStatus]);

  useEffect(() => {
    shareModalFileRef.current = shareModalFile;
  }, [shareModalFile]);

  useEffect(() => {
    if (!transferBanner) return undefined;
    const timeout = setTimeout(() => setTransferBanner(null), 4000);
    return () => clearTimeout(timeout);
  }, [transferBanner]);

  useEffect(() => {
    if (
      !incomingStatus.stage ||
      ["idle", "receiving"].includes(incomingStatus.stage)
    ) {
      return undefined;
    }
    const timeout = setTimeout(
      () => setIncomingStatus({ stage: "idle", message: "", progress: 0 }),
      5000
    );
    return () => clearTimeout(timeout);
  }, [incomingStatus.stage]);

  useEffect(() => {
    const savedGallery = localStorage.getItem("galleryFiles");
    const savedShelf = localStorage.getItem("shelfItems");
    const savedDeviceName = localStorage.getItem("deviceName");
    const savedDeviceEmail = localStorage.getItem("deviceEmail");
    const savedRegistration = localStorage.getItem("deviceRegistered");

    if (savedGallery) setGalleryFiles(JSON.parse(savedGallery));
    if (savedShelf) setShelfItems(JSON.parse(savedShelf));
    if (savedDeviceName) setDeviceName(savedDeviceName);
    if (savedDeviceEmail) setDeviceEmail(savedDeviceEmail);
    if (savedRegistration === "true") {
      setIsRegistered(true);
    }
    hydratedRef.current = true;
  }, []);

  useEffect(() => {
    const MAX_BASE64_PERSIST = 1_000_000; // ~0.75MB of raw data
    const persistable = galleryFiles.map(
      ({ id, name, size, type, path, base64 }) => ({
        id,
        name,
        size,
        type,
        path,
        base64: base64 && base64.length <= MAX_BASE64_PERSIST ? base64 : null,
      })
    );
    try {
      localStorage.setItem("galleryFiles", JSON.stringify(persistable));
    } catch (error) {
      console.warn("GALLERY_PERSIST_ERROR", error);
      setTransferBanner(
        (prev) =>
          prev || {
            type: "error",
            message: "Storage full. New items will stay for this session only.",
            timestamp: Date.now(),
          }
      );
    }
  }, [galleryFiles]);

  useEffect(() => {
    localStorage.setItem("shelfItems", JSON.stringify(shelfItems));
  }, [shelfItems]);

  const handleDeviceNameChange = useCallback(
    (value) => {
      if (hydratedRef.current && isRegistered) {
        setIsRegistered(false);
        localStorage.removeItem("deviceRegistered");
      }
      setDeviceName(value);
      if (value) localStorage.setItem("deviceName", value);
    },
    [isRegistered]
  );

  const handleDeviceEmailChange = useCallback(
    (value) => {
      if (hydratedRef.current && isRegistered) {
        setIsRegistered(false);
        localStorage.removeItem("deviceRegistered");
      }
      setDeviceEmail(value);
      if (value) localStorage.setItem("deviceEmail", value);
    },
    [isRegistered]
  );

  const cacheFileBuffer = useCallback((id, rawFile) => {
    if (!rawFile) return;
    rawFile
      .arrayBuffer()
      .then((buffer) => fileDataCacheRef.current.set(id, buffer))
      .catch((error) => console.error("CACHE_FILE_BUFFER_ERROR", error));
  }, []);

  const getFileBuffer = useCallback(
    async (file) => {
      if (!file?.id) {
        throw new Error("Missing file metadata");
      }
      if (fileDataCacheRef.current.has(file.id)) {
        return fileDataCacheRef.current.get(file.id);
      }
      if (file.base64) {
        const bufferFromBase64 = base64ToArrayBuffer(file.base64);
        fileDataCacheRef.current.set(file.id, bufferFromBase64);
        return bufferFromBase64;
      }
      const attemptRead = async (path) => {
        const base64 = await electronAPI.readFileBase64(path);
        const buffer = base64ToArrayBuffer(base64);
        fileDataCacheRef.current.set(file.id, buffer);
        return buffer;
      };

      const reselectAndUpdate = async (reasonMessage) => {
        if (!electronAPI?.openFileDialog) {
          throw new Error(reasonMessage);
        }
        const picked = await electronAPI.openFileDialog();
        const replacement = Array.isArray(picked) ? picked[0] : picked;
        if (!replacement?.path) {
          throw new Error(reasonMessage);
        }
        const updated = {
          ...file,
          path: replacement.path,
          name: file.name || replacement.name,
          size: replacement.size || file.size,
          type: replacement.type || file.type,
        };
        setGalleryFiles((prev) =>
          prev.map((f) => (f.id === file.id ? updated : f))
        );
        setShelfItems((prev) =>
          prev.map((f) => (f.id === file.id ? { ...f, ...updated } : f))
        );
        return attemptRead(replacement.path);
      };

      if (electronAPI?.readFileBase64) {
        if (file.path) {
          try {
            return await attemptRead(file.path);
          } catch (readError) {
            return reselectAndUpdate(
              `File path is stale. Please pick ${
                file.name || "the file"
              } again to share it.`
            );
          }
        }
        return reselectAndUpdate(
          `Missing a valid path for ${
            file.name || "this file"
          }. Please pick it again to share.`
        );
      }

      throw new Error(
        "Unable to read file data. Re-import this file from disk on this device."
      );
    },
    [electronAPI]
  );

  const clearHandshakeTimer = useCallback(() => {
    if (handshakeTimerRef.current) {
      clearTimeout(handshakeTimerRef.current);
      handshakeTimerRef.current = null;
    }
    handshakeReasonRef.current = null;
  }, []);

  const setHandshakeTimeout = useCallback(
    (reason, ms, onTimeout) => {
      clearHandshakeTimer();
      handshakeReasonRef.current = reason;
      handshakeTimerRef.current = setTimeout(() => {
        handshakeReasonRef.current = null;
        onTimeout?.();
      }, ms);
    },
    [clearHandshakeTimer]
  );

  const logTransferDebug = useCallback((label, extra = {}) => {
    const peer = peerRef.current;
    const context = currentTransferRef.current;
    console.warn("TRANSFER_DEBUG", {
      label,
      transferId: context?.id || null,
      direction: context?.direction || null,
      peer: peer
        ? {
            connectionState: peer.connectionState,
            iceConnectionState: peer.iceConnectionState,
            signalingState: peer.signalingState,
          }
        : null,
      wsState: wsStatusRef.current,
      shareStage: shareStateRef.current?.stage,
      incomingStage: incomingStatusRef.current?.stage,
      pendingCandidates: pendingCandidatesRef.current.size,
      handshakeReason: handshakeReasonRef.current,
      ...extra,
    });
  }, []);

  const stopSignalRetry = useCallback((transferId, kind) => {
    if (!transferId || !kind) return;
    const key = `${transferId}:${kind}`;
    const existing = signalRetryTimersRef.current.get(key);
    if (existing?.timer) {
      clearTimeout(existing.timer);
    }
    signalRetryTimersRef.current.delete(key);
  }, []);

  const stopAllSignalRetries = useCallback((transferId) => {
    if (!transferId) {
      signalRetryTimersRef.current.forEach((entry) => {
        if (entry?.timer) clearTimeout(entry.timer);
      });
      signalRetryTimersRef.current.clear();
      return;
    }
    const keys = Array.from(signalRetryTimersRef.current.keys());
    keys.forEach((key) => {
      if (key.startsWith(`${transferId}:`)) {
        const entry = signalRetryTimersRef.current.get(key);
        if (entry?.timer) clearTimeout(entry.timer);
        signalRetryTimersRef.current.delete(key);
      }
    });
  }, []);

  const cleanupPeer = useCallback(() => {
    clearHandshakeTimer();
    clearIceDisconnectTimer();
    if (dataChannelRef.current) {
      dataChannelRef.current.onopen = null;
      dataChannelRef.current.onclose = null;
      dataChannelRef.current.onmessage = null;
      dataChannelRef.current.onerror = null;
      dataChannelRef.current = null;
    }
    if (peerRef.current) {
      try {
        peerRef.current.onicecandidate = null;
        peerRef.current.onconnectionstatechange = null;
        peerRef.current.close();
      } catch (error) {
        console.warn("PEER_CLEANUP_ERROR", error);
      }
      peerRef.current = null;
    }
    const activeTransfer = currentTransferRef.current;
    currentTransferRef.current = null;
    if (activeTransfer?.id) {
      pendingCandidatesRef.current.delete(activeTransfer.id);
    }
    stopAllSignalRetries(activeTransfer?.id || null);
    incomingChunksRef.current = [];
    incomingMetaRef.current = null;
    incomingBytesRef.current = 0;
  }, [clearHandshakeTimer, clearIceDisconnectTimer, stopAllSignalRetries]);

  const sendSignal = useCallback((toDevice, payload) => {
    if (!toDevice || !payload) return;
    const socket = wsRef.current;
    if (!socket || socket.readyState !== WebSocket.OPEN) {
      console.warn("Signal skipped because socket is not ready");
      return;
    }
    socket.send(JSON.stringify({ type: "signal", toDevice, payload }));
  }, []);

  const scheduleSignalRetry = useCallback(
    (transferId, kind, toDevice, payload, options = {}) => {
      const { intervalMs = 2000, maxAttempts = 4 } = options;
      if (!transferId || !kind || !toDevice || !payload) return;
      stopSignalRetry(transferId, kind);
      let attempts = 0;
      const key = `${transferId}:${kind}`;

      const sendWithRetry = () => {
        attempts += 1;
        if (attempts > maxAttempts) {
          signalRetryTimersRef.current.delete(key);
          return;
        }
        sendSignal(toDevice, payload);
        const timer = setTimeout(sendWithRetry, intervalMs);
        signalRetryTimersRef.current.set(key, { timer });
      };

      const timer = setTimeout(sendWithRetry, intervalMs);
      signalRetryTimersRef.current.set(key, { timer });
    },
    [sendSignal, stopSignalRetry]
  );

  const failTransfer = useCallback(
    (message, notifyPeer = true, details = null) => {
      logTransferDebug("fail-transfer", { message, notifyPeer, ...details });
      console.error("TRANSFER_ERROR", message, details || {});
      setTransferBanner({
        type: "error",
        message,
        timestamp: Date.now(),
      });
      const context = currentTransferRef.current;
      if (context?.direction === "outgoing") {
        setShareState((prev) => ({
          ...prev,
          stage: "error",
          message,
          targetDevice: context.targetDevice,
          progress: prev.progress ?? 0,
          reasons: [],
        }));
        lastFailedTransferRef.current = {
          fileId: context.file?.id || null,
          target: context.targetDevice || null,
          reason: message,
        };
      } else if (context?.direction === "incoming") {
        setIncomingStatus({ stage: "error", message, progress: 0 });
      } else {
        setShareState((prev) => ({
          ...prev,
          stage: "error",
          message,
        }));
        setIncomingStatus({ stage: "error", message, progress: 0 });
      }

      if (notifyPeer && context) {
        const peerName =
          context.direction === "outgoing"
            ? context.targetDevice
            : context.sourceDevice;
        if (peerName) {
          sendSignal(peerName, {
            signalType: "error",
            message,
            transferId: context.id,
          });
        }
      }

      cleanupPeer();
    },
    [cleanupPeer, logTransferDebug, sendSignal]
  );

  const finalizeIncomingTransfer = useCallback(async () => {
    const meta = incomingMetaRef.current;
    if (!meta) {
      failTransfer("Missing metadata from sender");
      return;
    }
    const totalBytes = incomingBytesRef.current;
    const buffer = new Uint8Array(totalBytes);
    let offset = 0;
    for (const chunk of incomingChunksRef.current) {
      buffer.set(chunk, offset);
      offset += chunk.length;
    }

    try {
      const base64 = arrayBufferToBase64(buffer.buffer);
      if (electronAPI?.saveFileBase64) {
        const result = await electronAPI.saveFileBase64({
          defaultName: meta.name,
          dataBase64: base64,
        });
        if (!result.saved) {
          setIncomingStatus({
            stage: "idle",
            message: "Save cancelled",
            progress: 0,
          });
        } else {
          setIncomingStatus({
            stage: "success",
            message: `Saved to ${result.path}`,
            progress: 100,
          });
          addReceivedFileToGallery(meta, buffer, result.path);
        }
      } else {
        const blob = new Blob([buffer], { type: "application/octet-stream" });
        const url = URL.createObjectURL(blob);
        const link = document.createElement("a");
        link.href = url;
        link.download = meta.name;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        setIncomingStatus({
          stage: "success",
          message: "File downloaded to default location",
          progress: 100,
        });
        addReceivedFileToGallery(meta, buffer);
      }
      if (currentTransferRef.current?.sourceDevice) {
        sendSignal(currentTransferRef.current.sourceDevice, {
          signalType: "complete",
          transferId: currentTransferRef.current.id,
        });
      }
      setTransferBanner({
        type: "success",
        message: `Downloaded ${meta.name}`,
        timestamp: Date.now(),
      });
    } catch (error) {
      failTransfer(error.message || "Unable to save file");
    } finally {
      cleanupPeer();
      incomingChunksRef.current = [];
      incomingMetaRef.current = null;
      incomingBytesRef.current = 0;
      setTimeout(
        () => setIncomingStatus({ stage: "idle", message: "", progress: 0 }),
        4000
      );
    }
  }, [cleanupPeer, electronAPI, failTransfer, sendSignal]);

  const handleIncomingDataMessage = useCallback(
    (event) => {
      if (
        !currentTransferRef.current ||
        currentTransferRef.current.direction !== "incoming"
      ) {
        return;
      }

      clearHandshakeTimer();
      stopSignalRetry(currentTransferRef.current.id, "answer");

      if (typeof event.data === "string") {
        try {
          const payload = JSON.parse(event.data);
          if (payload.kind === "meta") {
            incomingMetaRef.current = payload;
            incomingChunksRef.current = [];
            incomingBytesRef.current = 0;
            setIncomingStatus({
              stage: "receiving",
              message: `Receiving ${payload.name}`,
              progress: 0,
            });
          } else if (payload.kind === "complete") {
            finalizeIncomingTransfer().catch((error) =>
              failTransfer(error.message || "Finalize error")
            );
          }
        } catch (error) {
          console.error("DATA_CHANNEL_PARSE_ERROR", error);
        }
        return;
      }

      const chunk = new Uint8Array(event.data);
      incomingChunksRef.current.push(chunk);
      incomingBytesRef.current += chunk.byteLength;
      const meta = incomingMetaRef.current;
      if (meta?.size) {
        const percent = Math.min(
          100,
          (incomingBytesRef.current / meta.size) * 100
        );
        setIncomingStatus((prev) => ({
          ...prev,
          progress: percent || 0,
        }));
      }
    },
    [
      clearHandshakeTimer,
      failTransfer,
      finalizeIncomingTransfer,
      stopSignalRetry,
    ]
  );

  const createPeerConnection = useCallback(
    (context) => {
      const peerDevice =
        context.direction === "outgoing"
          ? context.targetDevice
          : context.sourceDevice;
      if (!peerDevice) {
        failTransfer("Missing peer device information");
        return null;
      }

      const peer = new RTCPeerConnection({
        iceServers: [{ urls: "stun:stun.l.google.com:19302" }],
      });
      peerRef.current = peer;
      currentTransferRef.current = { ...context, completed: false };

      peer.onicecandidate = (event) => {
        if (event.candidate) {
          sendSignal(peerDevice, {
            signalType: "ice-candidate",
            candidate: event.candidate,
            transferId: context.id,
          });
        }
      };

      peer.oniceconnectionstatechange = () => {
        const state = peer.iceConnectionState;
        if (state === "connected" || state === "completed") {
          clearIceDisconnectTimer();
        } else if (state === "failed") {
          clearIceDisconnectTimer();
          failTransfer(`ICE connection failed with ${peerDevice}`);
        } else if (state === "disconnected") {
          clearIceDisconnectTimer();
          iceDisconnectTimerRef.current = setTimeout(() => {
            if (
              peerRef.current === peer &&
              ["disconnected"].includes(peer.iceConnectionState)
            ) {
              failTransfer(`ICE connection disconnected with ${peerDevice}`);
            }
          }, 5000);
        }
      };

      peer.onconnectionstatechange = () => {
        const state = peer.connectionState;
        if (state === "failed") {
          clearIceDisconnectTimer();
          failTransfer(`WebRTC connection failed with ${peerDevice}`);
        } else if (state === "disconnected") {
          clearIceDisconnectTimer();
        }
      };

      return peer;
    },
    [clearIceDisconnectTimer, failTransfer, sendSignal]
  );

  const startOutgoingTransfer = useCallback(
    async (file, targetDevice) => {
      if (!file || !targetDevice) return;

      let fileBuffer;
      try {
        fileBuffer = await getFileBuffer(file);
      } catch (error) {
        failTransfer(
          error.message || "Unable to read file before sending",
          false
        );
        return;
      }

      const transferId = `tx-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 8)}`;
      const peer = createPeerConnection({
        id: transferId,
        direction: "outgoing",
        targetDevice,
        file,
      });
      if (!peer) return;

      const channel = peer.createDataChannel("shelf-gallery-data");
      dataChannelRef.current = channel;
      channel.binaryType = "arraybuffer";

      channel.onopen = async () => {
        clearHandshakeTimer();
        stopSignalRetry(transferId, "offer");
        try {
          const buffer = fileBuffer || (await getFileBuffer(file));
          const bytes = new Uint8Array(buffer);
          setShareState((prev) => ({
            ...prev,
            stage: "transferring",
            message: `Sending ${file.name}`,
            progress: 0,
            transferId,
          }));

          channel.send(
            JSON.stringify({
              kind: "meta",
              transferId,
              name: file.name,
              size: file.size,
              type: file.type,
            })
          );

          for (let offset = 0; offset < bytes.length; offset += CHUNK_SIZE) {
            const chunk = bytes.slice(offset, offset + CHUNK_SIZE);
            channel.send(chunk);
            const percent = Math.min(
              100,
              ((offset + chunk.length) / bytes.length) * 100
            );
            setShareState((prev) => ({
              ...prev,
              progress: percent,
            }));
          }

          channel.send(JSON.stringify({ kind: "complete", transferId }));
          currentTransferRef.current = currentTransferRef.current
            ? { ...currentTransferRef.current, completed: true }
            : null;
          setShareState((prev) => ({
            ...prev,
            stage: "success",
            message: `Sent ${file.name} to ${targetDevice}`,
            progress: 100,
            transferId,
          }));
          setTransferBanner({
            type: "success",
            message: `Shared ${file.name} with ${targetDevice}`,
            timestamp: Date.now(),
          });
          cleanupPeer();
        } catch (error) {
          failTransfer(error.message || "Unable to read file");
        }
      };

      channel.onerror = (event) => {
        const message = event?.message || event?.error?.message || "unknown";
        failTransfer(`Data channel error: ${message}`);
      };

      channel.onclose = () => {
        const context = currentTransferRef.current;
        if (!context?.completed && context?.id === transferId) {
          failTransfer("Data channel closed unexpectedly", false);
        }
      };

      try {
        const offer = await peer.createOffer();
        await peer.setLocalDescription(offer);
        const offerPayload = {
          signalType: "offer",
          sdp: offer,
          transferId,
          fileMeta: {
            id: file.id,
            name: file.name,
            type: file.type,
            size: file.size,
          },
        };
        sendSignal(targetDevice, offerPayload);
        scheduleSignalRetry(transferId, "offer", targetDevice, offerPayload);
        setShareState((prev) => ({
          ...prev,
          stage: "connecting",
          message: `Waiting for ${targetDevice} to accept`,
          targetDevice,
          transferId,
          progress: 0,
        }));

        setHandshakeTimeout("awaiting-answer", 15000, () => {
          if (
            currentTransferRef.current?.id === transferId &&
            shareStateRef.current.stage === "connecting"
          ) {
            failTransfer(
              `Timed out waiting for ${targetDevice} to respond`,
              true,
              {
                stage: "awaiting-answer",
                transferId,
              }
            );
          }
        });
      } catch (error) {
        failTransfer(error.message || "Unable to create offer");
      }
    },
    [
      cleanupPeer,
      createPeerConnection,
      failTransfer,
      getFileBuffer,
      scheduleSignalRetry,
      sendSignal,
      setHandshakeTimeout,
      stopSignalRetry,
    ]
  );

  const handleSignal = useCallback(
    (message) => {
      const { fromDevice, payload } = message;
      if (!payload?.signalType) return;

      switch (payload.signalType) {
        case "offer":
          if (currentTransferRef.current) {
            sendSignal(fromDevice, {
              signalType: "error",
              message: "Device busy handling another transfer",
              transferId: payload.transferId,
            });
            return;
          }
          setIncomingRequest({
            fromDevice,
            transferId: payload.transferId,
            sdp: payload.sdp,
            fileMeta: payload.fileMeta,
          });
          if (payload.transferId) {
            sendSignal(fromDevice, {
              signalType: "offer-ack",
              transferId: payload.transferId,
            });
          }
          break;
        case "answer":
          if (
            currentTransferRef.current?.direction === "outgoing" &&
            payload.transferId === currentTransferRef.current.id &&
            peerRef.current
          ) {
            stopSignalRetry(payload.transferId, "offer");
            logTransferDebug("answer-received", {
              fromDevice,
              transferId: payload.transferId,
            });
            setShareState((prev) => ({
              ...prev,
              stage: "connecting",
              message: `${fromDevice} accepted. Establishing connection…`,
            }));
            peerRef.current
              .setRemoteDescription(new RTCSessionDescription(payload.sdp))
              .then(() => {
                flushPendingCandidates(payload.transferId);
                sendSignal(fromDevice, {
                  signalType: "answer-ack",
                  transferId: payload.transferId,
                });
                setHandshakeTimeout("awaiting-data-channel", 15000, () => {
                  if (currentTransferRef.current?.id === payload.transferId) {
                    failTransfer(
                      `Data channel not opened with ${fromDevice}`,
                      true,
                      {
                        stage: "awaiting-data-channel",
                        transferId: payload.transferId,
                      }
                    );
                  }
                });
              })
              .catch((error) =>
                failTransfer(error.message || "Remote description error")
              );
          }
          break;
        case "offer-ack":
          if (payload.transferId) {
            stopSignalRetry(payload.transferId, "offer");
          }
          break;
        case "answer-ack":
          if (payload.transferId) {
            stopSignalRetry(payload.transferId, "answer");
          }
          break;
        case "ice-candidate": {
          const transferId = payload.transferId;
          if (!payload.candidate || !transferId) {
            break;
          }
          const peer = peerRef.current;
          if (
            peer &&
            currentTransferRef.current?.id === transferId &&
            peer.remoteDescription
          ) {
            peer
              .addIceCandidate(new RTCIceCandidate(payload.candidate))
              .catch((error) => console.error("ICE_CANDIDATE_ERROR", error));
          } else {
            queueIceCandidate(transferId, payload.candidate);
          }
          break;
        }
        case "decline":
          if (shareStateRef.current.transferId === payload.transferId) {
            setShareState((prev) => ({
              ...prev,
              stage: "error",
              message: `${fromDevice} declined the request`,
            }));
            const lastFile = shareModalFileRef.current;
            lastFailedTransferRef.current = {
              fileId: lastFile?.id || null,
              target: fromDevice,
              reason: "Recipient declined",
            };
            cleanupPeer();
          }
          break;
        case "error":
          if (shareStateRef.current.transferId === payload.transferId) {
            setShareState((prev) => ({
              ...prev,
              stage: "error",
              message: payload.message || "Remote error",
            }));
          } else {
            setIncomingStatus({
              stage: "error",
              message: payload.message || "Remote error",
              progress: 0,
            });
          }
          cleanupPeer();
          break;
        case "complete":
          if (shareStateRef.current.transferId === payload.transferId) {
            setShareState((prev) => ({
              ...prev,
              stage: "success",
              message: `Transfer confirmed by ${fromDevice}`,
              progress: 100,
            }));
          }
          cleanupPeer();
          break;
        default:
          break;
      }
    },
    [
      cleanupPeer,
      failTransfer,
      flushPendingCandidates,
      logTransferDebug,
      queueIceCandidate,
      sendSignal,
      setHandshakeTimeout,
      stopSignalRetry,
    ]
  );

  const handleWsMessage = useCallback(
    (event) => {
      try {
        const message = JSON.parse(event.data);
        if (message.type === "identified") {
          setWsConnectionStatus("identified");
          reconnectAttemptRef.current = 0;
          return;
        }
        if (message.type === "signal") {
          handleSignal(message);
          return;
        }
        if (message.type === "signal-delivery-failed") {
          setShareState((prev) => ({
            ...prev,
            stage: "error",
            message: `Unable to reach ${message.toDevice}`,
          }));
          cleanupPeer();
          return;
        }
        if (message.type === "error") {
          setTransferBanner({
            type: "error",
            message: message.reason || "Server error",
            timestamp: Date.now(),
          });
        }
      } catch (error) {
        console.error("WS_MESSAGE_ERROR", error);
      }
    },
    [cleanupPeer, handleSignal]
  );

  const connectWebSocket = useCallback(() => {
    if (!isRegistered || !deviceEmail || !deviceName) {
      return;
    }

    if (
      wsRef.current &&
      [WebSocket.OPEN, WebSocket.CONNECTING].includes(wsRef.current.readyState)
    ) {
      // Already have an active/connecting socket; no-op to avoid churn
      return;
    }

    if (wsRef.current) {
      wsRef.current.close();
    }

    const socket = new WebSocket(WS_URL);
    wsRef.current = socket;
    setWsConnectionStatus("connecting");

    socket.onopen = () => {
      setWsConnectionStatus("connected");
      reconnectAttemptRef.current = 0;
      socket.send(
        JSON.stringify({
          type: "identify",
          email: deviceEmail,
          deviceName,
        })
      );
    };

    socket.onmessage = handleWsMessage;

    socket.onerror = (event) => {
      console.error("WS_ERROR", {
        message: event?.message || "unknown",
        error: event?.error,
        readyState: socket.readyState,
        url: socket.url,
      });
      setWsConnectionStatus("error");
    };

    socket.onclose = (event) => {
      console.warn("WS_CLOSED", {
        code: event.code,
        reason: event.reason,
        wasClean: event.wasClean,
      });
      setWsConnectionStatus("disconnected");
      cleanupPeer();
      if (!isRegistered) return;
      const attempt = (reconnectAttemptRef.current || 0) + 1;
      reconnectAttemptRef.current = attempt;
      const delay = Math.min(30000, 2000 * Math.pow(1.6, attempt));
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
      console.warn("WS_RECONNECT_SCHEDULED", { attempt, delay });
      reconnectTimerRef.current = setTimeout(() => {
        connectWebSocket();
      }, delay);
    };
  }, [cleanupPeer, deviceEmail, deviceName, handleWsMessage, isRegistered]);

  useEffect(() => {
    if (!isRegistered || !deviceEmail || !deviceName) {
      return undefined;
    }
    connectWebSocket();
    return () => {
      if (wsRef.current) {
        wsRef.current.onclose = null;
        wsRef.current.close();
        wsRef.current = null;
      }
      if (reconnectTimerRef.current) {
        clearTimeout(reconnectTimerRef.current);
      }
    };
  }, [connectWebSocket, deviceEmail, deviceName, isRegistered]);

  const fetchDevices = useCallback(async () => {
    if (!deviceEmail) {
      setDeviceList([]);
      return;
    }
    setDevicesLoading(true);
    try {
      const response = await fetch(
        `${API_BASE_URL}/api/devices?email=${encodeURIComponent(deviceEmail)}`
      );
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || "Unable to fetch devices");
      }
      setDeviceList(Array.isArray(payload.devices) ? payload.devices : []);
      setLastDevicesRefresh(Date.now());
    } catch (error) {
      setTransferBanner({
        type: "error",
        message: error.message || "Unable to fetch devices",
        timestamp: Date.now(),
      });
    } finally {
      setDevicesLoading(false);
    }
  }, [deviceEmail]);

  const registerDevice = useCallback(async () => {
    if (!deviceName.trim() || !deviceEmail.trim()) {
      setRegistrationError("Email and device name are required");
      return;
    }

    setIsRegistering(true);
    setRegistrationError("");
    try {
      const response = await fetch(`${API_BASE_URL}/api/devices/register`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          email: deviceEmail.trim(),
          deviceName: deviceName.trim(),
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        throw new Error(payload.error || "Unable to register device");
      }
      setIsRegistered(true);
      localStorage.setItem("deviceRegistered", "true");
      setTransferBanner({
        type: "success",
        message: "Device registered successfully",
        timestamp: Date.now(),
      });
      fetchDevices();
    } catch (error) {
      console.error("REGISTER_DEVICE_ERROR", error);
      setIsRegistered(false);
      localStorage.removeItem("deviceRegistered");
      setRegistrationError(error.message || "Registration failed");
    } finally {
      setIsRegistering(false);
    }
  }, [deviceEmail, deviceName, fetchDevices]);

  useEffect(() => {
    if (!isRegistered) {
      return () => {};
    }
    fetchDevices();
    const interval = setInterval(fetchDevices, 8000);
    return () => clearInterval(interval);
  }, [fetchDevices, isRegistered]);

  const handleFilesAdded = useCallback(
    async (newFiles) => {
      if (!Array.isArray(newFiles) || newFiles.length === 0) return;
      const prepared = await Promise.all(
        newFiles.map(async (file) => {
          const id = `${Date.now()}-${Math.random().toString(36).substr(2, 9)}`;
          let base64 = null;
          if (file.rawFile) {
            const buffer = await file.rawFile.arrayBuffer();
            fileDataCacheRef.current.set(id, buffer);
            base64 = arrayBufferToBase64(buffer);
          } else if (file.path && electronAPI?.readFileBase64) {
            try {
              base64 = await electronAPI.readFileBase64(file.path);
              const buffer = base64ToArrayBuffer(base64);
              fileDataCacheRef.current.set(id, buffer);
            } catch (error) {
              console.warn("FILE_PREFETCH_READ_ERROR", error);
            }
          }
          const { rawFile, ...rest } = file;
          return { ...rest, id, base64 };
        })
      );
      setGalleryFiles((prev) => [...prev, ...prepared]);
    },
    [electronAPI]
  );

  const handleRemoveFromGallery = useCallback((fileId) => {
    setGalleryFiles((prev) => prev.filter((file) => file.id !== fileId));
    setShelfItems((prev) => prev.filter((item) => item.id !== fileId));
    fileDataCacheRef.current.delete(fileId);
  }, []);

  const handleAddToShelf = useCallback((file) => {
    if (!file) return;
    setShelfItems((prev) => {
      if (prev.find((item) => item.id === file.id)) {
        return prev;
      }
      const newItem = {
        ...file,
        position: {
          x: Math.random() * 300,
          y: Math.random() * 200,
        },
      };
      return [...prev, newItem];
    });
  }, []);

  const handleRemoveFromShelf = useCallback((itemId) => {
    setShelfItems((prev) => prev.filter((item) => item.id !== itemId));
  }, []);

  const handleUpdatePosition = useCallback((itemId, position, newName) => {
    setShelfItems((prev) =>
      prev.map((item) => {
        if (item.id === itemId) {
          const updated = { ...item, position };
          if (newName !== undefined) {
            updated.name = newName;
            setGalleryFiles((files) =>
              files.map((file) =>
                file.id === itemId ? { ...file, name: newName } : file
              )
            );
          }
          return updated;
        }
        return item;
      })
    );
  }, []);

  const handleShare = useCallback((file) => {
    setShareModalFile(file);
    setManualShareTarget("");
    setShareState(createInitialShareState());
  }, []);

  const closeShareModal = useCallback(() => {
    setShareModalFile(null);
    setManualShareTarget("");
    setShareState(createInitialShareState());
  }, []);

  const handleShareTargetSelection = useCallback(
    async (rawTarget) => {
      const targetDevice = rawTarget?.trim();
      if (!targetDevice || !shareModalFile) {
        return;
      }
      if (targetDevice === deviceName) {
        setShareState({
          stage: "blocked",
          message: "Cannot share with this device",
          targetDevice,
          progress: 0,
          reasons: ["cannot share with the same device"],
          transferId: null,
        });
        return;
      }
      if (!wsRef.current || wsRef.current.readyState !== WebSocket.OPEN) {
        setShareState({
          stage: "error",
          message: "Realtime connection offline. Please wait for reconnection.",
          targetDevice,
          progress: 0,
          reasons: [],
          transferId: null,
        });
        return;
      }
      if (
        lastFailedTransferRef.current &&
        lastFailedTransferRef.current.fileId === shareModalFile.id &&
        lastFailedTransferRef.current.target === targetDevice
      ) {
        const shouldRetry = window.confirm("Last transfer failed. Retry now?");
        if (!shouldRetry) return;
      }

      setShareState({
        stage: "checking",
        message: `Checking ${targetDevice}`,
        targetDevice,
        progress: 0,
        reasons: [],
        transferId: null,
      });

      try {
        const response = await fetch(`${API_BASE_URL}/api/webrtc/check`, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            fromDevice: deviceName,
            toDevice: targetDevice,
          }),
        });
        const payload = await response.json().catch(() => ({}));
        if (!response.ok) {
          throw new Error(payload.error || "Unable to verify remote device");
        }
        if (!payload.possible) {
          setShareState({
            stage: "blocked",
            message: "Cannot start transfer yet",
            targetDevice,
            progress: 0,
            reasons: payload.reasons || [],
            transferId: null,
          });
          return;
        }
        if (wsRef.current?.readyState === WebSocket.OPEN) {
          wsRef.current.send(
            JSON.stringify({ type: "webrtc-start", toDevice: targetDevice })
          );
        }
        await startOutgoingTransfer(shareModalFile, targetDevice);
      } catch (error) {
        setShareState({
          stage: "error",
          message: error.message || "Unable to start transfer",
          targetDevice,
          progress: 0,
          reasons: [],
          transferId: null,
        });
        lastFailedTransferRef.current = {
          fileId: shareModalFile.id,
          target: targetDevice,
          reason: error.message,
        };
      }
    },
    [deviceName, shareModalFile, startOutgoingTransfer]
  );

  const acceptIncomingTransfer = useCallback(async () => {
    if (!incomingRequest) return;
    setIncomingProcessing(true);
    try {
      const socketReady =
        wsRef.current && wsRef.current.readyState === WebSocket.OPEN;
      if (!socketReady) {
        setIncomingStatus({
          stage: "error",
          message:
            "Realtime connection offline. Wait for reconnection, then accept again.",
          progress: 0,
        });
        setIncomingProcessing(false);
        return;
      }

      const { transferId, fromDevice, sdp } = incomingRequest;
      const peer = createPeerConnection({
        id: transferId,
        direction: "incoming",
        sourceDevice: fromDevice,
      });
      if (!peer) {
        setIncomingProcessing(false);
        return;
      }

      peer.ondatachannel = (event) => {
        dataChannelRef.current = event.channel;
        event.channel.binaryType = "arraybuffer";
        event.channel.onmessage = handleIncomingDataMessage;
        event.channel.onclose = () => {
          if (!currentTransferRef.current?.completed) {
            failTransfer("Sender cancelled the transfer", false);
          }
        };
        event.channel.onerror = (channelError) => {
          failTransfer(
            `Data channel error: ${channelError?.message || "unknown"}`
          );
        };
      };

      await peer.setRemoteDescription(new RTCSessionDescription(sdp));
      flushPendingCandidates(transferId);
      const answer = await peer.createAnswer();
      await peer.setLocalDescription(answer);
      const answerPayload = {
        signalType: "answer",
        sdp: answer,
        transferId,
      };
      sendSignal(fromDevice, answerPayload);
      scheduleSignalRetry(transferId, "answer", fromDevice, answerPayload);
      setIncomingStatus({
        stage: "receiving",
        message: "Waiting for data…",
        progress: 0,
      });
      setHandshakeTimeout("awaiting-sender-data", 15000, () => {
        if (
          currentTransferRef.current?.id === transferId &&
          incomingStatusRef.current.stage === "receiving" &&
          incomingBytesRef.current === 0
        ) {
          failTransfer(
            `Timed out waiting for ${fromDevice} to start sending data`,
            true,
            {
              stage: "awaiting-sender-data",
              transferId,
            }
          );
        }
      });
      setIncomingRequest(null);
    } catch (error) {
      failTransfer(error.message || "Unable to accept transfer");
      setIncomingRequest(null);
    } finally {
      setIncomingProcessing(false);
    }
  }, [
    createPeerConnection,
    failTransfer,
    flushPendingCandidates,
    handleIncomingDataMessage,
    incomingRequest,
    scheduleSignalRetry,
    sendSignal,
    setHandshakeTimeout,
  ]);

  const declineIncomingTransfer = useCallback(() => {
    if (!incomingRequest) return;
    sendSignal(incomingRequest.fromDevice, {
      signalType: "decline",
      transferId: incomingRequest.transferId,
    });
    setIncomingRequest(null);
  }, [incomingRequest, sendSignal]);

  const devicesForEmail = deviceList.filter(
    (device) => device.deviceName !== deviceName
  );
  const wsStatusVariant = (() => {
    if (["connected", "identified"].includes(wsConnectionStatus))
      return "pill-success";
    if (wsConnectionStatus === "connecting") return "pill-warn";
    if (wsConnectionStatus === "error") return "pill-danger";
    return "pill-muted";
  })();
  const [devicesOpen, setDevicesOpen] = useState(false);
  const [shelfHint] = useState(
    "Place items where they make sense. Keep it light and uncluttered."
  );
  const [galleryHint] = useState(
    "Bring in a few essentials, then move them to the shelf or share directly."
  );

  return (
    <div className="app-shell">
      <header className="app-header glass-card">
        <div className="header-left">
          <p className="eyebrow">Shelf + Gallery</p>
          <h1 className="hero-title">Your cross-device file board</h1>
          <p className="subhead">
            Arrange, share, and keep track of everything in one tidy canvas.
          </p>
          <div className="chip-row">
            {deviceName && (
              <span className="pill pill-muted">Device: {deviceName}</span>
            )}
            {deviceEmail && (
              <span className="pill pill-muted">{deviceEmail}</span>
            )}
            <span className={`pill ${wsStatusVariant}`}>
              WS: {wsConnectionStatus || "unknown"}
            </span>
            <span
              className={`pill ${
                isRegistered ? "pill-success" : "pill-danger"
              }`}
            >
              {isRegistered ? "Registered" : "Not registered"}
            </span>
          </div>
        </div>
        <div className="header-actions">
          <button
            onClick={() => setShowSettings((prev) => !prev)}
            className="btn-ghost"
          >
            ⚙️ {showSettings ? "Hide settings" : "Quick settings"}
          </button>
        </div>
      </header>

      {showSettings && (
        <div className="glass-card settings-card">
          <h3 className="section-title">Device settings</h3>
          <p className="section-hint">
            Name this device and link it to your email so it can be discovered.
          </p>
          <div className="settings-grid">
            <div>
              <label className="input-label">Device name</label>
              <input
                type="text"
                value={deviceName}
                onChange={(e) => handleDeviceNameChange(e.target.value)}
                className="input-control"
                placeholder="macbook-studio"
              />
            </div>
            <div>
              <label className="input-label">Email</label>
              <input
                type="email"
                value={deviceEmail}
                onChange={(e) => handleDeviceEmailChange(e.target.value)}
                className="input-control"
                placeholder="you@example.com"
              />
            </div>
            <div className="settings-actions">
              <button
                onClick={registerDevice}
                disabled={isRegistering}
                className="btn-primary"
              >
                {isRegistering ? "Registering…" : "Save & Register"}
              </button>
              <p className="microcopy">
                Status: {isRegistered ? "Registered" : "Not registered"} • WS{" "}
                {wsConnectionStatus}
              </p>
            </div>
          </div>
        </div>
      )}

      <div className="glass-card devices-collapse">
        <div
          className="collapse-header"
          onClick={() => setDevicesOpen((prev) => !prev)}
        >
          <div>
            <p className="eyebrow">Devices</p>
            <h3 className="section-title">Same email</h3>
          </div>
          <div className="collapse-actions">
            <span className="pill pill-muted">
              Refreshed{" "}
              {lastDevicesRefresh
                ? new Date(lastDevicesRefresh).toLocaleTimeString()
                : "—"}
            </span>
            <button className="btn-ghost" aria-label="Toggle devices list">
              {devicesOpen ? "Hide list" : "Show list"}
            </button>
          </div>
        </div>
        {devicesOpen && (
          <div className="collapse-body">
            <DevicePresence
              devices={devicesForEmail}
              loading={devicesLoading}
              lastUpdated={lastDevicesRefresh}
            />
          </div>
        )}
      </div>

      <div className="workspace-grid">
        <div className="panel-card panel-primary">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Shelf</p>
              <div className="title-row">
                <h2 className="panel-title">Arrange your picks</h2>
                <span className="hint-dot" title={shelfHint}>
                  i
                </span>
              </div>
            </div>
            <span className="pill pill-muted">
              {shelfItems.length} on shelf
            </span>
          </div>
          <div className="panel-body shelf-surface">
            <Shelf
              items={shelfItems}
              onRemoveFromShelf={handleRemoveFromShelf}
              onUpdatePosition={handleUpdatePosition}
            />
          </div>
        </div>
        <div className="panel-card panel-secondary">
          <div className="panel-header">
            <div>
              <p className="eyebrow">Gallery</p>
              <div className="title-row">
                <h2 className="panel-title">Add and share</h2>
                <span className="hint-dot" title={galleryHint}>
                  i
                </span>
              </div>
            </div>
            <span className="pill pill-muted">{galleryFiles.length} items</span>
          </div>
          <div className="panel-body">
            <Gallery
              files={galleryFiles}
              onAddToShelf={handleAddToShelf}
              onRemove={handleRemoveFromGallery}
              onFilesAdded={handleFilesAdded}
              onShare={handleShare}
              canShare={isRegistered}
            />
          </div>
        </div>
      </div>

      <footer className="footer-bar glass-card">
        <p>
          JPG, PNG, ZIP, folders • Max size 10MB • Reference-only storage •
          Peer-to-peer transfers
        </p>
      </footer>

      {!isRegistered && (
        <RegistrationGate
          deviceName={deviceName}
          deviceEmail={deviceEmail}
          onDeviceNameChange={handleDeviceNameChange}
          onDeviceEmailChange={handleDeviceEmailChange}
          onRegister={registerDevice}
          isRegistering={isRegistering}
          errorMessage={registrationError}
        />
      )}

      {shareModalFile && (
        <ShareModal
          file={shareModalFile}
          devices={deviceList}
          currentDeviceName={deviceName}
          currentEmail={deviceEmail}
          manualTarget={manualShareTarget}
          onManualTargetChange={setManualShareTarget}
          onSelectDevice={handleShareTargetSelection}
          onClose={closeShareModal}
          shareState={shareState}
        />
      )}

      {incomingRequest && (
        <IncomingTransferPrompt
          request={incomingRequest}
          onAccept={acceptIncomingTransfer}
          onDecline={declineIncomingTransfer}
          isProcessing={incomingProcessing}
        />
      )}

      {incomingStatus.stage !== "idle" && (
        <div className="fixed bottom-4 left-4 z-20 w-80 rounded-xl border border-gray-200 bg-white p-4 shadow-lg">
          <p className="text-sm font-semibold text-gray-900">
            Incoming transfer
          </p>
          <p className="text-sm text-gray-600">{incomingStatus.message}</p>
          <div className="mt-2 h-2 w-full rounded-full bg-gray-200">
            <div
              className="h-full rounded-full bg-green-600 transition-all"
              style={{
                width: `${Math.min(
                  100,
                  Math.round(incomingStatus.progress || 0)
                )}%`,
              }}
            />
          </div>
        </div>
      )}

      {transferBanner && (
        <div className="fixed bottom-4 right-4 z-20">
          <div
            className={`rounded-xl border px-4 py-3 text-sm shadow-lg ${
              transferBanner.type === "error"
                ? "border-red-200 bg-red-50 text-red-800"
                : "border-green-200 bg-green-50 text-green-800"
            }`}
          >
            {transferBanner.message}
          </div>
        </div>
      )}
    </div>
  );
}

export default App;
