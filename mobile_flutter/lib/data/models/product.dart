class Product {
  const Product({
    required this.id,
    required this.farmerId,
    required this.name,
    required this.category,
    required this.description,
    required this.pricePesewas,
    required this.priceGhs,
    required this.unit,
    required this.quantity,
    required this.location,
    this.images,
    required this.availabilityStatus,
    this.approvalStatus,
    this.farmerName,
    this.farmerPhone,
    this.averageRating = 5.0,
    this.reviewCount = 0,
  });

  final int id;
  final int farmerId;
  final String name;
  final String category;
  final String description;
  final int pricePesewas;
  final double priceGhs;
  final String unit;
  final double quantity;
  final String location;
  final String? images;
  final String availabilityStatus;
  final String? approvalStatus;
  final String? farmerName;
  final String? farmerPhone;
  final double averageRating;
  final int reviewCount;

  bool get isOutOfStock =>
      availabilityStatus == 'out_of_stock' || quantity <= 0;

  bool get isLowStock => !isOutOfStock && quantity <= 5;

  String get primaryImageUrl {
    const fallback =
        'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80';
    if (images == null || images!.trim().isEmpty) return fallback;
    final first = images!.split(',').first.trim();
    return first.isEmpty ? fallback : first;
  }

  factory Product.fromJson(Map<String, dynamic> json) {
    final pesewas = (json['price_pesewas'] as num?)?.toInt() ?? 0;
    final rawGhs = (json['price_ghs'] as num?)?.toDouble();
    final rating = (json['average_rating'] as num?)?.toDouble() ?? 0.0;
    return Product(
      id: (json['id'] as num).toInt(),
      farmerId: (json['farmer_id'] as num?)?.toInt() ?? 0,
      name: (json['name'] as String?) ?? 'Fresh Produce',
      category: (json['category'] as String?) ?? 'Produce',
      description: (json['description'] as String?) ?? '',
      pricePesewas: pesewas,
      priceGhs: rawGhs ?? (pesewas / 100.0),
      unit: (json['unit'] as String?) ?? 'unit',
      quantity: (json['quantity'] as num?)?.toDouble() ?? 0.0,
      location: (json['location'] as String?) ?? 'Ghana',
      images: json['images'] as String?,
      availabilityStatus:
          (json['availability_status'] as String?) ?? 'available',
      approvalStatus: json['approval_status'] as String?,
      farmerName: json['farmer_name'] as String?,
      farmerPhone: json['farmer_phone'] as String?,
      averageRating: rating > 0 ? rating : 5.0,
      reviewCount: (json['review_count'] as num?)?.toInt() ?? 0,
    );
  }
}
