import 'package:flutter/foundation.dart';
import '../../../data/models/cart_item.dart';
import '../../../data/repositories/cart_repository.dart';

class CartViewModel extends ChangeNotifier {
  CartViewModel({required CartRepository cartRepository})
      : _cartRepository = cartRepository;

  final CartRepository _cartRepository;

  CartSummary _summary = CartSummary.empty();
  CartSummary get summary => _summary;

  int get totalItems => _summary.items.fold<int>(
        0,
        (sum, item) => sum + item.quantity.round(),
      );

  bool _isLoading = false;
  bool get isLoading => _isLoading;

  bool _canPurchase = true;
  bool get canPurchase => _canPurchase;

  Future<void> loadCart({
    bool authenticated = true,
    bool canPurchase = true,
  }) async {
    _canPurchase = canPurchase;
    if (!authenticated || !canPurchase) {
      _summary = CartSummary.empty();
      notifyListeners();
      return;
    }
    _isLoading = true;
    notifyListeners();
    try {
      _summary = await _cartRepository.fetchCart();
    } catch (_) {
      // Keep current state on transient failure
    } finally {
      _isLoading = false;
      notifyListeners();
    }
  }

  Future<void> addToCart(int productId, {double quantity = 1}) async {
    if (!_canPurchase) {
      throw StateError(
        'Only Buyer and Admin accounts are permitted to purchase products.',
      );
    }
    await _cartRepository.addItem(productId: productId, quantity: quantity);
    await loadCart(canPurchase: _canPurchase);
  }

  Future<void> updateQuantity(int cartItemId, double quantity) async {
    if (!_canPurchase) return;
    if (quantity <= 0) {
      await removeItem(cartItemId);
      return;
    }
    await _cartRepository.updateQuantity(
      cartItemId: cartItemId,
      quantity: quantity,
    );
    await loadCart(canPurchase: _canPurchase);
  }

  Future<void> removeItem(int cartItemId) async {
    if (!_canPurchase) return;
    await _cartRepository.removeItem(cartItemId);
    await loadCart(canPurchase: _canPurchase);
  }

  Future<void> clearCart() async {
    await _cartRepository.clearCart();
    _summary = CartSummary.empty();
    notifyListeners();
  }
}
