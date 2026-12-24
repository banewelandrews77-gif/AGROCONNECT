import 'package:material_ui/material_ui.dart';
import '../../../core/app_theme.dart';
import '../../../core/ghana_regions.dart';

class RegionPickerSheet extends StatefulWidget {
  const RegionPickerSheet({
    super.key,
    required this.selectedRegion,
    required this.onSelect,
  });

  final String selectedRegion;
  final ValueChanged<String> onSelect;

  @override
  State<RegionPickerSheet> createState() => _RegionPickerSheetState();
}

class _RegionPickerSheetState extends State<RegionPickerSheet> {
  String _query = '';

  @override
  Widget build(BuildContext context) {
    final filtered = kGhanaRegions.where((r) {
      if (_query.trim().isEmpty) return true;
      final q = _query.trim().toLowerCase();
      return r.name.toLowerCase().contains(q) ||
          r.capital.toLowerCase().contains(q) ||
          r.hubs.any((h) => h.toLowerCase().contains(q));
    }).toList();

    return DraggableScrollableSheet(
      initialChildSize: 0.74,
      minChildSize: 0.45,
      maxChildSize: 0.92,
      expand: false,
      builder: (context, scrollController) {
        return Container(
          decoration: const BoxDecoration(
            color: Colors.white,
            borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
          ),
          child: Column(
            children: [
              Padding(
                padding: const EdgeInsets.fromLTRB(20, 10, 16, 12),
                child: Column(
                  children: [
                    Container(
                      width: 40,
                      height: 4,
                      decoration: BoxDecoration(
                        color: AppColors.slate200,
                        borderRadius: BorderRadius.circular(999),
                      ),
                    ),
                    const SizedBox(height: 12),
                    Row(
                      children: [
                        const Icon(
                          Icons.location_on_rounded,
                          color: AppColors.emerald600,
                          size: 20,
                        ),
                        const SizedBox(width: 8),
                        const Expanded(
                          child: Text(
                            'Choose Delivery Region',
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                              color: AppColors.slate900,
                            ),
                          ),
                        ),
                        IconButton(
                          onPressed: () => Navigator.of(context).pop(),
                          icon: const Icon(Icons.close_rounded, size: 20),
                        ),
                      ],
                    ),
                    const SizedBox(height: 8),
                    TextField(
                      onChanged: (val) => setState(() => _query = val),
                      decoration: const InputDecoration(
                        hintText: 'Search region or market hub...',
                        prefixIcon: Icon(Icons.search_rounded, size: 18),
                      ),
                    ),
                  ],
                ),
              ),
              const Divider(height: 1),
              Expanded(
                child: ListView.builder(
                  controller: scrollController,
                  padding: const EdgeInsets.all(12),
                  itemCount: filtered.length + 1,
                  itemBuilder: (context, index) {
                    if (index == 0) {
                      final isAll = widget.selectedRegion == 'All';
                      return ListTile(
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                        tileColor: isAll ? AppColors.emerald50 : null,
                        title: const Text(
                          'All Ghana (16 Regions)',
                          style: TextStyle(
                            fontSize: 14,
                            fontWeight: FontWeight.w700,
                          ),
                        ),
                        subtitle: const Text(
                          'Show approved harvests nationwide',
                          style: TextStyle(fontSize: 12),
                        ),
                        trailing: isAll
                            ? const Icon(
                                Icons.check_circle_rounded,
                                color: AppColors.emerald600,
                              )
                            : null,
                        onTap: () {
                          widget.onSelect('All');
                          Navigator.of(context).pop();
                        },
                      );
                    }

                    final region = filtered[index - 1];
                    final isSelected = widget.selectedRegion == region.name;
                    return ListTile(
                      shape: RoundedRectangleBorder(
                        borderRadius: BorderRadius.circular(16),
                      ),
                      tileColor: isSelected ? AppColors.emerald50 : null,
                      title: Text(
                        '${region.name} Region',
                        style: const TextStyle(
                          fontSize: 14,
                          fontWeight: FontWeight.w700,
                        ),
                      ),
                      subtitle: Text(
                        '${region.capital} • ${region.hubs.take(2).join(', ')}',
                        style: const TextStyle(fontSize: 12),
                      ),
                      trailing: isSelected
                          ? const Icon(
                              Icons.check_circle_rounded,
                              color: AppColors.emerald600,
                            )
                          : null,
                      onTap: () {
                        widget.onSelect(region.name);
                        Navigator.of(context).pop();
                      },
                    );
                  },
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}
