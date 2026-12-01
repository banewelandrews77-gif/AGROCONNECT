'use client';

import React, { useState, useEffect, useRef, useCallback } from 'react';
import {
  Radio,
  Video,
  VideoOff,
  Mic,
  MicOff,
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
  Check,
  AlertTriangle,
  RefreshCw,
  PhoneOff,
  History,
  Tag,
  ShieldAlert,
  Play
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useCart } from '../context/CartContext';
import { useToast } from '../context/ToastContext';
import { apiRequest } from '../api';
import { LiveStream, LiveComment, LiveTokenPayload, Product, Farmer } from '../types';
import { ProductDetailsModal } from '../components/ProductDetailsModal';
import { Link } from '../components/NavigationAdapter';

const ICE_SERVERS = {
  iceServers: [{ urls: 'stun:stun.l.google.com:19302' }]
};

const REPORT_REASONS = [
  'Misleading produce quality or pricing',
  'Off-platform payment solicitation',
  'Inappropriate audio or video content',
  'Spam or abusive chat comments'
];

export const LivePage: React.FC = () => {
  const { user } = useAuth();
  const { addToCart } = useCart();
  const toast = useToast();

  // Navigation Mode: Discover feed | Farmer Go-Live Studio | Audience Watch Theater | History
  const [mode, setMode] = useState<'discover' | 'studio' | 'watch' | 'history'>('discover');
  const [liveStreams, setLiveStreams] = useState<LiveStream[]>([]);
  const [pastStreams, setPastStreams] = useState<LiveStream[]>([]);
  const [farmerProfile, setFarmerProfile] = useState<Farmer | null>(null);
  const [farmerProducts, setFarmerProducts] = useState<Product[]>([]);
  const [isLoading, setIsLoading] = useState(true);

  // Active Session State (shared for Watch & Studio)
  const [activeStream, setActiveStream] = useState<LiveStream | null>(null);
  const [streamCreds, setStreamCreds] = useState<LiveTokenPayload | null>(null);
  const [comments, setComments] = useState<LiveComment[]>([]);
  const [commentText, setCommentText] = useState('');
  const [isSendingComment, setIsSendingComment] = useState(false);
  const [connectionState, setConnectionState] = useState<'idle' | 'connecting' | 'connected' | 'reconnecting' | 'ended'>('idle');
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null);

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
  const wsRef = useRef<WebSocket | null>(null);
  const peerConnectionsRef = useRef<Map<number, RTCPeerConnection>>(new Map());
  const commentsEndRef = useRef<HTMLDivElement>(null);

  const isFarmerOrAdmin = user?.role === 'farmer' || user?.role === 'admin';

  /* ── CLEANUP MEDIA & WEBRTC RESOURCES ──────────────────────── */
  const cleanupConnections = useCallback(() => {
    if (wsRef.current) {
      wsRef.current.close();
      wsRef.current = null;
    }
    peerConnectionsRef.current.forEach((pc) => {
      try { pc.close(); } catch {}
    });
    peerConnectionsRef.current.clear();

    if (localMediaRef.current) {
      localMediaRef.current.getTracks().forEach((track) => track.stop());
      localMediaRef.current = null;
    }
    if (localVideoRef.current) localVideoRef.current.srcObject = null;
    if (remoteVideoRef.current) remoteVideoRef.current.srcObject = null;
  }, []);

  useEffect(() => {
    return () => cleanupConnections();
  }, [cleanupConnections]);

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
    commentsEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [comments]);

  /* ── WEBSOCKET + WEBRTC SIGNALING CONNECTION ───────────────── */
  const connectRoomSocket = useCallback(
    (streamId: number, creds: LiveTokenPayload) => {
      if (wsRef.current) {
        wsRef.current.close();
      }
      setConnectionState('connecting');

      const proto = typeof window !== 'undefined' && window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const host = typeof window !== 'undefined' ? window.location.hostname : 'localhost';
      const wsUrl = `${proto}//${host}:8000/api/live/ws/${streamId}?stream_token=${encodeURIComponent(creds.token)}`;

      const ws = new WebSocket(wsUrl);
      wsRef.current = ws;

      ws.onopen = () => {
        setConnectionState('connected');
        if (creds.role === 'audience') {
          ws.send(JSON.stringify({ type: 'viewer_ready' }));
        }
      };

      ws.onmessage = async (event) => {
        try {
          const msg = JSON.parse(event.data);

          if (msg.type === 'new_comment' && msg.comment) {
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
            setActiveStream((prev) => (prev ? { ...prev, status: msg.status || 'ENDED' } : prev));
            toast.info('This live broadcast has ended.');
          } else if (msg.type === 'viewer_ready' && creds.role === 'host' && localMediaRef.current) {
            // Host creates WebRTC offer for newly joined viewer
            const viewerId = Number(msg.viewer_id);
            const existingPc = peerConnectionsRef.current.get(viewerId);
            if (existingPc) existingPc.close();

            const pc = new RTCPeerConnection(ICE_SERVERS);
            peerConnectionsRef.current.set(viewerId, pc);
            localMediaRef.current.getTracks().forEach((track) => {
              pc.addTrack(track, localMediaRef.current!);
            });

            pc.onicecandidate = (ev) => {
              if (ev.candidate && ws.readyState === WebSocket.OPEN) {
                ws.send(
                  JSON.stringify({
                    type: 'webrtc_ice',
                    target_user_id: viewerId,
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
                  target_user_id: viewerId,
                  sdp: offer
                })
              );
            }
          } else if (msg.type === 'host_online' && creds.role === 'audience') {
            ws.send(JSON.stringify({ type: 'viewer_ready' }));
          } else if (msg.type === 'webrtc_offer' && creds.role === 'audience') {
            const hostId = Number(msg.from_user_id);
            const existingPc = peerConnectionsRef.current.get(hostId);
            if (existingPc) existingPc.close();

            const pc = new RTCPeerConnection(ICE_SERVERS);
            peerConnectionsRef.current.set(hostId, pc);

            pc.ontrack = (ev) => {
              if (remoteVideoRef.current && ev.streams[0]) {
                remoteVideoRef.current.srcObject = ev.streams[0];
              }
            };

            pc.onicecandidate = (ev) => {
              if (ev.candidate && ws.readyState === WebSocket.OPEN) {
                ws.send(
                  JSON.stringify({
                    type: 'webrtc_ice',
                    target_user_id: hostId,
                    candidate: ev.candidate
                  })
                );
              }
            };

            await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            const answer = await pc.createAnswer();
            await pc.setLocalDescription(answer);
            if (ws.readyState === WebSocket.OPEN) {
              ws.send(
                JSON.stringify({
                  type: 'webrtc_answer',
                  target_user_id: hostId,
                  sdp: answer
                })
              );
            }
          } else if (msg.type === 'webrtc_answer' && creds.role === 'host') {
            const viewerId = Number(msg.from_user_id);
            const pc = peerConnectionsRef.current.get(viewerId);
            if (pc && pc.signalingState !== 'stable') {
              await pc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            }
          } else if (msg.type === 'webrtc_ice' && msg.candidate) {
            const peerId = Number(msg.from_user_id);
            const pc = peerConnectionsRef.current.get(peerId);
            if (pc) {
              try {
                await pc.addIceCandidate(new RTCIceCandidate(msg.candidate));
              } catch {}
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
    [toast]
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

  /* ── FARMER: START LIVE BROADCAST ──────────────────────────── */
  const handleStartBroadcast = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!title.trim()) return;
    setIsStartingStream(true);

    try {
      // Request camera & microphone permissions only when broadcasting starts (Section 12)
      let mediaStream: MediaStream | null = null;
      if (typeof navigator !== 'undefined' && navigator.mediaDevices?.getUserMedia) {
        try {
          mediaStream = await navigator.mediaDevices.getUserMedia({
            video: { facingMode: 'environment' },
            audio: true
          });
        } catch {
          try {
            mediaStream = await navigator.mediaDevices.getUserMedia({ video: true, audio: true });
          } catch {
            toast.warning('Camera/mic unavailable or denied. Starting broadcast in audio/chat showcase mode.');
          }
        }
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
      setActiveStream(startedDetail);
      setStreamCreds(creds);
      setComments([]);
      setIsMicOn(true);
      setIsCamOn(Boolean(mediaStream));
      connectRoomSocket(created.id, creds);

      setTimeout(() => {
        if (localVideoRef.current && mediaStream) {
          localVideoRef.current.srcObject = mediaStream;
        }
      }, 150);

      toast.success('You are LIVE on AGROCONNECT!', 'Broadcast Started');
      fetchFarmerContext();
    } catch (err: any) {
      toast.error(err.message || 'Could not start live stream');
    } finally {
      setIsStartingStream(false);
    }
  };

  const toggleMic = () => {
    if (!localMediaRef.current) return;
    const next = !isMicOn;
    localMediaRef.current.getAudioTracks().forEach((t) => (t.enabled = next));
    setIsMicOn(next);
  };

  const toggleCam = () => {
    if (!localMediaRef.current) return;
    const next = !isCamOn;
    localMediaRef.current.getVideoTracks().forEach((t) => (t.enabled = next));
    setIsCamOn(next);
  };

  const handleEndStream = async () => {
    if (!activeStream) return;
    try {
      await apiRequest(`/live/streams/${activeStream.id}/end`, { method: 'POST' });
      toast.success('Live broadcast ended and saved to your stream history.');
    } catch (err: any) {
      toast.error(err.message || 'Could not end stream cleanly');
    } finally {
      cleanupConnections();
      setActiveStream(null);
      setStreamCreds(null);
      setConnectionState('idle');
      setTitle('');
      setDescription('');
      setSelectedProductIds([]);
      setMode('discover');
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

      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 -mt-4 relative z-10">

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
                {liveStreams.map((stream) => (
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
                        Watch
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
                      {stream.attached_products.length > 0 && (
                        <div className="pt-2 border-t border-slate-100 flex items-center justify-between text-[11px]">
                          <span className="text-emerald-700 font-bold flex items-center gap-1">
                            <Tag className="w-3 h-3" />
                            {stream.attached_products.length} {stream.attached_products.length === 1 ? 'Product' : 'Products'} Featured
                          </span>
                          <span className="text-slate-400 font-medium">{stream.comment_count} comments</span>
                        </div>
                      )}
                    </div>
                  </div>
                ))}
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
                    <p className="text-[11px] text-slate-500">Camera & microphone access will be requested when you go live</p>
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
                {/* Video Preview & Controls */}
                <div className="lg:col-span-2 space-y-3">
                  <div className="bg-slate-950 rounded-3xl overflow-hidden relative aspect-video shadow-lg border border-slate-800 flex items-center justify-center">
                    <video
                      ref={localVideoRef}
                      autoPlay
                      muted
                      playsInline
                      className="w-full h-full object-cover"
                    />
                    {!isCamOn && (
                      <div className="absolute inset-0 bg-slate-900/95 flex flex-col items-center justify-center text-slate-300 text-xs gap-2">
                        <VideoOff className="w-10 h-10 text-slate-500" />
                        <span>Camera Preview Paused — Audio & Chat Active</span>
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
                    </div>

                    {/* Studio Bottom Action Controls */}
                    <div className="absolute bottom-3 inset-x-3 flex items-center justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <button
                          onClick={toggleMic}
                          className={`p-2.5 rounded-full backdrop-blur-xs border transition-colors cursor-pointer ${
                            isMicOn ? 'bg-slate-900/80 text-white border-white/20' : 'bg-rose-600 text-white border-rose-500'
                          }`}
                          title={isMicOn ? 'Mute Mic' : 'Unmute Mic'}
                        >
                          {isMicOn ? <Mic className="w-4 h-4" /> : <MicOff className="w-4 h-4" />}
                        </button>
                        <button
                          onClick={toggleCam}
                          className={`p-2.5 rounded-full backdrop-blur-xs border transition-colors cursor-pointer ${
                            isCamOn ? 'bg-slate-900/80 text-white border-white/20' : 'bg-rose-600 text-white border-rose-500'
                          }`}
                          title={isCamOn ? 'Turn Camera Off' : 'Turn Camera On'}
                        >
                          {isCamOn ? <Video className="w-4 h-4" /> : <VideoOff className="w-4 h-4" />}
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
                        onClick={handleEndStream}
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

                  <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 text-xs">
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
                    <div ref={commentsEndRef} />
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
            {/* Video Player + Attached Products Strip */}
            <div className="lg:col-span-2 space-y-4">
              <div className="bg-slate-950 rounded-3xl overflow-hidden relative aspect-video shadow-lg border border-slate-800 flex items-center justify-center">
                <video
                  ref={remoteVideoRef}
                  autoPlay
                  playsInline
                  controls
                  className="w-full h-full object-cover"
                />
                {connectionState !== 'connected' && (
                  <div className="absolute inset-0 bg-slate-950/85 flex flex-col items-center justify-center text-center p-6 pointer-events-auto">
                    <Radio className="w-10 h-10 text-rose-500 mb-2 animate-pulse" />
                    <div className="text-white font-bold text-sm">
                      {connectionState === 'ended'
                        ? 'This Live Broadcast Has Ended'
                        : !user
                        ? 'Sign in to watch & interact with live broadcast'
                        : connectionState === 'reconnecting'
                        ? 'Connection interrupted — ready to reconnect'
                        : 'Connecting to Farmer Live Feed...'}
                    </div>
                    <p className="text-slate-400 text-xs mt-1 max-w-xs">
                      You can inspect all featured farm produce below or ask questions in live chat.
                    </p>
                    <div className="flex gap-2 mt-4">
                      {!user ? (
                        <Link
                          to="/login"
                          className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2 rounded-xl"
                        >
                          Sign In to Join
                        </Link>
                      ) : connectionState !== 'ended' && streamCreds ? (
                        <button
                          onClick={() => connectRoomSocket(activeStream.id, streamCreds)}
                          className="bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-bold px-4 py-2 rounded-xl flex items-center gap-1 cursor-pointer"
                        >
                          <RefreshCw className="w-3.5 h-3.5" /> Retry Stream
                        </button>
                      ) : null}
                      <button
                        onClick={handleLeaveWatch}
                        className="bg-white/10 hover:bg-white/20 text-white text-xs font-bold px-4 py-2 rounded-xl cursor-pointer"
                      >
                        Leave
                      </button>
                    </div>
                  </div>
                )}

                {/* Top Overlay Bar */}
                <div className="absolute top-3 inset-x-3 flex items-center justify-between gap-2 pointer-events-none">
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

                  {user && (
                    <button
                      onClick={() =>
                        setReportTarget({
                          streamId: activeStream.id,
                          preview: activeStream.title
                        })
                      }
                      className="pointer-events-auto bg-slate-900/80 hover:bg-rose-600 text-white text-[11px] font-bold px-2.5 py-1 rounded-full flex items-center gap-1 transition-colors cursor-pointer"
                    >
                      <Flag className="w-3 h-3" /> Report
                    </button>
                  )}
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

              <div className="flex-1 overflow-y-auto p-3.5 space-y-2.5 text-xs">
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
                <div ref={commentsEndRef} />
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
                    <button
                      onClick={() => handleWatchStream(s)}
                      className="text-xs font-bold bg-emerald-600 text-white px-3 py-1.5 rounded-xl cursor-pointer self-start sm:self-center"
                    >
                      Open Stream
                    </button>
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
