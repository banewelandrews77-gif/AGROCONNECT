import 'package:material_ui/material_ui.dart';
import '../../../data/models/product.dart';
import '../../../data/repositories/marketplace_repository.dart';
import '../../core/app_theme.dart';
import '../auth/auth_view_model.dart';
import '../cart/cart_view_model.dart';
import 'home_view_model.dart';
import 'widgets/filter_sheet.dart';
import 'widgets/product_card.dart';
import 'widgets/product_detail_sheet.dart';
import 'widgets/region_picker_sheet.dart';

class _CategoryOption {
  const _CategoryOption(this.label, this.short, this.emoji);
  final String label;
  final String short;
  final String emoji;
}

const List<_CategoryOption> _kCategories = [
  _CategoryOption('All', 'All', '🛒'),
  _CategoryOption('Tubers & Roots', 'Tubers', '🥔'),
  _CategoryOption('Vegetables', 'Veggies', '🥦'),
  _CategoryOption('Fruits', 'Fruits', '🍍'),
  _CategoryOption('Grains & Cereals', 'Grains', '🌾'),
  _CategoryOption('Spices', 'Spices', '🌶️'),
];

class _FarmStory {
  const _FarmStory(this.title, this.emoji, this.region, {this.isLive = false});
  final String title;
  final String emoji;
  final String region;
  final bool isLive;
}

const List<_FarmStory> _kStories = [
  _FarmStory('Live Farms', '📡', 'All', isLive: true),
  _FarmStory('Western', '🌴', 'Western'),
  _FarmStory('Ashanti', '🍅', 'Ashanti'),
  _FarmStory('Bono East', '🍠', 'Bono East'),
  _FarmStory('Volta Rice', '🌾', 'Volta'),
  _FarmStory('Central', '🍍', 'Central'),
];

class HomeView extends StatefulWidget {
  const HomeView({
    super.key,
    required this.viewModel,
    required this.authViewModel,
    required this.cartViewModel,
    required this.marketplaceRepository,
    required this.onOpenChatbot,
    required this.onNavigateTab,
    required this.onRequestSignIn,
    required this.onOpenNotifications,
    required this.onChatFarmer,
  });

  final HomeViewModel viewModel;
  final AuthViewModel authViewModel;
  final CartViewModel cartViewModel;
  final MarketplaceRepository marketplaceRepository;
  final void Function({String? initialPrompt}) onOpenChatbot;
  final ValueChanged<int> onNavigateTab;
  final VoidCallback onRequestSignIn;
  final VoidCallback onOpenNotifications;
  final ValueChanged<int> onChatFarmer;

  @override
  State<HomeView> createState() => _HomeViewState();
}

class _HomeViewState extends State<HomeView> {
  final TextEditingController _searchController = TextEditingController();
  final PageController _spotlightController = PageController(viewportFraction: 0.92);
  int _spotlightIndex = 0;

  @override
  void dispose() {
    _searchController.dispose();
    _spotlightController.dispose();
    super.dispose();
  }

  String _greeting() {
    final hour = DateTime.now().hour;
    if (hour < 12) return 'Good morning';
    if (hour < 17) return 'Good afternoon';
    return 'Good evening';
  }

  Future<void> _handleAddProduct(Product product, {double quantity = 1}) async {
    final user = widget.authViewModel.user;
    if (user != null && !user.canPurchase) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(
          content: Text(
            'Only Buyer and Admin accounts are permitted to purchase products.',
          ),
          behavior: SnackBarBehavior.floating,
          backgroundColor: AppColors.slate900,
        ),
      );
      return;
    }
    if (widget.viewModel.isOfflineDemo) {
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Preview Mode: Start backend API (:8000) to save ${product.name} in your live cart.',
          ),
          behavior: SnackBarBehavior.floating,
          backgroundColor: AppColors.slate900,
        ),
      );
      return;
    }

    try {
      await widget.cartViewModel.addToCart(product.id, quantity: quantity);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            'Added ${quantity.toStringAsFixed(0)} ${product.unit} of ${product.name} to cart',
          ),
          behavior: SnackBarBehavior.floating,
          backgroundColor: AppColors.emerald700,
        ),
      );
    } catch (e) {
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(e.toString()),
          behavior: SnackBarBehavior.floating,
          backgroundColor: AppColors.rose600,
        ),
      );
    }
  }

  void _openProductDetail(Product product) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => ProductDetailSheet(
        product: product,
        canPurchase: widget.authViewModel.user?.canPurchase ?? true,
        repository: widget.marketplaceRepository,
        onChatFarmer: widget.onChatFarmer,
        onAddToCart: (qty) => _handleAddProduct(product, quantity: qty),
      ),
    );
  }

  void _openRegionPicker() {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => RegionPickerSheet(
        selectedRegion: widget.viewModel.selectedRegion,
        onSelect: widget.viewModel.selectRegion,
      ),
    );
  }

  void _openFilterSheet() {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (_) => FilterSheet(
        initialMaxPrice: widget.viewModel.maxPrice,
        initialSort: widget.viewModel.sortBy,
        onApply: (maxPrice, sort) {
          widget.viewModel.setMaxPrice(maxPrice);
          widget.viewModel.setSort(sort);
        },
        onReset: () {
          _searchController.clear();
          widget.viewModel.resetFilters();
        },
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([widget.viewModel, widget.authViewModel]),
      builder: (context, _) {
        final vm = widget.viewModel;
        final user = widget.authViewModel.user;
        final products = vm.products;
        final recs = vm.recommendations;
        final liveCount = vm.liveStreams.length;

        return RefreshIndicator(
          color: AppColors.emerald600,
          onRefresh: vm.loadAll,
          child: LayoutBuilder(
            builder: (context, constraints) {
              final maxWidth = constraints.maxWidth;
              final crossAxisCount = maxWidth > 860
                  ? 4
                  : maxWidth > 580
                      ? 3
                      : 2;

              return CustomScrollView(
                physics: const AlwaysScrollableScrollPhysics(),
                slivers: [
                  // ── FLAGSHIP EDITORIAL HERO HEADER ──────────────────────
                  SliverToBoxAdapter(
                    child: ClipRRect(
                      borderRadius: const BorderRadius.vertical(
                        bottom: Radius.circular(30),
                      ),
                      child: Stack(
                        children: [
                          Positioned.fill(
                            child: Image.asset(
                              'assets/images/hero-harvest.jpg',
                              fit: BoxFit.cover,
                              alignment: Alignment.centerRight,
                              errorBuilder: (_, __, ___) => const DecoratedBox(
                                decoration: BoxDecoration(
                                  gradient: LinearGradient(
                                    colors: [
                                      AppColors.emerald950,
                                      AppColors.emerald900,
                                    ],
                                  ),
                                ),
                              ),
                            ),
                          ),
                          Positioned.fill(
                            child: Container(
                              decoration: const BoxDecoration(
                                gradient: LinearGradient(
                                  colors: [
                                    Color(0xF5041F18),
                                    Color(0xCC041F18),
                                    Color(0x66041F18),
                                  ],
                                  begin: Alignment.centerLeft,
                                  end: Alignment.centerRight,
                                ),
                              ),
                            ),
                          ),
                          Positioned.fill(
                            child: Container(
                              decoration: const BoxDecoration(
                                gradient: LinearGradient(
                                  colors: [
                                    Color(0x55041F18),
                                    Colors.transparent,
                                    Color(0xDD041F18),
                                  ],
                                  begin: Alignment.topCenter,
                                  end: Alignment.bottomCenter,
                                ),
                              ),
                            ),
                          ),
                          Padding(
                            padding: EdgeInsets.fromLTRB(
                              16,
                              MediaQuery.paddingOf(context).top + 10,
                              16,
                              20,
                            ),
                            child: Column(
                              crossAxisAlignment: CrossAxisAlignment.start,
                              children: [
                          // Top Bar: Deliver To Pill + Live Pill + Profile Avatar
                          Row(
                            children: [
                              Expanded(
                                child: Align(
                                  alignment: Alignment.centerLeft,
                                  child: InkWell(
                                    onTap: _openRegionPicker,
                                    borderRadius: BorderRadius.circular(999),
                                    child: Container(
                                      padding: const EdgeInsets.fromLTRB(
                                        6,
                                        5,
                                        12,
                                        5,
                                      ),
                                      decoration: BoxDecoration(
                                        color: Colors.white.withValues(alpha: 0.12),
                                        borderRadius: BorderRadius.circular(999),
                                        border: Border.all(
                                          color: Colors.white.withValues(alpha: 0.18),
                                        ),
                                      ),
                                      child: Row(
                                        mainAxisSize: MainAxisSize.min,
                                        children: [
                                          Container(
                                            width: 26,
                                            height: 26,
                                            decoration: const BoxDecoration(
                                              color: AppColors.harvestGold,
                                              shape: BoxShape.circle,
                                            ),
                                            child: const Icon(
                                              Icons.location_on_rounded,
                                              color: AppColors.emerald950,
                                              size: 15,
                                            ),
                                          ),
                                          const SizedBox(width: 8),
                                          Flexible(
                                            child: Column(
                                              crossAxisAlignment:
                                                  CrossAxisAlignment.start,
                                              mainAxisSize: MainAxisSize.min,
                                              children: [
                                                const Text(
                                                  'DELIVER TO',
                                                  style: TextStyle(
                                                    fontSize: 8.5,
                                                    fontWeight: FontWeight.w800,
                                                    color: AppColors.emerald100,
                                                    letterSpacing: 0.6,
                                                  ),
                                                ),
                                                Text(
                                                  vm.selectedRegion == 'All'
                                                      ? 'All Ghana (16 Regions)'
                                                      : '${vm.selectedRegion} Region',
                                                  maxLines: 1,
                                                  overflow: TextOverflow.ellipsis,
                                                  style: const TextStyle(
                                                    fontSize: 12,
                                                    fontWeight: FontWeight.w800,
                                                    color: Colors.white,
                                                  ),
                                                ),
                                              ],
                                            ),
                                          ),
                                          const SizedBox(width: 4),
                                          const Icon(
                                            Icons.keyboard_arrow_down_rounded,
                                            size: 18,
                                            color: AppColors.emerald100,
                                          ),
                                        ],
                                      ),
                                    ),
                                  ),
                                ),
                              ),
                              const SizedBox(width: 8),
                              InkWell(
                                onTap: () => widget.onNavigateTab(1),
                                borderRadius: BorderRadius.circular(999),
                                child: Container(
                                  padding: const EdgeInsets.symmetric(
                                    horizontal: 10,
                                    vertical: 7,
                                  ),
                                  decoration: BoxDecoration(
                                    color: liveCount > 0
                                        ? AppColors.rose600
                                        : Colors.white.withValues(alpha: 0.12),
                                    borderRadius: BorderRadius.circular(999),
                                    border: Border.all(
                                      color: Colors.white.withValues(alpha: 0.2),
                                    ),
                                  ),
                                  child: Row(
                                    mainAxisSize: MainAxisSize.min,
                                    children: [
                                      const Icon(
                                        Icons.sensors_rounded,
                                        size: 14,
                                        color: Colors.white,
                                      ),
                                      const SizedBox(width: 4),
                                      Text(
                                        liveCount > 0 ? '$liveCount Live' : 'Live',
                                        style: const TextStyle(
                                          fontSize: 11,
                                          fontWeight: FontWeight.w800,
                                          color: Colors.white,
                                        ),
                                      ),
                                    ],
                                  ),
                                ),
                              ),
                              const SizedBox(width: 6),
                              if (user != null) ...[
                                InkWell(
                                  onTap: widget.onOpenNotifications,
                                  borderRadius: BorderRadius.circular(999),
                                  child: Container(
                                    width: 34,
                                    height: 34,
                                    decoration: BoxDecoration(
                                      color: Colors.white.withValues(alpha: 0.14),
                                      shape: BoxShape.circle,
                                    ),
                                    child: const Icon(
                                      Icons.notifications_none_rounded,
                                      size: 18,
                                      color: Colors.white,
                                    ),
                                  ),
                                ),
                                const SizedBox(width: 6),
                              ],
                              InkWell(
                                onTap: () => user == null
                                    ? widget.onRequestSignIn()
                                    : widget.onNavigateTab(4),
                                borderRadius: BorderRadius.circular(999),
                                child: CircleAvatar(
                                  radius: 17,
                                  backgroundColor:
                                      Colors.white.withValues(alpha: 0.18),
                                  child: user != null
                                      ? Text(
                                          user.firstName[0].toUpperCase(),
                                          style: const TextStyle(
                                            fontSize: 13,
                                            fontWeight: FontWeight.w900,
                                            color: Colors.white,
                                          ),
                                        )
                                      : const Icon(
                                          Icons.person_outline_rounded,
                                          size: 18,
                                          color: Colors.white,
                                        ),
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 14),

                          // Greeting & Headline
                          Text(
                            user != null
                                ? '${_greeting().toUpperCase()}, ${user.firstName.toUpperCase()}'
                                : '${_greeting().toUpperCase()} • AGROCONNECT',
                            style: const TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w800,
                              color: AppColors.emerald100,
                              letterSpacing: 0.7,
                            ),
                          ),
                          const SizedBox(height: 3),
                          const Text(
                            'Fresh harvests, straight from farms',
                            style: TextStyle(
                              fontSize: 22,
                              fontWeight: FontWeight.w900,
                              color: Colors.white,
                              height: 1.16,
                              letterSpacing: -0.4,
                            ),
                          ),
                          const SizedBox(height: 5),
                          const Text(
                            'Direct Ghanaian growers • 95% farmer payout • Live GPS',
                            style: TextStyle(
                              fontSize: 11,
                              fontWeight: FontWeight.w600,
                              color: AppColors.harvestGoldLight,
                            ),
                          ),
                          const SizedBox(height: 14),

                          // Elevated Pill Search Bar + AgroBot Sparkle + Filter Button
                          Row(
                            children: [
                              Expanded(
                                child: Container(
                                  height: 46,
                                  decoration: BoxDecoration(
                                    color: Colors.white,
                                    borderRadius: BorderRadius.circular(16),
                                    boxShadow: const [
                                      BoxShadow(
                                        color: Color(0x22000000),
                                        blurRadius: 12,
                                        offset: Offset(0, 4),
                                      ),
                                    ],
                                  ),
                                  child: Row(
                                    children: [
                                      const SizedBox(width: 12),
                                      const Icon(
                                        Icons.search_rounded,
                                        size: 20,
                                        color: AppColors.slate400,
                                      ),
                                      const SizedBox(width: 8),
                                      Expanded(
                                        child: TextField(
                                          controller: _searchController,
                                          textInputAction: TextInputAction.search,
                                          onSubmitted: vm.setSearchQuery,
                                          onChanged: (_) => setState(() {}),
                                          style: const TextStyle(
                                            fontSize: 13,
                                            fontWeight: FontWeight.w600,
                                            color: AppColors.slate900,
                                          ),
                                          decoration: const InputDecoration(
                                            hintText: 'Search plantain, yam, tomatoes...',
                                            hintStyle: TextStyle(
                                              fontSize: 12.5,
                                              color: AppColors.slate400,
                                            ),
                                            filled: false,
                                            border: InputBorder.none,
                                            focusedBorder: InputBorder.none,
                                            contentPadding: EdgeInsets.zero,
                                            isDense: true,
                                          ),
                                        ),
                                      ),
                                      if (_searchController.text.isNotEmpty)
                                        IconButton(
                                          icon: const Icon(
                                            Icons.close_rounded,
                                            size: 18,
                                            color: AppColors.slate500,
                                          ),
                                          onPressed: () {
                                            _searchController.clear();
                                            vm.setSearchQuery('');
                                          },
                                        )
                                      else
                                        IconButton(
                                          tooltip: 'Ask AgroBot',
                                          icon: const Icon(
                                            Icons.auto_awesome_rounded,
                                            size: 18,
                                            color: AppColors.emerald600,
                                          ),
                                          onPressed: () => widget.onOpenChatbot(),
                                        ),
                                    ],
                                  ),
                                ),
                              ),
                              const SizedBox(width: 8),
                              Badge(
                                isLabelVisible: vm.activeFiltersCount > 0,
                                label: Text('${vm.activeFiltersCount}'),
                                backgroundColor: AppColors.rose600,
                                child: SizedBox(
                                  width: 46,
                                  height: 46,
                                  child: FilledButton(
                                    onPressed: _openFilterSheet,
                                    style: FilledButton.styleFrom(
                                      padding: EdgeInsets.zero,
                                      backgroundColor: vm.activeFiltersCount > 0
                                          ? AppColors.amber500
                                          : Colors.white.withValues(alpha: 0.16),
                                      foregroundColor: Colors.white,
                                      shape: RoundedRectangleBorder(
                                        borderRadius: BorderRadius.circular(16),
                                      ),
                                    ),
                                    child: const Icon(Icons.tune_rounded, size: 20),
                                  ),
                                ),
                              ),
                            ],
                          ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),

                  // ── OFFLINE PREVIEW NOTICE (only when API unreachable) ──
                  if (vm.isOfflineDemo)
                    SliverToBoxAdapter(
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 8,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.amber500.withValues(alpha: 0.14),
                            borderRadius: BorderRadius.circular(14),
                            border: Border.all(
                              color: AppColors.amber500.withValues(alpha: 0.35),
                            ),
                          ),
                          child: Row(
                            children: [
                              const Icon(
                                Icons.cloud_off_rounded,
                                size: 16,
                                color: Color(0xFFB45309),
                              ),
                              const SizedBox(width: 8),
                              const Expanded(
                                child: Text(
                                  'Offline Preview • Start FastAPI (:8000) for live sync',
                                  style: TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w700,
                                    color: Color(0xFF92400E),
                                  ),
                                ),
                              ),
                              TextButton(
                                onPressed: vm.loadAll,
                                style: TextButton.styleFrom(
                                  padding: const EdgeInsets.symmetric(horizontal: 8),
                                  minimumSize: Size.zero,
                                  tapTargetSize: MaterialTapTargetSize.shrinkWrap,
                                ),
                                child: const Text(
                                  'Retry',
                                  style: TextStyle(
                                    fontSize: 11,
                                    fontWeight: FontWeight.w800,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),

                  // ── FARM STORIES / REGIONAL HUBS STRIP ──────────────────
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.only(top: 14),
                      child: SizedBox(
                        height: 86,
                        child: ListView.separated(
                          scrollDirection: Axis.horizontal,
                          padding: const EdgeInsets.symmetric(horizontal: 16),
                          itemCount: _kStories.length,
                          separatorBuilder: (_, __) => const SizedBox(width: 12),
                          itemBuilder: (context, index) {
                            final story = _kStories[index];
                            final selected = !story.isLive &&
                                vm.selectedRegion == story.region;
                            return GestureDetector(
                              onTap: () {
                                if (story.isLive) {
                                  widget.onNavigateTab(1);
                                } else {
                                  vm.selectRegion(
                                    selected ? 'All' : story.region,
                                  );
                                }
                              },
                              child: SizedBox(
                                width: 62,
                                child: Column(
                                  children: [
                                    Container(
                                      padding: const EdgeInsets.all(2.5),
                                      decoration: BoxDecoration(
                                        shape: BoxShape.circle,
                                        gradient: LinearGradient(
                                          colors: story.isLive
                                              ? const [
                                                  AppColors.rose600,
                                                  AppColors.amber500,
                                                ]
                                              : selected
                                                  ? const [
                                                      AppColors.emerald700,
                                                      AppColors.teal600,
                                                    ]
                                                  : const [
                                                      AppColors.emerald500,
                                                      AppColors.emerald100,
                                                    ],
                                        ),
                                      ),
                                      child: Container(
                                        width: 52,
                                        height: 52,
                                        decoration: const BoxDecoration(
                                          color: Colors.white,
                                          shape: BoxShape.circle,
                                        ),
                                        alignment: Alignment.center,
                                        child: Text(
                                          story.emoji,
                                          style: const TextStyle(fontSize: 22),
                                        ),
                                      ),
                                    ),
                                    const SizedBox(height: 5),
                                    Text(
                                      story.title,
                                      maxLines: 1,
                                      overflow: TextOverflow.ellipsis,
                                      style: TextStyle(
                                        fontSize: 10.5,
                                        fontWeight: selected || story.isLive
                                            ? FontWeight.w800
                                            : FontWeight.w600,
                                        color: story.isLive
                                            ? AppColors.rose600
                                            : selected
                                                ? AppColors.emerald700
                                                : AppColors.slate700,
                                      ),
                                    ),
                                  ],
                                ),
                              ),
                            );
                          },
                        ),
                      ),
                    ),
                  ),

                  // ── 4-TILE MOBILE QUICK ACTIONS ─────────────────────────
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(16, 10, 16, 0),
                      child: Row(
                        children: [
                          _QuickActionTile(
                            label: 'Live Farms',
                            icon: Icons.sensors_rounded,
                            gradientColors: const [
                              Color(0xFFF43F5E),
                              Color(0xFFF97316),
                            ],
                            badgeText: liveCount > 0 ? '$liveCount' : null,
                            onTap: () => widget.onNavigateTab(1),
                          ),
                          const SizedBox(width: 8),
                          _QuickActionTile(
                            label: 'AI Picks',
                            icon: Icons.auto_awesome_rounded,
                            gradientColors: const [
                              Color(0xFF7C3AED),
                              Color(0xFF4F46E5),
                            ],
                            onTap: () => widget.onOpenChatbot(
                              initialPrompt: 'Recommend produce for me',
                            ),
                          ),
                          const SizedBox(width: 8),
                          _QuickActionTile(
                            label: 'Track GPS',
                            icon: Icons.local_shipping_rounded,
                            gradientColors: const [
                              Color(0xFF2563EB),
                              Color(0xFF06B6D4),
                            ],
                            onTap: () => widget.onNavigateTab(2),
                          ),
                          const SizedBox(width: 8),
                          _QuickActionTile(
                            label: 'AgroBot',
                            icon: Icons.smart_toy_rounded,
                            gradientColors: const [
                              AppColors.emerald600,
                              AppColors.teal600,
                            ],
                            highlighted: true,
                            onTap: () => widget.onOpenChatbot(),
                          ),
                        ],
                      ),
                    ),
                  ),

                  // ── INTERACTIVE SPOTLIGHT CAROUSEL ──────────────────────
                  SliverToBoxAdapter(
                    child: Column(
                      children: [
                        const SizedBox(height: 14),
                        SizedBox(
                          height: 122,
                          child: PageView(
                            controller: _spotlightController,
                            onPageChanged: (idx) =>
                                setState(() => _spotlightIndex = idx),
                            children: [
                              Padding(
                                padding: const EdgeInsets.only(right: 8),
                                child: _SpotlightCard(
                                  badge: liveCount > 0
                                      ? 'LIVE NOW'
                                      : 'AGROCONNECT LIVE',
                                  title: vm.liveStreams.isNotEmpty
                                      ? vm.liveStreams.first.title
                                      : 'Watch Harvests Live Before Buying',
                                  subtitle: vm.liveStreams.isNotEmpty
                                      ? '${vm.liveStreams.first.farmName} • ${vm.liveStreams.first.farmerLocation}'
                                      : 'Inspect produce quality directly from farms across Ghana.',
                                  colors: const [
                                    AppColors.emerald950,
                                    AppColors.emerald700,
                                  ],
                                  backgroundAsset:
                                      'assets/images/farmer-spotlight.jpg',
                                  onTap: () => widget.onNavigateTab(1),
                                ),
                              ),
                              Padding(
                                padding: const EdgeInsets.only(right: 8),
                                child: _SpotlightCard(
                                  badge: 'AGROBOT AI',
                                  title: 'Ask AgroBot For Best Prices',
                                  subtitle:
                                      'Find produce by region or GH₵ budget, or track your order.',
                                  colors: const [
                                    AppColors.slate900,
                                    AppColors.emerald900,
                                  ],
                                  onTap: () => widget.onOpenChatbot(
                                    initialPrompt: 'Show cheapest fresh produce',
                                  ),
                                ),
                              ),
                              Padding(
                                padding: const EdgeInsets.only(right: 8),
                                child: _SpotlightCard(
                                  badge: 'BUYER PROTECTION',
                                  title: '95% Direct to Ghanaian Farmers',
                                  subtitle:
                                      'Safe Mobile Money & Card checkout via Paystack split escrow.',
                                  colors: const [
                                    Color(0xFF0F766E),
                                    Color(0xFF065F46),
                                  ],
                                  onTap: () => widget.onOpenChatbot(
                                    initialPrompt: 'How does Paystack escrow work?',
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                        const SizedBox(height: 8),
                        Row(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: List.generate(3, (i) {
                            final active = i == _spotlightIndex;
                            return AnimatedContainer(
                              duration: const Duration(milliseconds: 220),
                              margin: const EdgeInsets.symmetric(horizontal: 3),
                              width: active ? 18 : 6,
                              height: 6,
                              decoration: BoxDecoration(
                                color: active
                                    ? AppColors.emerald600
                                    : AppColors.slate200,
                                borderRadius: BorderRadius.circular(999),
                              ),
                            );
                          }),
                        ),
                      ],
                    ),
                  ),

                  // ── CATEGORY RAIL ───────────────────────────────────────
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.only(top: 14),
                      child: SizedBox(
                        height: 44,
                        child: ListView.separated(
                          scrollDirection: Axis.horizontal,
                          padding: const EdgeInsets.symmetric(horizontal: 16),
                          itemCount: _kCategories.length,
                          separatorBuilder: (_, __) => const SizedBox(width: 8),
                          itemBuilder: (context, index) {
                            final cat = _kCategories[index];
                            final isSelected = vm.selectedCategory == cat.label;
                            return ChoiceChip(
                              selected: isSelected,
                              showCheckmark: false,
                              avatar: Text(
                                cat.emoji,
                                style: const TextStyle(fontSize: 15),
                              ),
                              label: Text(
                                maxWidth < 520 ? cat.short : cat.label,
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w700,
                                  color: isSelected
                                      ? Colors.white
                                      : AppColors.slate700,
                                ),
                              ),
                              selectedColor: AppColors.emerald950,
                              backgroundColor: Colors.white,
                              side: BorderSide(
                                color: isSelected
                                    ? AppColors.emerald950
                                    : AppColors.slate200,
                              ),
                              shape: RoundedRectangleBorder(
                                borderRadius: BorderRadius.circular(14),
                              ),
                              onSelected: (_) => vm.selectCategory(cat.label),
                            );
                          },
                        ),
                      ),
                    ),
                  ),

                  // ── AI RECOMMENDATIONS CAROUSEL ─────────────────────────
                  if (recs.isNotEmpty && vm.activeFiltersCount == 0) ...[
                    SliverToBoxAdapter(
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(16, 18, 16, 10),
                        child: Row(
                          mainAxisAlignment: MainAxisAlignment.spaceBetween,
                          children: [
                            const Row(
                              children: [
                                Icon(
                                  Icons.auto_awesome_rounded,
                                  color: AppColors.violet600,
                                  size: 18,
                                ),
                                SizedBox(width: 6),
                                Text(
                                  'Picked For You',
                                  style: TextStyle(
                                    fontSize: 16,
                                    fontWeight: FontWeight.w900,
                                    color: AppColors.slate900,
                                  ),
                                ),
                              ],
                            ),
                            TextButton(
                              onPressed: () => widget.onOpenChatbot(
                                initialPrompt: 'Recommend produce for me',
                              ),
                              child: const Text(
                                'Ask AgroBot →',
                                style: TextStyle(
                                  fontSize: 12,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                            ),
                          ],
                        ),
                      ),
                    ),
                    SliverToBoxAdapter(
                      child: SizedBox(
                        height: 238,
                        child: ListView.separated(
                          scrollDirection: Axis.horizontal,
                          padding: const EdgeInsets.symmetric(horizontal: 16),
                          itemCount: recs.length,
                          separatorBuilder: (_, __) => const SizedBox(width: 12),
                          itemBuilder: (context, index) {
                            final prod = recs[index];
                            return SizedBox(
                              width: 174,
                              child: ProductCard(
                                product: prod,
                                canPurchase: user?.canPurchase ?? true,
                                onTap: () => _openProductDetail(prod),
                                onAddToCart: () => _handleAddProduct(prod),
                              ),
                            );
                          },
                        ),
                      ),
                    ),
                  ],

                  // ── MAIN LISTINGS HEADER & SORT PILLS ───────────────────
                  SliverToBoxAdapter(
                    child: Padding(
                      padding: const EdgeInsets.fromLTRB(16, 18, 16, 10),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Row(
                                children: [
                                  Text(
                                    vm.selectedCategory == 'All'
                                        ? 'Fresh Harvests'
                                        : vm.selectedCategory,
                                    style: const TextStyle(
                                      fontSize: 17,
                                      fontWeight: FontWeight.w900,
                                      color: AppColors.slate900,
                                    ),
                                  ),
                                  const SizedBox(width: 8),
                                  Container(
                                    padding: const EdgeInsets.symmetric(
                                      horizontal: 9,
                                      vertical: 3,
                                    ),
                                    decoration: BoxDecoration(
                                      color: AppColors.emerald50,
                                      borderRadius: BorderRadius.circular(999),
                                      border: Border.all(
                                        color: AppColors.emerald100,
                                      ),
                                    ),
                                    child: Text(
                                      '${products.length}',
                                      style: const TextStyle(
                                        fontSize: 11,
                                        fontWeight: FontWeight.w800,
                                        color: AppColors.emerald700,
                                      ),
                                    ),
                                  ),
                                ],
                              ),
                              if (vm.activeFiltersCount > 0)
                                TextButton(
                                  onPressed: () {
                                    _searchController.clear();
                                    vm.resetFilters();
                                  },
                                  child: const Text(
                                    'Reset',
                                    style: TextStyle(
                                      fontSize: 12,
                                      fontWeight: FontWeight.w800,
                                      color: AppColors.rose600,
                                    ),
                                  ),
                                ),
                            ],
                          ),
                          const SizedBox(height: 8),
                          SingleChildScrollView(
                            scrollDirection: Axis.horizontal,
                            child: Row(
                              children: [
                                _SortChip(
                                  label: 'Newest',
                                  selected: vm.sortBy == ProductSort.newest,
                                  onTap: () => vm.setSort(ProductSort.newest),
                                ),
                                const SizedBox(width: 6),
                                _SortChip(
                                  label: 'Lowest Price',
                                  selected: vm.sortBy == ProductSort.lowestPrice,
                                  onTap: () =>
                                      vm.setSort(ProductSort.lowestPrice),
                                ),
                                const SizedBox(width: 6),
                                _SortChip(
                                  label: 'Top Rated',
                                  selected: vm.sortBy == ProductSort.topRated,
                                  onTap: () => vm.setSort(ProductSort.topRated),
                                ),
                              ],
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),

                  // ── PRODUCTS GRID / LOADING / EMPTY STATE ───────────────
                  if (vm.isLoading)
                    SliverPadding(
                      padding: const EdgeInsets.fromLTRB(16, 4, 16, 100),
                      sliver: SliverGrid(
                        gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                          crossAxisCount: crossAxisCount,
                          mainAxisSpacing: 12,
                          crossAxisSpacing: 12,
                          childAspectRatio: 0.70,
                        ),
                        delegate: SliverChildBuilderDelegate(
                          (_, __) => Container(
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(22),
                              border: Border.all(color: AppColors.slate200),
                            ),
                            child: const Center(
                              child: CircularProgressIndicator(
                                strokeWidth: 2.2,
                                color: AppColors.emerald600,
                              ),
                            ),
                          ),
                          childCount: 4,
                        ),
                      ),
                    )
                  else if (products.isEmpty)
                    SliverToBoxAdapter(
                      child: Padding(
                        padding: const EdgeInsets.fromLTRB(16, 8, 16, 100),
                        child: Container(
                          padding: const EdgeInsets.all(24),
                          decoration: BoxDecoration(
                            color: Colors.white,
                            borderRadius: BorderRadius.circular(24),
                            border: Border.all(color: AppColors.slate200),
                          ),
                          child: Column(
                            children: [
                              const Icon(
                                Icons.eco_rounded,
                                size: 44,
                                color: AppColors.emerald600,
                              ),
                              const SizedBox(height: 12),
                              const Text(
                                'No produce matches your filters',
                                style: TextStyle(
                                  fontSize: 16,
                                  fontWeight: FontWeight.w800,
                                  color: AppColors.slate900,
                                ),
                              ),
                              const SizedBox(height: 6),
                              const Text(
                                'Try resetting filters or ask AgroBot to search for produce across Ghana.',
                                textAlign: TextAlign.center,
                                style: TextStyle(
                                  fontSize: 12.5,
                                  color: AppColors.slate500,
                                ),
                              ),
                              const SizedBox(height: 16),
                              Wrap(
                                spacing: 8,
                                children: [
                                  FilledButton(
                                    onPressed: () {
                                      _searchController.clear();
                                      vm.resetFilters();
                                    },
                                    style: FilledButton.styleFrom(
                                      backgroundColor: AppColors.emerald600,
                                    ),
                                    child: const Text('Reset Filters'),
                                  ),
                                  OutlinedButton.icon(
                                    onPressed: () => widget.onOpenChatbot(
                                      initialPrompt: 'Show cheapest fresh produce',
                                    ),
                                    icon: const Icon(
                                      Icons.smart_toy_outlined,
                                      size: 16,
                                    ),
                                    label: const Text('Ask AgroBot'),
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                      ),
                    )
                  else
                    SliverPadding(
                      padding: const EdgeInsets.fromLTRB(16, 0, 16, 100),
                      sliver: SliverGrid(
                        gridDelegate: SliverGridDelegateWithFixedCrossAxisCount(
                          crossAxisCount: crossAxisCount,
                          mainAxisSpacing: 12,
                          crossAxisSpacing: 12,
                          childAspectRatio: 0.69,
                        ),
                        delegate: SliverChildBuilderDelegate(
                          (context, index) {
                            final prod = products[index];
                            return ProductCard(
                              product: prod,
                              canPurchase: user?.canPurchase ?? true,
                              onTap: () => _openProductDetail(prod),
                              onAddToCart: () => _handleAddProduct(prod),
                            );
                          },
                          childCount: products.length,
                        ),
                      ),
                    ),
                ],
              );
            },
          ),
        );
      },
    );
  }
}

class _SortChip extends StatelessWidget {
  const _SortChip({
    required this.label,
    required this.selected,
    required this.onTap,
  });

  final String label;
  final bool selected;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(999),
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 12, vertical: 6),
        decoration: BoxDecoration(
          color: selected ? AppColors.slate900 : Colors.white,
          borderRadius: BorderRadius.circular(999),
          border: Border.all(
            color: selected ? AppColors.slate900 : AppColors.slate200,
          ),
        ),
        child: Text(
          label,
          style: TextStyle(
            fontSize: 11.5,
            fontWeight: FontWeight.w700,
            color: selected ? Colors.white : AppColors.slate700,
          ),
        ),
      ),
    );
  }
}

class _QuickActionTile extends StatelessWidget {
  const _QuickActionTile({
    required this.label,
    required this.icon,
    required this.gradientColors,
    required this.onTap,
    this.badgeText,
    this.highlighted = false,
  });

  final String label;
  final IconData icon;
  final List<Color> gradientColors;
  final VoidCallback onTap;
  final String? badgeText;
  final bool highlighted;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Material(
        color: highlighted ? AppColors.emerald50 : Colors.white,
        borderRadius: BorderRadius.circular(18),
        child: InkWell(
          onTap: onTap,
          borderRadius: BorderRadius.circular(18),
          child: Container(
            padding: const EdgeInsets.symmetric(vertical: 10, horizontal: 4),
            decoration: BoxDecoration(
              borderRadius: BorderRadius.circular(18),
              border: Border.all(
                color: highlighted ? AppColors.emerald100 : AppColors.slate200,
              ),
            ),
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Stack(
                  clipBehavior: Clip.none,
                  children: [
                    Container(
                      width: 40,
                      height: 40,
                      decoration: BoxDecoration(
                        gradient: LinearGradient(
                          colors: gradientColors,
                          begin: Alignment.topLeft,
                          end: Alignment.bottomRight,
                        ),
                        borderRadius: BorderRadius.circular(14),
                      ),
                      child: Icon(icon, color: Colors.white, size: 20),
                    ),
                    if (badgeText != null)
                      Positioned(
                        top: -4,
                        right: -6,
                        child: Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 5,
                            vertical: 1,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.slate900,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Text(
                            badgeText!,
                            style: const TextStyle(
                              fontSize: 9,
                              fontWeight: FontWeight.w800,
                              color: Colors.white,
                            ),
                          ),
                        ),
                      ),
                  ],
                ),
                const SizedBox(height: 6),
                Text(
                  label,
                  maxLines: 1,
                  overflow: TextOverflow.ellipsis,
                  style: TextStyle(
                    fontSize: 11,
                    fontWeight: FontWeight.w700,
                    color: highlighted
                        ? AppColors.emerald900
                        : AppColors.slate700,
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    );
  }
}

class _SpotlightCard extends StatelessWidget {
  const _SpotlightCard({
    required this.badge,
    required this.title,
    required this.subtitle,
    required this.colors,
    required this.onTap,
    this.backgroundAsset,
  });

  final String badge;
  final String title;
  final String subtitle;
  final List<Color> colors;
  final VoidCallback onTap;
  final String? backgroundAsset;

  @override
  Widget build(BuildContext context) {
    return InkWell(
      onTap: onTap,
      borderRadius: BorderRadius.circular(24),
      child: ClipRRect(
        borderRadius: BorderRadius.circular(24),
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (backgroundAsset != null) ...[
              Image.asset(
                backgroundAsset!,
                fit: BoxFit.cover,
                alignment: Alignment.topCenter,
                errorBuilder: (_, __, ___) => DecoratedBox(
                  decoration: BoxDecoration(
                    gradient: LinearGradient(
                      colors: colors,
                      begin: Alignment.topLeft,
                      end: Alignment.bottomRight,
                    ),
                  ),
                ),
              ),
              const DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: [
                      Color(0xEE041F18),
                      Color(0xAA041F18),
                      Color(0x44041F18),
                    ],
                    begin: Alignment.bottomLeft,
                    end: Alignment.topRight,
                  ),
                ),
              ),
            ] else
              DecoratedBox(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    colors: colors,
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                  ),
                ),
              ),
            Padding(
              padding: const EdgeInsets.all(16),
              child: Column(
                crossAxisAlignment: CrossAxisAlignment.start,
                children: [
                  Row(
                    mainAxisAlignment: MainAxisAlignment.spaceBetween,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 8,
                          vertical: 3,
                        ),
                        decoration: BoxDecoration(
                          color: backgroundAsset != null
                              ? AppColors.rose600.withValues(alpha: 0.92)
                              : Colors.white.withValues(alpha: 0.16),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          badge,
                          style: const TextStyle(
                            fontSize: 9.5,
                            fontWeight: FontWeight.w800,
                            color: Colors.white,
                            letterSpacing: 0.5,
                          ),
                        ),
                      ),
                      const Icon(
                        Icons.arrow_forward_rounded,
                        size: 16,
                        color: AppColors.harvestGoldLight,
                      ),
                    ],
                  ),
                  const Spacer(),
                  Text(
                    title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 15.5,
                      fontWeight: FontWeight.w900,
                      color: Colors.white,
                    ),
                  ),
                  const SizedBox(height: 3),
                  Text(
                    subtitle,
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 11.5,
                      color: Colors.white70,
                      height: 1.3,
                    ),
                  ),
                ],
              ),
            ),
          ],
        ),
      ),
    );
  }
}
