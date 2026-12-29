import 'package:material_ui/material_ui.dart';
import 'live_media_models.dart';

class LiveMediaEngine {
  LiveMediaEngine({required this.role, required this.viewId});

  final String role; // 'host' or 'audience'
  final String viewId;

  bool get isSupported => false;
  bool get isSecureContextSupported => false;

  void setEventListener(void Function(LiveMediaEvent event) listener) {}

  Widget buildVideoView() {
    return const ColoredBox(
      color: Color(0xFF020617),
      child: Center(
        child: Icon(
          Icons.videocam_off_outlined,
          color: Colors.white54,
          size: 36,
        ),
      ),
    );
  }

  Future<void> startHostPreview({String facingMode = 'user'}) async {}

  Future<void> flipHostCamera() async {}

  void setHostCamEnabled(bool enabled) {}

  void setHostMicEnabled(bool enabled) {}

  void connectHost(String wsUrl) {}

  void connectViewer(String wsUrl) {}

  void reconnect() {}

  void setViewerMuted(bool muted) {}

  Future<void> setViewerMicEnabled(bool enabled) async {}

  void stop({bool stopLocalMedia = true}) {}

  void dispose() {}
}
