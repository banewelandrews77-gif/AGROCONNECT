import 'product.dart';

class ChatAction {
  const ChatAction({required this.label, required this.href});

  final String label;
  final String href;

  factory ChatAction.fromJson(Map<String, dynamic> json) {
    return ChatAction(
      label: (json['label'] as String?) ?? 'Open',
      href: (json['href'] as String?) ?? '/',
    );
  }
}

class ChatbotResponse {
  const ChatbotResponse({
    required this.reply,
    required this.intent,
    this.products = const [],
    this.suggestions = const [],
    this.actions = const [],
  });

  final String reply;
  final String intent;
  final List<Product> products;
  final List<String> suggestions;
  final List<ChatAction> actions;

  factory ChatbotResponse.fromJson(Map<String, dynamic> json) {
    return ChatbotResponse(
      reply: (json['reply'] as String?) ?? '',
      intent: (json['intent'] as String?) ?? 'unknown',
      products: (json['products'] as List<dynamic>? ?? [])
          .cast<Map<String, dynamic>>()
          .map(Product.fromJson)
          .toList(),
      suggestions: (json['suggestions'] as List<dynamic>? ?? [])
          .map((e) => e.toString())
          .toList(),
      actions: (json['actions'] as List<dynamic>? ?? [])
          .cast<Map<String, dynamic>>()
          .map(ChatAction.fromJson)
          .toList(),
    );
  }
}

class ChatMessage {
  const ChatMessage({
    required this.id,
    required this.isUser,
    required this.text,
    required this.timestamp,
    this.products = const [],
    this.suggestions = const [],
    this.actions = const [],
  });

  final String id;
  final bool isUser;
  final String text;
  final String timestamp;
  final List<Product> products;
  final List<String> suggestions;
  final List<ChatAction> actions;
}
