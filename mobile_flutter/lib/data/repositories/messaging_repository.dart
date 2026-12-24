import '../models/farmer_models.dart';
import '../models/messaging_models.dart';
import '../services/api_client.dart';

class MessagingRepository {
  MessagingRepository({required ApiClient apiClient}) : _apiClient = apiClient;

  final ApiClient _apiClient;

  Future<List<FarmerProfile>> fetchFarmers() async {
    final data = await _apiClient.get('/farmers') as List<dynamic>;
    return data
        .cast<Map<String, dynamic>>()
        .map(FarmerProfile.fromJson)
        .toList();
  }

  Future<List<ConversationItem>> fetchConversations() async {
    final data = await _apiClient.get('/conversations') as List<dynamic>;
    return data
        .cast<Map<String, dynamic>>()
        .map(ConversationItem.fromJson)
        .toList();
  }

  Future<ConversationItem> startConversation(int farmerId) async {
    final data = await _apiClient.post(
      '/conversations',
      body: {'farmer_id': farmerId},
    ) as Map<String, dynamic>;
    return ConversationItem.fromJson(data);
  }

  Future<List<DirectMessageItem>> fetchMessages(int conversationId) async {
    final data = await _apiClient.get('/conversations/$conversationId/messages')
        as List<dynamic>;
    return data
        .cast<Map<String, dynamic>>()
        .map(DirectMessageItem.fromJson)
        .toList();
  }

  Future<DirectMessageItem> sendMessage(int conversationId, String text) async {
    final data = await _apiClient.post(
      '/conversations/$conversationId/messages',
      body: {'text': text.trim()},
    ) as Map<String, dynamic>;
    return DirectMessageItem.fromJson(data);
  }

  Future<List<EmailMessageItem>> fetchEmailInbox({String box = 'all'}) async {
    final data = await _apiClient.get(
      '/emails/inbox',
      queryParams: {'box': box},
    ) as List<dynamic>;
    return data
        .cast<Map<String, dynamic>>()
        .map(EmailMessageItem.fromJson)
        .toList();
  }

  Future<EmailMessageItem> sendEmail({
    required String recipientEmail,
    required String subject,
    required String body,
  }) async {
    final data = await _apiClient.post(
      '/emails/send',
      body: {
        'recipient_email': recipientEmail.trim(),
        'subject': subject.trim(),
        'body': body.trim(),
      },
    ) as Map<String, dynamic>;
    return EmailMessageItem.fromJson(data);
  }

  Future<void> markEmailRead(int emailId) async {
    await _apiClient.put('/emails/$emailId/read');
  }

  Future<void> syncEmails() async {
    await _apiClient.post('/emails/sync');
  }

  Future<List<NotificationItem>> fetchNotifications({int limit = 25}) async {
    final data = await _apiClient.get(
      '/notifications',
      queryParams: {'limit': '$limit'},
    ) as List<dynamic>;
    return data
        .cast<Map<String, dynamic>>()
        .map(NotificationItem.fromJson)
        .toList();
  }

  Future<void> markNotificationRead(int id) async {
    await _apiClient.put('/notifications/$id/read');
  }

  Future<void> markAllNotificationsRead() async {
    await _apiClient.put('/notifications/read-all');
  }
}
