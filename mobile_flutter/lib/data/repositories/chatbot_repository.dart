import '../models/chatbot_models.dart';
import '../services/api_client.dart';

class ChatbotRepository {
  ChatbotRepository({required ApiClient apiClient}) : _apiClient = apiClient;

  final ApiClient _apiClient;

  Future<ChatbotResponse> ask({
    required String message,
    String? region,
  }) async {
    final data = await _apiClient.post(
      '/chatbot/ask',
      body: {
        'message': message,
        if (region != null && region != 'All') 'region': region,
      },
    ) as Map<String, dynamic>;

    return ChatbotResponse.fromJson(data);
  }
}
