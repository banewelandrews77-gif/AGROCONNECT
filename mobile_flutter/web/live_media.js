(function () {
  'use strict';

  const DEFAULT_ICE_SERVERS = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
      { urls: 'stun:stun2.l.google.com:19302' },
    ],
  };
  let activeIceConfig = DEFAULT_ICE_SERVERS;
  let iceConfigLoaded = false;

  async function ensureIceConfigFromWsUrl(wsUrl) {
    if (iceConfigLoaded || !wsUrl) return activeIceConfig;
    try {
      var u = new URL(wsUrl);
      var httpProto = u.protocol === 'wss:' ? 'https:' : 'http:';
      var basePath = u.pathname.replace(/\/live\/ws\/.*$/, '');
      var iceUrl = httpProto + '//' + u.host + basePath + '/live/ice-servers';
      var resp = await fetch(iceUrl, { method: 'GET' });
      if (resp.ok) {
        var data = await resp.json();
        if (data && Array.isArray(data.iceServers) && data.iceServers.length > 0) {
          activeIceConfig = { iceServers: data.iceServers };
          iceConfigLoaded = true;
        }
      }
    } catch (_) {}
    return activeIceConfig;
  }

  function createSession(role) {
    return {
      role,
      viewId: null,
      videoEl: null,
      ws: null,
      wsUrl: null,
      localStream: null,
      remoteStream: null,
      pcs: new Map(),
      pendingIce: new Map(),
      lastOfferAt: new Map(),
      voicePcs: new Map(),
      pendingVoiceIce: new Map(),
      remoteAudioEls: new Map(),
      hostConnId: null,
      viewerMicStream: null,
      isViewerMicOn: false,
      activeBuyerSpeakers: new Set(),
      facingMode: 'user',
      isCamOn: true,
      isMicOn: true,
      hasVideo: false,
      hasAudio: false,
      isViewerMuted: false,
      currentVideoDeviceId: null,
      onEvent: null,
    };
  }

  const hostSession = createSession('host');
  const viewerSession = createSession('audience');
  const elements = new Map();

  function getSession(role) {
    return role === 'host' ? hostSession : viewerSession;
  }

  function emit(session, payload) {
    if (typeof session.onEvent === 'function') {
      try {
        session.onEvent(JSON.stringify(payload));
      } catch (e) {
        console.error('[AgroLiveMedia] callback error:', e);
      }
    }
  }

  function isSecureContextSupported() {
    return Boolean(
      typeof window !== 'undefined' &&
        window.isSecureContext &&
        typeof navigator !== 'undefined' &&
        navigator.mediaDevices &&
        typeof navigator.mediaDevices.getUserMedia === 'function'
    );
  }

  function playVideoElement(video, stream, isHost) {
    if (!video || !stream) return;
    try {
      if (video.srcObject !== stream) {
        video.srcObject = stream;
      }
      if (isHost) {
        video.setAttribute('muted', 'true');
        video.muted = true;
      }
      video.setAttribute('autoplay', 'true');
      video.setAttribute('playsinline', 'true');
      video.setAttribute('webkit-playsinline', 'true');
      video.autoplay = true;
      video.playsInline = true;
      var p = video.play();
      if (p && typeof p.catch === 'function') {
        p.catch(function () {});
      }
    } catch (_) {}
  }

  function scheduleVideoAttachPlayback(video, role) {
    var tries = 0;
    function attempt() {
      tries += 1;
      var session = getSession(role);
      var stream = role === 'host' ? session.localStream : session.remoteStream;
      if (stream && session.videoEl === video) {
        playVideoElement(video, stream, role === 'host');
      }
      if (
        tries < 12 &&
        session.videoEl === video &&
        (!video.isConnected || video.paused || video.readyState < 2)
      ) {
        setTimeout(attempt, 250);
      }
    }
    setTimeout(attempt, 80);
  }

  function ensureVideoElement(viewId, role) {
    if (elements.has(viewId)) {
      const existing = elements.get(viewId);
      const sess = getSession(role);
      sess.viewId = viewId;
      sess.videoEl = existing;
      scheduleVideoAttachPlayback(existing, role);
      return existing;
    }
    const video = document.createElement('video');
    video.setAttribute('playsinline', 'true');
    video.setAttribute('webkit-playsinline', 'true');
    video.setAttribute('autoplay', 'true');
    video.autoplay = true;
    video.playsInline = true;
    if (role === 'host') {
      video.setAttribute('muted', 'true');
      video.muted = true;
    } else {
      video.muted = false;
    }
    video.controls = false;
    video.style.width = '100%';
    video.style.height = '100%';
    video.style.objectFit = 'cover';
    video.style.backgroundColor = '#020617';
    video.style.display = 'block';
    video.style.borderRadius = 'inherit';
    video.style.pointerEvents = 'none';
    video.style.position = 'relative';
    video.style.zIndex = '0';

    video.onloadedmetadata = function () {
      video.play().catch(function () {});
    };
    video.oncanplay = function () {
      video.play().catch(function () {});
    };

    elements.set(viewId, video);

    const session = getSession(role);
    session.viewId = viewId;
    session.videoEl = video;

    if (role === 'host' && session.localStream) {
      video.style.transform = session.facingMode === 'user' ? 'scaleX(-1)' : 'none';
      playVideoElement(video, session.localStream, true);
    } else if (role !== 'host' && session.remoteStream) {
      playVideoElement(video, session.remoteStream, false);
    }
    scheduleVideoAttachPlayback(video, role);

    return video;
  }

  function setEventCallback(role, cb) {
    const session = getSession(role);
    session.onEvent = cb;
  }

  function sendHostMediaStatus(session) {
    if (!session.ws || session.ws.readyState !== WebSocket.OPEN) return;
    const media = session.localStream;
    const hasVideo = Boolean(
      media &&
        media.getVideoTracks().some(function (t) {
          return t.readyState === 'live' && t.enabled;
        }) &&
        session.isCamOn
    );
    const hasAudio = Boolean(
      media &&
        media.getAudioTracks().some(function (t) {
          return t.readyState === 'live' && t.enabled;
        }) &&
        session.isMicOn
    );
    session.hasVideo = hasVideo;
    session.hasAudio = hasAudio;
    session.ws.send(
      JSON.stringify({
        type: 'host_media_status',
        has_video: hasVideo,
        has_audio: hasAudio,
      })
    );
  }

  function emitHostMediaState(session, errorMessage) {
    const media = session.localStream;
    const hasVideoTrack = Boolean(media && media.getVideoTracks().length > 0);
    const hasAudioTrack = Boolean(media && media.getAudioTracks().length > 0);
    emit(session, {
      event: 'host_media',
      hasVideoTrack: hasVideoTrack,
      hasAudioTrack: hasAudioTrack,
      isCamOn: hasVideoTrack && session.isCamOn,
      isMicOn: hasAudioTrack && session.isMicOn,
      facingMode: session.facingMode,
      isInsecureOrigin: !isSecureContextSupported(),
      error: errorMessage || null,
    });
  }

  function stopTracks(stream) {
    if (!stream) return;
    try {
      stream.getTracks().forEach(function (t) {
        try {
          t.stop();
        } catch (_) {}
      });
    } catch (_) {}
  }

  async function delay(ms) {
    return new Promise(function (resolve) {
      setTimeout(resolve, ms);
    });
  }

  async function pickVideoDeviceId(targetFacing, excludeDeviceId) {
    if (!navigator.mediaDevices || !navigator.mediaDevices.enumerateDevices) {
      return null;
    }
    try {
      var devices = await navigator.mediaDevices.enumerateDevices();
      var cams = devices.filter(function (d) {
        return d.kind === 'videoinput' && d.deviceId;
      });
      if (cams.length <= 1) return cams[0] ? cams[0].deviceId : null;

      var re =
        targetFacing === 'environment'
          ? /back|rear|environment|world/i
          : /front|user|selfie|face/i;
      var byLabel = cams.find(function (d) {
        return re.test(d.label || '') && d.deviceId !== excludeDeviceId;
      });
      if (byLabel) return byLabel.deviceId;

      var other = cams.find(function (d) {
        return d.deviceId !== excludeDeviceId;
      });
      return other ? other.deviceId : cams[0].deviceId;
    } catch (_) {
      return null;
    }
  }

  async function acquireVideoOnlyTrack(targetFacing, excludeDeviceId) {
    var attempts = [
      { facingMode: { exact: targetFacing }, width: { ideal: 1280 }, height: { ideal: 720 } },
      { facingMode: { exact: targetFacing } },
    ];

    var matchedDeviceId = await pickVideoDeviceId(targetFacing, excludeDeviceId);
    if (matchedDeviceId) {
      attempts.push({ deviceId: { exact: matchedDeviceId } });
    }

    attempts.push({
      facingMode: { ideal: targetFacing },
      width: { ideal: 1280 },
      height: { ideal: 720 },
    });
    attempts.push(true);

    var lastErr = null;
    for (var i = 0; i < attempts.length; i++) {
      try {
        var vs = await navigator.mediaDevices.getUserMedia({
          video: attempts[i],
          audio: false,
        });
        var vt = vs.getVideoTracks()[0] || null;
        if (vt) return { track: vt, error: null };
      } catch (err) {
        lastErr = err;
      }
    }
    return { track: null, error: lastErr };
  }

  async function acquireMediaStream(facingMode, options) {
    options = options || {};
    var keepAudioTrack = options.keepAudioTrack || null;
    var excludeDeviceId = options.excludeDeviceId || null;
    var targetFacing = facingMode || 'user';

    if (!isSecureContextSupported()) {
      return {
        stream: null,
        error:
          'Camera and microphone are blocked on non-HTTPS LAN addresses. Use HTTPS (or enable Chrome flag for this origin) to broadcast video & voice from your phone.',
      };
    }

    var audioConstraints = {
      echoCancellation: true,
      noiseSuppression: true,
    };

    if (keepAudioTrack && keepAudioTrack.readyState === 'live') {
      var vRes = await acquireVideoOnlyTrack(targetFacing, excludeDeviceId);
      if (vRes.track) {
        var combined = new MediaStream();
        combined.addTrack(vRes.track);
        combined.addTrack(keepAudioTrack);
        return { stream: combined, error: null };
      }
      var voiceOnly = new MediaStream();
      voiceOnly.addTrack(keepAudioTrack);
      return {
        stream: voiceOnly,
        error: 'Could not switch camera — keeping live voice active.',
      };
    }

    var preferredVideo = {
      facingMode: { exact: targetFacing },
      width: { ideal: 1280 },
      height: { ideal: 720 },
    };

    try {
      var sExact = await navigator.mediaDevices.getUserMedia({
        video: preferredVideo,
        audio: audioConstraints,
      });
      return { stream: sExact, error: null };
    } catch (e0) {
      try {
        var s1 = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: targetFacing },
            width: { ideal: 1280 },
            height: { ideal: 720 },
          },
          audio: audioConstraints,
        });
        return { stream: s1, error: null };
      } catch (e1) {
        try {
          var s2 = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: true,
          });
          return { stream: s2, error: null };
        } catch (e2) {
          try {
            var vOnly = await navigator.mediaDevices.getUserMedia({
              video: true,
              audio: false,
            });
            return {
              stream: vOnly,
              error: 'Microphone unavailable — camera preview active without audio.',
            };
          } catch (e3) {
            try {
              var aOnly = await navigator.mediaDevices.getUserMedia({
                video: false,
                audio: audioConstraints,
              });
              return {
                stream: aOnly,
                error: 'Camera unavailable — broadcasting live voice & chat.',
              };
            } catch (e4) {
              var name = (e4 && e4.name) || (e3 && e3.name) || (e1 && e1.name) || '';
              var msg =
                'Could not access camera or microphone. Allow permissions in your browser and close other camera apps.';
              if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
                msg =
                  'Camera & microphone permission denied. Tap the lock icon in your address bar and allow Camera and Microphone.';
              } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
                msg = 'No camera or microphone detected on this device.';
              } else if (name === 'NotReadableError' || name === 'TrackStartError') {
                msg = 'Camera or microphone is already in use by another app or tab.';
              }
              return { stream: null, error: msg };
            }
          }
        }
      }
    }
  }

  function applyLocalStreamToHost(stream, errorMessage) {
    var session = hostSession;
    var oldStream = session.localStream;
    session.localStream = stream;

    if (oldStream && oldStream !== stream) {
      var newTrackIds = new Set(
        stream
          ? stream.getTracks().map(function (t) {
              return t.id;
            })
          : []
      );
      oldStream.getTracks().forEach(function (t) {
        if (!newTrackIds.has(t.id)) {
          try {
            t.stop();
          } catch (_) {}
        }
      });
    }

    if (stream) {
      var vTrack = stream.getVideoTracks()[0] || null;
      var aTrack = stream.getAudioTracks()[0] || null;
      if (vTrack && typeof vTrack.getSettings === 'function') {
        var settings = vTrack.getSettings() || {};
        if (settings.facingMode === 'user' || settings.facingMode === 'environment') {
          session.facingMode = settings.facingMode;
        }
        if (settings.deviceId) {
          session.currentVideoDeviceId = settings.deviceId;
        }
      }
      var hasV = Boolean(vTrack);
      var hasA = Boolean(aTrack);
      session.isCamOn = hasV;
      session.isMicOn = hasA;

      if (session.videoEl) {
        session.videoEl.style.transform =
          session.facingMode === 'user' ? 'scaleX(-1)' : 'none';
        playVideoElement(session.videoEl, stream, true);
        scheduleVideoAttachPlayback(session.videoEl, 'host');
      }

      // Replace tracks on any live peer connections, or renegotiate if needed
      session.pcs.forEach(function (pc, viewerConnId) {
        try {
          var senders = pc.getSenders();
          var videoTrack = stream.getVideoTracks()[0] || null;
          var audioTrack = stream.getAudioTracks()[0] || null;
          var replacedV = false;
          var replacedA = false;
          senders.forEach(function (sender) {
            if (sender.track && sender.track.kind === 'video' && videoTrack) {
              sender.replaceTrack(videoTrack).catch(function () {});
              replacedV = true;
            }
            if (sender.track && sender.track.kind === 'audio' && audioTrack) {
              sender.replaceTrack(audioTrack).catch(function () {});
              replacedA = true;
            }
          });
          if ((!replacedV && videoTrack) || (!replacedA && audioTrack)) {
            if (!replacedV && videoTrack) pc.addTrack(videoTrack, stream);
            if (!replacedA && audioTrack) pc.addTrack(audioTrack, stream);
            pc.createOffer()
              .then(function (offer) {
                return pc.setLocalDescription(offer).then(function () {
                  if (session.ws && session.ws.readyState === WebSocket.OPEN) {
                    session.ws.send(
                      JSON.stringify({
                        type: 'webrtc_offer',
                        target_conn_id: viewerConnId,
                        sdp: offer,
                      })
                    );
                  }
                });
              })
              .catch(function () {});
          }
        } catch (_) {}
      });
    }

    sendHostMediaStatus(session);
    emitHostMediaState(session, errorMessage);
  }

  async function startHostPreview(viewId, facingMode, isFlip) {
    if (viewId) {
      ensureVideoElement(viewId, 'host');
    }
    if (facingMode) {
      hostSession.facingMode = facingMode;
    }

    var keepAudioTrack = null;
    var excludeDeviceId = null;

    if (isFlip && hostSession.localStream) {
      var existingVideo = hostSession.localStream.getVideoTracks();
      if (existingVideo.length > 0 && typeof existingVideo[0].getSettings === 'function') {
        excludeDeviceId =
          (existingVideo[0].getSettings() || {}).deviceId ||
          hostSession.currentVideoDeviceId ||
          null;
      }
      var existingAudio = hostSession.localStream.getAudioTracks();
      if (existingAudio.length > 0 && existingAudio[0].readyState === 'live') {
        keepAudioTrack = existingAudio[0];
      }
      existingVideo.forEach(function (t) {
        try {
          t.stop();
        } catch (_) {}
      });
      await delay(180);
    }

    var result = await acquireMediaStream(hostSession.facingMode, {
      keepAudioTrack: keepAudioTrack,
      excludeDeviceId: excludeDeviceId,
    });
    applyLocalStreamToHost(result.stream, result.error);
    return JSON.stringify({
      ok: Boolean(result.stream),
      error: result.error,
      facingMode: hostSession.facingMode,
      isInsecureOrigin: !isSecureContextSupported(),
    });
  }

  async function flipHostCamera(viewId) {
    var nextFacing = hostSession.facingMode === 'user' ? 'environment' : 'user';
    hostSession.facingMode = nextFacing;
    return startHostPreview(viewId, nextFacing, true);
  }

  function setHostCamEnabled(enabled) {
    hostSession.isCamOn = Boolean(enabled);
    if (hostSession.localStream) {
      hostSession.localStream.getVideoTracks().forEach(function (t) {
        t.enabled = hostSession.isCamOn;
      });
    }
    sendHostMediaStatus(hostSession);
    emitHostMediaState(hostSession, null);
  }

  function setHostMicEnabled(enabled) {
    hostSession.isMicOn = Boolean(enabled);
    if (hostSession.localStream) {
      hostSession.localStream.getAudioTracks().forEach(function (t) {
        t.enabled = hostSession.isMicOn;
      });
    }
    sendHostMediaStatus(hostSession);
    emitHostMediaState(hostSession, null);
  }

  function closePeerConnections(session) {
    session.pcs.forEach(function (pc) {
      try {
        pc.close();
      } catch (_) {}
    });
    session.pcs.clear();
    session.pendingIce.clear();
    if (session.lastOfferAt) {
      session.lastOfferAt.clear();
    }

    session.voicePcs.forEach(function (pc) {
      try {
        pc.close();
      } catch (_) {}
    });
    session.voicePcs.clear();
    session.pendingVoiceIce.clear();

    session.remoteAudioEls.forEach(function (el) {
      try {
        el.pause();
        el.srcObject = null;
        if (el.parentNode) el.parentNode.removeChild(el);
      } catch (_) {}
    });
    session.remoteAudioEls.clear();

    if (session.activeBuyerSpeakers) {
      session.activeBuyerSpeakers.clear();
    }
    if (session.viewerMicStream) {
      stopTracks(session.viewerMicStream);
      session.viewerMicStream = null;
      session.isViewerMicOn = false;
    }
  }

  function flushIceCandidates(session, peerKey, pc, isVoice) {
    var map = isVoice ? session.pendingVoiceIce : session.pendingIce;
    var queued = map.get(peerKey) || [];
    map.delete(peerKey);
    return Promise.all(
      queued.map(function (cand) {
        return pc.addIceCandidate(new RTCIceCandidate(cand)).catch(function () {});
      })
    );
  }

  function emitHostSpeakerCount(session) {
    emit(session, {
      event: 'buyer_speakers',
      speakerCount: session.activeBuyerSpeakers ? session.activeBuyerSpeakers.size : 0,
    });
  }

  function cleanupHostVoicePeer(session, viewerConnId) {
    var vPc = session.voicePcs.get(viewerConnId);
    if (vPc) {
      try {
        vPc.close();
      } catch (_) {}
      session.voicePcs.delete(viewerConnId);
    }
    session.pendingVoiceIce.delete(viewerConnId);
    var aEl = session.remoteAudioEls.get(viewerConnId);
    if (aEl) {
      try {
        aEl.pause();
        aEl.srcObject = null;
        if (aEl.parentNode) aEl.parentNode.removeChild(aEl);
      } catch (_) {}
      session.remoteAudioEls.delete(viewerConnId);
    }
    if (session.activeBuyerSpeakers) {
      session.activeBuyerSpeakers.delete(viewerConnId);
      emitHostSpeakerCount(session);
    }
  }

  function connectSocket(session, wsUrl) {
    if (session.ws) {
      try {
        session.ws.onclose = null;
        session.ws.close();
      } catch (_) {}
      session.ws = null;
    }
    closePeerConnections(session);
    session.wsUrl = wsUrl;
    emit(session, { event: 'connection_state', state: 'connecting' });

    var ws;
    try {
      ws = new WebSocket(wsUrl);
    } catch (e) {
      emit(session, {
        event: 'connection_state',
        state: 'reconnecting',
        error: 'Could not open live signaling connection.',
      });
      return;
    }
    session.ws = ws;

    ws.onopen = function () {
      emit(session, { event: 'connection_state', state: 'connected' });
      if (session.role === 'host') {
        sendHostMediaStatus(session);
      }
      // Note: backend automatically notifies host with viewer_ready when audience connects.
      // Avoiding a duplicate viewer_ready here prevents two racing RTCPeerConnections.
    };

    ws.onmessage = async function (ev) {
      var msg;
      try {
        msg = JSON.parse(ev.data);
      } catch (_) {
        return;
      }

      if (msg.type === 'welcome') {
        if (session.role === 'audience') {
          if (msg.host_conn_id) {
            session.hostConnId = String(msg.host_conn_id);
          }
          emit(session, {
            event: 'host_media_status',
            hostOnline: Boolean(msg.host_online),
            hasVideo: Boolean(msg.host_has_video),
            hasAudio: Boolean(msg.host_has_audio),
          });
        }
      } else if (msg.type === 'host_media_status') {
        if (session.role === 'audience' && msg.host_conn_id) {
          session.hostConnId = String(msg.host_conn_id);
        }
        var hostHasAny = Boolean(msg.has_video) || Boolean(msg.has_audio);
        emit(session, {
          event: 'host_media_status',
          hostOnline: true,
          hasVideo: Boolean(msg.has_video),
          hasAudio: Boolean(msg.has_audio),
        });
        // If host finished opening camera/mic AFTER buyer joined, re-request WebRTC offer once
        if (session.role === 'audience' && hostHasAny && ws.readyState === WebSocket.OPEN) {
          var hasTracks =
            session.remoteStream && session.remoteStream.getTracks().length > 0;
          var activeKey = session.hostConnId || '';
          var activePc = activeKey ? session.pcs.get(activeKey) : null;
          var isLivePc =
            activePc &&
            (activePc.iceConnectionState === 'connected' ||
              activePc.iceConnectionState === 'completed');
          var nowReadyMs = Date.now();
          var prevReadyMs = session.lastViewerReadyAt || 0;
          if ((!hasTracks || !isLivePc) && nowReadyMs - prevReadyMs > 2500) {
            session.lastViewerReadyAt = nowReadyMs;
            ws.send(JSON.stringify({ type: 'viewer_ready' }));
          }
        }
      } else if (msg.type === 'host_offline') {
        emit(session, {
          event: 'host_media_status',
          hostOnline: false,
          hasVideo: false,
          hasAudio: false,
        });
        emit(session, { event: 'remote_media', hasMedia: false });
      } else if (msg.type === 'viewer_count') {
        emit(session, {
          event: 'viewer_count',
          viewerCount: Number(msg.viewer_count || 0),
        });
      } else if (msg.type === 'new_comment' && msg.comment) {
        emit(session, { event: 'new_comment', comment: msg.comment });
      } else if (msg.type === 'comment_hidden') {
        emit(session, { event: 'comment_hidden', commentId: msg.comment_id });
      } else if (msg.type === 'products_updated') {
        emit(session, {
          event: 'products_updated',
          products: msg.attached_products || [],
        });
      } else if (msg.type === 'stream_ended') {
        emit(session, {
          event: 'stream_ended',
          status: msg.status || 'ENDED',
        });
        emit(session, { event: 'connection_state', state: 'ended' });
        emit(session, { event: 'remote_media', hasMedia: false });
      } else if (msg.type === 'viewer_ready' && session.role === 'host') {
        var media = session.localStream;
        var viewerConnId = String(msg.viewer_conn_id || msg.viewer_id || '');
        if (!viewerConnId) return;
        if (!media || media.getTracks().length === 0) {
          sendHostMediaStatus(session);
          return;
        }
        // Coalesce rapid duplicate viewer_ready signals so an in-flight offer isn't destroyed
        var nowMs = Date.now();
        var prevOfferMs = session.lastOfferAt.get(viewerConnId) || 0;
        var existingPc = session.pcs.get(viewerConnId);
        if (
          existingPc &&
          nowMs - prevOfferMs < 2000 &&
          existingPc.connectionState !== 'failed' &&
          existingPc.connectionState !== 'closed'
        ) {
          return;
        }
        session.lastOfferAt.set(viewerConnId, nowMs);

        if (existingPc) {
          try {
            existingPc.close();
          } catch (_) {}
        }
        session.pendingIce.delete(viewerConnId);

        var iceCfg = await ensureIceConfigFromWsUrl(session.wsUrl);
        var pc = new RTCPeerConnection(iceCfg);
        session.pcs.set(viewerConnId, pc);
        media.getTracks().forEach(function (track) {
          pc.addTrack(track, media);
        });

        pc.oniceconnectionstatechange = function () {
          emit(session, {
            event: 'rtc_state',
            state: pc.iceConnectionState || pc.connectionState || '',
          });
        };

        pc.onicecandidate = function (iceEv) {
          if (iceEv.candidate && ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                type: 'webrtc_ice',
                target_conn_id: viewerConnId,
                candidate: iceEv.candidate,
              })
            );
          }
        };

        try {
          var offer = await pc.createOffer();
          await pc.setLocalDescription(offer);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                type: 'webrtc_offer',
                target_conn_id: viewerConnId,
                sdp: offer,
              })
            );
          }
        } catch (err) {
          console.error('[AgroLiveMedia] offer error:', err);
        }
      } else if (msg.type === 'host_online' && session.role === 'audience') {
        if (msg.host_conn_id) {
          session.hostConnId = String(msg.host_conn_id);
        }
        if (ws.readyState === WebSocket.OPEN) {
          ws.send(JSON.stringify({ type: 'viewer_ready' }));
        }
      } else if (msg.type === 'viewer_audio_offer' && session.role === 'host') {
        var speakerConnId = String(msg.from_conn_id || msg.from_user_id || '');
        if (!speakerConnId || !msg.sdp) return;
        cleanupHostVoicePeer(session, speakerConnId);

        var iceVoiceCfg = await ensureIceConfigFromWsUrl(session.wsUrl);
        var hostVoicePc = new RTCPeerConnection(iceVoiceCfg);
        session.voicePcs.set(speakerConnId, hostVoicePc);

        hostVoicePc.ontrack = function (trackEv) {
          if (trackEv.track.kind !== 'audio') return;
          var audioEl = document.createElement('audio');
          audioEl.autoplay = true;
          audioEl.setAttribute('playsinline', 'true');
          audioEl.playsInline = true;
          audioEl.muted = false;
          audioEl.volume = 1.0;
          audioEl.style.display = 'none';
          var buyerAudioStream = new MediaStream([trackEv.track]);
          audioEl.srcObject = buyerAudioStream;
          document.body.appendChild(audioEl);
          session.remoteAudioEls.set(speakerConnId, audioEl);
          audioEl.play().catch(function () {
            emit(session, { event: 'buyer_audio_blocked', blocked: true });
          });
          session.activeBuyerSpeakers.add(speakerConnId);
          emitHostSpeakerCount(session);
        };

        hostVoicePc.onicecandidate = function (iceEv) {
          if (iceEv.candidate && ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                type: 'webrtc_ice',
                target_conn_id: speakerConnId,
                channel: 'voice',
                candidate: iceEv.candidate,
              })
            );
          }
        };

        try {
          await hostVoicePc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          await flushIceCandidates(session, speakerConnId, hostVoicePc, true);
          var voiceAnswer = await hostVoicePc.createAnswer();
          await hostVoicePc.setLocalDescription(voiceAnswer);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                type: 'viewer_audio_answer',
                target_conn_id: speakerConnId,
                sdp: voiceAnswer,
              })
            );
          }
        } catch (err) {
          console.error('[AgroLiveMedia] viewer_audio_offer error:', err);
        }
      } else if (msg.type === 'viewer_mic_status' && session.role === 'host') {
        var spkId = String(msg.from_conn_id || msg.from_user_id || '');
        if (msg.enabled) {
          session.activeBuyerSpeakers.add(spkId);
        } else {
          cleanupHostVoicePeer(session, spkId);
        }
        emitHostSpeakerCount(session);
      } else if (msg.type === 'viewer_audio_answer' && session.role === 'audience') {
        var hVoiceId = String(msg.from_conn_id || session.hostConnId || '');
        var vVoicePc = session.voicePcs.get(hVoiceId) || session.voicePcs.get('host');
        if (vVoicePc && vVoicePc.signalingState !== 'stable') {
          try {
            await vVoicePc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            await flushIceCandidates(session, hVoiceId, vVoicePc, true);
          } catch (err) {
            console.error('[AgroLiveMedia] viewer_audio_answer error:', err);
          }
        }
      } else if (msg.type === 'webrtc_offer' && session.role === 'audience') {
        var hostConnId = String(msg.from_conn_id || msg.from_user_id || '');
        session.hostConnId = hostConnId;
        var prevPc = session.pcs.get(hostConnId);
        if (prevPc) {
          try {
            prevPc.close();
          } catch (_) {}
        }
        session.pendingIce.delete(hostConnId);

        var iceViewerCfg = await ensureIceConfigFromWsUrl(session.wsUrl);
        var vPc = new RTCPeerConnection(iceViewerCfg);
        session.pcs.set(hostConnId, vPc);

        var inbound = new MediaStream();
        session.remoteStream = inbound;
        if (session.videoEl) {
          session.videoEl.srcObject = inbound;
        }

        vPc.oniceconnectionstatechange = function () {
          console.info('[AgroLiveMedia] viewer iceState:', vPc.iceConnectionState, 'connState:', vPc.connectionState);
          emit(session, {
            event: 'rtc_state',
            state: vPc.iceConnectionState || vPc.connectionState || '',
          });
        };

        vPc.ontrack = function (trackEv) {
          console.info('[AgroLiveMedia] viewer ontrack:', trackEv.track.kind, trackEv.track.readyState);
          inbound.addTrack(trackEv.track);
          var hasV = inbound.getVideoTracks().length > 0;
          var hasA = inbound.getAudioTracks().length > 0;
          emit(session, {
            event: 'remote_media',
            hasMedia: true,
            hasVideo: hasV,
            hasAudio: hasA,
          });

          var vEl = session.videoEl;
          if (vEl) {
            if (vEl.srcObject !== inbound) {
              vEl.srcObject = inbound;
            }
            vEl.muted = false;
            vEl
              .play()
              .then(function () {
                session.isViewerMuted = false;
                emit(session, {
                  event: 'playback_state',
                  muted: false,
                  autoplayBlocked: false,
                });
              })
              .catch(function () {
                vEl.muted = true;
                session.isViewerMuted = true;
                emit(session, {
                  event: 'playback_state',
                  muted: true,
                  autoplayBlocked: true,
                });
                vEl.play().catch(function () {});
              });
            scheduleVideoAttachPlayback(vEl, 'audience');
          }
        };

        vPc.onicecandidate = function (iceEv) {
          if (iceEv.candidate && ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                type: 'webrtc_ice',
                target_conn_id: hostConnId,
                candidate: iceEv.candidate,
              })
            );
          }
        };

        try {
          await vPc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
          await flushIceCandidates(session, hostConnId, vPc);
          var answer = await vPc.createAnswer();
          await vPc.setLocalDescription(answer);
          if (ws.readyState === WebSocket.OPEN) {
            ws.send(
              JSON.stringify({
                type: 'webrtc_answer',
                target_conn_id: hostConnId,
                sdp: answer,
              })
            );
          }
        } catch (err) {
          console.error('[AgroLiveMedia] answer error:', err);
        }
      } else if (msg.type === 'webrtc_answer' && session.role === 'host') {
        var ansConnId = String(msg.from_conn_id || msg.from_user_id || '');
        var hPc = session.pcs.get(ansConnId);
        if (hPc && hPc.signalingState !== 'stable') {
          try {
            await hPc.setRemoteDescription(new RTCSessionDescription(msg.sdp));
            await flushIceCandidates(session, ansConnId, hPc);
          } catch (err) {
            console.error('[AgroLiveMedia] setRemoteDescription error:', err);
          }
        }
      } else if (msg.type === 'webrtc_ice' && msg.candidate) {
        var peerId = String(msg.from_conn_id || msg.from_user_id || '');
        var isVoiceIce = msg.channel === 'voice';
        var pcMap = isVoiceIce ? session.voicePcs : session.pcs;
        var qMap = isVoiceIce ? session.pendingVoiceIce : session.pendingIce;
        var targetPc = pcMap.get(peerId) || (isVoiceIce ? pcMap.get('host') : null);
        if (targetPc && targetPc.remoteDescription) {
          targetPc.addIceCandidate(new RTCIceCandidate(msg.candidate)).catch(function () {});
        } else {
          var q = qMap.get(peerId) || [];
          q.push(msg.candidate);
          qMap.set(peerId, q);
        }
      }
    };

    ws.onclose = function () {
      emit(session, { event: 'connection_state', state: 'reconnecting' });
    };
  }

  function connectHost(wsUrl, viewId) {
    if (viewId) ensureVideoElement(viewId, 'host');
    connectSocket(hostSession, wsUrl);
  }

  function connectViewer(wsUrl, viewId) {
    if (viewId) ensureVideoElement(viewId, 'audience');
    connectSocket(viewerSession, wsUrl);
  }

  function reconnect(role) {
    var session = getSession(role);
    if (session.wsUrl) {
      connectSocket(session, session.wsUrl);
    }
  }

  async function setViewerMicEnabled(enabled) {
    var session = viewerSession;
    var wantOn = Boolean(enabled);
    if (!wantOn) {
      session.isViewerMicOn = false;
      if (session.viewerMicStream) {
        stopTracks(session.viewerMicStream);
        session.viewerMicStream = null;
      }
      session.voicePcs.forEach(function (pc) {
        try {
          pc.close();
        } catch (_) {}
      });
      session.voicePcs.clear();
      session.pendingVoiceIce.clear();
      if (session.ws && session.ws.readyState === WebSocket.OPEN) {
        session.ws.send(JSON.stringify({ type: 'viewer_mic_status', enabled: false }));
      }
      emit(session, { event: 'viewer_mic', enabled: false, error: null });
      return;
    }

    if (!isSecureContextSupported()) {
      emit(session, {
        event: 'viewer_mic',
        enabled: false,
        error: 'Microphone requires HTTPS.',
      });
      return;
    }

    if (!session.ws || session.ws.readyState !== WebSocket.OPEN) {
      emit(session, {
        event: 'viewer_mic',
        enabled: false,
        error: 'Wait until connected to the live stream before speaking.',
      });
      return;
    }

    try {
      var micStream = await navigator.mediaDevices.getUserMedia({
        video: false,
        audio: { echoCancellation: true, noiseSuppression: true },
      });
      if (session.viewerMicStream) {
        stopTracks(session.viewerMicStream);
      }
      session.viewerMicStream = micStream;
      session.isViewerMicOn = true;

      var targetKey = session.hostConnId || 'host';
      var oldPc = session.voicePcs.get(targetKey);
      if (oldPc) {
        try {
          oldPc.close();
        } catch (_) {}
      }
      var iceMicCfg = await ensureIceConfigFromWsUrl(session.wsUrl);
      var voicePc = new RTCPeerConnection(iceMicCfg);
      session.voicePcs.set(targetKey, voicePc);
      micStream.getAudioTracks().forEach(function (t) {
        voicePc.addTrack(t, micStream);
      });

      voicePc.onicecandidate = function (iceEv) {
        if (iceEv.candidate && session.ws && session.ws.readyState === WebSocket.OPEN) {
          session.ws.send(
            JSON.stringify({
              type: 'webrtc_ice',
              target_conn_id: session.hostConnId,
              channel: 'voice',
              candidate: iceEv.candidate,
            })
          );
        }
      };

      var offer = await voicePc.createOffer();
      await voicePc.setLocalDescription(offer);
      session.ws.send(
        JSON.stringify({
          type: 'viewer_audio_offer',
          sdp: offer,
        })
      );
      session.ws.send(JSON.stringify({ type: 'viewer_mic_status', enabled: true }));
      emit(session, { event: 'viewer_mic', enabled: true, error: null });
    } catch (err) {
      session.isViewerMicOn = false;
      emit(session, {
        event: 'viewer_mic',
        enabled: false,
        error: 'Could not access your microphone. Please allow Microphone permission.',
      });
    }
  }

  function setViewerMuted(muted) {
    viewerSession.isViewerMuted = Boolean(muted);
    var vEl = viewerSession.videoEl;
    if (vEl) {
      vEl.muted = viewerSession.isViewerMuted;
      vEl
        .play()
        .then(function () {
          emit(viewerSession, {
            event: 'playback_state',
            muted: viewerSession.isViewerMuted,
            autoplayBlocked: false,
          });
        })
        .catch(function () {
          emit(viewerSession, {
            event: 'playback_state',
            muted: true,
            autoplayBlocked: true,
          });
        });
    } else {
      emit(viewerSession, {
        event: 'playback_state',
        muted: viewerSession.isViewerMuted,
        autoplayBlocked: false,
      });
    }
  }

  function stopSession(role, stopLocalMedia) {
    var session = getSession(role);
    if (session.ws) {
      try {
        session.ws.onclose = null;
        session.ws.close();
      } catch (_) {}
      session.ws = null;
    }
    closePeerConnections(session);
    if (stopLocalMedia && session.localStream) {
      stopTracks(session.localStream);
      session.localStream = null;
    }
    if (session.remoteStream) {
      stopTracks(session.remoteStream);
      session.remoteStream = null;
    }
    if (session.videoEl && (stopLocalMedia || role !== 'host')) {
      session.videoEl.srcObject = null;
    }
    session.wsUrl = null;
  }

  function disposeView(viewId) {
    elements.delete(viewId);
    if (hostSession.viewId === viewId) {
      hostSession.videoEl = null;
      hostSession.viewId = null;
    }
    if (viewerSession.viewId === viewId) {
      viewerSession.videoEl = null;
      viewerSession.viewId = null;
    }
  }

  window.AgroLiveMedia = {
    isSecureContextSupported: isSecureContextSupported,
    ensureVideoElement: ensureVideoElement,
    setEventCallback: setEventCallback,
    startHostPreview: startHostPreview,
    flipHostCamera: flipHostCamera,
    setHostCamEnabled: setHostCamEnabled,
    setHostMicEnabled: setHostMicEnabled,
    connectHost: connectHost,
    connectViewer: connectViewer,
    reconnect: reconnect,
    setViewerMuted: setViewerMuted,
    setViewerMicEnabled: setViewerMicEnabled,
    stopSession: stopSession,
    disposeView: disposeView,
  };
})();
