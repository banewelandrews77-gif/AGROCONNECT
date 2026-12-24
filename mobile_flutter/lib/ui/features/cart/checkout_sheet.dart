import 'package:material_ui/material_ui.dart';
import '../../../data/repositories/marketplace_repository.dart';
import '../../core/app_theme.dart';
import '../../core/ghana_regions.dart';

class CheckoutSheet extends StatefulWidget {
  const CheckoutSheet({
    super.key,
    required this.repository,
    required this.totalGhs,
    required this.defaultPhone,
    required this.defaultCity,
    required this.onPaymentVerified,
  });

  final MarketplaceRepository repository;
  final double totalGhs;
  final String defaultPhone;
  final String defaultCity;
  final VoidCallback onPaymentVerified;

  @override
  State<CheckoutSheet> createState() => _CheckoutSheetState();
}

class _CheckoutSheetState extends State<CheckoutSheet> {
  late final TextEditingController _addressController;
  late final TextEditingController _phoneController;
  final _notesController = TextEditingController();
  late String _selectedCity;

  bool _isBusy = false;
  String? _error;
  String? _paymentRef;
  String? _orderNumber;

  @override
  void initState() {
    super.initState();
    _addressController = TextEditingController();
    _phoneController = TextEditingController(text: widget.defaultPhone);
    _selectedCity = widget.defaultCity.isNotEmpty
        ? widget.defaultCity
        : kGhanaRegions.first.capital;
  }

  @override
  void dispose() {
    _addressController.dispose();
    _phoneController.dispose();
    _notesController.dispose();
    super.dispose();
  }

  Future<void> _placeAndInitPayment() async {
    if (_addressController.text.trim().isEmpty ||
        _phoneController.text.trim().isEmpty) {
      setState(() => _error = 'Please enter delivery address and contact phone.');
      return;
    }

    setState(() {
      _isBusy = true;
      _error = null;
    });

    try {
      final order = await widget.repository.createOrder(
        deliveryAddress: _addressController.text,
        deliveryCity: _selectedCity,
        contactPhone: _phoneController.text,
        notes: _notesController.text,
      );

      final payInit = await widget.repository.initializePayment(order.id);
      setState(() {
        _orderNumber = order.orderNumber;
        _paymentRef = payInit['reference'] as String?;
      });
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _isBusy = false);
    }
  }

  Future<void> _verifyPayment() async {
    if (_paymentRef == null) return;
    setState(() {
      _isBusy = true;
      _error = null;
    });
    try {
      await widget.repository.verifyPayment(_paymentRef!);
      widget.onPaymentVerified();
      if (mounted) {
        Navigator.of(context).pop(true);
      }
    } catch (e) {
      setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _isBusy = false);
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
          const SizedBox(height: 14),
          Text(
            _paymentRef == null
                ? 'Delivery & Paystack Checkout'
                : 'Confirm Paystack Escrow',
            style: const TextStyle(
              fontSize: 18,
              fontWeight: FontWeight.w900,
              color: AppColors.slate900,
            ),
          ),
          const SizedBox(height: 4),
          Text(
            'Total Payable: GH₵ ${widget.totalGhs.toStringAsFixed(2)}',
            style: const TextStyle(
              fontSize: 13.5,
              fontWeight: FontWeight.w800,
              color: AppColors.emerald700,
            ),
          ),
          const SizedBox(height: 16),

          if (_paymentRef == null) ...[
            DropdownButtonFormField<String>(
              initialValue: kGhanaRegions.any((r) => r.capital == _selectedCity)
                  ? _selectedCity
                  : kGhanaRegions.first.capital,
              decoration: const InputDecoration(
                labelText: 'Delivery City / Hub',
                prefixIcon: Icon(Icons.location_city_rounded, size: 18),
              ),
              items: kGhanaRegions
                  .map(
                    (r) => DropdownMenuItem(
                      value: r.capital,
                      child: Text('${r.capital} (${r.name})'),
                    ),
                  )
                  .toList(),
              onChanged: (val) {
                if (val != null) setState(() => _selectedCity = val);
              },
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _addressController,
              decoration: const InputDecoration(
                labelText: 'Street / Landmark Address',
                prefixIcon: Icon(Icons.home_outlined, size: 18),
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _phoneController,
              keyboardType: TextInputType.phone,
              decoration: const InputDecoration(
                labelText: 'Mobile Money / Contact Phone',
                prefixIcon: Icon(Icons.phone_outlined, size: 18),
              ),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: _notesController,
              decoration: const InputDecoration(
                labelText: 'Delivery Note (Optional)',
                prefixIcon: Icon(Icons.note_outlined, size: 18),
              ),
            ),
          ] else ...[
            Container(
              padding: const EdgeInsets.all(14),
              decoration: BoxDecoration(
                color: AppColors.emerald50,
                borderRadius: BorderRadius.circular(18),
                border: Border.all(color: AppColors.emerald100),
              ),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Text(
                    'Order #$_orderNumber created!',
                    style: const TextStyle(
                      fontSize: 14,
                      fontWeight: FontWeight.w800,
                      color: AppColors.emerald900,
                    ),
                  ),
                  const SizedBox(height: 6),
                  Text(
                    'Paystack Reference: $_paymentRef\n95% splits directly to farmer subaccounts.',
                    style: const TextStyle(
                      fontSize: 12,
                      color: AppColors.slate700,
                    ),
                  ),
                ],
              ),
            ),
          ],

          if (_error != null) ...[
            const SizedBox(height: 10),
            Text(
              _error!,
              style: const TextStyle(
                fontSize: 12,
                fontWeight: FontWeight.w600,
                color: AppColors.rose600,
              ),
            ),
          ],
          const SizedBox(height: 18),

          SizedBox(
            width: double.infinity,
            child: FilledButton(
              onPressed: _isBusy
                  ? null
                  : (_paymentRef == null ? _placeAndInitPayment : _verifyPayment),
              style: FilledButton.styleFrom(
                backgroundColor: AppColors.emerald600,
                padding: const EdgeInsets.symmetric(vertical: 15),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                ),
              ),
              child: _isBusy
                  ? const SizedBox(
                      width: 18,
                      height: 18,
                      child: CircularProgressIndicator(
                        strokeWidth: 2,
                        color: Colors.white,
                      ),
                    )
                  : Text(
                      _paymentRef == null
                          ? 'Place Order & Pay'
                          : 'Verify & Confirm Payment',
                      style: const TextStyle(
                        fontSize: 15,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
            ),
          ),
        ],
      ),
    );
  }
}
