import '../models/farmer_models.dart';
import '../models/live_stream.dart';
import '../models/order.dart';
import '../models/product.dart';
import '../services/api_client.dart';

class FarmerRepository {
  FarmerRepository({required ApiClient apiClient}) : _apiClient = apiClient;

  final ApiClient _apiClient;

  Future<FarmerProfile> fetchMyProfile() async {
    final data = await _apiClient.get('/farmers/me') as Map<String, dynamic>;
    return FarmerProfile.fromJson(data);
  }

  Future<FarmerProfile> updateMyProfile({
    String? farmName,
    String? phone,
    String? location,
    String? description,
  }) async {
    final data = await _apiClient.put(
      '/farmers/me',
      body: {
        if (farmName != null) 'farm_name': farmName.trim(),
        if (phone != null) 'phone': phone.trim(),
        if (location != null) 'location': location.trim(),
        if (description != null) 'business_description': description.trim(),
      },
    ) as Map<String, dynamic>;
    return FarmerProfile.fromJson(data);
  }

  Future<List<Product>> fetchMyProducts(int farmerId) async {
    final data = await _apiClient.get(
      '/products',
      queryParams: {
        'farmer_id': '$farmerId',
        'availability': 'all',
        'approval_status': 'all',
      },
    ) as List<dynamic>;
    return data.cast<Map<String, dynamic>>().map(Product.fromJson).toList();
  }

  Future<Product> createProduct({
    required String name,
    required String category,
    required String description,
    required int pricePesewas,
    required String unit,
    required double quantity,
    required String location,
    String? images,
  }) async {
    final data = await _apiClient.post(
      '/products',
      body: {
        'name': name.trim(),
        'category': category,
        'description': description.trim(),
        'price_pesewas': pricePesewas,
        'unit': unit.trim(),
        'quantity': quantity,
        'location': location.trim(),
        'images': (images == null || images.trim().isEmpty)
            ? 'https://images.unsplash.com/photo-1542838132-92c53300491e?auto=format&fit=crop&w=600&q=80'
            : images.trim(),
        'availability_status': quantity > 0 ? 'available' : 'out_of_stock',
      },
    ) as Map<String, dynamic>;
    return Product.fromJson(data);
  }

  Future<Product> updateProduct(
    int productId, {
    required String name,
    required String category,
    required String description,
    required int pricePesewas,
    required String unit,
    required double quantity,
    required String location,
    String? images,
  }) async {
    final data = await _apiClient.put(
      '/products/$productId',
      body: {
        'name': name.trim(),
        'category': category,
        'description': description.trim(),
        'price_pesewas': pricePesewas,
        'unit': unit.trim(),
        'quantity': quantity,
        'location': location.trim(),
        if (images != null && images.trim().isNotEmpty) 'images': images.trim(),
        'availability_status': quantity > 0 ? 'available' : 'out_of_stock',
      },
    ) as Map<String, dynamic>;
    return Product.fromJson(data);
  }

  Future<void> deleteProduct(int productId) async {
    await _apiClient.delete('/products/$productId');
  }

  Future<List<Order>> fetchIncomingOrders() async {
    final data = await _apiClient.get('/orders') as List<dynamic>;
    return data.cast<Map<String, dynamic>>().map(Order.fromJson).toList();
  }

  Future<void> updateOrderStatus(int orderId, String orderStatus) async {
    await _apiClient.put(
      '/orders/$orderId/status',
      body: {'order_status': orderStatus},
    );
  }

  Future<FarmerPaymentAccount> configurePaymentAccount({
    required String businessName,
    required String settlementBank,
    required String accountNumber,
  }) async {
    final data = await _apiClient.post(
      '/farmers/me/payment-account',
      body: {
        'business_name': businessName.trim(),
        'settlement_bank': settlementBank.trim(),
        'account_number': accountNumber.trim(),
      },
    ) as Map<String, dynamic>;
    return FarmerPaymentAccount.fromJson(data);
  }

  Future<List<FarmerSettlement>> fetchSettlements(int farmerId) async {
    final data = await _apiClient.get('/farmers/$farmerId/settlements')
        as List<dynamic>;
    return data
        .cast<Map<String, dynamic>>()
        .map(FarmerSettlement.fromJson)
        .toList();
  }

  Future<List<LiveStream>> fetchMyLiveStreams() async {
    final data =
        await _apiClient.get('/farmers/me/live/streams') as List<dynamic>;
    return data
        .cast<Map<String, dynamic>>()
        .map(LiveStream.fromJson)
        .toList();
  }
}
