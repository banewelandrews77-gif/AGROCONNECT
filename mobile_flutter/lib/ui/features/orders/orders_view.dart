import 'package:material_ui/material_ui.dart';
import '../../../data/models/order.dart';
import '../../../data/repositories/marketplace_repository.dart';
import '../../core/app_theme.dart';
import '../auth/auth_view_model.dart';

class OrdersView extends StatefulWidget {
  const OrdersView({
    super.key,
    required this.repository,
    required this.authViewModel,
    required this.onRequestSignIn,
    required this.onOpenLiveTracking,
  });

  final MarketplaceRepository repository;
  final AuthViewModel authViewModel;
  final VoidCallback onRequestSignIn;
  final VoidCallback onOpenLiveTracking;

  @override
  State<OrdersView> createState() => _OrdersViewState();
}

class _OrdersViewState extends State<OrdersView> {
  Future<List<Order>>? _ordersFuture;

  @override
  void initState() {
    super.initState();
    _refresh();
    widget.authViewModel.addListener(_refresh);
  }

  @override
  void dispose() {
    widget.authViewModel.removeListener(_refresh);
    super.dispose();
  }

  void _refresh() {
    if (widget.authViewModel.user != null) {
      setState(() {
        _ordersFuture = widget.repository.fetchOrders();
      });
    } else {
      setState(() {
        _ordersFuture = null;
      });
    }
  }

  int _stepIndexForStatus(String status) {
    switch (status) {
      case 'PENDING':
        return 0;
      case 'CONFIRMED':
      case 'PROCESSING':
        return 1;
      case 'READY_FOR_DELIVERY':
        return 2;
      case 'OUT_FOR_DELIVERY':
        return 3;
      case 'DELIVERED':
        return 4;
      default:
        return 0;
    }
  }

  void _openReviewSheet(Order order, OrderItem item) {
    int rating = 5;
    final commentCtrl = TextEditingController();
    bool submitting = false;

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (ctx) => StatefulBuilder(
        builder: (ctx, setSheetState) => Padding(
          padding: EdgeInsets.fromLTRB(
            20,
            16,
            20,
            20 + MediaQuery.viewInsetsOf(ctx).bottom,
          ),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Text(
                'Review ${item.productName}',
                style: const TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w900,
                ),
              ),
              const SizedBox(height: 10),
              Row(
                children: List.generate(5, (idx) {
                  final starVal = idx + 1;
                  return IconButton(
                    onPressed: () => setSheetState(() => rating = starVal),
                    icon: Icon(
                      starVal <= rating
                          ? Icons.star_rounded
                          : Icons.star_outline_rounded,
                      color: AppColors.amber500,
                      size: 30,
                    ),
                  );
                }),
              ),
              TextField(
                controller: commentCtrl,
                maxLines: 3,
                decoration: const InputDecoration(
                  labelText: 'How fresh was the harvest?',
                ),
              ),
              const SizedBox(height: 14),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: submitting
                      ? null
                      : () async {
                          if (commentCtrl.text.trim().isEmpty) return;
                          setSheetState(() => submitting = true);
                          try {
                            await widget.repository.createReview(
                              productId: item.productId,
                              orderId: order.id,
                              rating: rating,
                              comment: commentCtrl.text,
                            );
                            if (ctx.mounted) Navigator.of(ctx).pop();
                            if (mounted) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                const SnackBar(
                                  content: Text('Verified review published!'),
                                  backgroundColor: AppColors.emerald700,
                                ),
                              );
                            }
                          } catch (e) {
                            if (mounted) {
                              ScaffoldMessenger.of(context).showSnackBar(
                                SnackBar(content: Text(e.toString())),
                              );
                            }
                          } finally {
                            if (ctx.mounted) {
                              setSheetState(() => submitting = false);
                            }
                          }
                        },
                  style: FilledButton.styleFrom(
                    backgroundColor: AppColors.emerald600,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                  ),
                  child: Text(submitting ? 'Submitting...' : 'Submit Review'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (widget.authViewModel.user == null) {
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
                  Icons.receipt_long_outlined,
                  size: 36,
                  color: AppColors.emerald600,
                ),
              ),
              const SizedBox(height: 14),
              const Text(
                'Sign in to track your orders',
                style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 6),
              const Text(
                'View Paystack payment receipts, review produce, and track live deliveries.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 13, color: AppColors.slate500),
              ),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: widget.onRequestSignIn,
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

    return FutureBuilder<List<Order>>(
      future: _ordersFuture,
      builder: (context, snapshot) {
        if (snapshot.connectionState == ConnectionState.waiting) {
          return const Center(
            child: CircularProgressIndicator(color: AppColors.emerald600),
          );
        }
        if (snapshot.hasError) {
          return Center(
            child: Padding(
              padding: const EdgeInsets.all(24),
              child: Text('Could not load orders: ${snapshot.error}'),
            ),
          );
        }
        final orders = snapshot.data ?? [];
        if (orders.isEmpty) {
          return const Center(
            child: Text(
              'No orders placed yet.',
              style: TextStyle(fontSize: 14, color: AppColors.slate500),
            ),
          );
        }

        return RefreshIndicator(
          onRefresh: () async => _refresh(),
          child: ListView.separated(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 100),
            itemCount: orders.length,
            separatorBuilder: (_, __) => const SizedBox(height: 12),
            itemBuilder: (context, index) {
              final o = orders[index];
              final step = _stepIndexForStatus(o.orderStatus);
              const labels = ['Placed', 'Paid', 'Packed', 'Transit', 'Done'];

              return Card(
                child: Padding(
                  padding: const EdgeInsets.all(14),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        mainAxisAlignment: MainAxisAlignment.spaceBetween,
                        children: [
                          Text(
                            '#${o.orderNumber}',
                            style: const TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w900,
                              color: AppColors.slate900,
                            ),
                          ),
                          Text(
                            'GH₵ ${o.totalAmountGhs.toStringAsFixed(2)}',
                            style: const TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w900,
                              color: AppColors.emerald700,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '${o.deliveryCity} • Payment: ${o.paymentStatus}',
                        style: const TextStyle(
                          fontSize: 12,
                          color: AppColors.slate500,
                        ),
                      ),
                      if (o.items.isNotEmpty) ...[
                        const SizedBox(height: 10),
                        ...o.items.map(
                          (item) => Padding(
                            padding: const EdgeInsets.only(bottom: 6),
                            child: Row(
                              children: [
                                Expanded(
                                  child: Text(
                                    '${item.quantity.toStringAsFixed(0)}x ${item.productName} (GH₵ ${item.subtotalGhs.toStringAsFixed(2)})',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w600,
                                      color: AppColors.slate700,
                                    ),
                                  ),
                                ),
                                TextButton.icon(
                                  onPressed: () => _openReviewSheet(o, item),
                                  style: TextButton.styleFrom(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 8,
                                    ),
                                    minimumSize: Size.zero,
                                    tapTargetSize:
                                        MaterialTapTargetSize.shrinkWrap,
                                  ),
                                  icon: const Icon(
                                    Icons.star_rounded,
                                    size: 14,
                                    color: AppColors.amber500,
                                  ),
                                  label: const Text(
                                    'Review',
                                    style: TextStyle(fontSize: 11),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                      const SizedBox(height: 10),
                      Row(
                        children: List.generate(labels.length, (i) {
                          final active = i <= step;
                          return Expanded(
                            child: Column(
                              children: [
                                Container(
                                  height: 4,
                                  margin:
                                      const EdgeInsets.symmetric(horizontal: 2),
                                  decoration: BoxDecoration(
                                    color: active
                                        ? AppColors.emerald600
                                        : AppColors.slate200,
                                    borderRadius: BorderRadius.circular(999),
                                  ),
                                ),
                                const SizedBox(height: 4),
                                Text(
                                  labels[i],
                                  style: TextStyle(
                                    fontSize: 9.5,
                                    fontWeight: active
                                        ? FontWeight.w800
                                        : FontWeight.w500,
                                    color: active
                                        ? AppColors.emerald700
                                        : AppColors.slate400,
                                  ),
                                ),
                              ],
                            ),
                          );
                        }),
                      ),
                      const SizedBox(height: 10),
                      Align(
                        alignment: Alignment.centerRight,
                        child: FilledButton.tonalIcon(
                          onPressed: widget.onOpenLiveTracking,
                          icon: const Icon(Icons.my_location_rounded, size: 15),
                          label: const Text(
                            'Track Live GPS',
                            style: TextStyle(fontSize: 12),
                          ),
                        ),
                      ),
                    ],
                  ),
                ),
              );
            },
          ),
        );
      },
    );
  }
}
