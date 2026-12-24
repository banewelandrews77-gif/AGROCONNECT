class OrderItem {
  const OrderItem({
    required this.id,
    required this.productId,
    required this.quantity,
    required this.unitPriceGhs,
    required this.subtotalGhs,
    required this.productName,
  });

  final int id;
  final int productId;
  final double quantity;
  final double unitPriceGhs;
  final double subtotalGhs;
  final String productName;

  factory OrderItem.fromJson(Map<String, dynamic> json) {
    return OrderItem(
      id: (json['id'] as num?)?.toInt() ?? 0,
      productId: (json['product_id'] as num?)?.toInt() ?? 0,
      quantity: (json['quantity'] as num?)?.toDouble() ?? 1.0,
      unitPriceGhs: (json['unit_price_ghs'] as num?)?.toDouble() ?? 0.0,
      subtotalGhs: (json['subtotal_ghs'] as num?)?.toDouble() ?? 0.0,
      productName: (json['product_name'] as String?) ?? 'Produce',
    );
  }
}

class Order {
  const Order({
    required this.id,
    required this.orderNumber,
    required this.totalAmountGhs,
    required this.paymentStatus,
    required this.orderStatus,
    required this.deliveryCity,
    required this.deliveryAddress,
    this.contactPhone,
    this.notes,
    required this.createdAt,
    this.items = const [],
  });

  final int id;
  final String orderNumber;
  final double totalAmountGhs;
  final String paymentStatus;
  final String orderStatus;
  final String deliveryCity;
  final String deliveryAddress;
  final String? contactPhone;
  final String? notes;
  final String createdAt;
  final List<OrderItem> items;

  factory Order.fromJson(Map<String, dynamic> json) {
    final rawItems = json['items'] as List<dynamic>? ?? [];
    return Order(
      id: (json['id'] as num).toInt(),
      orderNumber: (json['order_number'] as String?) ?? '',
      totalAmountGhs: (json['total_amount_ghs'] as num?)?.toDouble() ?? 0.0,
      paymentStatus: (json['payment_status'] as String?) ?? 'PENDING',
      orderStatus: (json['order_status'] as String?) ?? 'PENDING',
      deliveryCity: (json['delivery_city'] as String?) ?? '',
      deliveryAddress: (json['delivery_address'] as String?) ?? '',
      contactPhone: json['contact_phone'] as String?,
      notes: json['notes'] as String?,
      createdAt: (json['created_at'] as String?) ?? '',
      items: rawItems
          .cast<Map<String, dynamic>>()
          .map(OrderItem.fromJson)
          .toList(),
    );
  }
}

class LocationEvent {
  const LocationEvent({
    required this.id,
    required this.latitude,
    required this.longitude,
    this.locationName,
    required this.status,
    required this.timestamp,
  });

  final int id;
  final double latitude;
  final double longitude;
  final String? locationName;
  final String status;
  final String timestamp;

  factory LocationEvent.fromJson(Map<String, dynamic> json) {
    return LocationEvent(
      id: (json['id'] as num?)?.toInt() ?? 0,
      latitude: (json['latitude'] as num?)?.toDouble() ?? 0.0,
      longitude: (json['longitude'] as num?)?.toDouble() ?? 0.0,
      locationName: json['location_name'] as String?,
      status: (json['status'] as String?) ?? '',
      timestamp: (json['timestamp'] as String?) ?? '',
    );
  }
}

class DeliveryFarmerContact {
  const DeliveryFarmerContact({
    required this.farmerId,
    required this.farmName,
    this.farmerName,
    this.phone,
    this.email,
    this.location,
  });

  final int farmerId;
  final String farmName;
  final String? farmerName;
  final String? phone;
  final String? email;
  final String? location;

  factory DeliveryFarmerContact.fromJson(Map<String, dynamic> json) {
    return DeliveryFarmerContact(
      farmerId: (json['farmer_id'] as num?)?.toInt() ?? 0,
      farmName: (json['farm_name'] as String?) ?? 'Local Farm',
      farmerName: json['farmer_name'] as String?,
      phone: json['phone'] as String?,
      email: json['email'] as String?,
      location: json['location'] as String?,
    );
  }
}

class DeliveryRecord {
  const DeliveryRecord({
    required this.id,
    required this.orderId,
    this.orderNumber,
    required this.status,
    required this.pickupLocation,
    required this.deliveryLocation,
    this.transporterName,
    this.transporterPhone,
    this.currentLat,
    this.currentLng,
    this.notes,
    this.updatedAt,
    this.buyerName,
    this.buyerPhone,
    this.buyerEmail,
    this.farmerName,
    this.farmerPhone,
    this.farmerLocation,
    this.farmerContacts = const [],
    this.myResponse,
    this.declinedCount = 0,
    this.locationEvents = const [],
  });

  final int id;
  final int orderId;
  final String? orderNumber;
  final String status;
  final String pickupLocation;
  final String deliveryLocation;
  final String? transporterName;
  final String? transporterPhone;
  final double? currentLat;
  final double? currentLng;
  final String? notes;
  final String? updatedAt;
  final String? buyerName;
  final String? buyerPhone;
  final String? buyerEmail;
  final String? farmerName;
  final String? farmerPhone;
  final String? farmerLocation;
  final List<DeliveryFarmerContact> farmerContacts;
  final String? myResponse;
  final int declinedCount;
  final List<LocationEvent> locationEvents;

  factory DeliveryRecord.fromJson(Map<String, dynamic> json) {
    final events = json['location_events'] as List<dynamic>? ?? [];
    final rawFarmerContacts = json['farmer_contacts'] as List<dynamic>? ?? [];
    return DeliveryRecord(
      id: (json['id'] as num).toInt(),
      orderId: (json['order_id'] as num).toInt(),
      orderNumber: json['order_number'] as String?,
      status: (json['status'] as String?) ?? 'ASSIGNED',
      pickupLocation: (json['pickup_location'] as String?) ?? '',
      deliveryLocation: (json['delivery_location'] as String?) ?? '',
      transporterName:
          (json['transporter_name'] ?? json['delivery_agent_name']) as String?,
      transporterPhone:
          (json['transporter_phone'] ?? json['delivery_agent_phone'])
              as String?,
      currentLat: (json['current_lat'] as num?)?.toDouble(),
      currentLng: (json['current_lng'] as num?)?.toDouble(),
      notes: json['notes'] as String?,
      updatedAt: json['updated_at'] as String?,
      buyerName: json['buyer_name'] as String?,
      buyerPhone: json['buyer_phone'] as String?,
      buyerEmail: json['buyer_email'] as String?,
      farmerName: json['farmer_name'] as String?,
      farmerPhone: json['farmer_phone'] as String?,
      farmerLocation: json['farmer_location'] as String?,
      farmerContacts: rawFarmerContacts
          .cast<Map<String, dynamic>>()
          .map(DeliveryFarmerContact.fromJson)
          .toList(),
      myResponse: json['my_response'] as String?,
      declinedCount: (json['declined_count'] as num?)?.toInt() ?? 0,
      locationEvents: events
          .cast<Map<String, dynamic>>()
          .map(LocationEvent.fromJson)
          .toList(),
    );
  }
}
