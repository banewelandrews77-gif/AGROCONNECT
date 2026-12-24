import 'package:material_ui/material_ui.dart';
import '../../../data/models/messaging_models.dart';
import '../../../data/repositories/marketplace_repository.dart';
import '../../../data/repositories/messaging_repository.dart';
import '../../core/app_theme.dart';

class NotificationsSheet extends StatefulWidget {
  const NotificationsSheet({
    super.key,
    required this.repository,
    required this.onNavigateLink,
    this.marketplaceRepository,
    this.canRespondDeliveries = false,
    this.onOpenDelivery,
  });

  final MessagingRepository repository;
  final ValueChanged<String> onNavigateLink;
  final MarketplaceRepository? marketplaceRepository;
  final bool canRespondDeliveries;
  final ValueChanged<int>? onOpenDelivery;

  @override
  State<NotificationsSheet> createState() => _NotificationsSheetState();
}

class _NotificationsSheetState extends State<NotificationsSheet> {
  List<NotificationItem> _items = [];
  bool _loading = true;
  int? _respondingDeliveryId;

  int? _extractDeliveryId(String? link) {
    if (link == null) return null;
    final m = RegExp(r'/deliveries\?delivery_id=(\d+)').firstMatch(link);
    return m != null ? int.tryParse(m.group(1)!) : null;
  }

  Future<void> _respondToOffer(
    NotificationItem n,
    int deliveryId,
    String decision,
  ) async {
    final marketRepo = widget.marketplaceRepository;
    if (marketRepo == null) return;
    setState(() => _respondingDeliveryId = deliveryId);
    try {
      await marketRepo.respondToDelivery(
        deliveryId: deliveryId,
        decision: decision,
        reason: decision == 'DECLINE' ? 'Declined via notification' : null,
      );
      if (!n.isRead) {
        await widget.repository.markNotificationRead(n.id).catchError((_) {});
      }
      if (!mounted) return;
      if (decision == 'ACCEPT') {
        if (Navigator.of(context).canPop()) {
          Navigator.of(context).pop();
        }
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Delivery accepted! Opening dispatch route.'),
            backgroundColor: AppColors.emerald700,
          ),
        );
        widget.onOpenDelivery?.call(deliveryId);
      } else {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Delivery offer declined.'),
            backgroundColor: AppColors.slate900,
          ),
        );
        await _load();
      }
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(e.toString()),
          backgroundColor: AppColors.rose600,
        ),
      );
    } finally {
      if (mounted) setState(() => _respondingDeliveryId = null);
    }
  }

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final list = await widget.repository.fetchNotifications();
      if (mounted) setState(() => _items = list);
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    return FractionallySizedBox(
      heightFactor: 0.72,
      child: Padding(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 16),
        child: Column(
          children: [
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                const Expanded(
                  child: Text(
                    'Notifications',
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900),
                  ),
                ),
                TextButton(
                  onPressed: () async {
                    await widget.repository
                        .markAllNotificationsRead()
                        .catchError((_) {});
                    _load();
                  },
                  child: const Text('Mark all read'),
                ),
              ],
            ),
            const Divider(height: 1),
            Expanded(
              child: _loading
                  ? const Center(child: CircularProgressIndicator())
                  : _items.isEmpty
                      ? const Center(
                          child: Text(
                            'No notifications yet.',
                            style: TextStyle(color: AppColors.slate500),
                          ),
                        )
                      : ListView.separated(
                          itemCount: _items.length,
                          separatorBuilder: (_, __) => const Divider(height: 1),
                          itemBuilder: (_, idx) {
                            final n = _items[idx];
                            final offerDeliveryId = _extractDeliveryId(n.link);
                            final showOfferActions =
                                widget.canRespondDeliveries &&
                                    widget.marketplaceRepository != null &&
                                    offerDeliveryId != null &&
                                    !n.isRead;
                            return InkWell(
                              onTap: () async {
                                if (!n.isRead) {
                                  await widget.repository
                                      .markNotificationRead(n.id)
                                      .catchError((_) {});
                                }
                                if (context.mounted) Navigator.of(context).pop();
                                if (n.link != null) {
                                  widget.onNavigateLink(n.link!);
                                }
                              },
                              child: Container(
                                color: n.isRead ? null : AppColors.emerald50,
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 12,
                                  vertical: 10,
                                ),
                                child: Column(
                                  crossAxisAlignment: CrossAxisAlignment.start,
                                  children: [
                                    Text(
                                      n.title,
                                      style: const TextStyle(
                                        fontSize: 13.5,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                    const SizedBox(height: 3),
                                    Text(
                                      n.message,
                                      style: const TextStyle(fontSize: 12),
                                    ),
                                    if (showOfferActions) ...[
                                      const SizedBox(height: 8),
                                      Wrap(
                                        spacing: 8,
                                        runSpacing: 6,
                                        children: [
                                          FilledButton.icon(
                                            onPressed:
                                                _respondingDeliveryId ==
                                                        offerDeliveryId
                                                    ? null
                                                    : () => _respondToOffer(
                                                        n,
                                                        offerDeliveryId,
                                                        'ACCEPT',
                                                      ),
                                            style: FilledButton.styleFrom(
                                              backgroundColor:
                                                  AppColors.emerald600,
                                              padding:
                                                  const EdgeInsets.symmetric(
                                                horizontal: 12,
                                                vertical: 8,
                                              ),
                                            ),
                                            icon: const Icon(
                                              Icons.check_rounded,
                                              size: 16,
                                            ),
                                            label: const Text(
                                              'Accept Delivery',
                                              style: TextStyle(fontSize: 12),
                                            ),
                                          ),
                                          OutlinedButton.icon(
                                            onPressed:
                                                _respondingDeliveryId ==
                                                        offerDeliveryId
                                                    ? null
                                                    : () => _respondToOffer(
                                                        n,
                                                        offerDeliveryId,
                                                        'DECLINE',
                                                      ),
                                            style: OutlinedButton.styleFrom(
                                              foregroundColor:
                                                  AppColors.rose600,
                                              side: const BorderSide(
                                                color: AppColors.rose600,
                                              ),
                                              padding:
                                                  const EdgeInsets.symmetric(
                                                horizontal: 12,
                                                vertical: 8,
                                              ),
                                            ),
                                            icon: const Icon(
                                              Icons.close_rounded,
                                              size: 16,
                                            ),
                                            label: const Text(
                                              'Decline',
                                              style: TextStyle(fontSize: 12),
                                            ),
                                          ),
                                        ],
                                      ),
                                    ],
                                  ],
                                ),
                              ),
                            );
                          },
                        ),
            ),
          ],
        ),
      ),
    );
  }
}
