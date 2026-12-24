class DirectMessageItem {
  const DirectMessageItem({
    required this.id,
    required this.conversationId,
    required this.senderId,
    required this.text,
    required this.isRead,
    required this.createdAt,
    this.senderName,
  });

  final int id;
  final int conversationId;
  final int senderId;
  final String text;
  final bool isRead;
  final String createdAt;
  final String? senderName;

  factory DirectMessageItem.fromJson(Map<String, dynamic> json) {
    return DirectMessageItem(
      id: (json['id'] as num).toInt(),
      conversationId: (json['conversation_id'] as num?)?.toInt() ?? 0,
      senderId: (json['sender_id'] as num?)?.toInt() ?? 0,
      text: (json['text'] as String?) ?? '',
      isRead: (json['is_read'] as bool?) ?? false,
      createdAt: (json['created_at'] as String?) ?? '',
      senderName: json['sender_name'] as String?,
    );
  }
}

class ConversationItem {
  const ConversationItem({
    required this.id,
    required this.buyerId,
    required this.farmerId,
    this.buyerName,
    this.farmerName,
    this.lastMessage,
  });

  final int id;
  final int buyerId;
  final int farmerId;
  final String? buyerName;
  final String? farmerName;
  final DirectMessageItem? lastMessage;

  factory ConversationItem.fromJson(Map<String, dynamic> json) {
    final rawLast = json['last_message'] as Map<String, dynamic>?;
    return ConversationItem(
      id: (json['id'] as num).toInt(),
      buyerId: (json['buyer_id'] as num?)?.toInt() ?? 0,
      farmerId: (json['farmer_id'] as num?)?.toInt() ?? 0,
      buyerName: json['buyer_name'] as String?,
      farmerName: json['farmer_name'] as String?,
      lastMessage:
          rawLast != null ? DirectMessageItem.fromJson(rawLast) : null,
    );
  }
}

class EmailMessageItem {
  const EmailMessageItem({
    required this.id,
    required this.senderEmail,
    required this.recipientEmail,
    this.senderName,
    this.recipientName,
    required this.subject,
    required this.bodyText,
    required this.direction,
    required this.category,
    required this.status,
    required this.isRead,
    this.createdAt,
  });

  final int id;
  final String senderEmail;
  final String recipientEmail;
  final String? senderName;
  final String? recipientName;
  final String subject;
  final String bodyText;
  final String direction;
  final String category;
  final String status;
  final bool isRead;
  final String? createdAt;

  factory EmailMessageItem.fromJson(Map<String, dynamic> json) {
    return EmailMessageItem(
      id: (json['id'] as num).toInt(),
      senderEmail: (json['sender_email'] as String?) ?? '',
      recipientEmail: (json['recipient_email'] as String?) ?? '',
      senderName: json['sender_name'] as String?,
      recipientName: json['recipient_name'] as String?,
      subject: (json['subject'] as String?) ?? '(No subject)',
      bodyText: (json['body_text'] as String?) ?? '',
      direction: (json['direction'] as String?) ?? 'OUTBOUND',
      category: (json['category'] as String?) ?? 'SYSTEM',
      status: (json['status'] as String?) ?? 'SENT',
      isRead: (json['is_read'] as bool?) ?? false,
      createdAt: json['created_at'] as String?,
    );
  }
}

class NotificationItem {
  const NotificationItem({
    required this.id,
    required this.title,
    required this.message,
    this.link,
    required this.isRead,
    this.createdAt,
  });

  final int id;
  final String title;
  final String message;
  final String? link;
  final bool isRead;
  final String? createdAt;

  factory NotificationItem.fromJson(Map<String, dynamic> json) {
    return NotificationItem(
      id: (json['id'] as num).toInt(),
      title: (json['title'] as String?) ?? 'Alert',
      message: (json['message'] as String?) ?? '',
      link: json['link'] as String?,
      isRead: (json['is_read'] as bool?) ?? false,
      createdAt: json['created_at'] as String?,
    );
  }
}

class ProductReviewItem {
  const ProductReviewItem({
    required this.id,
    required this.productId,
    required this.rating,
    required this.comment,
    required this.createdAt,
    this.buyerName,
  });

  final int id;
  final int productId;
  final int rating;
  final String comment;
  final String createdAt;
  final String? buyerName;

  factory ProductReviewItem.fromJson(Map<String, dynamic> json) {
    return ProductReviewItem(
      id: (json['id'] as num).toInt(),
      productId: (json['product_id'] as num?)?.toInt() ?? 0,
      rating: (json['rating'] as num?)?.toInt() ?? 5,
      comment: (json['comment'] as String?) ?? '',
      createdAt: (json['created_at'] as String?) ?? '',
      buyerName: json['buyer_name'] as String?,
    );
  }
}
