import 'dart:convert';
import 'package:flutter/foundation.dart';
import '../models/live_stream.dart';
import '../models/messaging_models.dart';
import '../models/order.dart';
import '../models/product.dart';
import '../services/api_client.dart';

List<Product> _parseProductsJson(String body) {
  final list = (jsonDecode(body) as List<dynamic>).cast<Map<String, dynamic>>();
  return list.map(Product.fromJson).toList();
}

class MarketplaceRepository {
  MarketplaceRepository({required ApiClient apiClient})
      : _apiClient = apiClient;

  final ApiClient _apiClient;

  String get apiBaseUrl => _apiClient.baseUrl;

  Future<List<Product>> fetchProducts({
    String? search,
    String? category,
    String? region,
    double? maxPrice,
  }) async {
    final params = <String, String>{};
    if (search != null && search.trim().isNotEmpty) {
      params['search'] = search.trim();
    }
    if (category != null && category != 'All') {
      params['category'] = category;
    }
    if (region != null && region != 'All') {
      params['location'] = region;
    }
    if (maxPrice != null && maxPrice < 400) {
      params['max_price'] = maxPrice.toStringAsFixed(0);
    }

    final body = await _apiClient.getRaw('/products', queryParams: params);
    return compute(_parseProductsJson, body);
  }

  Future<List<Product>> fetchRecommendations({int limit = 6}) async {
    final body = await _apiClient.getRaw(
      '/recommendations',
      queryParams: {'limit': '$limit'},
    );
    return compute(_parseProductsJson, body);
  }

  Future<List<ProductReviewItem>> fetchProductReviews(int productId) async {
    final data =
        await _apiClient.get('/products/$productId/reviews') as List<dynamic>;
    return data
        .cast<Map<String, dynamic>>()
        .map(ProductReviewItem.fromJson)
        .toList();
  }

  Future<void> createReview({
    required int productId,
    required int orderId,
    required int rating,
    required String comment,
  }) async {
    await _apiClient.post(
      '/reviews',
      body: {
        'product_id': productId,
        'order_id': orderId,
        'rating': rating,
        'comment': comment.trim(),
      },
    );
  }

  // ── Live Streams (Discover + Host Studio + Viewer) ───────────────────────

  Future<List<LiveStream>> fetchLiveStreams({String status = 'LIVE'}) async {
    final data = await _apiClient.get(
      '/live/streams',
      queryParams: {'status': status},
    ) as List<dynamic>;
    return data
        .cast<Map<String, dynamic>>()
        .map(LiveStream.fromJson)
        .toList();
  }

  Future<LiveStream> createLiveStream({
    required String title,
    String? description,
    List<int> productIds = const [],
  }) async {
    final data = await _apiClient.post(
      '/live/streams',
      body: {
        'title': title.trim(),
        if (description != null && description.trim().isNotEmpty)
          'description': description.trim(),
        'product_ids': productIds,
      },
    ) as Map<String, dynamic>;
    return LiveStream.fromJson(data);
  }

  Future<LiveTokenPayload> startLiveStream(int streamId) async {
    final data = await _apiClient.post('/live/streams/$streamId/start')
        as Map<String, dynamic>;
    return LiveTokenPayload.fromJson(data);
  }

  Future<LiveStream> endLiveStream(int streamId) async {
    final data = await _apiClient.post('/live/streams/$streamId/end')
        as Map<String, dynamic>;
    return LiveStream.fromJson(data);
  }

  Future<LiveStream> attachProductToStream(int streamId, int productId) async {
    final data = await _apiClient.post(
      '/live/streams/$streamId/products',
      body: {'product_id': productId},
    ) as Map<String, dynamic>;
    return LiveStream.fromJson(data);
  }

  Future<LiveTokenPayload> joinLiveStream(int streamId) async {
    final data = await _apiClient.post('/live/streams/$streamId/join')
        as Map<String, dynamic>;
    return LiveTokenPayload.fromJson(data);
  }

  Future<void> leaveLiveStream(int streamId) async {
    await _apiClient.post('/live/streams/$streamId/leave');
  }

  Future<List<LiveComment>> fetchLiveComments(int streamId) async {
    final data =
        await _apiClient.get('/live/streams/$streamId/comments') as List<dynamic>;
    return data
        .cast<Map<String, dynamic>>()
        .map(LiveComment.fromJson)
        .toList();
  }

  Future<LiveComment> postLiveComment(int streamId, String text) async {
    final data = await _apiClient.post(
      '/live/streams/$streamId/comments',
      body: {'text': text.trim()},
    ) as Map<String, dynamic>;
    return LiveComment.fromJson(data);
  }

  Future<void> reportLiveStream({
    required int streamId,
    required String reason,
    int? commentId,
  }) async {
    await _apiClient.post(
      '/live/streams/$streamId/reports',
      body: {
        'reason': reason,
        if (commentId != null) 'comment_id': commentId,
      },
    );
  }

  // ── Orders, Payments & Deliveries ────────────────────────────────────────

  Future<List<Order>> fetchOrders() async {
    final data = await _apiClient.get('/orders') as List<dynamic>;
    return data.cast<Map<String, dynamic>>().map(Order.fromJson).toList();
  }

  Future<List<DeliveryRecord>> fetchDeliveries() async {
    final data = await _apiClient.get('/deliveries') as List<dynamic>;
    return data
        .cast<Map<String, dynamic>>()
        .map(DeliveryRecord.fromJson)
        .toList();
  }

  Future<DeliveryRecord> respondToDelivery({
    required int deliveryId,
    required String decision,
    String? reason,
  }) async {
    final data = await _apiClient.post(
      '/deliveries/$deliveryId/respond',
      body: {
        'decision': decision,
        if (reason != null && reason.trim().isNotEmpty) 'reason': reason.trim(),
      },
    ) as Map<String, dynamic>;
    return DeliveryRecord.fromJson(data);
  }

  Future<DeliveryRecord> updateDeliveryStatus({
    required int deliveryId,
    required String status,
    double? currentLat,
    double? currentLng,
    String? locationName,
    String? notes,
  }) async {
    final data = await _apiClient.put(
      '/deliveries/$deliveryId/status',
      body: {
        'status': status,
        if (currentLat != null) 'current_lat': currentLat,
        if (currentLng != null) 'current_lng': currentLng,
        if (locationName != null && locationName.trim().isNotEmpty)
          'location_name': locationName.trim(),
        if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
      },
    ) as Map<String, dynamic>;
    return DeliveryRecord.fromJson(data);
  }

  Future<Order> createOrder({
    required String deliveryAddress,
    required String deliveryCity,
    required String contactPhone,
    String? notes,
  }) async {
    final data = await _apiClient.post(
      '/orders',
      body: {
        'delivery_address': deliveryAddress.trim(),
        'delivery_city': deliveryCity.trim(),
        'contact_phone': contactPhone.trim(),
        if (notes != null && notes.trim().isNotEmpty) 'notes': notes.trim(),
      },
    ) as Map<String, dynamic>;
    return Order.fromJson(data);
  }

  Future<Map<String, dynamic>> initializePayment(int orderId) async {
    return await _apiClient.post(
      '/payments/initialize',
      body: {'order_id': orderId},
    ) as Map<String, dynamic>;
  }

  Future<Map<String, dynamic>> verifyPayment(String reference) async {
    return await _apiClient.post(
      '/payments/verify?reference=${Uri.encodeQueryComponent(reference)}',
    ) as Map<String, dynamic>;
  }
}
