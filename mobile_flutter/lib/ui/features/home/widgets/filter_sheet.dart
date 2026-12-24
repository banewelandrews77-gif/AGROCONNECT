import 'package:material_ui/material_ui.dart';
import '../../../core/app_theme.dart';
import '../home_view_model.dart';

class FilterSheet extends StatefulWidget {
  const FilterSheet({
    super.key,
    required this.initialMaxPrice,
    required this.initialSort,
    required this.onApply,
    required this.onReset,
  });

  final double initialMaxPrice;
  final ProductSort initialSort;
  final void Function(double maxPrice, ProductSort sort) onApply;
  final VoidCallback onReset;

  @override
  State<FilterSheet> createState() => _FilterSheetState();
}

class _FilterSheetState extends State<FilterSheet> {
  late double _maxPrice;
  late ProductSort _sort;

  @override
  void initState() {
    super.initState();
    _maxPrice = widget.initialMaxPrice;
    _sort = widget.initialSort;
  }

  @override
  Widget build(BuildContext context) {
    return Padding(
      padding: EdgeInsets.fromLTRB(
        20,
        12,
        20,
        20 + MediaQuery.paddingOf(context).bottom,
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
          Row(
            mainAxisAlignment: MainAxisAlignment.spaceBetween,
            children: [
              const Text(
                'Filters & Budget',
                style: TextStyle(
                  fontSize: 17,
                  fontWeight: FontWeight.w800,
                  color: AppColors.slate900,
                ),
              ),
              TextButton.icon(
                onPressed: () {
                  widget.onReset();
                  Navigator.of(context).pop();
                },
                icon: const Icon(Icons.refresh_rounded, size: 16),
                label: const Text('Reset'),
                style: TextButton.styleFrom(foregroundColor: AppColors.rose600),
              ),
            ],
          ),
          const SizedBox(height: 12),
          Container(
            padding: const EdgeInsets.all(14),
            decoration: BoxDecoration(
              color: AppColors.slate50,
              borderRadius: BorderRadius.circular(18),
              border: Border.all(color: AppColors.slate200),
            ),
            child: Column(
              children: [
                Row(
                  mainAxisAlignment: MainAxisAlignment.spaceBetween,
                  children: [
                    const Text(
                      'Max Unit Budget',
                      style: TextStyle(
                        fontSize: 13,
                        fontWeight: FontWeight.w700,
                        color: AppColors.slate700,
                      ),
                    ),
                    Text(
                      _maxPrice >= 400
                          ? 'Any price'
                          : 'Up to GH₵ ${_maxPrice.toStringAsFixed(0)}',
                      style: const TextStyle(
                        fontSize: 14,
                        fontWeight: FontWeight.w800,
                        color: AppColors.emerald700,
                      ),
                    ),
                  ],
                ),
                Slider(
                  value: _maxPrice,
                  min: 20,
                  max: 400,
                  divisions: 38,
                  activeColor: AppColors.emerald600,
                  onChanged: (v) => setState(() => _maxPrice = v),
                ),
              ],
            ),
          ),
          const SizedBox(height: 16),
          const Text(
            'Sort Listings By',
            style: TextStyle(
              fontSize: 13,
              fontWeight: FontWeight.w700,
              color: AppColors.slate700,
            ),
          ),
          const SizedBox(height: 8),
          Wrap(
            spacing: 8,
            children: [
              ChoiceChip(
                label: const Text('Newest'),
                selected: _sort == ProductSort.newest,
                onSelected: (_) => setState(() => _sort = ProductSort.newest),
              ),
              ChoiceChip(
                label: const Text('Lowest Price'),
                selected: _sort == ProductSort.lowestPrice,
                onSelected: (_) =>
                    setState(() => _sort = ProductSort.lowestPrice),
              ),
              ChoiceChip(
                label: const Text('Top Rated'),
                selected: _sort == ProductSort.topRated,
                onSelected: (_) => setState(() => _sort = ProductSort.topRated),
              ),
            ],
          ),
          const SizedBox(height: 20),
          SizedBox(
            width: double.infinity,
            child: FilledButton(
              onPressed: () {
                widget.onApply(_maxPrice, _sort);
                Navigator.of(context).pop();
              },
              style: FilledButton.styleFrom(
                backgroundColor: AppColors.emerald600,
                padding: const EdgeInsets.symmetric(vertical: 15),
                shape: RoundedRectangleBorder(
                  borderRadius: BorderRadius.circular(16),
                ),
              ),
              child: const Text(
                'Apply Filters',
                style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
              ),
            ),
          ),
        ],
      ),
    );
  }
}
