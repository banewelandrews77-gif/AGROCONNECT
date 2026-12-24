import 'package:material_ui/material_ui.dart';
import '../../../data/models/farmer_models.dart';
import '../../../data/models/order.dart';
import '../../../data/models/product.dart';
import '../../../data/repositories/farmer_repository.dart';
import '../../core/app_theme.dart';
import '../../core/ghana_regions.dart';

const List<String> _kProduceCategories = [
  'Tubers & Roots',
  'Vegetables',
  'Fruits',
  'Grains & Cereals',
  'Spices',
];

const List<String> _kProduceUnits = [
  'crate',
  'bunch',
  'bag',
  'kg',
  'basket',
  'piece',
];

class FarmerHubView extends StatefulWidget {
  const FarmerHubView({
    super.key,
    required this.repository,
    required this.onOpenGoLive,
  });

  final FarmerRepository repository;
  final VoidCallback onOpenGoLive;

  @override
  State<FarmerHubView> createState() => _FarmerHubViewState();
}

class _FarmerHubViewState extends State<FarmerHubView> {
  int _subTab = 0; // 0 = Produce, 1 = Orders, 2 = Payouts
  bool _isLoading = true;
  String? _error;

  FarmerProfile? _farmer;
  List<Product> _products = [];
  List<Order> _orders = [];
  List<FarmerSettlement> _settlements = [];

  @override
  void initState() {
    super.initState();
    _loadData();
  }

  Future<void> _loadData() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final profile = await widget.repository.fetchMyProfile();
      final results = await Future.wait([
        widget.repository.fetchMyProducts(profile.id),
        widget.repository.fetchIncomingOrders(),
        widget.repository.fetchSettlements(profile.id),
      ]);
      if (!mounted) return;
      setState(() {
        _farmer = profile;
        _products = results[0] as List<Product>;
        _orders = results[1] as List<Order>;
        _settlements = results[2] as List<FarmerSettlement>;
      });
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  void _openProductForm([Product? existing]) {
    showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (_) => _ProductFormSheet(
        repository: widget.repository,
        defaultLocation: _farmer?.location ?? 'Takoradi, Western',
        existing: existing,
      ),
    ).then((saved) {
      if (saved == true) _loadData();
    });
  }

  void _openPaymentAccountSheet() {
    showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (_) => _PaymentAccountSheet(
        repository: widget.repository,
        farmer: _farmer,
      ),
    ).then((saved) {
      if (saved == true) _loadData();
    });
  }

  Future<void> _deleteProduct(Product prod) async {
    final confirmed = await showDialog<bool>(
      context: context,
      builder: (ctx) => AlertDialog(
        title: const Text('Delete Listing?'),
        content: Text('Remove "${prod.name}" from your farm catalog?'),
        actions: [
          TextButton(
            onPressed: () => Navigator.of(ctx).pop(false),
            child: const Text('Cancel'),
          ),
          FilledButton(
            onPressed: () => Navigator.of(ctx).pop(true),
            style: FilledButton.styleFrom(backgroundColor: AppColors.rose600),
            child: const Text('Delete'),
          ),
        ],
      ),
    );
    if (confirmed != true) return;
    try {
      await widget.repository.deleteProduct(prod.id);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text('Removed ${prod.name}')),
        );
      }
      _loadData();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString())),
        );
      }
    }
  }

  Future<void> _advanceOrderStatus(int orderId, String nextStatus) async {
    try {
      await widget.repository.updateOrderStatus(orderId, nextStatus);
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(
            content: Text('Order updated to ${nextStatus.replaceAll('_', ' ')}'),
            backgroundColor: AppColors.emerald700,
          ),
        );
      }
      _loadData();
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString())),
        );
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Center(
        child: CircularProgressIndicator(color: AppColors.emerald600),
      );
    }

    if (_error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.error_outline, size: 42, color: AppColors.rose600),
              const SizedBox(height: 10),
              Text(_error!, textAlign: TextAlign.center),
              const SizedBox(height: 12),
              FilledButton(onPressed: _loadData, child: const Text('Retry')),
            ],
          ),
        ),
      );
    }

    final totalEarned = _settlements
        .where((s) => s.settlementStatus == 'SETTLED')
        .fold<double>(0, (sum, s) => sum + s.farmerShareGhs);

    return RefreshIndicator(
      onRefresh: _loadData,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 100),
        children: [
          // Farm Summary Hero Card
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [AppColors.emerald950, AppColors.emerald700],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(24),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Container(
                      width: 42,
                      height: 42,
                      decoration: BoxDecoration(
                        color: Colors.white.withValues(alpha: 0.16),
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: const Icon(
                        Icons.agriculture_rounded,
                        color: Colors.white,
                      ),
                    ),
                    const SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            _farmer?.farmName ?? 'My Farm',
                            style: const TextStyle(
                              fontSize: 17,
                              fontWeight: FontWeight.w900,
                              color: Colors.white,
                            ),
                          ),
                          Text(
                            _farmer?.location ?? 'Ghana',
                            style: const TextStyle(
                              fontSize: 12,
                              color: AppColors.emerald100,
                            ),
                          ),
                        ],
                      ),
                    ),
                    FilledButton.icon(
                      onPressed: widget.onOpenGoLive,
                      style: FilledButton.styleFrom(
                        backgroundColor: AppColors.rose600,
                        padding: const EdgeInsets.symmetric(horizontal: 10),
                      ),
                      icon: const Icon(Icons.sensors_rounded, size: 16),
                      label: const Text(
                        'Go Live',
                        style: TextStyle(fontSize: 11.5, fontWeight: FontWeight.w800),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 16),
                Row(
                  children: [
                    _FarmerKpiPill(
                      label: 'Listings',
                      value: '${_products.length}',
                    ),
                    const SizedBox(width: 8),
                    _FarmerKpiPill(
                      label: 'Orders',
                      value: '${_orders.length}',
                    ),
                    const SizedBox(width: 8),
                    _FarmerKpiPill(
                      label: 'Settled',
                      value: 'GH₵ ${totalEarned.toStringAsFixed(0)}',
                    ),
                  ],
                ),
              ],
            ),
          ),

          const SizedBox(height: 14),

          // Sub-Tab Selector
          SegmentedButton<int>(
            segments: const [
              ButtonSegment(value: 0, label: Text('Produce')),
              ButtonSegment(value: 1, label: Text('Orders')),
              ButtonSegment(value: 2, label: Text('Payouts')),
            ],
            selected: {_subTab},
            onSelectionChanged: (sel) => setState(() => _subTab = sel.first),
          ),

          const SizedBox(height: 14),

          if (_subTab == 0) ...[
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'My Farm Listings (${_products.length})',
                  style: const TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                FilledButton.icon(
                  onPressed: () => _openProductForm(),
                  style: FilledButton.styleFrom(
                    backgroundColor: AppColors.emerald600,
                  ),
                  icon: const Icon(Icons.add_rounded, size: 18),
                  label: const Text('Add Produce'),
                ),
              ],
            ),
            const SizedBox(height: 10),
            if (_products.isEmpty)
              const Card(
                child: Padding(
                  padding: EdgeInsets.all(24),
                  child: Text(
                    'No produce listed yet. Tap "Add Produce" to publish your first harvest.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: AppColors.slate500),
                  ),
                ),
              )
            else
              ..._products.map((prod) {
                final status = (prod.approvalStatus ?? 'PENDING').toUpperCase();
                final badgeColor = status == 'APPROVED'
                    ? AppColors.emerald600
                    : status == 'REJECTED'
                        ? AppColors.rose600
                        : AppColors.amber500;
                return Card(
                  margin: const EdgeInsets.only(bottom: 10),
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Row(
                      children: [
                        ClipRRect(
                          borderRadius: BorderRadius.circular(14),
                          child: Image.network(
                            prod.primaryImageUrl,
                            width: 62,
                            height: 62,
                            fit: BoxFit.cover,
                            errorBuilder: (_, __, ___) => Container(
                              width: 62,
                              height: 62,
                              color: AppColors.emerald50,
                              child: const Icon(Icons.eco_outlined),
                            ),
                          ),
                        ),
                        const SizedBox(width: 12),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Row(
                                children: [
                                  Expanded(
                                    child: Text(
                                      prod.name,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: const TextStyle(
                                        fontSize: 14,
                                        fontWeight: FontWeight.w800,
                                      ),
                                    ),
                                  ),
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 7,
                                      vertical: 2,
                                    ),
                                    decoration: BoxDecoration(
                                      color: badgeColor.withValues(alpha: 0.14),
                                      borderRadius: BorderRadius.circular(999),
                                    ),
                                    child: Text(
                                      status,
                                      style: TextStyle(
                                        fontSize: 9.5,
                                        fontWeight: FontWeight.w800,
                                        color: badgeColor,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              const SizedBox(height: 3),
                              Text(
                                'GH₵ ${prod.priceGhs.toStringAsFixed(2)}/${prod.unit} • Stock: ${prod.quantity.toStringAsFixed(0)}',
                                style: const TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                  color: AppColors.emerald700,
                                ),
                              ),
                              Text(
                                prod.location,
                                style: const TextStyle(
                                  fontSize: 11,
                                  color: AppColors.slate500,
                                ),
                              ),
                            ],
                          ),
                        ),
                        Column(
                          children: [
                            IconButton(
                              onPressed: () => _openProductForm(prod),
                              icon: const Icon(Icons.edit_outlined, size: 19),
                              tooltip: 'Edit',
                            ),
                            IconButton(
                              onPressed: () => _deleteProduct(prod),
                              icon: const Icon(
                                Icons.delete_outline_rounded,
                                size: 19,
                                color: AppColors.rose600,
                              ),
                              tooltip: 'Delete',
                            ),
                          ],
                        ),
                      ],
                    ),
                  ),
                );
              }),
          ] else if (_subTab == 1) ...[
            if (_orders.isEmpty)
              const Card(
                child: Padding(
                  padding: EdgeInsets.all(24),
                  child: Text(
                    'No incoming customer orders yet.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: AppColors.slate500),
                  ),
                ),
              )
            else
              ..._orders.map((order) {
                return Card(
                  margin: const EdgeInsets.only(bottom: 10),
                  child: Padding(
                    padding: const EdgeInsets.all(14),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            Text(
                              '#${order.orderNumber}',
                              style: const TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w900,
                              ),
                            ),
                            Text(
                              'GH₵ ${order.totalAmountGhs.toStringAsFixed(2)}',
                              style: const TextStyle(
                                fontSize: 14,
                                fontWeight: FontWeight.w900,
                                color: AppColors.emerald700,
                              ),
                            ),
                          ],
                        ),
                        const SizedBox(height: 4),
                        Text(
                          'Destination: ${order.deliveryCity} • Stage: ${order.orderStatus}',
                          style: const TextStyle(
                            fontSize: 12,
                            color: AppColors.slate500,
                          ),
                        ),
                        const SizedBox(height: 10),
                        Wrap(
                          spacing: 8,
                          children: [
                            if (order.orderStatus == 'CONFIRMED' ||
                                order.orderStatus == 'PENDING')
                              FilledButton.tonal(
                                onPressed: () =>
                                    _advanceOrderStatus(order.id, 'PROCESSING'),
                                child: const Text('Pack Produce'),
                              ),
                            if (order.orderStatus == 'PROCESSING' ||
                                order.orderStatus == 'CONFIRMED')
                              FilledButton(
                                onPressed: () => _advanceOrderStatus(
                                  order.id,
                                  'READY_FOR_DELIVERY',
                                ),
                                style: FilledButton.styleFrom(
                                  backgroundColor: AppColors.emerald600,
                                ),
                                child: const Text('Ready for Dispatch'),
                              ),
                          ],
                        ),
                      ],
                    ),
                  ),
                );
              }),
          ] else ...[
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    Row(
                      mainAxisAlignment: MainAxisAlignment.spaceBetween,
                      children: [
                        const Text(
                          'Paystack Settlement Account',
                          style: TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        TextButton(
                          onPressed: _openPaymentAccountSheet,
                          child: Text(
                            _farmer?.paymentAccount == null
                                ? 'Link Account'
                                : 'Update',
                          ),
                        ),
                      ],
                    ),
                    if (_farmer?.paymentAccount == null)
                      const Text(
                        'Configure your Ghanaian bank or Mobile Money subaccount to receive automatic 95% Paystack split payouts.',
                        style: TextStyle(fontSize: 12.5, color: AppColors.slate500),
                      )
                    else
                      Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            '${_farmer!.paymentAccount!.businessName} • ${_farmer!.paymentAccount!.settlementBank}',
                            style: const TextStyle(
                              fontSize: 13.5,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                          const SizedBox(height: 3),
                          Text(
                            'Acct: ${_farmer!.paymentAccount!.accountNumber} • Code: ${_farmer!.paymentAccount!.subaccountCode}',
                            style: const TextStyle(
                              fontSize: 12,
                              color: AppColors.emerald700,
                              fontWeight: FontWeight.w700,
                            ),
                          ),
                        ],
                      ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 12),
            const Text(
              'Recent Split Settlements',
              style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 8),
            if (_settlements.isEmpty)
              const Card(
                child: Padding(
                  padding: EdgeInsets.all(20),
                  child: Text(
                    'No Paystack split settlements recorded yet.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: AppColors.slate500),
                  ),
                ),
              )
            else
              ..._settlements.map(
                (s) => Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    title: Text(
                      'Order #${s.orderId} • GH₵ ${s.farmerShareGhs.toStringAsFixed(2)}',
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                    subtitle: Text(
                      'Ref: ${s.paymentReference} • Fee: GH₵ ${s.platformFeeGhs.toStringAsFixed(2)}',
                    ),
                    trailing: Text(
                      s.settlementStatus,
                      style: const TextStyle(
                        fontSize: 11,
                        fontWeight: FontWeight.w800,
                        color: AppColors.emerald700,
                      ),
                    ),
                  ),
                ),
              ),
          ],
        ],
      ),
    );
  }
}

class _FarmerKpiPill extends StatelessWidget {
  const _FarmerKpiPill({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 8),
        decoration: BoxDecoration(
          color: Colors.white.withValues(alpha: 0.14),
          borderRadius: BorderRadius.circular(14),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label,
              style: const TextStyle(fontSize: 10, color: AppColors.emerald100),
            ),
            Text(
              value,
              style: const TextStyle(
                fontSize: 14,
                fontWeight: FontWeight.w900,
                color: Colors.white,
              ),
            ),
          ],
        ),
      ),
    );
  }
}

class _ProductFormSheet extends StatefulWidget {
  const _ProductFormSheet({
    required this.repository,
    required this.defaultLocation,
    this.existing,
  });

  final FarmerRepository repository;
  final String defaultLocation;
  final Product? existing;

  @override
  State<_ProductFormSheet> createState() => _ProductFormSheetState();
}

class _ProductFormSheetState extends State<_ProductFormSheet> {
  late final TextEditingController _name;
  late final TextEditingController _desc;
  late final TextEditingController _price;
  late final TextEditingController _qty;
  late final TextEditingController _location;
  late final TextEditingController _image;

  late String _category;
  late String _unit;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    final e = widget.existing;
    _name = TextEditingController(text: e?.name ?? '');
    _desc = TextEditingController(text: e?.description ?? '');
    _price = TextEditingController(
      text: e != null ? e.priceGhs.toStringAsFixed(2) : '',
    );
    _qty = TextEditingController(
      text: e != null ? e.quantity.toStringAsFixed(0) : '',
    );
    _location = TextEditingController(
      text: e?.location ?? widget.defaultLocation,
    );
    _image = TextEditingController(text: e?.images ?? '');
    _category = (e != null && _kProduceCategories.contains(e.category))
        ? e.category
        : 'Vegetables';
    _unit = (e != null && _kProduceUnits.contains(e.unit)) ? e.unit : 'crate';
  }

  @override
  void dispose() {
    _name.dispose();
    _desc.dispose();
    _price.dispose();
    _qty.dispose();
    _location.dispose();
    _image.dispose();
    super.dispose();
  }

  Future<void> _submit() async {
    final parsedPrice = double.tryParse(_price.text.trim());
    final parsedQty = double.tryParse(_qty.text.trim());
    if (_name.text.trim().isEmpty ||
        parsedPrice == null ||
        parsedPrice <= 0 ||
        parsedQty == null ||
        parsedQty < 0) {
      setState(() => _error = 'Enter a valid produce name, price, and quantity.');
      return;
    }

    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      final pesewas = (parsedPrice * 100).round();
      if (widget.existing != null) {
        await widget.repository.updateProduct(
          widget.existing!.id,
          name: _name.text,
          category: _category,
          description: _desc.text.isEmpty ? 'Fresh Ghanaian farm produce.' : _desc.text,
          pricePesewas: pesewas,
          unit: _unit,
          quantity: parsedQty,
          location: _location.text,
          images: _image.text,
        );
      } else {
        await widget.repository.createProduct(
          name: _name.text,
          category: _category,
          description: _desc.text.isEmpty ? 'Fresh Ghanaian farm produce.' : _desc.text,
          pricePesewas: pesewas,
          unit: _unit,
          quantity: parsedQty,
          location: _location.text,
          images: _image.text,
        );
      }
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    final bottomSafe = MediaQuery.paddingOf(context).bottom;

    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(
        20,
        14,
        20,
        20 + (bottomInset > 0 ? bottomInset : bottomSafe),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Center(
            child: Container(
              width: 40,
              height: 4,
              decoration: BoxDecoration(
                color: AppColors.slate200,
                borderRadius: BorderRadius.circular(999),
              ),
            ),
          ),
          const SizedBox(height: 12),
          Text(
            widget.existing == null ? 'Add Harvest Listing' : 'Edit Listing',
            style: const TextStyle(fontSize: 18, fontWeight: FontWeight.w900),
          ),
          const SizedBox(height: 14),
          TextField(
            controller: _name,
            decoration: const InputDecoration(labelText: 'Produce Name'),
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: DropdownButtonFormField<String>(
                  initialValue: _category,
                  decoration: const InputDecoration(labelText: 'Category'),
                  items: _kProduceCategories
                      .map((c) => DropdownMenuItem(value: c, child: Text(c)))
                      .toList(),
                  onChanged: (v) {
                    if (v != null) setState(() => _category = v);
                  },
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: DropdownButtonFormField<String>(
                  initialValue: _unit,
                  decoration: const InputDecoration(labelText: 'Unit'),
                  items: _kProduceUnits
                      .map((u) => DropdownMenuItem(value: u, child: Text(u)))
                      .toList(),
                  onChanged: (v) {
                    if (v != null) setState(() => _unit = v);
                  },
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          Row(
            children: [
              Expanded(
                child: TextField(
                  controller: _price,
                  keyboardType: const TextInputType.numberWithOptions(decimal: true),
                  decoration: const InputDecoration(labelText: 'Price (GH₵)'),
                ),
              ),
              const SizedBox(width: 8),
              Expanded(
                child: TextField(
                  controller: _qty,
                  keyboardType: TextInputType.number,
                  decoration: const InputDecoration(labelText: 'Stock Qty'),
                ),
              ),
            ],
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _location,
            decoration: InputDecoration(
              labelText: 'Farm Location / Region',
              suffixIcon: PopupMenuButton<String>(
                icon: const Icon(Icons.map_outlined),
                onSelected: (reg) => _location.text = '$reg Region',
                itemBuilder: (_) => kGhanaRegions
                    .map(
                      (r) => PopupMenuItem(
                        value: r.name,
                        child: Text('${r.name} (${r.capital})'),
                      ),
                    )
                    .toList(),
              ),
            ),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _image,
            decoration: const InputDecoration(
              labelText: 'Image URL (Optional)',
            ),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _desc,
            maxLines: 2,
            decoration: const InputDecoration(labelText: 'Description'),
          ),
          if (_error != null) ...[
            const SizedBox(height: 8),
            Text(
              _error!,
              style: const TextStyle(fontSize: 12, color: AppColors.rose600),
            ),
          ],
          const SizedBox(height: 16),
          SizedBox(
            width: double.infinity,
            child: FilledButton(
              onPressed: _saving ? null : _submit,
              style: FilledButton.styleFrom(
                backgroundColor: AppColors.emerald600,
                padding: const EdgeInsets.symmetric(vertical: 14),
              ),
              child: Text(
                _saving
                    ? 'Saving...'
                    : (widget.existing == null
                        ? 'Publish for Approval'
                        : 'Save Changes'),
                style: const TextStyle(fontWeight: FontWeight.w800),
              ),
            ),
          ),
        ],
      ),
    );
  }
}

class _PaymentAccountSheet extends StatefulWidget {
  const _PaymentAccountSheet({required this.repository, this.farmer});
  final FarmerRepository repository;
  final FarmerProfile? farmer;

  @override
  State<_PaymentAccountSheet> createState() => _PaymentAccountSheetState();
}

class _PaymentAccountSheetState extends State<_PaymentAccountSheet> {
  late final TextEditingController _biz;
  late final TextEditingController _bank;
  late final TextEditingController _acct;
  bool _saving = false;
  String? _error;

  @override
  void initState() {
    super.initState();
    _biz = TextEditingController(
      text: widget.farmer?.paymentAccount?.businessName ??
          widget.farmer?.farmName ??
          '',
    );
    _bank = TextEditingController(
      text: widget.farmer?.paymentAccount?.settlementBank ?? 'MTN Mobile Money',
    );
    _acct = TextEditingController();
  }

  @override
  void dispose() {
    _biz.dispose();
    _bank.dispose();
    _acct.dispose();
    super.dispose();
  }

  Future<void> _save() async {
    if (_biz.text.trim().isEmpty ||
        _bank.text.trim().isEmpty ||
        _acct.text.trim().isEmpty) {
      setState(() => _error = 'Fill in all payout account fields.');
      return;
    }
    setState(() {
      _saving = true;
      _error = null;
    });
    try {
      await widget.repository.configurePaymentAccount(
        businessName: _biz.text,
        settlementBank: _bank.text,
        accountNumber: _acct.text,
      );
      if (mounted) Navigator.of(context).pop(true);
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _saving = false);
    }
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    final bottomSafe = MediaQuery.paddingOf(context).bottom;

    return Padding(
      padding: EdgeInsets.fromLTRB(
        20,
        14,
        20,
        20 + (bottomInset > 0 ? bottomInset : bottomSafe),
      ),
      child: Column(
        mainAxisSize: MainAxisSize.min,
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          const Text(
            'Paystack Payout Account',
            style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900),
          ),
          const SizedBox(height: 12),
          TextField(
            controller: _biz,
            decoration: const InputDecoration(labelText: 'Farm / Business Name'),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _bank,
            decoration: const InputDecoration(
              labelText: 'Bank or Mobile Money Network',
            ),
          ),
          const SizedBox(height: 10),
          TextField(
            controller: _acct,
            keyboardType: TextInputType.number,
            decoration: const InputDecoration(
              labelText: 'Account / MoMo Wallet Number',
            ),
          ),
          if (_error != null) ...[
            const SizedBox(height: 8),
            Text(_error!, style: const TextStyle(color: AppColors.rose600)),
          ],
          const SizedBox(height: 16),
          SizedBox(
            width: double.infinity,
            child: FilledButton(
              onPressed: _saving ? null : _save,
              style: FilledButton.styleFrom(
                backgroundColor: AppColors.emerald600,
                padding: const EdgeInsets.symmetric(vertical: 14),
              ),
              child: Text(_saving ? 'Saving...' : 'Save Subaccount'),
            ),
          ),
        ],
      ),
    );
  }
}
