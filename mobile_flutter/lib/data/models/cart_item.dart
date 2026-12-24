class CartItem {
  const CartItem({
    required this.id,
    required this.productId,
    required this.productName,
    required this.category,
    required this.unit,
    required this.unitPricePesewas,
    required this.unitPriceGhs,
    required this.quantity,
    required this.subtotalPesewas,
    required this.subtotalGhs,
    this.image,
    this.farmerName,
    this.availableStock = 0,
  });

  final int id;
  final int productId;
  final String productName;
  final String category;
  final String unit;
  final int unitPricePesewas;
  final double unitPriceGhs;
  final double quantity;
  final int subtotalPesewas;
  final double subtotalGhs;
  final String? image;
  final String? farmerName;
  final double availableStock;

  factory CartItem.fromJson(Map<String, dynamic> json) {
    return CartItem(
      id: (json['id'] as num).toInt(),
      productId: (json['product_id'] as num).toInt(),
      productName: (json['product_name'] as String?) ?? 'Produce',
      category: (json['category'] as String?) ?? 'Produce',
      unit: (json['unit'] as String?) ?? 'unit',
      unitPricePesewas: (json['unit_price_pesewas'] as num?)?.toInt() ?? 0,
      unitPriceGhs: (json['unit_price_ghs'] as num?)?.toDouble() ?? 0.0,
      quantity: (json['quantity'] as num?)?.toDouble() ?? 1.0,
      subtotalPesewas: (json['subtotal_pesewas'] as num?)?.toInt() ?? 0,
      subtotalGhs: (json['subtotal_ghs'] as num?)?.toDouble() ?? 0.0,
      image: json['image'] as String?,
      farmerName: json['farmer_name'] as String?,
      availableStock: (json['available_stock'] as num?)?.toDouble() ?? 0.0,
    );
  }
}

class CartSummary {
  const CartSummary({
    required this.items,
    required this.totalItems,
    required this.totalPesewas,
    required this.totalGhs,
  });

  final List<CartItem> items;
  final int totalItems;
  final int totalPesewas;
  final double totalGhs;

  factory CartSummary.empty() => const CartSummary(
        items: [],
        totalItems: 0,
        totalPesewas: 0,
        totalGhs: 0.0,
      );

  factory CartSummary.fromJson(Map<String, dynamic> json) {
    final rawItems = (json['items'] as List<dynamic>? ?? [])
        .cast<Map<String, dynamic>>()
        .map(CartItem.fromJson)
        .toList();
    return CartSummary(
      items: rawItems,
      totalItems: (json['total_items'] as num?)?.toInt() ?? rawItems.length,
      totalPesewas: (json['total_pesewas'] as num?)?.toInt() ?? 0,
      totalGhs: (json['total_ghs'] as num?)?.toDouble() ?? 0.0,
    );
  }
}
