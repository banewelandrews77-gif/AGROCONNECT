import 'package:material_ui/material_ui.dart';
import '../../../data/repositories/marketplace_repository.dart';
import '../../core/app_theme.dart';
import '../auth/auth_view_model.dart';
import 'cart_view_model.dart';
import 'checkout_sheet.dart';

class CartView extends StatelessWidget {
  const CartView({
    super.key,
    required this.cartViewModel,
    required this.authViewModel,
    required this.marketplaceRepository,
    required this.onRequestSignIn,
    required this.onCheckoutCompleted,
  });

  final CartViewModel cartViewModel;
  final AuthViewModel authViewModel;
  final MarketplaceRepository marketplaceRepository;
  final VoidCallback onRequestSignIn;
  final VoidCallback onCheckoutCompleted;

  void _openCheckout(BuildContext context, double totalGhs) {
    final user = authViewModel.user;
    showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (_) => CheckoutSheet(
        repository: marketplaceRepository,
        totalGhs: totalGhs,
        defaultPhone: user?.phoneNumber ?? '',
        defaultCity: 'Takoradi',
        onPaymentVerified: () {
          cartViewModel.loadCart(
            authenticated: true,
            canPurchase: user?.canPurchase ?? true,
          );
          onCheckoutCompleted();
        },
      ),
    ).then((paid) {
      if (paid == true && context.mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Payment verified! Delivery dispatch scheduled.'),
            behavior: SnackBarBehavior.floating,
            backgroundColor: AppColors.emerald700,
          ),
        );
      }
    });
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([cartViewModel, authViewModel]),
      builder: (context, _) {
        final currentUser = authViewModel.user;
        if (currentUser == null) {
          return Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 68,
                    height: 68,
                    decoration: BoxDecoration(
                      color: AppColors.emerald50,
                      borderRadius: BorderRadius.circular(22),
                    ),
                    child: const Icon(
                      Icons.shopping_bag_outlined,
                      size: 36,
                      color: AppColors.emerald600,
                    ),
                  ),
                  const SizedBox(height: 14),
                  const Text(
                    'Sign in to view your cart',
                    style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'Save farm produce across devices and checkout safely via Paystack.',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 13, color: AppColors.slate500),
                  ),
                  const SizedBox(height: 16),
                  FilledButton(
                    onPressed: onRequestSignIn,
                    style: FilledButton.styleFrom(
                      backgroundColor: AppColors.emerald600,
                    ),
                    child: const Text('Sign In'),
                  ),
                ],
              ),
            ),
          );
        }

        if (!currentUser.canPurchase) {
          return Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 68,
                    height: 68,
                    decoration: BoxDecoration(
                      color: AppColors.amber500.withValues(alpha: 0.12),
                      borderRadius: BorderRadius.circular(22),
                    ),
                    child: const Icon(
                      Icons.lock_outline_rounded,
                      size: 36,
                      color: AppColors.amber500,
                    ),
                  ),
                  const SizedBox(height: 14),
                  const Text(
                    'Purchasing Restricted',
                    style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Signed in as ${currentUser.displayRole}. Only Buyer and Admin accounts are permitted to purchase products.',
                    textAlign: TextAlign.center,
                    style: const TextStyle(fontSize: 13, color: AppColors.slate500),
                  ),
                ],
              ),
            ),
          );
        }

        final summary = cartViewModel.summary;
        if (summary.items.isEmpty) {
          return Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Column(
                mainAxisSize: MainAxisSize.min,
                children: [
                  Container(
                    width: 68,
                    height: 68,
                    decoration: BoxDecoration(
                      color: AppColors.slate100,
                      borderRadius: BorderRadius.circular(22),
                    ),
                    child: const Icon(
                      Icons.shopping_cart_outlined,
                      size: 34,
                      color: AppColors.slate400,
                    ),
                  ),
                  const SizedBox(height: 14),
                  const Text(
                    'Your cart is empty',
                    style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
                  ),
                  const SizedBox(height: 6),
                  const Text(
                    'Browse the Market tab or ask AgroBot to recommend fresh produce.',
                    textAlign: TextAlign.center,
                    style: TextStyle(fontSize: 13, color: AppColors.slate500),
                  ),
                ],
              ),
            ),
          );
        }

        return Column(
          children: [
            Expanded(
              child: ListView.separated(
                padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
                itemCount: summary.items.length,
                separatorBuilder: (_, __) => const SizedBox(height: 10),
                itemBuilder: (context, index) {
                  final item = summary.items[index];
                  return Card(
                    child: Padding(
                      padding: const EdgeInsets.all(12),
                      child: Row(
                        children: [
                          Expanded(
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                                Text(
                                  item.productName,
                                  style: const TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                                Text(
                                  '${item.farmerName ?? 'Verified Farm'} • GH₵ ${item.unitPriceGhs.toStringAsFixed(2)}/${item.unit}',
                                  style: const TextStyle(
                                    fontSize: 12,
                                    color: AppColors.slate500,
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  'GH₵ ${item.subtotalGhs.toStringAsFixed(2)}',
                                  style: const TextStyle(
                                    fontSize: 14,
                                    fontWeight: FontWeight.w900,
                                    color: AppColors.emerald700,
                                  ),
                                ),
                              ],
                            ),
                          ),
                          Row(
                            children: [
                              IconButton(
                                onPressed: () => cartViewModel.updateQuantity(
                                  item.id,
                                  item.quantity - 1,
                                ),
                                icon: const Icon(Icons.remove_circle_outline),
                              ),
                              Text(
                                item.quantity.toStringAsFixed(0),
                                style: const TextStyle(
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              IconButton(
                                onPressed: () => cartViewModel.updateQuantity(
                                  item.id,
                                  item.quantity + 1,
                                ),
                                icon: const Icon(Icons.add_circle_outline),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  );
                },
              ),
            ),
            Container(
              padding: const EdgeInsets.fromLTRB(16, 12, 16, 84),
              decoration: const BoxDecoration(
                color: Colors.white,
                border: Border(top: BorderSide(color: AppColors.slate200)),
              ),
              child: Row(
                mainAxisAlignment: MainAxisAlignment.spaceBetween,
                children: [
                  Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'TOTAL',
                        style: TextStyle(
                          fontSize: 10.5,
                          fontWeight: FontWeight.w800,
                          color: AppColors.slate400,
                        ),
                      ),
                      Text(
                        'GH₵ ${summary.totalGhs.toStringAsFixed(2)}',
                        style: const TextStyle(
                          fontSize: 20,
                          fontWeight: FontWeight.w900,
                          color: AppColors.emerald700,
                        ),
                      ),
                    ],
                  ),
                  FilledButton.icon(
                    onPressed: () => _openCheckout(context, summary.totalGhs),
                    style: FilledButton.styleFrom(
                      backgroundColor: AppColors.emerald600,
                      padding: const EdgeInsets.symmetric(
                        horizontal: 20,
                        vertical: 14,
                      ),
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                    ),
                    icon: const Icon(Icons.lock_outline_rounded, size: 17),
                    label: const Text(
                      'Checkout',
                      style: TextStyle(fontWeight: FontWeight.w800),
                    ),
                  ),
                ],
              ),
            ),
          ],
        );
      },
    );
  }
}
