'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Radio,
  Video,
  VideoOff,
  Mic,
  MicOff,
  Volume2,
  VolumeX,
  Users,
  MessageSquare,
  Send,
  ShoppingBag,
  Plus,
  Flag,
  X,
  ArrowLeft,
  Sprout,
  MapPin,
  Clock,
  AlertTriangle,
  RefreshCw,
  PhoneOff,
  History,
  Tag,
  ShieldAlert,
  Play,
  SwitchCamera,
  MonitorUp
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../api';
import { LiveStream, LiveComment, LiveTokenPayload, Product, Farmer } from '../types';
import { ProductDetailsModal } from '../components/ProductDetailsModal';
import { Link } from '../components/NavigationAdapter';

const DEFAULT_ICE_SERVERS: RTCConfiguration = {
  iceServers: [
    { urls: 'stun:stun.l.google.com:19302' },
    { urls: 'stun:stun1.l.google.com:19302' },
    { urls: 'stun:stun2.l.google.com:19302' }
  ]
};

let cachedIceServers: RTCConfiguration | null = null;
async function loadIceServers(): Promise<RTCConfiguration> {
  if (cachedIceServers) return cachedIceServers;
  try {
    const res = await apiRequest<{ iceServers?: RTCIceServer[] }>('/live/ice-servers');
    if (res && Array.isArray(res.iceServers) && res.iceServers.length > 0) {
      cachedIceServers = { iceServers: res.iceServers };
      return cachedIceServers;
    }
  } catch {}
  return DEFAULT_ICE_SERVERS;
}

const REPORT_REASONS = [
  'Misleading produce quality or pricing',
  'Off-platform payment solicitation',
  'Inappropriate audio or video content',
  'Spam or abusive chat comments'
];

export const LivePage: React.FC = () => {
  const { user } = useAuth();
  const { addToCart, canPurchase } = useCart();
  const toast = useToast();

  // Navigation Mode
  const [mode, setMode] = useState<'discover' | 'studio' | 'watch' | 'history'>('discover');
  const [liveStreams, setLiveStreams] = useState<LiveStream[]>([]);
  const [pastStreams, setPastStreams] = useState<LiveStream[]>([]);
  const [farmerProfile, setFarmerProfile] = useState<Farmer | null>(null);
  const [farmerProducts, setFarmerProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Active Session State
  const [activeStream, setActiveStream] = useState<LiveStream | null>(null);
  const [streamCreds, setStreamCreds] = useState<LiveTokenPayload | null>(null);
  const [comments, setComments] = useState<LiveComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [isSendingComment, setIsSendingComment] = useState(false);
  const [connectionState, setConnectionState] = useState<'idle' | 'connecting' | 'connected' | 'reconnecting' | 'ended'>('idle');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

  // Media / WebRTC UI State
  const [isInsecureOrigin, setIsInsecureOrigin] = useState(false);
  const [localStream, setLocalStream] = useState<MediaStream | null>(null);
  const [mediaError, setMediaError] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'user' | 'environment'>('user');
  const [cameraDevices, setCameraDevices] = useState<MediaDeviceInfo[]>([]);
  const [selectedCameraId, setSelectedCameraId] = useState<string>('');
  const [hostHasVideo, setHostHasVideo] = useState(false);
  const [hostHasAudio, setHostHasAudio] = useState(false);
  const [hasRemoteMedia, setHasRemoteMedia] = useState(false);
  const [isViewerMuted, setIsViewerMuted] = useState(false);
  const [autoplayBlocked, setAutoplayBlocked] = useState(false);
  const [isViewerMicOn, setIsViewerMicOn] = useState(false);
  const [buyerSpeakerCount, setBuyerSpeakerCount] = useState(0);

  // Farmer Studio Setup State
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [selectedProductIds, setSelectedProductIds] = useState<number[]>([]);
  const [isStartingStream, setIsStartingStream] = useState(false);
  const [isMicOn, setIsMicOn] = useState(true);
  const [isCamOn, setIsCamOn] = useState(true);
  const [showAttachPicker, setShowAttachPicker] = useState(false);

  // Report Modal State
  const [reportTarget, setReportTarget] = useState<{ streamId: number; commentId?: number; preview?: string } | null>(null);
  const [reportReason, setReportReason] = useState(REPORT_REASONS[0]);
  const [isSubmittingReport, setIsSubmittingReport] = useState(false);

  // Media + WebRTC + WebSocket Refs
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const localMediaRef = useRef<MediaStream | null>(null);
  const remoteMediaRef = useRef<MediaStream | null>(null);
  const wsRef = useRef<WebSocket | null>(null);
  const peerConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const voiceConnectionsRef = useRef<Map<string, RTCPeerConnection>>(new Map());
  const pendingVoiceIceRef = useRef<Map<string, RTCIceCandidateInit[]>>(new Map());
  const remoteAudioElsRef = useRef<Map<string, HTMLAudioElement>>(new Map());
  const viewerMicStreamRef = useRef<MediaStream | null>(null);
  const hostConnIdRef = useRef<string | null>(null);
  const commentsContainerRef = useRef<HTMLDivElement>(null);
  const prevCommentCountRef = useRef<number>(0);
  const deepLinkedStreamRef = useRef<number | null>(null);

  const isFarmerOrAdmin = user?.role === 'farmer' || user?.role === 'admin';

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const insecure = !window.isSecureContext || !navigator.mediaDevices?.getUserMedia;
      setIsInsecureOrigin(insecure);
    }
  }, []);

  /* ── CLEANUP MEDIA & WEBRTC RESOURCES ──────────────────────── */
  const cleanupConnections = useCallback(() => {
    if (wsRef.current) {
      try {
        wsRef.current.close();
      } catch {}
      wsRef.current = null;
    }
    peerConnectionsRef.current.forEach((pc) => {
      try {
        pc.close();
      } catch {}
    });
    peerConnectionsRef.current.clear();
    pendingIceRef.current.clear();
    voiceConnectionsRef.current.forEach((pc) => {
      try {
        pc.close();
      } catch {}
    });
    voiceConnectionsRef.current.clear();
    pendingVoiceIceRef.current.clear();
    remoteAudioElsRef.current.forEach((el) => {
      try {
        el.pause();
        el.srcObject = null;
        el.remove();
      } catch {}
    });
    remoteAudioElsRef.current.clear();
    if (viewerMicStreamRef.current) {
      viewerMicStreamRef.current.getTracks().forEach((t) => t.stop());
      viewerMicStreamRef.current = null;
    }
    hostConnIdRef.current = null;
    setIsViewerMicOn(false);
    setBuyerSpeakerCount(0);

    if (localMediaRef.current) {
      localMediaRef.current.getTracks().forEach((track) => track.stop());
      localMediaRef.current = null;
    }
    setLocalStream(null);
    setMediaError(null);
    if (remoteMediaRef.current) {
      remoteMediaRef.current.getTracks().forEach((track) => track.stop());
      remoteMediaRef.current = null;
    }
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
    setHasRemoteMedia(false);
    setAutoplayBlocked(false);
    setHostHasVideo(false);
    setHostHasAudio(false);
  }, []);

  useEffect(() => {
    return () => cleanupConnections();
  }, [cleanupConnections]);

  const attachLocalVideo = useCallback(
    (el: HTMLVideoElement | null) => {
      localVideoRef.current = el;
      const stream = localStream || localMediaRef.current;
      if (el && stream) {
        if (el.srcObject !== stream) {
          el.srcObject = stream;
        }
        el.muted = true;
        el.play().catch(() => {});
      }
    },
    [localStream]
  );

  /* ── KEEP LOCAL VIDEO PREVIEW BOUND TO MEDIASTREAM ─────────── */
  useEffect(() => {
    const stream = localStream || localMediaRef.current;
    if (mode === 'studio' && localVideoRef.current && stream) {
      if (localVideoRef.current.srcObject !== stream) {
        localVideoRef.current.srcObject = stream;
      }
      localVideoRef.current.muted = true;
      localVideoRef.current.play().catch(() => {});
    }
  }, [mode, activeStream?.id, localStream, isCamOn, isMicOn]);

  /* ── KEEP REMOTE VIDEO BOUND TO STREAM ─────────────────────── */
  useEffect(() => {
    if (mode === 'watch' && remoteVideoRef.current && remoteMediaRef.current) {
      if (remoteVideoRef.current.srcObject !== remoteMediaRef.current) {
        remoteVideoRef.current.srcObject = remoteMediaRef.current;
      }
    }
  }, [mode, hasRemoteMedia]);

  /* ── LOAD DISCOVERY STREAMS & FARMER DATA ──────────────────── */
  const fetchDiscovery = async () => {
    setIsLoading(true);
    try {
      const data = await apiRequest<LiveStream[]>('/live/streams?status=LIVE');
      setLiveStreams(Array.isArray(data) ? data : []);
    } catch (err) {
      console.error('Failed to fetch live streams:', err);
      setLiveStreams([]);
    } finally {
      setIsLoading(false);
    }
  };

  const fetchFarmerContext = async () => {
    if (!isFarmerOrAdmin) return;
    try {
      const f = await apiRequest<Farmer>('/farmers/me');
      setFarmerProfile(f);
      const [prods, hist] = await Promise.all([
        apiRequest<Product[]>(`/products?farmer_id=${f.id}&availability=available&approval_status=APPROVED`),
        apiRequest<LiveStream[]>('/farmers/me/live/streams')
      ]);
      setFarmerProducts(Array.isArray(prods) ? prods : []);
      setPastStreams(Array.isArray(hist) ? hist : []);
    } catch {}
  };

  useEffect(() => {
    fetchDiscovery();
    const interval = setInterval(() => {
      if (mode === 'discover') {
        fetchDiscovery();
      }
    }, 8000);
    return () => clearInterval(interval);
  }, [mode]);

  useEffect(() => {
    if (user && isFarmerOrAdmin) {
      fetchFarmerContext();
    }
  }, [user]);

  useEffect(() => {
    if (comments.length > prevCommentCountRef.current && commentsContainerRef.current) {
      commentsContainerRef.current.scrollTop = commentsContainerRef.current.scrollHeight;
    }
    prevCommentCountRef.current = comments.length;
  }, [comments.length]);

  useEffect(() => {
    if (typeof window !== 'undefined' && (mode === 'studio' || mode === 'watch')) {
      window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
    }
  }, [mode, activeStream?.id]);

  /* ── HELPER: CAPTURE CAMERA & MICROPHONE ───────────────────── */
  const refreshCameraList = useCallback(async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.enumerateDevices) return;
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      const cams = devices.filter((d) => d.kind === 'videoinput');
      setCameraDevices(cams);
      if (cams.length > 0 && !selectedCameraId) {
        setSelectedCameraId(cams[0].deviceId);
      }
    } catch {}
  }, [selectedCameraId]);

  const acquireMediaStream = async (
    deviceIdOverride?: string,
    facingOverride?: 'user' | 'environment'
  ): Promise<MediaStream | null> => {
    setMediaError(null);
    if (typeof window === 'undefined' || !navigator.mediaDevices?.getUserMedia) {
      const msg =
        'Camera and microphone are blocked on non-HTTPS LAN addresses. Open http://localhost:3000/live in Chrome/Edge or use HTTPS.';
      setMediaError(msg);
      toast.error(msg, 'Secure Context Required');
      return null;
    }

    const useDevice = deviceIdOverride || selectedCameraId;
    const useFacing = facingOverride || facingMode;

    const videoConstraint: MediaTrackConstraints = useDevice
      ? { deviceId: { exact: useDevice } }
      : { facingMode: useFacing, width: { ideal: 1280 }, height: { ideal: 720 } };

    // 1. Try preferred camera + mic
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: videoConstraint,
        audio: { echoCancellation: true, noiseSuppression: true }
      });
      await refreshCameraList();
      return stream;
    } catch (firstErr: any) {
      // 2. Fallback to any generic camera + audio
      try {
        const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
        await refreshCameraList();
        return stream;
      } catch (secondErr: any) {
        // 3. Fallback to camera-only (in case mic is missing)
        try {
          const videoOnly = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
          await refreshCameraList();
          toast.warning('Microphone unavailable — camera preview active without audio.');
          return videoOnly;
        } catch (videoErr: any) {
          // 4. Fallback to voice-only audio broadcast if camera is unavailable
          let camCount = 0;
          try {
            const devs = await navigator.mediaDevices.enumerateDevices();
            const cams = devs.filter((d) => d.kind === 'videoinput');
            setCameraDevices(cams);
            camCount = cams.length;
          } catch {}

          const vErrName = videoErr?.name || secondErr?.name || firstErr?.name || '';
          let camReason = 'No physical webcam was detected by your browser.';
          if (vErrName === 'NotAllowedError' || vErrName === 'PermissionDeniedError') {
            camReason =
              'Browser blocked Camera access (Microphone is allowed). Click the 🔒 / Camera icon in your browser address bar → Allow Camera.';
          } else if (vErrName === 'NotReadableError' || vErrName === 'TrackStartError') {
            camReason =
              'Your webcam is currently busy in another app/tab (or disabled in Windows Privacy → Camera settings).';
          } else if (camCount > 0) {
            camReason = `Detected ${camCount} camera device(s), but the driver/OS failed to open it (${vErrName || 'hardware busy'}).`;
          }

          try {
            const audioOnly = await navigator.mediaDevices.getUserMedia({
              video: false,
              audio: { echoCancellation: true, noiseSuppression: true }
            });
            setMediaError(`${camReason} You can broadcast Voice + Live Chat, or tap "Share Screen / Video" to show produce.`);
            toast.warning(`${camReason} Broadcasting live voice & chat!`, 'Voice Mode Active');
            return audioOnly;
          } catch (finalErr: any) {
            const errName = finalErr?.name || vErrName || '';
            let friendly =
              'Could not access camera/microphone. Please allow permissions in your browser and ensure no other app is using the camera.';
            if (errName === 'NotAllowedError' || errName === 'PermissionDeniedError') {
              friendly =
                'Camera & mic permission was blocked. Click the camera/lock icon in your browser address bar to Allow (or open http://localhost:3000/live directly in Chrome/Edge).';
            } else if (errName === 'NotFoundError' || errName === 'DevicesNotFoundError') {
              friendly = 'No webcam or microphone hardware was found on this device.';
            } else if (errName === 'NotReadableError' || errName === 'TrackStartError') {
              friendly = 'Your camera/mic is currently in use by another app or tab. Close it and tap Retry.';
            }
            setMediaError(friendly);
            toast.warning(friendly, 'Camera Notice');
            return null;
          }
        }
      }
    }
  };

  const handlePreviewCamera = async (deviceIdOverride?: string, facingOverride?: 'user' | 'environment') => {
    if (localMediaRef.current) {
      localMediaRef.current.getTracks().forEach((t) => t.stop());
      localMediaRef.current = null;
      setLocalStream(null);
    }
    const stream = await acquireMediaStream(deviceIdOverride, facingOverride);
    if (stream) {
      localMediaRef.current = stream;
      setLocalStream(stream);
      const camEnabled = stream.getVideoTracks().length > 0;
      const micEnabled = stream.getAudioTracks().length > 0;
      setIsCamOn(camEnabled);
      setIsMicOn(micEnabled);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = stream;
        localVideoRef.current.muted = true;
        localVideoRef.current.play().catch(() => {});
      }
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        broadcastHostMediaState(wsRef.current, stream, camEnabled, micEnabled);
        if (activeStream && streamCreds) {
          connectRoomSocket(activeStream.id, streamCreds);
        }
      }
    }
  };

  const handleFlipCamera = async () => {
    const nextFacing = facingMode === 'user' ? 'environment' : 'user';
    setFacingMode(nextFacing);
    setSelectedCameraId('');
    await handlePreviewCamera('', nextFacing);
  };

  const handleShareScreen = async () => {
    if (typeof navigator === 'undefined' || !navigator.mediaDevices?.getDisplayMedia) {
      toast.error('Screen sharing is not supported in this browser tab. Open http://localhost:3000/live in Chrome or Edge.');
      return;
    }
    try {
      const displayStream = await navigator.mediaDevices.getDisplayMedia({ video: true, audio: false });
      const combined = new MediaStream();
      displayStream.getVideoTracks().forEach((t) => combined.addTrack(t));

      // Preserve active mic audio if present, or request mic
      if (localMediaRef.current && localMediaRef.current.getAudioTracks().length > 0) {
        localMediaRef.current.getAudioTracks().forEach((t) => combined.addTrack(t));
      } else {
        try {
          const mic = await navigator.mediaDevices.getUserMedia({ audio: true, video: false });
          mic.getAudioTracks().forEach((t) => combined.addTrack(t));
        } catch {}
      }

      localMediaRef.current = combined;
      setLocalStream(combined);
      setMediaError(null);
      setIsCamOn(true);
      setIsMicOn(combined.getAudioTracks().length > 0);
      if (localVideoRef.current) {
        localVideoRef.current.srcObject = combined;
        localVideoRef.current.muted = true;
        localVideoRef.current.play().catch(() => {});
      }
      if (wsRef.current && wsRef.current.readyState === WebSocket.OPEN) {
        broadcastHostMediaState(wsRef.current, combined, true, combined.getAudioTracks().length > 0);
        if (activeStream && streamCreds) {
          connectRoomSocket(activeStream.id, streamCreds);
        }
      }
      toast.success('Sharing screen/video with live voice audio!');
    } catch {
      toast.info('Screen sharing cancelled.');
    }
  };

  // Auto-open camera self-preview when entering Go-Live Studio setup
  useEffect(() => {
    if (mode === 'studio' && !activeStream && !localMediaRef.current && isFarmerOrAdmin) {
      handlePreviewCamera();
    }
  }, [mode, activeStream?.id, isFarmerOrAdmin]);

  const broadcastHostMediaState = useCallback((ws: WebSocket | null, media: MediaStream | null, camOn: boolean, micOn: boolean) => {
    if (!ws || ws.readyState !== WebSocket.OPEN) return;
    const hasVideo = Boolean(media && media.getVideoTracks().length > 0 && camOn);
    const hasAudio = Boolean(media && media.getAudioTracks().length > 0 && micOn);
    ws.send(JSON.stringify({ type: 'host_media_status', has_video: hasVideo, has_audio: hasAudio }));
  }, []);

  /* ── WEBSOCKET + WEBRTC SIGNALING CONNECTION ───────────────── */
  const connectRoomSocket = useCallback(
    (streamId: number, creds: LiveTokenPayload) => {
      if (wsRef.current) {
        try {
          wsRef.current.close();
        } catch {}
      }
      setConnectionState('connecting');

      const proto = typeof window !== 'undefined' && window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
      const configuredWsBase = process.env.NEXT_PUBLIC_WS_BASE_URL;
      const isLocalHost = host === 'localhost' || host === '127.0.0.1';
      const wsBase = configuredWsBase
        ? configuredWsBase.replace(/\/$/, '')
        : isLocalHost
        ? `${proto}//${host}:8000/api`
        : 'wss://agroconnect-hr8b.onrender.com/api';
      const wsUrl = `${wsBase}/live/ws/${streamId}?stream_token=${encodeURIComponent(creds.token)}`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      const flushIceCandidates = async (peerKey: string, pc: RTCPeerConnection) => {
        const queued = pendingIceRef.current.get(peerKey) || [];
        pendingIceRef.current.delete(peerKey);
        for (const cand of queued) {
          try {
            await pc.addIceCandidate(new RTCIceCandidate(cand));
          } catch {}
        }
      };

      ws.onopen = () => {
        setConnectionState('connected');
        if (creds.role === 'host') {
          const media = localMediaRef.current;
          const v = Boolean(media && media.getVideoTracks().some((t) => t.enabled));
          const a = Boolean(media && media.getAudioTracks().some((t) => t.enabled));
          broadcastHostMediaState(ws, media, v, a);
        }
        // Backend sends viewer_ready automatically when audience connects
      };

      ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data);

          if (msg.type === 'welcome') {
            if (creds.role === 'audience') {
              if (msg.host_conn_id) hostConnIdRef.current = String(msg.host_conn_id);
              setHostHasVideo(Boolean(msg.host_has_video));
              setHostHasAudio(Boolean(msg.host_has_audio));
            }
          } else if (msg.type === 'host_media_status') {
            if (creds.role === 'audience' && msg.host_conn_id) {
              hostConnIdRef.current = String(msg.host_conn_id);
            }
            const hasV = Boolean(msg.has_video);
            const hasA = Boolean(msg.has_audio);
            setHostHasVideo(hasV);
            setHostHasAudio(hasA);
            if (creds.role === 'audience' && (hasV || hasA) && ws.readyState === WebSocket.OPEN) {
              const hostKey = hostConnIdRef.current || '';
              const existing = hostKey ? peerConnectionsRef.current.get(hostKey) : undefined;
              const isConnected =
                existing &&
                (existing.iceConnectionState === 'connected' ||
                  existing.iceConnectionState === 'completed');
              if (!isConnected) {
                ws.send(JSON.stringify({ type: 'viewer_ready' }));
              }
            }
          } else if (msg.type === 'host_offline') {
            setHostHasVideo(false);
            setHostHasAudio(false);
            setHasRemoteMedia(false);
          } else if (msg.type === 'new_comment' && msg.comment) {
            setComments((prev) =>
              prev.some((c) => c.id === msg.comment.id) ? prev : [...prev, msg.comment]
            );
          } else if (msg.type === 'comment_hidden') {
            setComments((prev) => prev.filter((c) => c.id !== msg.comment_id));
          } else if (msg.type === 'viewer_count') {
            setActiveStream((prev) => (prev ? { ...prev, viewer_count: msg.viewer_count } : prev));
          } else if (msg.type === 'products_updated' && Array.isArray(msg.attached_products)) {
            setActiveStream((prev) =>
              prev ? { ...prev, attached_products: msg.attached_products } : prev
            );
          } else if (msg.type === 'stream_ended') {
            setConnectionState('ended');
            setHasRemoteMedia(false);
            setActiveStream((prev) => (prev ? { ...prev, status: msg.status || 'ENDED' } : prev));
            toast.info('This live broadcast has ended.');
          } else if (msg.type === 'viewer_ready' && creds.role === 'host') {
            const media = localMediaRef.current;
            const viewerConnId = String(msg.viewer_conn_id || msg.viewer_id);
            if (!media || media.getTracks().length === 0) {
              // Still let viewer know host is online without media tracks yet
              const v = false;
              const a = false;
              broadcastHostMediaState(ws, null, v, a);
              return;
            }

            const existingPc = peerConnectionsRef.current.get(viewerConnId);
            if (existingPc) existingPc.close();
            pendingIceRef.current.delete(viewerConnId);

            const pc = new RTCPeerConnection(await loadIceServers());
            peerConnectionsRef.current.set(viewerConnId, pc);
            media.getTracks().forEach((track) => {
              pc.addTrack(track, media);
            });

            pc.onicecandidate = (ev) => {
              if (ev.candidate && ws.readyState === WebSocket.OPEN) {
                ws.send(
                  JSON.stringify({
                    type: 'webrtc_ice',
                    target_conn_id: viewerConnId,
                    candidate: ev.candidate
                  })
                );
              }
            };

            const offer = await pc.createOffer();
            await pc.setLocalDescription(offer);
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(
                JSON.stringify({
                  type: 'webrtc_offer',
                  target_conn_id: viewerConnId,
                  sdp: offer
                })
              );
            }
          } else if (msg.type === 'host_online' && creds.role === 'audience') {
            if (msg.host_conn_id) hostConnIdRef.current = String(msg.host_conn_id);
            ws.send(JSON.stringify({ type: 'viewer_ready' }));
          } else if (msg.type === 'viewer_audio_offer' && creds.role === 'host') {
            const speakerConnId = String(msg.from_conn_id || msg.from_user_id);
            const oldVoicePc = voiceConnectionsRef.current.get(speakerConnId);
            if (oldVoicePc) oldVoicePc.close();
            pendingVoiceIceRef.current.delete(speakerConnId);

            const voicePc = new RTCPeerConnection(await loadIceServers());
            voiceConnectionsRef.current.set(speakerConnId, voicePc);

            voicePc.ontrack = (ev) => {
              if (ev.track.kind !== 'audio') return;
              const prevEl = remoteAudioElsRef.current.get(speakerConnId);
              if (prevEl) {
                prevEl.pause();
                prevEl.srcObject = null;
                prevEl.remove();
              }
              const audioEl = document.createElement('audio');
              audioEl.autoplay = true;
              audioEl.muted = false;
              audioEl.setAttribute('playsinline', 'true');
              audioEl.style.display = 'none';
              audioEl.srcObject = new MediaStream([ev.track]);
              document.body.appendChild(audioEl);
              remoteAudioElsRef.current.set(speakerConnId, audioEl);
              audioEl.play().catch(() => {});
              setBuyerSpeakerCount(remoteAudioElsRef.current.size);
            };

            voicePc.onicecandidate = (ev) => {
              if (ev.candidate && ws.readyState === WebSocket.OPEN) {
                ws.send(
                  JSON.stringify({
                    type: 'webrtc_ice',
                    target_conn_id: speakerConnId,
                    channel: 'voice',
                    candidate: ev.candidate
                  })
                );
              }
            };

            await voicePc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            const queuedVoice = pendingVoiceIceRef.current.get(speakerConnId) || [];
            pendingVoiceIceRef.current.delete(speakerConnId);
            for (const cand of queuedVoice) {
              try {
                await voicePc.addIceCandidate(new RTCIceCandidate(cand));
              } catch {}
            }
            const voiceAnswer = await voicePc.createAnswer();
            await voicePc.setLocalDescription(voiceAnswer);
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(
                JSON.stringify({
                  type: 'viewer_audio_answer',
                  target_conn_id: speakerConnId,
                  sdp: voiceAnswer
                })
              );
            }
          } else if (msg.type === 'viewer_mic_status' && creds.role === 'host') {
            const spkId = String(msg.from_conn_id || msg.from_user_id);
            if (!msg.enabled) {
              const vpc = voiceConnectionsRef.current.get(spkId);
              if (vpc) {
                vpc.close();
                voiceConnectionsRef.current.delete(spkId);
              }
              const aEl = remoteAudioElsRef.current.get(spkId);
              if (aEl) {
                aEl.pause();
                aEl.srcObject = null;
                aEl.remove();
                remoteAudioElsRef.current.delete(spkId);
              }
              setBuyerSpeakerCount(remoteAudioElsRef.current.size);
            }
          } else if (msg.type === 'viewer_audio_answer' && creds.role === 'audience') {
            const hostId = String(msg.from_conn_id || hostConnIdRef.current || 'host');
            const vpc = voiceConnectionsRef.current.get(hostId) || voiceConnectionsRef.current.get('host');
            if (vpc && vpc.signalingState !== 'stable') {
              await vpc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
              const queuedVoice = pendingVoiceIceRef.current.get(hostId) || [];
              pendingVoiceIceRef.current.delete(hostId);
              for (const cand of queuedVoice) {
                try {
                  await vpc.addIceCandidate(new RTCIceCandidate(cand));
                } catch {}
              }
            }
          } else if (msg.type === 'webrtc_offer' && creds.role === 'audience') {
            const hostConnId = String(msg.from_conn_id || msg.from_user_id);
            hostConnIdRef.current = hostConnId;
            const existingPc = peerConnectionsRef.current.get(hostConnId);
            if (existingPc) existingPc.close();

            const pc = new RTCPeerConnection(await loadIceServers());
            peerConnectionsRef.current.set(hostConnId, pc);

            const inboundStream = new MediaStream();
            remoteMediaRef.current = inboundStream;
            if (remoteVideoRef.current) {
              remoteVideoRef.current.srcObject = inboundStream;
            }

            pc.ontrack = (ev) => {
              inboundStream.addTrack(ev.track);
              setHasRemoteMedia(true);
              if (ev.track.kind === 'video') setHostHasVideo(true);
              if (ev.track.kind === 'audio') setHostHasAudio(true);

              const videoEl = remoteVideoRef.current;
              if (videoEl) {
                if (videoEl.srcObject !== inboundStream) {
                  videoEl.srcObject = inboundStream;
                }
                videoEl.muted = false;
                videoEl
                  .play()
                  .then(() => {
                    setIsViewerMuted(false);
                    setAutoplayBlocked(false);
                  })
                  .catch(() => {
                    // Autoplay with sound was blocked by browser policy -> play muted & show Unmute pill!
                    videoEl.muted = true;
                    setIsViewerMuted(true);
                    setAutoplayBlocked(true);
                    videoEl.play().catch(() => {});
                  });
              }
            };

            pc.onicecandidate = (ev) => {
              if (ev.candidate && ws.readyState === WebSocket.OPEN) {
                ws.send(
                  JSON.stringify({
                    type: 'webrtc_ice',
                    target_conn_id: hostConnId,
                    candidate: ev.candidate
                  })
                );
              }
            };

            await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            await flushIceCandidates(hostConnId, pc);

            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(
                JSON.stringify({
                  type: 'webrtc_answer',
                  target_conn_id: hostConnId,
                  sdp: answer
                })
              );
            }
          } else if (msg.type === 'webrtc_answer' && creds.role === 'host') {
            const viewerConnId = String(msg.from_conn_id || msg.from_user_id);
            const pc = peerConnectionsRef.current.get(viewerConnId);
            if (pc && pc.signalingState !== 'stable') {
              await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
              await flushIceCandidates(viewerConnId, pc);
            }
          } else if (msg.type === 'webrtc_ice' && msg.candidate) {
            const peerConnId = String(msg.from_conn_id || msg.from_user_id);
            if (msg.channel === 'voice') {
              const vpc = voiceConnectionsRef.current.get(peerConnId) || voiceConnectionsRef.current.get('host');
              if (vpc && vpc.remoteDescription) {
                try {
                  await vpc.addIceCandidate(new RTCIceCandidate(msg.candidate));
                } catch {}
              } else {
                const queue = pendingVoiceIceRef.current.get(peerConnId) || [];
                queue.push(msg.candidate);
                pendingVoiceIceRef.current.set(peerConnId, queue);
              }
            } else {
              const pc = peerConnectionsRef.current.get(peerConnId);
              if (pc && pc.remoteDescription) {
                try {
                  await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
                } catch {}
              } else {
                const queue = pendingIceRef.current.get(peerConnId) || [];
                queue.push(msg.candidate);
                pendingIceRef.current.set(peerConnId, queue);
              }
            }
          }
        } catch (err) {
          console.error('WebSocket message handling error:', err);
        }
      };

      ws.onclose = () => {
        setConnectionState((curr) => (curr === 'ended' ? 'ended' : 'reconnecting'));
      };
    },
    [toast, broadcastHostMediaState]
  );

  // Fallback polling for comments/status while watching or hosting
  useEffect(() => {
    if (!activeStream || (mode !== 'watch' && mode !== 'studio')) return;
    const streamId = activeStream.id;
    const poll = setInterval(async () => {
      try {
        const [freshStream, freshComments] = await Promise.all([
          apiRequest<LiveStream>(`/live/streams/${streamId}`),
          apiRequest<LiveComment[]>(`/live/streams/${streamId}/comments?limit=80`)
        ]);
        setActiveStream(freshStream);
        setComments(Array.isArray(freshComments) ? freshComments : []);
        if (freshStream.status !== 'LIVE') {
          setConnectionState('ended');
        }
      } catch {}
    }, 5000);
    return () => clearInterval(poll);
  }, [activeStream?.id, mode]);

  /* ── FARMER: START OR RESUME LIVE BROADCAST ────────────────── */
  const handleStartBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setIsStartingStream(true);

    try {
      let mediaStream = localMediaRef.current;
      if (!mediaStream || !mediaStream.active) {
        mediaStream = await acquireMediaStream();
      }

      const created = await apiRequest<LiveStream>('/live/streams', {
        method: 'POST',
        body: JSON.stringify({
          title,
          description,
          product_ids: selectedProductIds
        })
      });

      const creds = await apiRequest<LiveTokenPayload>(`/live/streams/${created.id}/start`, {
        method: 'POST'
      });

      const startedDetail = await apiRequest<LiveStream>(`/live/streams/${created.id}`);
      localMediaRef.current = mediaStream;
      setLocalStream(mediaStream);
      setActiveStream(startedDetail);
      setStreamCreds(creds);
      setComments([]);
      setIsMicOn(Boolean(mediaStream && mediaStream.getAudioTracks().some((t) => t.enabled)));
      setIsCamOn(Boolean(mediaStream && mediaStream.getVideoTracks().some((t) => t.enabled)));
      connectRoomSocket(created.id, creds);

      toast.success('You are LIVE on AGROCONNECT!', 'Broadcast Started');
      fetchFarmerContext();
    } catch (err: any) {
      toast.error(err.message || 'Could not start live stream');
    } finally {
      setIsStartingStream(false);
    }
  };

  const handleResumeStreamAsHost = async (stream: LiveStream) => {
    cleanupConnections();
    setMode('studio');
    setIsStartingStream(true);
    try {
      const mediaStream = await acquireMediaStream();
      const creds = await apiRequest<LiveTokenPayload>(`/live/streams/${stream.id}/start`, {
        method: 'POST'
      });
      const detail = await apiRequest<LiveStream>(`/live/streams/${stream.id}`);
      const initialComments = await apiRequest<LiveComment[]>(`/live/streams/${stream.id}/comments?limit=80`);

      localMediaRef.current = mediaStream;
      setLocalStream(mediaStream);
      setActiveStream(detail);
      setStreamCreds(creds);
      setComments(Array.isArray(initialComments) ? initialComments : []);
      setIsMicOn(Boolean(mediaStream && mediaStream.getAudioTracks().length > 0));
      setIsCamOn(Boolean(mediaStream && mediaStream.getVideoTracks().length > 0));
      connectRoomSocket(stream.id, creds);
      toast.success(`Resumed live broadcast: ${detail.title}`);
    } catch (err: any) {
      toast.error(err.message || 'Could not resume broadcast');
    } finally {
      setIsStartingStream(false);
    }
  };

  const handleEnableHostMedia = async () => {
    await handlePreviewCamera();
  };

  const toggleMic = () => {
    if (!localMediaRef.current) return;
    const next = !isMicOn;
    localMediaRef.current.getAudioTracks().forEach((t) => (t.enabled = next));
    setIsMicOn(next);
    broadcastHostMediaState(wsRef.current, localMediaRef.current, isCamOn, next);
  };

  const toggleCam = () => {
    if (!localMediaRef.current) return;
    const next = !isCamOn;
    localMediaRef.current.getVideoTracks().forEach((t) => (t.enabled = next));
    setIsCamOn(next);
    broadcastHostMediaState(wsRef.current, localMediaRef.current, next, isMicOn);
  };

  const handleEndStream = async (streamIdOverride?: number) => {
    const targetId = streamIdOverride || activeStream?.id;
    if (!targetId) return;
    try {
      await apiRequest(`/live/streams/${targetId}/end`, { method: 'POST' });
      toast.success('Live broadcast ended and saved to history.');
    } catch (err: any) {
      toast.error(err.message || 'Could not end stream cleanly');
    } finally {
      if (!streamIdOverride || streamIdOverride === activeStream?.id) {
        cleanupConnections();
        setActiveStream(null);
        setStreamCreds(null);
        setConnectionState('idle');
        setTitle('');
        setDescription('');
        setSelectedProductIds([]);
        setMode('discover');
      }
      fetchDiscovery();
      fetchFarmerContext();
    }
  };

  /* ── BUYER: WATCH LIVE STREAM ──────────────────────────────── */
  const handleWatchStream = async (stream: LiveStream) => {
    cleanupConnections();
    setActiveStream(stream);
    setMode('watch');

    try {
      const [detail, initialComments] = await Promise.all([
        apiRequest<LiveStream>(`/live/streams/${stream.id}`),
        apiRequest<LiveComment[]>(`/live/streams/${stream.id}/comments?limit=80`)
      ]);
      setActiveStream(detail);
      setComments(Array.isArray(initialComments) ? initialComments : []);

      if (user && detail.status === 'LIVE') {
        const creds = await apiRequest<LiveTokenPayload>(`/live/streams/${stream.id}/join`, {
          method: 'POST'
        });
        setStreamCreds(creds);
        connectRoomSocket(stream.id, creds);
      } else {
        setConnectionState(detail.status === 'LIVE' ? 'idle' : 'ended');
      }
    } catch (err: any) {
      toast.error(err.message || 'Could not join live session');
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined' || mode !== 'discover') return;
    const streamParam = new URLSearchParams(window.location.search).get('stream');
    if (!streamParam) return;
    const targetId = Number(streamParam);
    if (!targetId || Number.isNaN(targetId) || deepLinkedStreamRef.current === targetId) return;
    deepLinkedStreamRef.current = targetId;

    const match = liveStreams.find((s) => s.id === targetId);
    if (match) {
      handleWatchStream(match);
    } else {
      apiRequest<LiveStream>(`/live/streams/${targetId}`)
        .then((s) => handleWatchStream(s))
        .catch(() => {});
    }
  }, [liveStreams, mode]);

  const handleLeaveWatch = async () => {
    const streamId = activeStream?.id;
    cleanupConnections();
    if (user && streamId) {
      apiRequest(`/live/streams/${streamId}/leave`, { method: 'POST' }).catch(() => {});
    }
    setActiveStream(null);
    setStreamCreds(null);
    setConnectionState('idle');
    setMode('discover');
    fetchDiscovery();
  };

  const handleEnableViewerSound = () => {
    const videoEl = remoteVideoRef.current;
    if (!videoEl) return;
    videoEl.muted = false;
    videoEl.volume = 1.0;
    videoEl
      .play()
      .then(() => {
        setIsViewerMuted(false);
        setAutoplayBlocked(false);
      })
      .catch(() => {
        toast.error('Please tap the video play button to start audio.');
      });
  };

  const toggleViewerMute = () => {
    const videoEl = remoteVideoRef.current;
    if (!videoEl) return;
    const nextMuted = !isViewerMuted;
    videoEl.muted = nextMuted;
    setIsViewerMuted(nextMuted);
    if (!nextMuted) {
      videoEl.play().catch(() => {});
      setAutoplayBlocked(false);
    }
  };

  /* ── ATTACH / DETACH PRODUCTS MID-STREAM ───────────────────── */
  const handleToggleAttachProduct = async (productId: number, currentlyAttached: boolean) => {
    if (!activeStream) return;
    try {
      const updated = await apiRequest<LiveStream>(
        currentlyAttached
          ? `/live/streams/${activeStream.id}/products/${productId}`
          : `/live/streams/${activeStream.id}/products`,
        currentlyAttached
          ? { method: 'DELETE' }
          : { method: 'POST', body: JSON.stringify({ product_id: productId }) }
      );
      setActiveStream(updated);
      toast.success(currentlyAttached ? 'Product removed from stream' : 'Product pinned to live stream!');
    } catch (err: any) {
      toast.error(err.message || 'Failed to update stream products');
    }
  };

  /* ── COMMENTS & REPORTING ──────────────────────────────────── */
  const handleSendComment = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!activeStream || !commentText.trim()) return;
    if (!user) {
      toast.error('Please sign in to post live comments.');
      return;
    }
    setIsSendingComment(true);
    try {
      const created = await apiRequest<LiveComment>(`/live/streams/${activeStream.id}/comments`, {
        method: 'POST',
        body: JSON.stringify({ text: commentText.trim() })
      });
      setComments((prev) => (prev.some((c) => c.id === created.id) ? prev : [...prev, created]));
      setCommentText('');
    } catch (err: any) {
      toast.error(err.message || 'Could not send comment');
    } finally {
      setIsSendingComment(false);
    }
  };

  const handleSubmitReport = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reportTarget) return;
    setIsSubmittingReport(true);
    try {
      await apiRequest(`/live/streams/${reportTarget.streamId}/reports`, {
        method: 'POST',
        body: JSON.stringify({
          comment_id: reportTarget.commentId || null,
          reason: reportReason
        })
      });
      toast.success('Report submitted to platform moderators. Thank you for keeping AGROCONNECT safe.');
      setReportTarget(null);
    } catch (err: any) {
      toast.error(err.message || 'Failed to submit report');
    } finally {
      setIsSubmittingReport(false);
    }
  };

  const handleQuickAddToCart = async (product: Product) => {
    if (!canPurchase) {
      toast.info('Only Buyer and Admin accounts can purchase products.', 'Purchase Restricted');
      return;
    }
    try {
      await addToCart(product.id, 1);
      toast.success(`Added 1 ${product.unit} of ${product.name} to cart!`);
    } catch (err: any) {
      toast.error(err.message || 'Please sign in to add items to cart');
    }
  };

  return (
    <div className="min-h-screen bg-slate-50/80 pb-28 md:pb-16 antialiased selection:bg-rose-500 selection:text-white">

      {/* ── MOBILE APP HEADER ───────────────────────────────────── */}
      <div className="bg-gradient-to-b from-slate-950 via-emerald-950 to-slate-900 text-white pt-4 pb-7 px-4 sm:px-6 lg:px-8 shadow-sm">
        <div className="max-w-7xl mx-auto">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <div className="w-11 h-11 rounded-2xl bg-rose-500/20 border border-rose-400/40 flex items-center justify-center shrink-0 relative">
                <Radio className="w-5 h-5 text-rose-400" />
                <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-rose-500 animate-ping" />
                <span className="absolute -top-1 -right-1 w-3 h-3 rounded-full bg-rose-500" />
              </div>
              <div>
                <div className="flex items-center gap-2">
                  <h1 className="text-lg sm:text-2xl font-extrabold tracking-tight">
                    AGROCONNECT <span className="text-rose-400">Live</span>
                  </h1>
                  <span className="bg-rose-500/20 text-rose-200 text-[10px] font-bold px-2 py-0.5 rounded-full border border-rose-400/30">
                    Video Commerce
                  </span>
                </div>
                <p className="text-xs text-slate-300/80 mt-0.5">
                  Watch live farm harvest demos, ask farmers questions & shop straight from the source
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 flex-wrap">
              {mode !== 'discover' && (
                <button
                  onClick={mode === 'watch' ? handleLeaveWatch : () => setMode('discover')}
                  className="inline-flex items-center gap-1.5 bg-white/10 hover:bg-white/20 text-white font-semibold px-3.5 py-2 rounded-2xl text-xs border border-white/20 cursor-pointer"
                >
                  <ArrowLeft className="w-3.5 h-3.5" />
                  <span>All Streams</span>
                </button>
              )}

              {isFarmerOrAdmin && (
                <>
                  <button
                    onClick={() => { fetchFarmerContext(); setMode('history'); }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-2xl text-xs font-bold border transition-colors cursor-pointer ${
                      mode === 'history'
                        ? 'bg-white text-slate-900 border-white'
                        : 'bg-white/10 hover:bg-white/20 text-emerald-100 border-white/20'
                    }`}
                  >
                    <History className="w-3.5 h-3.5" />
                    <span>History</span>
                  </button>
                  <button
                    onClick={() => { fetchFarmerContext(); setMode('studio'); }}
                    className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-500 text-white font-bold px-4 py-2 rounded-2xl text-xs shadow-md shadow-rose-900/40 transition-transform active:scale-95 cursor-pointer"
                  >
                    <Video className="w-3.5 h-3.5" />
                    <span>{activeStream && streamCreds?.role === 'host' ? 'My Live Studio' : 'Go Live'}</span>
                  </button>
                </>
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-4 relative z-10 space-y-4">

        {/* Secure Context Warning if accessed via http://192.168... */}
        {isInsecureOrigin && (
          <div className="bg-amber-50 border border-amber-300 rounded-2xl p-3.5 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-xs text-amber-900">
            <div className="flex items-start gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-600 shrink-0 mt-0.5" />
              <div>
                <strong>Camera & Microphone Disabled on Unsecured Address:</strong> Browsers only enable camera and voice audio over{' '}
                <code className="bg-amber-100 px-1 rounded">https://</code> or{' '}
                <code className="bg-amber-100 px-1 rounded">http://localhost:3000/live</code>.
              </div>
            </div>
            <a
              href="http://localhost:3000/live"
              className="shrink-0 bg-amber-600 hover:bg-amber-700 text-white font-bold px-3 py-1.5 rounded-xl text-center"
            >
              Switch to localhost
            </a>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════
            MODE 1: DISCOVERY FEED
            ════════════════════════════════════════════════════════ */}
        {mode === 'discover' && (
          <div className="space-y-4">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-3.5 shadow-xs flex items-center justify-between gap-2">
              <div className="flex items-center gap-2">
                <span className="inline-flex items-center gap-1.5 bg-rose-50 text-rose-700 border border-rose-200 px-2.5 py-1 rounded-full text-xs font-extrabold">
                  <span className="w-2 h-2 rounded-full bg-rose-600 animate-pulse" />
                  LIVE NOW ({liveStreams.length})
                </span>
                <span className="text-xs text-slate-500 hidden sm:inline">
                  Tap any live broadcast to inspect produce & chat with the farmer
                </span>
              </div>
              <button
                onClick={fetchDiscovery}
                className="text-xs font-bold text-emerald-700 hover:text-emerald-800 flex items-center gap-1 cursor-pointer"
              >
                <RefreshCw className="w-3.5 h-3.5" /> Refresh
              </button>
            </div>

            {isLoading ? (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {Array.from({ length: 3 }).map((_, i) => (
                  <div key={i} className="bg-white rounded-3xl h-64 border border-slate-200 animate-pulse" />
                ))}
              </div>
            ) : liveStreams.length === 0 ? (
              <div className="bg-white rounded-3xl p-8 sm:p-12 text-center border border-slate-200/80 shadow-sm max-w-md mx-auto my-6">
                <div className="w-16 h-16 rounded-2xl bg-gradient-to-br from-rose-500 to-orange-500 text-white flex items-center justify-center mx-auto mb-4 shadow-md">
                  <Video className="w-8 h-8" />
                </div>
                <h3 className="font-extrabold text-slate-900 text-lg mb-1.5">No Live Broadcasts Right Now</h3>
                <p className="text-xs text-slate-500 max-w-xs mx-auto leading-relaxed mb-6">
                  Farmers stream live harvest tours, demonstrate produce freshness, and answer buyer questions in real time.
                </p>
                {isFarmerOrAdmin ? (
                  <button
                    onClick={() => setMode('studio')}
                    className="inline-flex items-center gap-1.5 bg-rose-600 hover:bg-rose-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-xs cursor-pointer"
                  >
                    <Video className="w-4 h-4" />
                    <span>Start a Live Produce Demo</span>
                  </button>
                ) : (
                  <Link
                    to="/"
                    className="inline-flex items-center gap-1.5 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs px-5 py-2.5 rounded-xl shadow-xs"
                  >
                    <span>Browse Marketplace</span>
                  </Link>
                )}
              </div>
            ) : (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                {liveStreams.map((stream) => {
                  const isOwnStream = Boolean(user && stream.farmer_user_id === user.id);
                  return (
                    <div
                      key={stream.id}
                      onClick={() => handleWatchStream(stream)}
                      className="bg-white rounded-3xl border border-slate-200/80 overflow-hidden shadow-xs hover:shadow-md hover:border-rose-400/60 transition-all cursor-pointer group flex flex-col justify-between"
                    >
                      <div className="relative h-44 bg-gradient-to-br from-slate-900 via-emerald-950 to-slate-900 flex items-center justify-center overflow-hidden">
                        <Video className="w-12 h-12 text-emerald-400/30 group-hover:scale-110 transition-transform" />
                        <div className="absolute top-3 left-3 flex items-center gap-1.5">
                          <span className="bg-rose-600 text-white text-[10px] font-extrabold px-2.5 py-1 rounded-full flex items-center gap-1 shadow-sm">
                            <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                            LIVE
                          </span>
                          <span className="bg-slate-900/80 backdrop-blur-xs text-white text-[10px] font-bold px-2 py-1 rounded-full flex items-center gap-1">
                            <Users className="w-3 h-3 text-emerald-400" />
                            {stream.viewer_count}
                          </span>
                        </div>
                        <div className="absolute bottom-3 right-3 bg-white/95 text-slate-900 text-[11px] font-extrabold px-3 py-1 rounded-full flex items-center gap-1 shadow-sm">
                          <Play className="w-3 h-3 fill-rose-600 text-rose-600" />
                          Watch Live
                        </div>
                      </div>

                      <div className="p-4 space-y-2">
                        <h3 className="font-extrabold text-slate-900 text-sm line-clamp-1 group-hover:text-rose-600 transition-colors">
                          {stream.title}
                        </h3>
                        <div className="text-xs text-slate-600 flex items-center gap-1.5">
                          <Sprout className="w-3.5 h-3.5 text-emerald-600 shrink-0" />
                          <span className="font-semibold truncate">{stream.farm_name}</span>
                          <span className="text-slate-400">·</span>
                          <MapPin className="w-3 h-3 text-slate-400 shrink-0" />
                          <span className="truncate text-slate-500">{stream.farmer_location}</span>
                        </div>

                        {isOwnStream && (
                          <div
                            onClick={(e) => e.stopPropagation()}
                            className="pt-2 border-t border-slate-100 flex items-center gap-2"
                          >
                            <button
                              onClick={() => handleResumeStreamAsHost(stream)}
                              className="flex-1 bg-rose-600 hover:bg-rose-700 text-white text-[11px] font-bold py-1.5 rounded-xl flex items-center justify-center gap-1 cursor-pointer"
                            >
                              <Video className="w-3 h-3" /> Resume Camera
                            </button>
                            <button
                              onClick={() => handleEndStream(stream.id)}
                              className="px-3 py-1.5 bg-slate-100 hover:bg-rose-50 hover:text-rose-700 text-slate-700 text-[11px] font-bold rounded-xl cursor-pointer"
                            >
                              End
                            </button>
                          </div>
                        )}

                        {stream.attached_products.length > 0 && (
                          <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                            <span className="text-emerald-700 font-bold flex items-center gap-1">
                              <Tag className="w-3 h-3" />
                              {stream.attached_products.length}{' '}
                              {stream.attached_products.length === 1 ? 'Product' : 'Products'} Featured
                            </span>
                            <span className="text-slate-400 font-medium">{stream.comment_count} comments</span>
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* ════════════════════════════════════════════════════════
            MODE 2: FARMER LIVE STUDIO (CREATE & BROADCAST)
            ════════════════════════════════════════════════════════ */}
        {mode === 'studio' && (
          <div className="max-w-5xl mx-auto">
            {farmerProfile?.is_live_suspended ? (
              <div className="bg-white rounded-3xl p-8 text-center border border-rose-200 shadow-sm max-w-md mx-auto">
                <ShieldAlert className="w-12 h-12 text-rose-600 mx-auto mb-3" />
                <h3 className="font-extrabold text-slate-900 text-base">Streaming Access Suspended</h3>
                <p className="text-xs text-slate-500 mt-1.5 leading-relaxed">
                  Your live streaming privileges have been suspended by platform moderation. Contact an administrator to review your status.
                </p>
              </div>
            ) : !activeStream || streamCreds?.role !== 'host' ? (
              <div className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-7 shadow-sm max-w-xl mx-auto space-y-4">
                <div className="flex items-center gap-2.5 border-b border-slate-100 pb-3">
                  <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center">
                    <Video className="w-5 h-5" />
                  </div>
                  <div>
                    <h2 className="font-extrabold text-slate-900 text-base">Start a Live Produce Showcase</h2>
                    <p className="text-[11px] text-slate-500">Check your camera & voice preview before going live</p>
                  </div>
                </div>

                {/* Live Pre-Broadcast Camera & Mic Self-Preview */}
                <div className="space-y-2">
                  <div className="bg-slate-950 rounded-2xl overflow-hidden relative aspect-video border border-slate-200 flex items-center justify-center">
                    <video
                      ref={attachLocalVideo}
                      autoPlay
                      muted
                      playsInline
                      className={`w-full h-full object-cover ${facingMode === 'user' ? '-scale-x-100' : ''}`}
                    />
                    {(!localStream || !isCamOn) && (
                      <div className="absolute inset-0 bg-slate-900/95 flex flex-col items-center justify-center text-center p-4 gap-2.5 text-xs text-slate-300">
                        <VideoOff className="w-8 h-8 text-slate-400" />
                        <div className="max-w-sm leading-relaxed">
                          <div className="font-bold text-white mb-0.5">
                            {isMicOn && localStream ? 'Voice Mode Ready (No Camera)' : 'Camera Self-Preview Off'}
                          </div>
                          <p className="text-[11px] text-slate-300">
                            {mediaError || 'Tap below to allow browser camera & microphone access so you can see yourself.'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap justify-center">
                          <button
                            type="button"
                            onClick={() => handlePreviewCamera()}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
                          >
                            <Video className="w-3.5 h-3.5" /> Retry Camera
                          </button>
                          <button
                            type="button"
                            onClick={handleShareScreen}
                            className="bg-slate-700 hover:bg-slate-600 text-white font-bold px-3.5 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
                          >
                            <MonitorUp className="w-3.5 h-3.5" /> Share Screen / Video
                          </button>
                        </div>
                      </div>
                    )}

                    {localStream && isCamOn && (
                      <div className="absolute top-2.5 left-2.5 flex items-center gap-1.5">
                        <span className="bg-emerald-600/90 text-white text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                          <Video className="w-3 h-3" /> Camera Ready
                        </span>
                        {isMicOn && (
                          <span className="bg-slate-900/80 text-emerald-300 text-[10px] font-bold px-2 py-0.5 rounded-full flex items-center gap-1">
                            <Mic className="w-3 h-3" /> Mic On
                          </span>
                        )}
                      </div>
                    )}

                    <div className="absolute bottom-2.5 right-2.5 flex items-center gap-1.5">
                      {cameraDevices.length > 1 && (
                        <select
                          value={selectedCameraId}
                          onChange={(e) => {
                            setSelectedCameraId(e.target.value);
                            handlePreviewCamera(e.target.value);
                          }}
                          className="bg-slate-900/85 text-white text-[10px] font-semibold px-2 py-1 rounded-xl border border-white/20 max-w-[140px]"
                        >
                          {cameraDevices.map((d, idx) => (
                            <option key={d.deviceId} value={d.deviceId}>
                              {d.label || `Camera ${idx + 1}`}
                            </option>
                          ))}
                        </select>
                      )}
                      <button
                        type="button"
                        onClick={handleFlipCamera}
                        className="p-2 rounded-full bg-slate-900/80 text-white border border-white/20 hover:bg-slate-800 cursor-pointer"
                        title="Flip Camera"
                      >
                        <SwitchCamera className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <form onSubmit={handleStartBroadcast} className="space-y-4 text-xs">
                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Broadcast Title</label>
                    <input
                      type="text"
                      required
                      minLength={3}
                      placeholder="e.g. Morning Harvest: Fresh Roma Tomatoes & Plantains"
                      value={title}
                      onChange={(e) => setTitle(e.target.value)}
                      className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 font-medium focus:outline-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1">Description (Optional)</label>
                    <textarea
                      rows={2}
                      placeholder="Tell buyers what produce you are showcasing and delivery regions covered..."
                      value={description}
                      onChange={(e) => setDescription(e.target.value)}
                      className="w-full px-3.5 py-2 rounded-xl border border-slate-200 font-medium focus:outline-rose-500"
                    />
                  </div>

                  <div>
                    <label className="block font-bold text-slate-700 mb-1.5">
                      Attach Approved Active Products ({selectedProductIds.length} selected)
                    </label>
                    {farmerProducts.length === 0 ? (
                      <div className="bg-slate-50 border border-slate-200 rounded-xl p-3 text-[11px] text-slate-500">
                        You have no approved, in-stock listings yet. Only Admin-approved active listings can be pinned to a live stream.
                      </div>
                    ) : (
                      <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                        {farmerProducts.map((prod) => {
                          const checked = selectedProductIds.includes(prod.id);
                          return (
                            <label
                              key={prod.id}
                              className={`flex items-center justify-between p-2.5 rounded-xl border cursor-pointer transition-colors ${
                                checked
                                  ? 'bg-emerald-50 border-emerald-400'
                                  : 'bg-white border-slate-200 hover:bg-slate-50'
                              }`}
                            >
                              <div className="flex items-center gap-2 min-w-0">
                                <input
                                  type="checkbox"
                                  checked={checked}
                                  onChange={() =>
                                    setSelectedProductIds((prev) =>
                                      checked ? prev.filter((id) => id !== prod.id) : [...prev, prod.id]
                                    )
                                  }
                                  className="rounded accent-emerald-600"
                                />
                                <span className="font-bold text-slate-800 truncate">{prod.name}</span>
                              </div>
                              <span className="font-extrabold text-emerald-700 shrink-0">
                                GH₵ {prod.price_ghs.toFixed(2)}/{prod.unit}
                              </span>
                            </label>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="bg-slate-50 border border-slate-200/80 rounded-xl p-3 text-[11px] text-slate-600 leading-relaxed">
                    <strong className="text-slate-800">Broadcast Notice:</strong> Live video & audio are streamed directly to buyers in real time. No recording is stored permanently unless explicitly enabled.
                  </div>

                  <button
                    type="submit"
                    disabled={isStartingStream}
                    className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold py-3 rounded-2xl shadow-md flex items-center justify-center gap-2 disabled:opacity-60 cursor-pointer"
                  >
                    <Radio className="w-4 h-4" />
                    <span>{isStartingStream ? 'Starting Broadcast...' : 'Go Live Now'}</span>
                  </button>
                </form>
              </div>
            ) : (
              /* ACTIVE HOST STUDIO CONSOLE */
              <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
                <div className="lg:col-span-2 space-y-3">
                  <div className="bg-slate-950 rounded-3xl overflow-hidden relative aspect-video shadow-lg border border-slate-800 flex items-center justify-center">
                    <video
                      ref={attachLocalVideo}
                      autoPlay
                      muted
                      playsInline
                      className={`w-full h-full object-cover ${facingMode === 'user' ? '-scale-x-100' : ''}`}
                    />
                    {(!localStream || !isCamOn) && (
                      <div className="absolute inset-0 bg-slate-900/95 flex flex-col items-center justify-center text-slate-300 text-xs gap-3 p-4 text-center">
                        <VideoOff className="w-10 h-10 text-slate-500" />
                        <div>
                          <div className="font-bold text-white text-sm">
                            {isMicOn && localStream ? 'Voice Audio Active (Camera Unavailable)' : 'Camera & Microphone Off'}
                          </div>
                          <p className="text-slate-300 mt-1 max-w-sm leading-relaxed">
                            {mediaError || 'Allow camera and microphone permissions in your browser so buyers can see and hear you live.'}
                          </p>
                        </div>
                        <div className="flex items-center gap-2 flex-wrap justify-center">
                          <button
                            onClick={handleEnableHostMedia}
                            className="bg-emerald-600 hover:bg-emerald-500 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
                          >
                            <Video className="w-3.5 h-3.5" /> {localStream ? 'Retry Camera & Voice' : 'Enable Camera & Voice'}
                          </button>
                          <button
                            onClick={handleShareScreen}
                            className="bg-slate-700 hover:bg-slate-600 text-white font-bold px-4 py-2 rounded-xl text-xs flex items-center gap-1.5 cursor-pointer"
                          >
                            <MonitorUp className="w-3.5 h-3.5" /> Share Screen / Video
                          </button>
                        </div>
                      </div>
                    )}
                    <div className="absolute top-3 left-3 flex items-center gap-2">
                      <span className="bg-rose-600 text-white text-[10px] font-extrabold px-2.5 py-1 rounded-full flex items-center gap-1 shadow-sm">
                        <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                        LIVE BROADCAST
                      </span>
                      <span className="bg-slate-900/80 text-white text-[11px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1">
                        <Users className="w-3.5 h-3.5 text-emerald-400" />
                        {activeStream.viewer_count} viewers
                      </span>
                      {isMicOn && (
                        <span className="bg-emerald-600/90 text-white text-[10px] font-bold px-2 py-1 rounded-full flex items-center gap-1">
                          <Mic className="w-3 h-3" /> Voice On
                        </span>
                      )}
                    </div>

                    {/* Studio Bottom Action Controls */}
                    <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={localMediaRef.current ? toggleMic : handleEnableHostMedia}
                          className={`p-2.5 rounded-full backdrop-blur-xs border transition-colors cursor-pointer ${
                            isMicOn ? 'bg-slate-900/80 text-white border-white/20' : 'bg-rose-600 text-white border-rose-500'
                          }`}
                          title={isMicOn ? 'Mute Mic' : 'Turn On Mic'}
                        >
                          {isMicOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={localMediaRef.current ? toggleCam : handleEnableHostMedia}
                          className={`p-2.5 rounded-full backdrop-blur-xs border transition-colors cursor-pointer ${
                            isCamOn ? 'bg-slate-900/80 text-white border-white/20' : 'bg-rose-600 text-white border-rose-500'
                          }`}
                          title={isCamOn ? 'Turn Camera Off' : 'Turn On Camera'}
                        >
                          {isCamOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={handleFlipCamera}
                          className="p-2.5 rounded-full backdrop-blur-xs border bg-slate-900/80 text-white border-white/20 hover:bg-slate-800 cursor-pointer"
                          title="Switch / Flip Camera"
                        >
                          <SwitchCamera className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => setShowAttachPicker(!showAttachPicker)}
                          className="px-3 py-2 rounded-full bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold flex items-center gap-1 shadow-sm cursor-pointer"
                        >
                          <Tag className="w-3.5 h-3.5" />
                          <span>Products ({activeStream.attached_products.length})</span>
                        </button>
                      </div>

                      <button
                        onClick={() => handleEndStream()}
                        className="px-4 py-2 rounded-full bg-rose-600 hover:bg-rose-700 text-white text-xs font-extrabold flex items-center gap-1.5 shadow-md cursor-pointer"
                      >
                        <PhoneOff className="w-3.5 h-3.5" />
                        <span>End Live</span>
                      </button>
                    </div>
                  </div>

                  {/* Mid-stream Product Pinning Drawer */}
                  {showAttachPicker && (
                    <div className="bg-white rounded-2xl border border-slate-200 p-4 shadow-xs space-y-2">
                      <div className="flex items-center justify-between">
                        <h4 className="font-bold text-slate-900 text-xs">Manage Featured Products in Stream</h4>
                        <button onClick={() => setShowAttachPicker(false)} className="text-slate-400 hover:text-slate-600">
                          <X className="w-4 h-4" />
                        </button>
                      </div>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 max-h-48 overflow-y-auto">
                        {farmerProducts.map((p) => {
                          const attached = activeStream.attached_products.some((ap) => ap.id === p.id);
                          return (
                            <button
                              key={p.id}
                              onClick={() => handleToggleAttachProduct(p.id, attached)}
                              className={`p-2.5 rounded-xl border text-left text-xs flex items-center justify-between transition-colors cursor-pointer ${
                                attached ? 'bg-emerald-50 border-emerald-400' : 'bg-slate-50 border-slate-200'
                              }`}
                            >
                              <div className="min-w-0">
                                <div className="font-bold text-slate-800 truncate">{p.name}</div>
                                <div className="text-[11px] text-emerald-700 font-semibold">GH₵ {p.price_ghs.toFixed(2)}</div>
                              </div>
                              <span className={`text-[10px] font-bold px-2 py-0.5 rounded-full ${attached ? 'bg-emerald-600 text-white' : 'bg-white text-slate-600 border border-slate-200'}`}>
                                {attached ? 'Pinned' : '+ Pin'}
                              </span>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>

                {/* Live Host Comments Panel */}
                <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs flex flex-col h-[420px]">
                  <div className="p-3.5 border-b border-slate-100 flex items-center justify-between">
                    <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                      <MessageSquare className="w-4 h-4 text-emerald-600" />
                      Live Buyer Questions ({comments.length})
                    </span>
                    <span className="text-[10px] font-bold text-emerald-600">{connectionState}</span>
                  </div>

                  <div ref={commentsContainerRef} className="flex-1 overflow-y-auto overscroll-contain p-3.5 space-y-2.5 text-xs">
                    {comments.length === 0 ? (
                      <div className="text-center text-slate-400 py-10">Viewer questions will appear here in real time.</div>
                    ) : (
                      comments.map((c) => (
                        <div key={c.id} className="bg-slate-50 rounded-2xl p-2.5 border border-slate-100">
                          <div className="font-bold text-slate-800 text-[11px]">{c.sender_name}</div>
                          <div className="text-slate-600 mt-0.5">{c.text}</div>
                        </div>
                      ))
                    )}
                  </div>

                  <form onSubmit={handleSendComment} className="p-3 border-t border-slate-100 flex gap-2">
                    <input
                      type="text"
                      value={commentText}
                      onChange={(e) => setCommentText(e.target.value)}
                      placeholder="Reply to buyers..."
                      maxLength={500}
                      className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-emerald-500"
                    />
                    <button
                      type="submit"
                      disabled={isSendingComment || !commentText.trim()}
                      className="p-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white disabled:opacity-50 cursor-pointer"
                    >
                      <Send className="w-4 h-4" />
                    </button>
                  </form>
                </div>
              </div>
            )}
          </div>
        )}

        {/* ════════════════════════════════════════════════════════
            MODE 3: AUDIENCE WATCH THEATER
            ════════════════════════════════════════════════════════ */}
        {mode === 'watch' && activeStream && (
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-4">
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-slate-950 rounded-3xl overflow-hidden relative aspect-video shadow-lg border border-slate-800 flex items-center justify-center">
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  controls
                  muted={isViewerMuted}
                  className="w-full h-full object-cover"
                />

                {/* Overlay when WebSocket not connected OR host hasn't streamed media tracks yet */}
                {(connectionState !== 'connected' || !hasRemoteMedia) && (
                  <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center text-center p-6 pointer-events-auto">
                    <Radio className="w-10 h-10 text-rose-500 mb-2 animate-pulse" />
                    <div className="text-white font-bold text-sm">
                      {connectionState === 'ended'
                        ? 'This Live Broadcast Has Ended'
                        : !user
                        ? 'Sign in to watch live video & voice audio'
                        : connectionState === 'reconnecting'
                        ? 'Connection interrupted — ready to reconnect'
                        : !hostHasVideo && !hostHasAudio
                        ? 'Waiting for Farmer Video & Voice Broadcast...'
                        : 'Receiving Farmer Live Video & Voice...'}
                    </div>
                    <p className="text-slate-400 text-xs mt-1 max-w-sm">
                      {user && activeStream.farmer_user_id === user.id
                        ? 'You are the owner of this stream. Tap "Broadcast Camera & Voice" to go live from this device.'
                        : 'If the farmer paused their camera or went offline, you can still shop featured produce or chat below.'}
                    </p>
                    <div className="flex gap-2 mt-4 flex-wrap justify-center">
                      {!user ? (
                        <Link
                          to="/login"
                          className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2 rounded-xl"
                        >
                          Sign In to Join
                        </Link>
                      ) : (
                        <>
                          {activeStream.farmer_user_id === user.id && activeStream.status === 'LIVE' && (
                            <button
                              onClick={() => handleResumeStreamAsHost(activeStream)}
                              className="bg-rose-600 hover:bg-rose-500 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1 cursor-pointer"
                            >
                              <Video className="w-3.5 h-3.5" /> Broadcast Camera & Voice
                            </button>
                          )}
                          {connectionState !== 'ended' && streamCreds && (
                            <button
                              onClick={() => connectRoomSocket(activeStream.id, streamCreds)}
                              className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1 cursor-pointer"
                            >
                              <RefreshCw className="w-3.5 h-3.5" /> Reconnect Feed
                            </button>
                          )}
                        </>
                      )}
                      <button
                        onClick={handleLeaveWatch}
                        className="bg-white/10 hover:bg-white/20 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
                      >
                        Leave
                      </button>
                    </div>
                  </div>
                )}

                {/* Voice-only indicator if host has audio without video */}
                {connectionState === 'connected' && hasRemoteMedia && !hostHasVideo && hostHasAudio && (
                  <div className="absolute inset-0 bg-gradient-to-br from-emerald-950 via-slate-900 to-slate-950 flex flex-col items-center justify-center text-white pointer-events-none p-4">
                    <div className="w-16 h-16 rounded-full bg-emerald-500/20 border border-emerald-400/40 flex items-center justify-center mb-3 animate-pulse">
                      <Volume2 className="w-8 h-8 text-emerald-400" />
                    </div>
                    <div className="font-extrabold text-sm">Farmer Voice Broadcast Active</div>
                    <div className="text-xs text-emerald-200/80 mt-0.5">{activeStream.farm_name} is speaking live</div>
                  </div>
                )}

                {/* Browser Autoplay Unmute Prompt */}
                {hasRemoteMedia && (autoplayBlocked || isViewerMuted) && (
                  <button
                    onClick={handleEnableViewerSound}
                    className="absolute bottom-14 left-1/2 -translate-x-1/2 bg-emerald-600 hover:bg-emerald-500 text-white font-extrabold text-xs px-4 py-2 rounded-full shadow-lg flex items-center gap-2 animate-bounce cursor-pointer z-20"
                  >
                    <Volume2 className="w-4 h-4" />
                    <span>Tap to Hear Farmer Voice</span>
                  </button>
                )}

                {/* Top Overlay Bar */}
                <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2 pointer-events-none z-10">
                  <div className="flex items-center gap-2">
                    <span className="bg-rose-600 text-white text-[10px] font-extrabold px-2.5 py-1 rounded-full flex items-center gap-1 shadow-sm">
                      <span className="w-1.5 h-1.5 rounded-full bg-white animate-pulse" />
                      {activeStream.status}
                    </span>
                    <span className="bg-slate-900/80 text-white text-[11px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1">
                      <Users className="w-3.5 h-3.5 text-emerald-400" />
                      {activeStream.viewer_count}
                    </span>
                  </div>

                  <div className="flex items-center gap-1.5 pointer-events-auto">
                    {user && connectionState === 'connected' && (
                      <button
                        onClick={async () => {
                          const ws = wsRef.current;
                          if (!ws || ws.readyState !== WebSocket.OPEN) return;
                          if (isViewerMicOn) {
                            viewerMicStreamRef.current?.getTracks().forEach((t) => t.stop());
                            viewerMicStreamRef.current = null;
                            voiceConnectionsRef.current.forEach((pc) => pc.close());
                            voiceConnectionsRef.current.clear();
                            ws.send(JSON.stringify({ type: 'viewer_mic_status', enabled: false }));
                            setIsViewerMicOn(false);
                            return;
                          }
                          try {
                            const mic = await navigator.mediaDevices.getUserMedia({
                              video: false,
                              audio: { echoCancellation: true, noiseSuppression: true }
                            });
                            viewerMicStreamRef.current = mic;
                            const targetKey = hostConnIdRef.current || 'host';
                            const vpc = new RTCPeerConnection(await loadIceServers());
                            voiceConnectionsRef.current.set(targetKey, vpc);
                            mic.getAudioTracks().forEach((t) => vpc.addTrack(t, mic));
                            vpc.onicecandidate = (ev) => {
                              if (ev.candidate && ws.readyState === WebSocket.OPEN) {
                                ws.send(JSON.stringify({
                                  type: 'webrtc_ice',
                                  target_conn_id: hostConnIdRef.current,
                                  channel: 'voice',
                                  candidate: ev.candidate
                                }));
                              }
                            };
                            const offer = await vpc.createOffer();
                            await vpc.setLocalDescription(offer);
                            ws.send(JSON.stringify({ type: 'viewer_audio_offer', sdp: offer }));
                            ws.send(JSON.stringify({ type: 'viewer_mic_status', enabled: true }));
                            setIsViewerMicOn(true);
                            toast.success('Your microphone is live — the farmer can hear you now.');
                          } catch {
                            toast.error('Could not access microphone. Please allow Microphone permission.');
                          }
                        }}
                        className={`text-[11px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1 cursor-pointer transition-colors ${
                          isViewerMicOn
                            ? 'bg-emerald-600 text-white'
                            : 'bg-slate-900/80 hover:bg-emerald-700 text-white'
                        }`}
                        title={isViewerMicOn ? 'Mute Your Mic' : 'Speak to Farmer'}
                      >
                        {isViewerMicOn ? <Mic className="w-3.5 h-3.5" /> : <MicOff className="w-3.5 h-3.5 text-emerald-300" />}
                        <span>{isViewerMicOn ? 'Speaking' : 'Speak'}</span>
                      </button>
                    )}
                    {hasRemoteMedia && (
                      <button
                        onClick={toggleViewerMute}
                        className="bg-slate-900/80 hover:bg-slate-800 text-white text-[11px] font-bold p-1.5 rounded-full cursor-pointer"
                        title={isViewerMuted ? 'Unmute Voice' : 'Mute Voice'}
                      >
                        {isViewerMuted ? <VolumeX className="w-3.5 h-3.5 text-rose-400" /> : <Volume2 className="w-3.5 h-3.5 text-emerald-400" />}
                      </button>
                    )}
                    {user && (
                      <button
                        onClick={() =>
                          setReportTarget({
                            streamId: activeStream.id,
                            preview: activeStream.title
                          })
                        }
                        className="bg-slate-900/80 hover:bg-rose-600 text-white text-[11px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Flag className="w-3 h-3" /> Report
                      </button>
                    )}
                  </div>
                </div>
              </div>

              {/* Stream Info Card */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs">
                <h2 className="font-extrabold text-slate-900 text-base">{activeStream.title}</h2>
                <div className="flex items-center gap-2 text-xs text-slate-600 mt-1">
                  <Sprout className="w-4 h-4 text-emerald-600" />
                  <span className="font-bold text-slate-800">{activeStream.farm_name}</span>
                  <span>·</span>
                  <MapPin className="w-3.5 h-3.5 text-slate-400" />
                  <span>{activeStream.farmer_location}</span>
                </div>
                {activeStream.description && (
                  <p className="text-xs text-slate-500 mt-2 leading-relaxed">{activeStream.description}</p>
                )}
              </div>

              {/* Featured Attached Products (Purchase Handoff LS-FR-008 & LS-FR-009) */}
              <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs space-y-3">
                <div className="flex items-center justify-between">
                  <h3 className="font-extrabold text-slate-900 text-sm flex items-center gap-1.5">
                    <ShoppingBag className="w-4 h-4 text-emerald-600" />
                    Shop Produce Featured in This Live ({activeStream.attached_products.length})
                  </h3>
                </div>

                {activeStream.attached_products.length === 0 ? (
                  <p className="text-xs text-slate-400 italic">The farmer has not pinned products to this stream yet.</p>
                ) : (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    {activeStream.attached_products.map((prod) => {
                      const img =
                        prod.images?.split(',')[0] ||
                        'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80';
                      return (
                        <div
                          key={prod.id}
                          onClick={() => setSelectedProduct(prod)}
                          className="flex items-center gap-3 p-2.5 rounded-2xl border border-slate-200 hover:border-emerald-500 transition-colors cursor-pointer bg-slate-50/40"
                        >
                          <img src={img} alt={prod.name} className="w-14 h-14 rounded-xl object-cover shrink-0 bg-slate-100" />
                          <div className="flex-1 min-w-0">
                            <div className="font-bold text-slate-900 text-xs truncate">{prod.name}</div>
                            <div className="text-emerald-700 font-extrabold text-xs mt-0.5">
                              GH₵ {prod.price_ghs.toFixed(2)} <span className="font-normal text-slate-400">/{prod.unit}</span>
                            </div>
                            <div className="text-[10px] text-slate-500">Tap for details</div>
                          </div>
                          {canPurchase && (
                            <button
                              onClick={(e) => {
                                e.stopPropagation();
                                handleQuickAddToCart(prod);
                              }}
                              className="p-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shrink-0 shadow-xs cursor-pointer"
                              title="Add to Cart"
                            >
                              <Plus className="w-4 h-4" />
                            </button>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </div>

            {/* Live Comments Sidebar */}
            <div className="bg-white rounded-3xl border border-slate-200/80 shadow-xs flex flex-col h-[480px]">
              <div className="p-3.5 border-b border-slate-100 flex items-center justify-between">
                <span className="text-xs font-extrabold text-slate-900 flex items-center gap-1.5">
                  <MessageSquare className="w-4 h-4 text-rose-600" />
                  Live Chat ({comments.length})
                </span>
                <span className="text-[10px] font-semibold text-slate-400">Audience Mode</span>
              </div>

              <div ref={commentsContainerRef} className="flex-1 overflow-y-auto overscroll-contain p-3.5 space-y-2.5 text-xs">
                {comments.length === 0 ? (
                  <div className="text-center text-slate-400 py-10">Ask the farmer about freshness, bulk pricing, or delivery!</div>
                ) : (
                  comments.map((c) => (
                    <div key={c.id} className="bg-slate-50 rounded-2xl p-2.5 border border-slate-100 flex justify-between items-start gap-2">
                      <div className="min-w-0">
                        <div className="font-bold text-slate-800 text-[11px]">
                          {c.sender_name}{' '}
                          {c.sender_role === 'farmer' && (
                            <span className="bg-emerald-100 text-emerald-800 text-[9px] px-1.5 py-0.2 rounded-full ml-1">Host</span>
                          )}
                        </div>
                        <div className="text-slate-600 mt-0.5 break-words">{c.text}</div>
                      </div>
                      {user && (
                        <button
                          onClick={() =>
                            setReportTarget({
                              streamId: activeStream.id,
                              commentId: c.id,
                              preview: c.text
                            })
                          }
                          className="text-slate-300 hover:text-rose-500 shrink-0 p-1 cursor-pointer"
                          title="Report Comment"
                        >
                          <Flag className="w-3 h-3" />
                        </button>
                      )}
                    </div>
                  ))
                )}
              </div>

              <form onSubmit={handleSendComment} className="p-3 border-t border-slate-100 flex gap-2">
                <input
                  type="text"
                  value={commentText}
                  onChange={(e) => setCommentText(e.target.value)}
                  disabled={!user || activeStream.status !== 'LIVE'}
                  placeholder={user ? 'Ask a question live...' : 'Sign in to comment...'}
                  maxLength={500}
                  className="flex-1 px-3 py-2 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:outline-rose-500 disabled:opacity-60"
                />
                <button
                  type="submit"
                  disabled={!user || isSendingComment || !commentText.trim() || activeStream.status !== 'LIVE'}
                  className="p-2 rounded-xl bg-rose-600 hover:bg-rose-700 text-white disabled:opacity-50 cursor-pointer"
                >
                  <Send className="w-4 h-4" />
                </button>
              </form>
            </div>
          </div>
        )}

        {/* ════════════════════════════════════════════════════════
            MODE 4: FARMER PAST STREAM HISTORY (LS-FR-014)
            ════════════════════════════════════════════════════════ */}
        {mode === 'history' && (
          <div className="max-w-3xl mx-auto space-y-3">
            <div className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex items-center justify-between">
              <h2 className="font-extrabold text-slate-900 text-sm">My Broadcast History ({pastStreams.length})</h2>
              <button
                onClick={() => setMode('studio')}
                className="text-xs font-bold bg-rose-600 text-white px-3 py-1.5 rounded-xl cursor-pointer"
              >
                + New Live Stream
              </button>
            </div>

            {pastStreams.length === 0 ? (
              <div className="bg-white rounded-3xl p-10 text-center border border-slate-200/80 text-xs text-slate-500">
                You have not hosted any live sessions yet.
              </div>
            ) : (
              pastStreams.map((s) => (
                <div key={s.id} className="bg-white rounded-2xl border border-slate-200/80 p-4 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <div>
                    <div className="flex items-center gap-2">
                      <h4 className="font-bold text-slate-900 text-sm">{s.title}</h4>
                      <span className={`text-[10px] font-extrabold px-2 py-0.5 rounded-full ${
                        s.status === 'LIVE'
                          ? 'bg-rose-50 text-rose-700 border border-rose-200'
                          : s.status === 'TERMINATED'
                          ? 'bg-amber-50 text-amber-800 border border-amber-200'
                          : 'bg-slate-100 text-slate-600'
                      }`}>
                        {s.status}
                      </span>
                    </div>
                    <div className="text-[11px] text-slate-500 mt-1 flex items-center gap-3 flex-wrap">
                      <span className="flex items-center gap-1"><Users className="w-3 h-3" /> {s.viewer_count} viewers</span>
                      <span className="flex items-center gap-1"><MessageSquare className="w-3 h-3" /> {s.comment_count} comments</span>
                      <span className="flex items-center gap-1"><Tag className="w-3 h-3" /> {s.attached_products.length} products</span>
                      {s.created_at && (
                        <span className="flex items-center gap-1"><Clock className="w-3 h-3" /> {new Date(s.created_at).toLocaleDateString()}</span>
                      )}
                    </div>
                  </div>
                  {s.status === 'LIVE' && (
                    <div className="flex items-center gap-2 self-start sm:self-center">
                      <button
                        onClick={() => handleResumeStreamAsHost(s)}
                        className="text-xs font-bold bg-rose-600 text-white px-3 py-1.5 rounded-xl cursor-pointer"
                      >
                        Resume Camera
                      </button>
                      <button
                        onClick={() => handleEndStream(s.id)}
                        className="text-xs font-bold bg-slate-100 hover:bg-rose-50 text-slate-700 px-3 py-1.5 rounded-xl cursor-pointer"
                      >
                        End
                      </button>
                    </div>
                  )}
                </div>
              ))
            )}
          </div>
        )}
      </div>

      {/* ── MODAL: REPORT STREAM OR COMMENT (LS-FR-012) ──────────── */}
      {reportTarget && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <div className="flex items-center gap-2">
                <AlertTriangle className="w-5 h-5 text-rose-600" />
                <h3 className="font-extrabold text-slate-900 text-base">
                  {reportTarget.commentId ? 'Report Live Comment' : 'Report Live Broadcast'}
                </h3>
              </div>
              <button onClick={() => setReportTarget(null)} className="text-slate-400 hover:text-slate-600">
                <X className="w-5 h-5" />
              </button>
            </div>

            {reportTarget.preview && (
              <div className="bg-slate-50 rounded-xl p-2.5 text-xs text-slate-600 italic border border-slate-200 line-clamp-2">
                "{reportTarget.preview}"
              </div>
            )}

            <form onSubmit={handleSubmitReport} className="space-y-3 text-xs">
              <div className="space-y-1.5">
                <label className="block font-bold text-slate-700">Select or Describe Reason</label>
                {REPORT_REASONS.map((preset) => (
                  <label key={preset} className="flex items-center gap-2 p-2 rounded-xl border border-slate-200 cursor-pointer hover:bg-slate-50">
                    <input
                      type="radio"
                      name="report_reason"
                      checked={reportReason === preset}
                      onChange={() => setReportReason(preset)}
                      className="accent-rose-600"
                    />
                    <span className="font-medium text-slate-700">{preset}</span>
                  </label>
                ))}
                <textarea
                  rows={2}
                  value={reportReason}
                  onChange={(e) => setReportReason(e.target.value)}
                  required
                  className="w-full px-3 py-2 rounded-xl border border-slate-200 font-medium mt-1"
                  placeholder="Provide additional details..."
                />
              </div>

              <div className="flex gap-2 pt-1">
                <button
                  type="button"
                  onClick={() => setReportTarget(null)}
                  className="flex-1 py-2.5 rounded-2xl bg-slate-100 text-slate-700 font-bold cursor-pointer"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={isSubmittingReport}
                  className="flex-1 py-2.5 rounded-2xl bg-rose-600 hover:bg-rose-700 text-white font-bold shadow-md disabled:opacity-60 cursor-pointer"
                >
                  {isSubmittingReport ? 'Submitting...' : 'Submit Report'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Existing AGROCONNECT Product Details Modal (Purchase Handoff LS-FR-008 & LS-FR-009) */}
      <ProductDetailsModal product={selectedProduct} onClose={() => setSelectedProduct(null)} />
    </div>
  );
};
