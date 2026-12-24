import '../models/cart_item.dart';
import '../services/api_client.dart';

class CartRepository {
  CartRepository({required ApiClient apiClient}) : _apiClient = apiClient;

  final ApiClient _apiClient;

  Future<CartSummary> fetchCart() async {
    final data = await _apiClient.get('/cart') as Map<String, dynamic>;
    return CartSummary.fromJson(data);
  }

  Future<void> addItem({required int productId, double quantity = 1}) async {
    await _apiClient.post(
      '/cart/items',
      body: {'product_id': productId, 'quantity': quantity},
    );
  }

  Future<void> updateQuantity({
    required int cartItemId,
    required double quantity,
  }) async {
    await _apiClient.put(
      '/cart/items/$cartItemId',
      body: {'quantity': quantity},
    );
  }

  Future<void> removeItem(int cartItemId) async {
    await _apiClient.delete('/cart/items/$cartItemId');
  }

  Future<void> clearCart() async {
    await _apiClient.delete('/cart');
  }
}
