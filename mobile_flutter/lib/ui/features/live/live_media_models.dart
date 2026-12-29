import '../../../data/models/live_stream.dart';

String buildLiveWebSocketUrl({
  required String apiBaseUrl,
  required int streamId,
  required String streamToken,
}) {
  final trimmed = apiBaseUrl.endsWith('/')
      ? apiBaseUrl.substring(0, apiBaseUrl.length - 1)
      : apiBaseUrl;
  final uri = Uri.parse(trimmed);
  final wsScheme = uri.scheme == 'https' ? 'wss' : 'ws';
  final portSegment = uri.hasPort ? ':${uri.port}' : '';
  final encodedToken = Uri.encodeQueryComponent(streamToken);
  return '$wsScheme://${uri.host}$portSegment${uri.path}/live/ws/$streamId?stream_token=$encodedToken';
}

class LiveMediaEvent {
  const LiveMediaEvent({
    required this.event,
    this.state,
    this.hasVideoTrack = false,
    this.hasAudioTrack = false,
    this.isCamOn = false,
    this.isMicOn = false,
    this.facingMode = 'user',
    this.isInsecureOrigin = false,
    this.error,
    this.hostOnline = false,
    this.hasVideo = false,
    this.hasAudio = false,
    this.hasMedia = false,
    this.muted = false,
    this.autoplayBlocked = false,
    this.viewerCount,
    this.speakerCount,
    this.enabled = false,
    this.comment,
    this.commentId,
    this.status,
  });

  final String event;
  final String? state;
  final bool hasVideoTrack;
  final bool hasAudioTrack;
  final bool isCamOn;
  final bool isMicOn;
  final String facingMode;
  final bool isInsecureOrigin;
  final String? error;
  final bool hostOnline;
  final bool hasVideo;
  final bool hasAudio;
  final bool hasMedia;
  final bool muted;
  final bool autoplayBlocked;
  final int? viewerCount;
  final int? speakerCount;
  final bool enabled;
  final LiveComment? comment;
  final int? commentId;
  final String? status;

  factory LiveMediaEvent.fromMap(Map<String, dynamic> map) {
    LiveComment? parsedComment;
    if (map['comment'] is Map<String, dynamic>) {
      parsedComment =
          LiveComment.fromJson(map['comment'] as Map<String, dynamic>);
    } else if (map['comment'] is Map) {
      parsedComment = LiveComment.fromJson(
        Map<String, dynamic>.from(map['comment'] as Map),
      );
    }

    return LiveMediaEvent(
      event: (map['event'] as String?) ?? '',
      state: map['state'] as String?,
      hasVideoTrack: map['hasVideoTrack'] == true,
      hasAudioTrack: map['hasAudioTrack'] == true,
      isCamOn: map['isCamOn'] == true,
      isMicOn: map['isMicOn'] == true,
      facingMode: (map['facingMode'] as String?) ?? 'user',
      isInsecureOrigin: map['isInsecureOrigin'] == true,
      error: map['error'] as String?,
      hostOnline: map['hostOnline'] == true,
      hasVideo: map['hasVideo'] == true,
      hasAudio: map['hasAudio'] == true,
      hasMedia: map['hasMedia'] == true,
      muted: map['muted'] == true,
      autoplayBlocked: map['autoplayBlocked'] == true,
      viewerCount: (map['viewerCount'] as num?)?.toInt(),
      speakerCount: (map['speakerCount'] as num?)?.toInt(),
      enabled: map['enabled'] == true,
      comment: parsedComment,
      commentId: (map['commentId'] as num?)?.toInt(),
      status: map['status'] as String?,
    );
  }
}
