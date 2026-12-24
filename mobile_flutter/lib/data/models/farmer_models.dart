class FarmerPaymentAccount {
  const FarmerPaymentAccount({
    required this.id,
    required this.farmerId,
    required this.provider,
    required this.subaccountCode,
    required this.businessName,
    required this.settlementBank,
    required this.accountNumber,
    required this.currency,
    required this.verificationStatus,
    required this.isActive,
  });

  final int id;
  final int farmerId;
  final String provider;
  final String subaccountCode;
  final String businessName;
  final String settlementBank;
  final String accountNumber;
  final String currency;
  final String verificationStatus;
  final bool isActive;

  factory FarmerPaymentAccount.fromJson(Map<String, dynamic> json) {
    return FarmerPaymentAccount(
      id: (json['id'] as num?)?.toInt() ?? 0,
      farmerId: (json['farmer_id'] as num?)?.toInt() ?? 0,
      provider: (json['provider'] as String?) ?? 'paystack',
      subaccountCode: (json['subaccount_code'] as String?) ?? '',
      businessName: (json['business_name'] as String?) ?? '',
      settlementBank: (json['settlement_bank'] as String?) ?? '',
      accountNumber: (json['account_number'] as String?) ?? '',
      currency: (json['currency'] as String?) ?? 'GHS',
      verificationStatus: (json['verification_status'] as String?) ?? 'verified',
      isActive: (json['is_active'] as bool?) ?? true,
    );
  }
}

class FarmerProfile {
  const FarmerProfile({
    required this.id,
    required this.userId,
    required this.farmName,
    this.phone,
    required this.location,
    this.businessDescription,
    this.profileImage,
    this.isLiveSuspended = false,
    this.paymentAccount,
  });

  final int id;
  final int userId;
  final String farmName;
  final String? phone;
  final String location;
  final String? businessDescription;
  final String? profileImage;
  final bool isLiveSuspended;
  final FarmerPaymentAccount? paymentAccount;

  factory FarmerProfile.fromJson(Map<String, dynamic> json) {
    final acc = json['payment_account'] as Map<String, dynamic>?;
    return FarmerProfile(
      id: (json['id'] as num).toInt(),
      userId: (json['user_id'] as num?)?.toInt() ?? 0,
      farmName: (json['farm_name'] as String?) ?? 'Local Farm',
      phone: json['phone'] as String?,
      location: (json['location'] as String?) ?? 'Ghana',
      businessDescription: json['business_description'] as String?,
      profileImage: json['profile_image'] as String?,
      isLiveSuspended: (json['is_live_suspended'] as bool?) ?? false,
      paymentAccount:
          acc != null ? FarmerPaymentAccount.fromJson(acc) : null,
    );
  }
}

class FarmerSettlement {
  const FarmerSettlement({
    required this.id,
    required this.orderId,
    required this.paymentReference,
    required this.subaccountCode,
    required this.farmerShareGhs,
    required this.platformFeeGhs,
    required this.settlementStatus,
    this.createdAt,
  });

  final int id;
  final int orderId;
  final String paymentReference;
  final String subaccountCode;
  final double farmerShareGhs;
  final double platformFeeGhs;
  final String settlementStatus;
  final String? createdAt;

  factory FarmerSettlement.fromJson(Map<String, dynamic> json) {
    return FarmerSettlement(
      id: (json['id'] as num?)?.toInt() ?? 0,
      orderId: (json['order_id'] as num?)?.toInt() ?? 0,
      paymentReference: (json['payment_reference'] as String?) ?? '',
      subaccountCode: (json['subaccount_code'] as String?) ?? '',
      farmerShareGhs: (json['farmer_share_ghs'] as num?)?.toDouble() ?? 0.0,
      platformFeeGhs: (json['platform_fee_ghs'] as num?)?.toDouble() ?? 0.0,
      settlementStatus: (json['settlement_status'] as String?) ?? 'PENDING',
      createdAt: json['created_at'] as String?,
    );
  }
}
