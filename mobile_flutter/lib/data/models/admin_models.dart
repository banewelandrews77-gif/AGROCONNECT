class AdminMetrics {
  const AdminMetrics({
    required this.totalUsers,
    required this.totalFarmers,
    required this.totalBuyers,
    required this.totalTransporters,
    required this.totalProducts,
    required this.pendingApprovals,
    required this.approvedProducts,
    required this.totalOrders,
    required this.completedOrders,
    required this.activeDeliveries,
    required this.totalGrossVolumeGhs,
    required this.totalPlatformCommissionGhs,
  });

  final int totalUsers;
  final int totalFarmers;
  final int totalBuyers;
  final int totalTransporters;
  final int totalProducts;
  final int pendingApprovals;
  final int approvedProducts;
  final int totalOrders;
  final int completedOrders;
  final int activeDeliveries;
  final double totalGrossVolumeGhs;
  final double totalPlatformCommissionGhs;

  factory AdminMetrics.fromJson(Map<String, dynamic> json) {
    return AdminMetrics(
      totalUsers: (json['total_users'] as num?)?.toInt() ?? 0,
      totalFarmers: (json['total_farmers'] as num?)?.toInt() ?? 0,
      totalBuyers: (json['total_buyers'] as num?)?.toInt() ?? 0,
      totalTransporters: (json['total_transporters'] as num?)?.toInt() ?? 0,
      totalProducts: (json['total_products'] as num?)?.toInt() ?? 0,
      pendingApprovals: (json['pending_approvals'] as num?)?.toInt() ?? 0,
      approvedProducts: (json['approved_products'] as num?)?.toInt() ?? 0,
      totalOrders: (json['total_orders'] as num?)?.toInt() ?? 0,
      completedOrders: (json['completed_orders'] as num?)?.toInt() ?? 0,
      activeDeliveries: (json['active_deliveries'] as num?)?.toInt() ?? 0,
      totalGrossVolumeGhs:
          (json['total_gross_volume_ghs'] as num?)?.toDouble() ?? 0.0,
      totalPlatformCommissionGhs:
          (json['total_platform_commission_ghs'] as num?)?.toDouble() ?? 0.0,
    );
  }
}

class AiMetrics {
  const AiMetrics({
    required this.modelType,
    required this.coldStartStrategy,
    required this.catalogCoveragePercent,
    required this.precisionAtK,
    required this.recallAtK,
    required this.status,
  });

  final String modelType;
  final String coldStartStrategy;
  final double catalogCoveragePercent;
  final double precisionAtK;
  final double recallAtK;
  final String status;

  factory AiMetrics.fromJson(Map<String, dynamic> json) {
    return AiMetrics(
      modelType: (json['model_type'] as String?) ?? 'TF-IDF Cosine Similarity',
      coldStartStrategy:
          (json['cold_start_strategy'] as String?) ?? 'Popularity & Recency',
      catalogCoveragePercent:
          (json['catalog_coverage_percent'] as num?)?.toDouble() ?? 0.0,
      precisionAtK: (json['precision_at_k'] as num?)?.toDouble() ?? 0.0,
      recallAtK: (json['recall_at_k'] as num?)?.toDouble() ?? 0.0,
      status: (json['status'] as String?) ?? 'Active',
    );
  }
}

class LiveReportItem {
  const LiveReportItem({
    required this.id,
    required this.streamId,
    this.streamTitle,
    this.farmerId,
    this.farmName,
    this.commentId,
    this.commentText,
    this.reporterName,
    required this.reason,
    required this.status,
    this.resolutionNotes,
    this.createdAt,
  });

  final int id;
  final int streamId;
  final String? streamTitle;
  final int? farmerId;
  final String? farmName;
  final int? commentId;
  final String? commentText;
  final String? reporterName;
  final String reason;
  final String status;
  final String? resolutionNotes;
  final String? createdAt;

  factory LiveReportItem.fromJson(Map<String, dynamic> json) {
    return LiveReportItem(
      id: (json['id'] as num).toInt(),
      streamId: (json['stream_id'] as num?)?.toInt() ?? 0,
      streamTitle: json['stream_title'] as String?,
      farmerId: (json['farmer_id'] as num?)?.toInt(),
      farmName: json['farm_name'] as String?,
      commentId: (json['comment_id'] as num?)?.toInt(),
      commentText: json['comment_text'] as String?,
      reporterName: json['reporter_name'] as String?,
      reason: (json['reason'] as String?) ?? '',
      status: (json['status'] as String?) ?? 'OPEN',
      resolutionNotes: json['resolution_notes'] as String?,
      createdAt: json['created_at'] as String?,
    );
  }
}

class AuditLogItem {
  const AuditLogItem({
    required this.id,
    this.userEmail,
    required this.action,
    this.resource,
    this.ipAddress,
    this.details,
    required this.status,
    required this.timestamp,
  });

  final int id;
  final String? userEmail;
  final String action;
  final String? resource;
  final String? ipAddress;
  final String? details;
  final String status;
  final String timestamp;

  factory AuditLogItem.fromJson(Map<String, dynamic> json) {
    return AuditLogItem(
      id: (json['id'] as num?)?.toInt() ?? 0,
      userEmail: json['user_email'] as String?,
      action: (json['action'] as String?) ?? '',
      resource: json['resource'] as String?,
      ipAddress: json['ip_address'] as String?,
      details: json['details'] as String?,
      status: (json['status'] as String?) ?? 'SUCCESS',
      timestamp: (json['timestamp'] as String?) ?? '',
    );
  }
}

class IntegrationStatus {
  const IntegrationStatus({
    required this.paystackConfigured,
    required this.paystackMode,
    required this.paystackPublicKey,
    required this.paystackSecretKeyMasked,
    required this.platformCommissionPercent,
    required this.paystackBusinessName,
    required this.paystackSettlementBank,
    required this.paystackAccountNumberMasked,
    required this.emailConfigured,
    required this.emailEnabled,
    required this.smtpHost,
    required this.smtpPort,
    required this.smtpUser,
    required this.imapHost,
    required this.imapPort,
    required this.emailsFromEmail,
    required this.emailsFromName,
  });

  final bool paystackConfigured;
  final String paystackMode;
  final String paystackPublicKey;
  final String paystackSecretKeyMasked;
  final double platformCommissionPercent;
  final String paystackBusinessName;
  final String paystackSettlementBank;
  final String paystackAccountNumberMasked;
  final bool emailConfigured;
  final bool emailEnabled;
  final String smtpHost;
  final int smtpPort;
  final String smtpUser;
  final String imapHost;
  final int imapPort;
  final String emailsFromEmail;
  final String emailsFromName;

  factory IntegrationStatus.fromJson(Map<String, dynamic> json) {
    return IntegrationStatus(
      paystackConfigured: (json['paystack_configured'] as bool?) ?? false,
      paystackMode: (json['paystack_mode'] as String?) ?? 'test',
      paystackPublicKey: (json['paystack_public_key'] as String?) ?? '',
      paystackSecretKeyMasked:
          (json['paystack_secret_key_masked'] as String?) ?? '',
      platformCommissionPercent:
          (json['platform_commission_percent'] as num?)?.toDouble() ?? 5.0,
      paystackBusinessName:
          (json['paystack_business_name'] as String?) ?? 'AgroConnect Ghana',
      paystackSettlementBank:
          (json['paystack_settlement_bank'] as String?) ?? '',
      paystackAccountNumberMasked:
          (json['paystack_account_number_masked'] as String?) ?? '',
      emailConfigured: (json['email_configured'] as bool?) ?? false,
      emailEnabled: (json['email_enabled'] as bool?) ?? false,
      smtpHost: (json['smtp_host'] as String?) ?? 'smtp.gmail.com',
      smtpPort: (json['smtp_port'] as num?)?.toInt() ?? 587,
      smtpUser: (json['smtp_user'] as String?) ?? '',
      imapHost: (json['imap_host'] as String?) ?? 'imap.gmail.com',
      imapPort: (json['imap_port'] as num?)?.toInt() ?? 993,
      emailsFromEmail: (json['emails_from_email'] as String?) ?? '',
      emailsFromName:
          (json['emails_from_name'] as String?) ?? 'AgroConnect Ghana',
    );
  }
}
