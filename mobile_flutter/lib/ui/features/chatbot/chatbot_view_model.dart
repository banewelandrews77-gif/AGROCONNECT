import 'package:flutter/foundation.dart';
import '../../../data/models/chatbot_models.dart';
import '../../../data/repositories/chatbot_repository.dart';
import '../../../data/repositories/demo_catalog.dart';

class ChatbotViewModel extends ChangeNotifier {
  ChatbotViewModel({required ChatbotRepository repository})
      : _repository = repository {
    resetConversation();
  }

  final ChatbotRepository _repository;

  final List<ChatMessage> _messages = [];
  List<ChatMessage> get messages => List.unmodifiable(_messages);

  bool _isSending = false;
  bool get isSending => _isSending;

  static const List<String> _initialSuggestions = [
    'Recommend produce for me',
    'Show cheapest fresh produce',
    'Any live farms right now?',
    'Track my order',
    'How does Paystack escrow work?',
  ];

  void resetConversation({String? firstName}) {
    _messages
      ..clear()
      ..add(
        ChatMessage(
          id: 'welcome',
          isUser: false,
          text: firstName != null
              ? 'Hi **$firstName**! I\'m **AgroBot**, your AgroConnect farm & shopping assistant. Ask me to find produce by budget or region, check live farm broadcasts, or track your orders.'
              : 'Akwaaba! I\'m **AgroBot**, your AgroConnect assistant. Ask me to find fresh produce across Ghana\'s 16 regions, check live farms, or explain Paystack escrow.',
          suggestions: _initialSuggestions,
          timestamp: _nowLabel(),
        ),
      );
    notifyListeners();
  }

  Future<void> sendMessage(String rawText, {String? region}) async {
    final trimmed = rawText.trim();
    if (trimmed.isEmpty || _isSending) return;

    _messages.add(
      ChatMessage(
        id: 'user-${DateTime.now().millisecondsSinceEpoch}',
        isUser: true,
        text: trimmed,
        timestamp: _nowLabel(),
      ),
    );
    _isSending = true;
    notifyListeners();

    try {
      final response = await _repository.ask(message: trimmed, region: region);
      _messages.add(
        ChatMessage(
          id: 'bot-${DateTime.now().millisecondsSinceEpoch}',
          isUser: false,
          text: response.reply,
          products: response.products,
          suggestions: response.suggestions,
          actions: response.actions,
          timestamp: _nowLabel(),
        ),
      );
    } catch (_) {
      _messages.add(_buildOfflineReply(trimmed));
    } finally {
      _isSending = false;
      notifyListeners();
    }
  }

  ChatMessage _buildOfflineReply(String query) {
    final lower = query.toLowerCase();
    if (lower.contains('paystack') || lower.contains('escrow')) {
      return ChatMessage(
        id: 'bot-off-${DateTime.now().millisecondsSinceEpoch}',
        isUser: false,
        text:
            'AgroConnect uses **Paystack Split Settlement**: **95%** goes directly to verified farmers\' Mobile Money/bank subaccounts and **5%** funds platform operations & GPS dispatch.',
        suggestions: const ['Recommend produce for me', 'Show cheapest fresh produce'],
        timestamp: _nowLabel(),
      );
    }

    final sorted = List.of(kDemoFallbackProducts)
      ..sort((a, b) => a.pricePesewas.compareTo(b.pricePesewas));

    return ChatMessage(
      id: 'bot-off-${DateTime.now().millisecondsSinceEpoch}',
      isUser: false,
      text:
          'Backend API is offline right now, so here are top Ghanaian farm harvests from **offline preview**:',
      products: sorted.take(3).toList(),
      suggestions: const [
        'How does Paystack escrow work?',
        'Any live farms right now?',
      ],
      timestamp: _nowLabel(),
    );
  }

  String _nowLabel() {
    final now = DateTime.now();
    final hh = now.hour.toString().padLeft(2, '0');
    final mm = now.minute.toString().padLeft(2, '0');
    return '$hh:$mm';
  }
}
