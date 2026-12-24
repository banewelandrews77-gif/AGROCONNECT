class AppUser {
  const AppUser({
    required this.id,
    required this.email,
    required this.fullName,
    required this.role,
    this.phoneNumber,
    this.location,
    this.region,
    this.nationalId,
    this.isVerified = false,
    this.isActive = true,
    this.createdAt,
  });

  final int id;
  final String email;
  final String fullName;
  final String role;
  final String? phoneNumber;
  final String? location;
  final String? region;
  final String? nationalId;
  final bool isVerified;
  final bool isActive;
  final String? createdAt;

  bool get isFarmer => role == 'farmer';
  bool get isBuyer => role == 'buyer';
  bool get isTransporter => role == 'delivery_agent' || role == 'transporter';
  bool get isAdmin => role == 'admin';
  bool get canPurchase => isBuyer || isAdmin;

  String get displayRole {
    if (isTransporter) return 'Transporter';
    if (isFarmer) return 'Farmer';
    if (isAdmin) return 'Admin';
    return 'Buyer';
  }

  String get firstName {
    final parts = fullName.trim().split(RegExp(r'\s+'));
    return parts.isEmpty || parts.first.isEmpty ? 'Friend' : parts.first;
  }

  factory AppUser.fromJson(Map<String, dynamic> json) {
    return AppUser(
      id: (json['id'] as num).toInt(),
      email: (json['email'] as String?) ?? '',
      fullName: (json['full_name'] as String?) ?? 'User',
      role: (json['role'] as String?) ?? 'buyer',
      phoneNumber: json['phone_number'] as String?,
      location: json['location'] as String?,
      region: json['region'] as String?,
      nationalId: json['national_id'] as String?,
      isVerified: (json['is_verified'] as bool?) ?? false,
      isActive: (json['is_active'] as bool?) ?? true,
      createdAt: json['created_at'] as String?,
    );
  }
}
