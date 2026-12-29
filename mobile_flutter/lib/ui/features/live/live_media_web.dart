import 'dart:convert';
import 'dart:js_interop';
import 'dart:ui_web' as ui_web;
import 'package:material_ui/material_ui.dart';
import 'live_media_models.dart';

@JS('AgroLiveMedia')
external _AgroLiveMediaJS? get _jsBridge;

extension type _AgroLiveMediaJS(JSObject _) implements JSObject {
  external bool isSecureContextSupported();
  external JSAny ensureVideoElement(String viewId, String role);
  external void setEventCallback(String role, JSFunction callback);
  external JSPromise<JSString> startHostPreview(
    String viewId,
    String facingMode,
  );
  external JSPromise<JSString> flipHostCamera(String viewId);
  external void setHostCamEnabled(bool enabled);
  external void setHostMicEnabled(bool enabled);
  external void connectHost(String wsUrl, String viewId);
  external void connectViewer(String wsUrl, String viewId);
  external void reconnect(String role);
  external void setViewerMuted(bool muted);
  external JSPromise<JSAny?> setViewerMicEnabled(bool enabled);
  external void stopSession(String role, bool stopLocalMedia);
  external void disposeView(String viewId);
}

final Set<String> _registeredViewTypes = <String>{};

class LiveMediaEngine {
  LiveMediaEngine({required this.role, required this.viewId}) {
    _ensureFactoryRegistered();
  }

  final String role; // 'host' or 'audience'
  final String viewId;

  bool get isSupported => _jsBridge != null;

  bool get isSecureContextSupported =>
      _jsBridge?.isSecureContextSupported() ?? false;

  void _ensureFactoryRegistered() {
    if (_registeredViewTypes.contains(viewId)) return;
    _registeredViewTypes.add(viewId);
    ui_web.platformViewRegistry.registerViewFactory(viewId, (int _) {
      final bridge = _jsBridge;
      if (bridge == null) {
        throw StateError('AgroLiveMedia script is not loaded.');
      }
      return bridge.ensureVideoElement(viewId, role) as Object;
    });
  }

  void setEventListener(void Function(LiveMediaEvent event) listener) {
    final bridge = _jsBridge;
    if (bridge == null) return;
    bridge.setEventCallback(
      role,
      ((JSString rawJson) {
        try {
          final decoded = jsonDecode(rawJson.toDart);
          if (decoded is Map<String, dynamic>) {
            listener(LiveMediaEvent.fromMap(decoded));
          } else if (decoded is Map) {
            listener(LiveMediaEvent.fromMap(Map<String, dynamic>.from(decoded)));
          }
        } catch (_) {}
      }).toJS,
    );
  }

  Widget buildVideoView() {
    if (!isSupported) {
      return const ColoredBox(color: Color(0xFF020617));
    }
    return HtmlElementView(viewType: viewId);
  }

  Future<void> startHostPreview({String facingMode = 'user'}) async {
    final bridge = _jsBridge;
    if (bridge == null) return;
    await bridge.startHostPreview(viewId, facingMode).toDart;
  }

  Future<void> flipHostCamera() async {
    final bridge = _jsBridge;
    if (bridge == null) return;
    await bridge.flipHostCamera(viewId).toDart;
  }

  void setHostCamEnabled(bool enabled) {
    _jsBridge?.setHostCamEnabled(enabled);
  }

  void setHostMicEnabled(bool enabled) {
    _jsBridge?.setHostMicEnabled(enabled);
  }

  void connectHost(String wsUrl) {
    _jsBridge?.connectHost(wsUrl, viewId);
  }

  void connectViewer(String wsUrl) {
    _jsBridge?.connectViewer(wsUrl, viewId);
  }

  void reconnect() {
    _jsBridge?.reconnect(role);
  }

  void setViewerMuted(bool muted) {
    _jsBridge?.setViewerMuted(muted);
  }

  Future<void> setViewerMicEnabled(bool enabled) async {
    final bridge = _jsBridge;
    if (bridge == null) return;
    await bridge.setViewerMicEnabled(enabled).toDart;
  }

  void stop({bool stopLocalMedia = true}) {
    _jsBridge?.stopSession(role, stopLocalMedia);
  }

  void dispose() {
    _jsBridge?.disposeView(viewId);
  }
}
