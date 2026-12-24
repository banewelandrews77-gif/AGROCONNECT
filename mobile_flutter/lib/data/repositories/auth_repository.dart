import '../models/user.dart';
import '../services/api_client.dart';
import '../services/session_storage.dart';

class AuthRepository {
  AuthRepository({
    required ApiClient apiClient,
    required SessionStorage storage,
  })  : _apiClient = apiClient,
        _storage = storage;

  final ApiClient _apiClient;
  final SessionStorage _storage;

  Future<AppUser?> restoreSession() async {
    final token = await _storage.readToken();
    if (token == null || token.isEmpty) return null;
    _apiClient.setAuthToken(token);
    try {
      final data = await _apiClient.get('/auth/me') as Map<String, dynamic>;
      return AppUser.fromJson(data);
    } catch (_) {
      await logout();
      return null;
    }
  }

  Future<AppUser> login({
    required String email,
    required String password,
  }) async {
    final data = await _apiClient.post(
      '/auth/login',
      body: {'email': email.trim(), 'password': password},
    ) as Map<String, dynamic>;

    final token = data['access_token'] as String?;
    if (token == null || token.isEmpty) {
      throw const ApiException('Authentication token missing from server response.');
    }

    await _storage.saveToken(token);
    _apiClient.setAuthToken(token);
    final me = await _apiClient.get('/auth/me') as Map<String, dynamic>;
    return AppUser.fromJson(me);
  }

  Future<String> sendRegistrationOtp(String email) async {
    final data = await _apiClient.post(
      '/auth/send-otp',
      body: {'identifier': email.trim().toLowerCase(), 'purpose': 'registration'},
    ) as Map<String, dynamic>;
    return (data['message'] as String?) ?? 'Verification code sent.';
  }

  Future<AppUser> register({
    required String fullName,
    required String email,
    required String password,
    required String phone,
    required String role,
    required String location,
    required String otpCode,
    String? nationalId,
    String? farmName,
  }) async {
    final data = await _apiClient.post(
      '/auth/register',
      body: {
        'full_name': fullName.trim(),
        'email': email.trim().toLowerCase(),
        'password': password,
        'phone_number': phone.trim(),
        'role': role,
        'location': location.trim(),
        'otp_code': otpCode.trim(),
        if (nationalId != null && nationalId.trim().isNotEmpty)
          'national_id': nationalId.trim(),
        if (farmName != null && farmName.trim().isNotEmpty)
          'farm_name': farmName.trim(),
      },
    ) as Map<String, dynamic>;

    final token = data['access_token'] as String?;
    if (token == null || token.isEmpty) {
      throw const ApiException('Registration completed but token missing.');
    }

    await _storage.saveToken(token);
    _apiClient.setAuthToken(token);
    final rawUser = data['user'] as Map<String, dynamic>?;
    if (rawUser != null) {
      return AppUser.fromJson(rawUser);
    }
    final me = await _apiClient.get('/auth/me') as Map<String, dynamic>;
    return AppUser.fromJson(me);
  }

  Future<void> logout() async {
    _apiClient.setAuthToken(null);
    await _storage.clearToken();
  }
}
