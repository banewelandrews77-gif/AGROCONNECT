import 'package:material_ui/material_ui.dart';
import '../../../data/models/order.dart';
import '../../../data/repositories/marketplace_repository.dart';
import '../../core/app_theme.dart';
import '../../core/ghana_regions.dart';

class TransporterHubView extends StatefulWidget {
  const TransporterHubView({
    super.key,
    required this.repository,
    this.initialDeliveryId,
  });

  final MarketplaceRepository repository;
  final int? initialDeliveryId;

  @override
  State<TransporterHubView> createState() => _TransporterHubViewState();
}

class _TransporterHubViewState extends State<TransporterHubView> {
  List<DeliveryRecord> _deliveries = [];
  DeliveryRecord? _selected;
  bool _isLoading = true;
  bool _isUpdating = false;
  bool _isSimulating = false;
  String _statusFilter = 'ALL'; // ALL, ACTIVE, DELIVERED, DECLINED

  @override
  void initState() {
    super.initState();
    _loadDeliveries();
  }

  @override
  void didUpdateWidget(covariant TransporterHubView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.initialDeliveryId != null &&
        widget.initialDeliveryId != oldWidget.initialDeliveryId) {
      final match = _deliveries.cast<DeliveryRecord?>().firstWhere(
            (d) => d?.id == widget.initialDeliveryId,
            orElse: () => null,
          );
      if (match != null) {
        setState(() => _selected = match);
      } else {
        _loadDeliveries();
      }
    }
  }

  Future<void> _loadDeliveries() async {
    setState(() => _isLoading = true);
    try {
      final list = await widget.repository.fetchDeliveries();
      if (!mounted) return;
      setState(() {
        _deliveries = list;
        if (widget.initialDeliveryId != null) {
          _selected = list.cast<DeliveryRecord?>().firstWhere(
                (d) => d?.id == widget.initialDeliveryId,
                orElse: () => _selected ?? (list.isNotEmpty ? list.first : null),
              );
        } else if (_selected != null) {
          _selected = list.cast<DeliveryRecord?>().firstWhere(
                (d) => d?.id == _selected!.id,
                orElse: () => list.isNotEmpty ? list.first : null,
              );
        } else if (list.isNotEmpty) {
          _selected = list.first;
        }
      });
    } catch (_) {
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _respondToOffer(
    DeliveryRecord delivery,
    String decision,
  ) async {
    setState(() => _isUpdating = true);
    try {
      final updated = await widget.repository.respondToDelivery(
        deliveryId: delivery.id,
        decision: decision,
        reason: decision == 'DECLINE' ? 'Declined from Transporter Mobile Hub' : null,
      );
      if (!mounted) return;
      setState(() => _selected = updated);
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            decision == 'ACCEPT'
                ? 'Delivery offer accepted! Buyer has been notified.'
                : 'Delivery offer declined.',
          ),
          backgroundColor: decision == 'ACCEPT'
              ? AppColors.emerald700
              : AppColors.slate900,
        ),
      );
      _loadDeliveries();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString())),
        );
      }
    } finally {
      if (mounted) setState(() => _isUpdating = false);
    }
  }

  Future<void> _advanceStatus(DeliveryRecord delivery, String nextStatus) async {
    if (nextStatus == 'ACCEPTED') {
      await _respondToOffer(delivery, 'ACCEPT');
      return;
    }
    setState(() => _isUpdating = true);
    try {
      final updated = await widget.repository.updateDeliveryStatus(
        deliveryId: delivery.id,
        status: nextStatus,
      );
      if (mounted) {
        setState(() => _selected = updated);
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Dispatch stage updated to $nextStatus'),
            backgroundColor: AppColors.emerald700,
          ),
        );
      }
      _loadDeliveries();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString())),
        );
      }
    } finally {
      if (mounted) setState(() => _isUpdating = false);
    }
  }

  void _openGpsCheckpointPicker(DeliveryRecord delivery) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (_) => FractionallySizedBox(
        heightFactor: 0.7,
        child: Padding(
          padding: const EdgeInsets.all(16),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Push Ghana GPS Checkpoint',
                style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900),
              ),
              const SizedBox(height: 4),
              const Text(
                'Tap your current Ghana highway region hub to update live telemetry.',
                style: TextStyle(fontSize: 12, color: AppColors.slate500),
              ),
              const SizedBox(height: 12),
              Expanded(
                child: ListView.builder(
                  itemCount: kGhanaRegions.length,
                  itemBuilder: (_, idx) {
                    final r = kGhanaRegions[idx];
                    return ListTile(
                      leading: const Icon(
                        Icons.my_location_rounded,
                        color: AppColors.blue600,
                      ),
                      title: Text(
                        '${r.capital} (${r.name})',
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                      subtitle: Text(
                        'GPS: ${r.lat.toStringAsFixed(4)}, ${r.lng.toStringAsFixed(4)}',
                      ),
                      onTap: () async {
                        Navigator.of(context).pop();
                        final updated =
                            await widget.repository.updateDeliveryStatus(
                          deliveryId: delivery.id,
                          status: delivery.status == 'ASSIGNED'
                              ? 'IN_TRANSIT'
                              : delivery.status,
                          currentLat: r.lat,
                          currentLng: r.lng,
                          locationName: '${r.capital} Highway Hub (${r.name})',
                          notes: 'GPS fix pushed from Transporter Mobile App',
                        );
                        if (mounted) {
                          setState(() => _selected = updated);
                          _loadDeliveries();
                        }
                      },
                    );
                  },
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  Future<void> _simulateRoute(DeliveryRecord delivery) async {
    if (_isSimulating) return;
    setState(() => _isSimulating = true);
    const waypoints = [
      (4.8872, -1.7745, 'ACCEPTED', 'Farm Gate Loading (Mpohor)'),
      (4.8910, -1.7680, 'PICKED_UP', 'Agona Nkwanta Checkpoint'),
      (4.8985, -1.7630, 'IN_TRANSIT', 'Takoradi Highway Corridor'),
      (4.9125, -1.7725, 'DELIVERED', 'Buyer Doorstep / Depot'),
    ];
    for (final wp in waypoints) {
      if (!mounted) break;
      try {
        final updated = await widget.repository.updateDeliveryStatus(
          deliveryId: delivery.id,
          status: wp.$3,
          currentLat: wp.$1,
          currentLng: wp.$2,
          locationName: wp.$4,
          notes: 'Live route waypoint: ${wp.$4}',
        );
        if (mounted) setState(() => _selected = updated);
      } catch (_) {}
      await Future<void>.delayed(const Duration(milliseconds: 900));
    }
    if (mounted) {
      setState(() => _isSimulating = false);
      _loadDeliveries();
    }
  }

  (String, String)? _nextStep(String status) {
    switch (status) {
      case 'ASSIGNED':
        return ('Accept Delivery Job', 'ACCEPTED');
      case 'ACCEPTED':
        return ('Confirm Picked Up', 'PICKED_UP');
      case 'PICKED_UP':
        return ('Start In-Transit', 'IN_TRANSIT');
      case 'IN_TRANSIT':
        return ('Confirm Delivered', 'DELIVERED');
      default:
        return null;
    }
  }

  @override
  Widget build(BuildContext context) {
    final filtered = _deliveries.where((d) {
      if (_statusFilter == 'ACTIVE') {
        return d.status != 'DELIVERED' && d.status != 'DECLINED';
      }
      if (_statusFilter == 'DELIVERED') return d.status == 'DELIVERED';
      if (_statusFilter == 'DECLINED') {
        return d.status == 'DECLINED' || d.myResponse == 'DECLINED';
      }
      return true;
    }).toList();

    return RefreshIndicator(
      onRefresh: _loadDeliveries,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 100),
        children: [
          // Header Card
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [AppColors.slate900, Color(0xFF1E3A8A)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(24),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    Icon(Icons.local_shipping_rounded, color: Colors.white),
                    SizedBox(width: 8),
                    Expanded(
                      child: Text(
                        'Transporter GPS Dispatch',
                        maxLines: 1,
                        overflow: TextOverflow.ellipsis,
                        style: TextStyle(
                          fontSize: 17,
                          fontWeight: FontWeight.w900,
                          color: Colors.white,
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  '${_deliveries.length} dispatch job(s) • 16 Ghana region telemetry',
                  style: const TextStyle(fontSize: 12, color: Colors.white70),
                ),
              ],
            ),
          ),

          const SizedBox(height: 12),

          // Filter Chips
          Wrap(
            spacing: 8,
            runSpacing: 6,
            children: [
              for (final f in ['ALL', 'ACTIVE', 'DELIVERED', 'DECLINED'])
                ChoiceChip(
                  label: Text(f),
                  selected: _statusFilter == f,
                  onSelected: (_) => setState(() => _statusFilter = f),
                ),
            ],
          ),

          if (_selected != null) ...[
            const SizedBox(height: 10),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        Expanded(
                          child: Text(
                            'Dispatch #${_selected!.id} (${_selected!.orderNumber ?? 'Order #${_selected!.orderId}'})',
                            maxLines: 1,
                            overflow: TextOverflow.ellipsis,
                            style: const TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                        ),
                        const SizedBox(width: 8),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 8,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.emerald50,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            _selected!.status.replaceAll('_', ' '),
                            style: const TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w800,
                              color: AppColors.emerald700,
                            ),
                          ),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    Text(
                      'Pickup: ${_selected!.pickupLocation}\nDrop-off: ${_selected!.deliveryLocation}',
                      style: const TextStyle(
                        fontSize: 12.5,
                        height: 1.4,
                        color: AppColors.slate700,
                      ),
                    ),
                    if (_selected!.farmerContacts.isNotEmpty ||
                        _selected!.farmerName != null ||
                        _selected!.farmerPhone != null ||
                        _selected!.buyerName != null ||
                        _selected!.buyerPhone != null) ...[
                      const SizedBox(height: 10),
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: AppColors.emerald50,
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(color: AppColors.emerald100),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Row(
                              children: [
                                Icon(
                                  Icons.storefront_rounded,
                                  size: 14,
                                  color: AppColors.emerald700,
                                ),
                                SizedBox(width: 6),
                                Text(
                                  'FARMER CONTACT (PICKUP)',
                                  style: TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.emerald900,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            if (_selected!.farmerContacts.isNotEmpty)
                              ..._selected!.farmerContacts.map(
                                (fc) => Padding(
                                  padding: const EdgeInsets.only(bottom: 3),
                                  child: Text(
                                    '${fc.farmName}${fc.farmerName != null && fc.farmerName != fc.farmName ? ' (${fc.farmerName})' : ''}'
                                    '${fc.phone != null ? ' • ${fc.phone}' : ''}'
                                    '${fc.location != null ? ' • ${fc.location}' : ''}',
                                    style: const TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w700,
                                      color: AppColors.slate900,
                                    ),
                                  ),
                                ),
                              )
                            else
                              Text(
                                '${_selected!.farmerName ?? 'Farm Seller'}'
                                '${_selected!.farmerPhone != null ? ' • ${_selected!.farmerPhone}' : ''}',
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.slate900,
                                ),
                              ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 8),
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: AppColors.blue600.withValues(alpha: 0.08),
                          borderRadius: BorderRadius.circular(12),
                          border: Border.all(
                            color: AppColors.blue600.withValues(alpha: 0.2),
                          ),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            const Row(
                              children: [
                                Icon(
                                  Icons.person_pin_circle_rounded,
                                  size: 14,
                                  color: AppColors.blue600,
                                ),
                                SizedBox(width: 6),
                                Text(
                                  'BUYER CONTACT (DROP-OFF)',
                                  style: TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.blue600,
                                  ),
                                ),
                              ],
                            ),
                            const SizedBox(height: 4),
                            Text(
                              '${_selected!.buyerName ?? 'Buyer'}'
                              '${_selected!.buyerPhone != null ? ' • ${_selected!.buyerPhone}' : ''}'
                              '${_selected!.buyerEmail != null ? '\n${_selected!.buyerEmail}' : ''}',
                              style: const TextStyle(
                                fontSize: 12,
                                fontWeight: FontWeight.w700,
                                color: AppColors.slate900,
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                    if (_selected!.currentLat != null &&
                        _selected!.currentLng != null) ...[
                      const SizedBox(height: 8),
                      Container(
                        padding: const EdgeInsets.all(10),
                        decoration: BoxDecoration(
                          color: AppColors.slate50,
                          borderRadius: BorderRadius.circular(12),
                        ),
                        child: Row(
                          children: [
                            const Icon(
                              Icons.gps_fixed_rounded,
                              size: 16,
                              color: AppColors.blue600,
                            ),
                            const SizedBox(width: 8),
                            Expanded(
                              child: Text(
                                'Live GPS: ${_selected!.currentLat!.toStringAsFixed(4)}, ${_selected!.currentLng!.toStringAsFixed(4)}',
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ],
                    const SizedBox(height: 12),
                    if (_selected!.status == 'ASSIGNED') ...[
                      Container(
                        width: double.infinity,
                        padding: const EdgeInsets.all(12),
                        decoration: BoxDecoration(
                          color: AppColors.amber500.withValues(alpha: 0.12),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(
                            color: AppColors.amber500.withValues(alpha: 0.35),
                          ),
                        ),
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              _selected!.myResponse == 'DECLINED'
                                  ? 'You declined this offer (still open to other drivers)'
                                  : 'Buyer Paid — Will you accept to deliver these items?',
                              style: const TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w800,
                                color: AppColors.slate900,
                              ),
                            ),
                            const SizedBox(height: 8),
                            Wrap(
                              spacing: 8,
                              runSpacing: 8,
                              children: [
                                FilledButton.icon(
                                  onPressed: _isUpdating
                                      ? null
                                      : () => _respondToOffer(
                                          _selected!,
                                          'ACCEPT',
                                        ),
                                  style: FilledButton.styleFrom(
                                    backgroundColor: AppColors.emerald600,
                                  ),
                                  icon: const Icon(
                                    Icons.check_rounded,
                                    size: 16,
                                  ),
                                  label: const Text('Accept Delivery'),
                                ),
                                if (_selected!.myResponse != 'DECLINED')
                                  OutlinedButton.icon(
                                    onPressed: _isUpdating
                                        ? null
                                        : () => _respondToOffer(
                                            _selected!,
                                            'DECLINE',
                                          ),
                                    style: OutlinedButton.styleFrom(
                                      foregroundColor: AppColors.rose600,
                                      side: const BorderSide(
                                        color: AppColors.rose600,
                                      ),
                                    ),
                                    icon: const Icon(
                                      Icons.close_rounded,
                                      size: 16,
                                    ),
                                    label: const Text('Decline'),
                                  ),
                              ],
                            ),
                          ],
                        ),
                      ),
                      const SizedBox(height: 10),
                    ],
                    Wrap(
                      spacing: 8,
                      runSpacing: 8,
                      children: [
                        if (_selected!.status != 'ASSIGNED')
                          if (_nextStep(_selected!.status) case final next?)
                            FilledButton(
                              onPressed: _isUpdating
                                  ? null
                                  : () => _advanceStatus(_selected!, next.$2),
                              style: FilledButton.styleFrom(
                                backgroundColor: AppColors.emerald600,
                              ),
                              child: Text(next.$1),
                            ),
                        FilledButton.tonalIcon(
                          onPressed: () => _openGpsCheckpointPicker(_selected!),
                          icon: const Icon(Icons.my_location_rounded, size: 16),
                          label: const Text('Push GPS'),
                        ),
                        OutlinedButton.icon(
                          onPressed: _isSimulating
                              ? null
                              : () => _simulateRoute(_selected!),
                          icon: const Icon(Icons.play_arrow_rounded, size: 16),
                          label: Text(
                            _isSimulating ? 'Simulating...' : 'Simulate Drive',
                          ),
                        ),
                      ],
                    ),
                    if (_selected!.locationEvents.isNotEmpty) ...[
                      const SizedBox(height: 14),
                      const Text(
                        'GPS Breadcrumbs',
                        style: TextStyle(
                          fontSize: 12.5,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      const SizedBox(height: 6),
                      ..._selected!.locationEvents.reversed.take(4).map(
                            (ev) => Padding(
                              padding: const EdgeInsets.only(bottom: 4),
                              child: Text(
                                '• ${ev.locationName ?? ev.status} (${ev.latitude.toStringAsFixed(3)}, ${ev.longitude.toStringAsFixed(3)})',
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  color: AppColors.slate500,
                                ),
                              ),
                            ),
                          ),
                    ],
                  ],
                ),
              ),
            ),
          ],

          const SizedBox(height: 12),
          const Text(
            'All Dispatches',
            style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
          ),
          const SizedBox(height: 8),

          if (_isLoading)
            const Center(child: CircularProgressIndicator())
          else if (filtered.isEmpty)
            const Card(
              child: Padding(
                padding: EdgeInsets.all(20),
                child: Text(
                  'No delivery jobs match your filter.',
                  textAlign: TextAlign.center,
                  style: TextStyle(color: AppColors.slate500),
                ),
              ),
            )
          else
            ...filtered.map(
              (d) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  selected: _selected?.id == d.id,
                  leading: const Icon(
                    Icons.local_shipping_outlined,
                    color: AppColors.blue600,
                  ),
                  title: Text(
                    'Dispatch #${d.id} • ${d.orderNumber ?? 'Order #${d.orderId}'}',
                    style: const TextStyle(fontWeight: FontWeight.w800),
                  ),
                  subtitle: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Text('${d.pickupLocation} → ${d.deliveryLocation}'),
                      if (d.farmerPhone != null || d.buyerPhone != null)
                        Padding(
                          padding: const EdgeInsets.only(top: 3),
                          child: Text(
                            'Farmer: ${d.farmerName ?? 'Seller'} (${d.farmerPhone ?? 'N/A'}) • Buyer: ${d.buyerName ?? 'Buyer'} (${d.buyerPhone ?? 'N/A'})',
                            style: const TextStyle(
                              fontSize: 11,
                              color: AppColors.slate700,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ),
                    ],
                  ),
                  trailing: Text(
                    d.myResponse == 'DECLINED' && d.status == 'ASSIGNED'
                        ? 'DECLINED BY YOU'
                        : d.status,
                    style: TextStyle(
                      fontSize: 10.5,
                      fontWeight: FontWeight.w800,
                      color: (d.status == 'DECLINED' || d.myResponse == 'DECLINED')
                          ? AppColors.rose600
                          : AppColors.emerald700,
                    ),
                  ),
                  onTap: () => setState(() => _selected = d),
                ),
              ),
            ),
        ],
      ),
    );
  }
}
