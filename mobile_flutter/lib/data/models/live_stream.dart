import 'product.dart';

class LiveStream {
  const LiveStream({
    required this.id,
    required this.farmName,
    required this.farmerLocation,
    required this.title,
    this.channelName = '',
    this.description,
    required this.status,
    this.viewerCount = 0,
    this.commentCount = 0,
    this.attachedProducts = const [],
  });

  final int id;
  final String farmName;
  final String farmerLocation;
  final String title;
  final String channelName;
  final String? description;
  final String status;
  final int viewerCount;
  final int commentCount;
  final List<Product> attachedProducts;

  factory LiveStream.fromJson(Map<String, dynamic> json) {
    final rawProducts = json['attached_products'] as List<dynamic>? ?? [];
    return LiveStream(
      id: (json['id'] as num).toInt(),
      farmName: (json['farm_name'] as String?) ?? 'AGROCONNECT Farm',
      farmerLocation: (json['farmer_location'] as String?) ?? 'Ghana',
      title: (json['title'] as String?) ?? 'Live Farm Harvest',
      channelName: (json['channel_name'] as String?) ?? '',
      description: json['description'] as String?,
      status: (json['status'] as String?) ?? 'LIVE',
      viewerCount: (json['viewer_count'] as num?)?.toInt() ?? 0,
      commentCount: (json['comment_count'] as num?)?.toInt() ?? 0,
      attachedProducts: rawProducts
          .cast<Map<String, dynamic>>()
          .map(Product.fromJson)
          .toList(),
    );
  }
}

class LiveComment {
  const LiveComment({
    required this.id,
    required this.senderName,
    required this.senderRole,
    required this.text,
    required this.createdAt,
  });

  final int id;
  final String senderName;
  final String senderRole;
  final String text;
  final String createdAt;

  factory LiveComment.fromJson(Map<String, dynamic> json) {
    return LiveComment(
      id: (json['id'] as num).toInt(),
      senderName: (json['sender_name'] as String?) ?? 'Viewer',
      senderRole: (json['sender_role'] as String?) ?? 'buyer',
      text: (json['text'] as String?) ?? '',
      createdAt: (json['created_at'] as String?) ?? '',
    );
  }
}

class LiveTokenPayload {
  const LiveTokenPayload({
    required this.streamId,
    required this.channelName,
    required this.provider,
    required this.role,
    required this.uid,
    required this.token,
    required this.canPublish,
  });

  final int streamId;
  final String channelName;
  final String provider;
  final String role;
  final int uid;
  final String token;
  final bool canPublish;

  factory LiveTokenPayload.fromJson(Map<String, dynamic> json) {
    return LiveTokenPayload(
      streamId: (json['stream_id'] as num).toInt(),
      channelName: (json['channel_name'] as String?) ?? '',
      provider: (json['provider'] as String?) ?? 'webrtc_signaling',
      role: (json['role'] as String?) ?? 'audience',
      uid: (json['uid'] as num).toInt(),
      token: (json['token'] as String?) ?? '',
      canPublish: json['can_publish'] == true,
    );
  }
}
