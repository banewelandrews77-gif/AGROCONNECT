import '../models/admin_models.dart';
import '../models/live_stream.dart';
import '../models/product.dart';
import '../models/user.dart';
import '../services/api_client.dart';

class AdminRepository {
  AdminRepository({required ApiClient apiClient}) : _apiClient = apiClient;

  final ApiClient _apiClient;

  Future<AdminMetrics> fetchMetrics() async {
    final data = await _apiClient.get('/admin/metrics') as Map<String, dynamic>;
    return AdminMetrics.fromJson(data);
  }

  Future<AiMetrics> fetchAiMetrics() async {
    final data =
        await _apiClient.get('/recommendations/metrics') as Map<String, dynamic>;
    return AiMetrics.fromJson(data);
  }

  Future<List<AppUser>> fetchUsers() async {
    final data = await _apiClient.get('/admin/users') as List<dynamic>;
    return data.cast<Map<String, dynamic>>().map(AppUser.fromJson).toList();
  }

  Future<AppUser> updateUser(
    int userId, {
    bool? isActive,
    bool? isVerified,
  }) async {
    final data = await _apiClient.put(
      '/admin/users/$userId',
      body: {
        if (isActive != null) 'is_active': isActive,
        if (isVerified != null) 'is_verified': isVerified,
      },
    ) as Map<String, dynamic>;
    return AppUser.fromJson(data);
  }

  Future<void> deleteUser(int userId) async {
    await _apiClient.delete('/admin/users/$userId');
  }

  Future<List<Product>> fetchProducts({String? approvalStatus}) async {
    final data = await _apiClient.get(
      '/admin/products',
      queryParams: {
        if (approvalStatus != null && approvalStatus != 'all')
          'approval_status': approvalStatus,
      },
    ) as List<dynamic>;
    return data.cast<Map<String, dynamic>>().map(Product.fromJson).toList();
  }

  Future<Product> setProductApproval(
    int productId,
    String approvalStatus, {
    String? notes,
  }) async {
    final data = await _apiClient.put(
      '/admin/products/$productId/approval',
      body: {
        'approval_status': approvalStatus,
        if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
      },
    ) as Map<String, dynamic>;
    return Product.fromJson(data);
  }

  Future<void> deleteProduct(int productId) async {
    await _apiClient.delete('/admin/products/$productId');
  }

  Future<List<LiveStream>> fetchLiveStreams() async {
    final data = await _apiClient.get('/admin/live/streams') as List<dynamic>;
    return data
        .cast<Map<String, dynamic>>()
        .map(LiveStream.fromJson)
        .toList();
  }

  Future<List<LiveReportItem>> fetchLiveReports() async {
    final data = await _apiClient.get('/admin/live/reports') as List<dynamic>;
    return data
        .cast<Map<String, dynamic>>()
        .map(LiveReportItem.fromJson)
        .toList();
  }

  Future<void> moderateLiveReport(
    int reportId, {
    required String status,
    bool hideComment = false,
    bool endStream = false,
    bool suspendFarmer = false,
    String? notes,
  }) async {
    await _apiClient.put(
      '/admin/live/reports/$reportId',
      body: {
        'status': status,
        'hide_comment': hideComment,
        'end_stream': endStream,
        'suspend_farmer': suspendFarmer,
        if (notes != null) 'resolution_notes': notes,
      },
    );
  }

  Future<void> terminateStream(int streamId) async {
    await _apiClient.post('/live/streams/$streamId/end');
  }

  Future<void> toggleFarmerLiveSuspension(int farmerId, bool suspended) async {
    await _apiClient.put(
      '/admin/farmers/$farmerId/live-suspension?suspended=$suspended',
    );
  }

  Future<List<AuditLogItem>> fetchAuditLogs({int limit = 40}) async {
    final data = await _apiClient.get(
      '/admin/audit-logs',
      queryParams: {'limit': '$limit'},
    ) as List<dynamic>;
    return data
        .cast<Map<String, dynamic>>()
        .map(AuditLogItem.fromJson)
        .toList();
  }

  Future<IntegrationStatus> fetchIntegrations() async {
    final data =
        await _apiClient.get('/admin/integrations') as Map<String, dynamic>;
    return IntegrationStatus.fromJson(data);
  }

  Future<IntegrationStatus> updatePaystack({
    required String publicKey,
    String? secretKey,
    required double commissionPercent,
    required String businessName,
    required String settlementBank,
    String? accountNumber,
  }) async {
    final data = await _apiClient.put(
      '/admin/integrations/paystack',
      body: {
        'public_key': publicKey.trim(),
        if (secretKey != null && secretKey.trim().isNotEmpty)
          'secret_key': secretKey.trim(),
        'commission_percent': commissionPercent,
        'business_name': businessName.trim(),
        'settlement_bank': settlementBank.trim(),
        if (accountNumber != null && accountNumber.trim().isNotEmpty)
          'account_number': accountNumber.trim(),
      },
    ) as Map<String, dynamic>;
    return IntegrationStatus.fromJson(data);
  }

  Future<String> testPaystack() async {
    final data = await _apiClient.post('/admin/integrations/paystack/test')
        as Map<String, dynamic>;
    return (data['message'] as String?) ?? 'Checked Paystack credentials.';
  }

  Future<IntegrationStatus> updateEmail({
    required String smtpHost,
    required int smtpPort,
    required String smtpUser,
    String? smtpPassword,
    required String fromEmail,
    required String fromName,
    required bool enabled,
  }) async {
    final data = await _apiClient.put(
      '/admin/integrations/email',
      body: {
        'smtp_host': smtpHost.trim(),
        'smtp_port': smtpPort,
        'smtp_user': smtpUser.trim(),
        if (smtpPassword != null && smtpPassword.trim().isNotEmpty)
          'smtp_password': smtpPassword.trim(),
        'from_email': fromEmail.trim(),
        'from_name': fromName.trim(),
        'enabled': enabled,
      },
    ) as Map<String, dynamic>;
    return IntegrationStatus.fromJson(data);
  }

  Future<String> sendTestEmail(String recipientEmail) async {
    final data = await _apiClient.post(
      '/admin/integrations/email/test',
      body: {'recipient_email': recipientEmail.trim()},
    ) as Map<String, dynamic>;
    return (data['message'] as String?) ?? 'Test email processed.';
  }
}
