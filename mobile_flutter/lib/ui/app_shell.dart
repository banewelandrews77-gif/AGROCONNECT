import 'package:material_ui/material_ui.dart';
import '../data/repositories/admin_repository.dart';
import '../data/repositories/farmer_repository.dart';
import '../data/repositories/marketplace_repository.dart';
import '../data/repositories/messaging_repository.dart';
import 'core/app_theme.dart';
import 'features/admin/admin_portal_view.dart';
import 'features/auth/account_view.dart';
import 'features/auth/auth_view_model.dart';
import 'features/auth/login_sheet.dart';
import 'features/cart/cart_view.dart';
import 'features/cart/cart_view_model.dart';
import 'features/chatbot/agrobot_sheet.dart';
import 'features/chatbot/chatbot_view_model.dart';
import 'features/farmer/farmer_hub_view.dart';
import 'features/home/home_view.dart';
import 'features/home/home_view_model.dart';
import 'features/live/live_view.dart';
import 'features/messages/messages_view.dart';
import 'features/notifications/notifications_sheet.dart';
import 'features/orders/orders_view.dart';
import 'features/support/support_view.dart';
import 'features/transporter/transporter_hub_view.dart';

class AppShell extends StatefulWidget {
  const AppShell({
    super.key,
    required this.authViewModel,
    required this.homeViewModel,
    required this.cartViewModel,
    required this.chatbotViewModel,
    required this.marketplaceRepository,
    required this.farmerRepository,
    required this.adminRepository,
    required this.messagingRepository,
  });

  final AuthViewModel authViewModel;
  final HomeViewModel homeViewModel;
  final CartViewModel cartViewModel;
  final ChatbotViewModel chatbotViewModel;
  final MarketplaceRepository marketplaceRepository;
  final FarmerRepository farmerRepository;
  final AdminRepository adminRepository;
  final MessagingRepository messagingRepository;

  @override
  State<AppShell> createState() => _AppShellState();
}

class _AppShellState extends State<AppShell> {
  int _selectedIndex = 0;
  String? _activeSubPage; // 'transporter' | 'messages' | 'farmer' | 'admin' | 'buyer'
  int? _chatFarmerId;
  int? _focusedDeliveryId;

  void _openAuthSheet({bool register = false}) {
    showModalBottomSheet<bool>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (_) => LoginSheet(
        authViewModel: widget.authViewModel,
        initialRegisterMode: register,
      ),
    ).then((loggedIn) {
      if (loggedIn == true) {
        widget.cartViewModel.loadCart(
          authenticated: true,
          canPurchase: widget.authViewModel.user?.canPurchase ?? true,
        );
        widget.chatbotViewModel.resetConversation(
          firstName: widget.authViewModel.user?.firstName,
        );
        setState(() => _activeSubPage = null);
      }
    });
  }

  void _openChatbot({String? initialPrompt}) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.transparent,
      builder: (_) => AgroBotSheet(
        viewModel: widget.chatbotViewModel,
        cartViewModel: widget.cartViewModel,
        activeRegion: widget.homeViewModel.selectedRegion,
        initialPrompt: initialPrompt,
        onActionRoute: (href) {
          setState(() => _activeSubPage = null);
          if (href.startsWith('/live')) {
            setState(() => _selectedIndex = 1);
          } else if (href.startsWith('/deliveries')) {
            setState(() => _activeSubPage = 'transporter');
          } else if (href.startsWith('/orders')) {
            setState(() => _selectedIndex = 2);
          } else if (href.startsWith('/farmer')) {
            setState(() => _activeSubPage = 'farmer');
          } else if (href.startsWith('/login')) {
            _openAuthSheet(register: false);
          } else if (href.startsWith('/register')) {
            _openAuthSheet(register: true);
          } else {
            setState(() => _selectedIndex = 0);
          }
        },
      ),
    );
  }

  void _openDeliveryOffer(int? deliveryId) {
    final user = widget.authViewModel.user;
    setState(() {
      _focusedDeliveryId = deliveryId;
      if (user != null && user.isTransporter) {
        _activeSubPage = null;
        _selectedIndex = 2;
      } else {
        _activeSubPage = 'transporter';
      }
    });
  }

  void _openNotifications() {
    final user = widget.authViewModel.user;
    if (user == null) {
      _openAuthSheet();
      return;
    }
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (_) => NotificationsSheet(
        repository: widget.messagingRepository,
        marketplaceRepository: widget.marketplaceRepository,
        canRespondDeliveries: user.isTransporter || user.isAdmin,
        onOpenDelivery: (deliveryId) => _openDeliveryOffer(deliveryId),
        onNavigateLink: (link) {
          setState(() => _activeSubPage = null);
          if (link.startsWith('/live')) {
            setState(() => _selectedIndex = 1);
          } else if (link.startsWith('/farmer')) {
            setState(() => _activeSubPage = 'farmer');
          } else if (link.startsWith('/deliveries')) {
            final match = RegExp(r'delivery_id=(\d+)').firstMatch(link);
            _openDeliveryOffer(match != null ? int.tryParse(match.group(1)!) : null);
          } else if (link.startsWith('/admin')) {
            setState(() => _activeSubPage = 'admin');
          } else if (link.startsWith('/orders')) {
            setState(() => _selectedIndex = 2);
          }
        },
      ),
    );
  }

  void _openHub(String hub) {
    final user = widget.authViewModel.user;
    if ((hub == 'farmer' || hub == 'admin' || hub == 'buyer') && user == null) {
      _openAuthSheet();
      return;
    }
    if (hub == 'buyer') {
      setState(() {
        _activeSubPage = null;
        _selectedIndex = 2;
      });
      return;
    }
    setState(() => _activeSubPage = hub);
  }

  Widget _buildMiddleRoleHub() {
    final user = widget.authViewModel.user;
    if (user != null && user.isFarmer) {
      return FarmerHubView(
        repository: widget.farmerRepository,
        onOpenGoLive: () => setState(() {
          _activeSubPage = null;
          _selectedIndex = 1;
        }),
      );
    }
    if (user != null && user.isTransporter) {
      return TransporterHubView(
        repository: widget.marketplaceRepository,
        initialDeliveryId: _focusedDeliveryId,
      );
    }
    if (user != null && user.isAdmin) {
      return AdminPortalView(repository: widget.adminRepository);
    }
    return OrdersView(
      repository: widget.marketplaceRepository,
      authViewModel: widget.authViewModel,
      onRequestSignIn: () => _openAuthSheet(register: false),
      onOpenLiveTracking: () => setState(() => _activeSubPage = 'transporter'),
    );
  }

  (String, IconData, IconData) _middleNavMeta() {
    final user = widget.authViewModel.user;
    if (user != null && user.isFarmer) {
      return ('Farm Hub', Icons.agriculture_outlined, Icons.agriculture_rounded);
    }
    if (user != null && user.isTransporter) {
      return (
        'Dispatch',
        Icons.local_shipping_outlined,
        Icons.local_shipping_rounded,
      );
    }
    if (user != null && user.isAdmin) {
      return (
        'Admin',
        Icons.admin_panel_settings_outlined,
        Icons.admin_panel_settings_rounded,
      );
    }
    return ('Orders', Icons.receipt_long_outlined, Icons.receipt_long_rounded);
  }

  String _headerTitle() {
    if (_activeSubPage == 'farmer') return 'Farmer Hub';
    if (_activeSubPage == 'transporter') return 'Transporter GPS Dispatch';
    if (_activeSubPage == 'admin') return 'Admin Governance Portal';
    if (_activeSubPage == 'messages') return 'Messages & Email Inbox';
    if (_activeSubPage == 'support') return 'System Support';
    switch (_selectedIndex) {
      case 1:
        return 'AgroConnect Live';
      case 2:
        return _middleNavMeta().$1;
      case 3:
        return 'Your Basket';
      case 4:
        return 'Account & Dashboards';
      default:
        return 'AGROCONNECT';
    }
  }

  Widget? _renderSubPage() {
    switch (_activeSubPage) {
      case 'farmer':
        return FarmerHubView(
          repository: widget.farmerRepository,
          onOpenGoLive: () => setState(() {
            _activeSubPage = null;
            _selectedIndex = 1;
          }),
        );
      case 'transporter':
        return TransporterHubView(
          repository: widget.marketplaceRepository,
          initialDeliveryId: _focusedDeliveryId,
        );
      case 'admin':
        return AdminPortalView(repository: widget.adminRepository);
      case 'messages':
        return MessagesView(
          repository: widget.messagingRepository,
          authViewModel: widget.authViewModel,
          onRequestSignIn: () => _openAuthSheet(register: false),
          initialFarmerIdToChat: _chatFarmerId,
        );
      case 'support':
        return const SupportView();
      default:
        return null;
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: widget.authViewModel,
      builder: (context, _) {
        final middleMeta = _middleNavMeta();
        final subPage = _renderSubPage();
        final showTopBar = _selectedIndex != 0 || subPage != null;

        final pages = [
          HomeView(
            viewModel: widget.homeViewModel,
            authViewModel: widget.authViewModel,
            cartViewModel: widget.cartViewModel,
            marketplaceRepository: widget.marketplaceRepository,
            onOpenChatbot: _openChatbot,
            onNavigateTab: (idx) => setState(() {
              _activeSubPage = null;
              _selectedIndex = idx;
            }),
            onRequestSignIn: () => _openAuthSheet(register: false),
            onOpenNotifications: _openNotifications,
            onChatFarmer: (farmerId) => setState(() {
              _chatFarmerId = farmerId;
              _activeSubPage = 'messages';
            }),
          ),
          LiveView(
            homeViewModel: widget.homeViewModel,
            authViewModel: widget.authViewModel,
            marketplaceRepository: widget.marketplaceRepository,
            farmerRepository: widget.farmerRepository,
            cartViewModel: widget.cartViewModel,
            onRequestSignIn: () => _openAuthSheet(register: false),
          ),
          _buildMiddleRoleHub(),
          CartView(
            cartViewModel: widget.cartViewModel,
            authViewModel: widget.authViewModel,
            marketplaceRepository: widget.marketplaceRepository,
            onRequestSignIn: () => _openAuthSheet(register: false),
            onCheckoutCompleted: () => setState(() {
              _activeSubPage = null;
              _selectedIndex = 2;
            }),
          ),
          AccountView(
            authViewModel: widget.authViewModel,
            homeViewModel: widget.homeViewModel,
            apiBaseUrl: widget.marketplaceRepository.apiBaseUrl,
            onRequestSignIn: () => _openAuthSheet(register: false),
            onRequestRegister: () => _openAuthSheet(register: true),
            onOpenChatbot: () => _openChatbot(),
            onNavigateTab: (idx) => setState(() {
              _activeSubPage = null;
              _selectedIndex = idx;
            }),
            onOpenHub: _openHub,
            onOpenMessages: () => setState(() => _activeSubPage = 'messages'),
            onOpenNotifications: _openNotifications,
            onOpenSupport: () => setState(() => _activeSubPage = 'support'),
            onSignedOut: () {
              widget.cartViewModel.loadCart(
                authenticated: false,
                canPurchase: true,
              );
              setState(() => _activeSubPage = null);
            },
          ),
        ];

        return Scaffold(
          appBar: !showTopBar
              ? null
              : AppBar(
                  backgroundColor: AppColors.emerald950,
                  foregroundColor: Colors.white,
                  titleSpacing: 16,
                  leading: subPage != null
                      ? IconButton(
                          icon: const Icon(Icons.arrow_back_rounded),
                          onPressed: () => setState(() => _activeSubPage = null),
                        )
                      : null,
                  title: Text(
                    _headerTitle(),
                    style: const TextStyle(
                      fontSize: 17,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                  actions: [
                    IconButton(
                      tooltip: 'Notifications',
                      onPressed: _openNotifications,
                      icon: const Icon(Icons.notifications_none_rounded),
                    ),
                    IconButton(
                      tooltip: 'Messages',
                      onPressed: () =>
                          setState(() => _activeSubPage = 'messages'),
                      icon: const Icon(Icons.chat_bubble_outline_rounded),
                    ),
                  ],
                ),
          body: subPage ??
              IndexedStack(
                index: _selectedIndex,
                children: pages,
              ),
          floatingActionButton: FloatingActionButton.extended(
            onPressed: () => _openChatbot(),
            backgroundColor: AppColors.emerald600,
            foregroundColor: Colors.white,
            elevation: 4,
            icon: const Icon(Icons.smart_toy_rounded, size: 20),
            label: const Text(
              'Ask AgroBot',
              style: TextStyle(fontSize: 12.5, fontWeight: FontWeight.w800),
            ),
          ),
          bottomNavigationBar: NavigationBar(
            selectedIndex: _selectedIndex,
            height: 68,
            onDestinationSelected: (idx) => setState(() {
              _activeSubPage = null;
              _selectedIndex = idx;
            }),
            backgroundColor: Colors.white,
            surfaceTintColor: Colors.white,
            indicatorColor: AppColors.emerald100,
            destinations: [
              const NavigationDestination(
                icon: Icon(Icons.storefront_outlined),
                selectedIcon: Icon(
                  Icons.storefront_rounded,
                  color: AppColors.emerald900,
                ),
                label: 'Market',
              ),
              const NavigationDestination(
                icon: Icon(Icons.sensors_outlined),
                selectedIcon: Icon(
                  Icons.sensors_rounded,
                  color: AppColors.rose600,
                ),
                label: 'Live',
              ),
              NavigationDestination(
                icon: Icon(middleMeta.$2),
                selectedIcon: Icon(
                  middleMeta.$3,
                  color: AppColors.emerald900,
                ),
                label: middleMeta.$1,
              ),
              NavigationDestination(
                icon: ListenableBuilder(
                  listenable: widget.cartViewModel,
                  builder: (context, _) => Badge(
                    isLabelVisible:
                        widget.cartViewModel.canPurchase &&
                        widget.cartViewModel.totalItems > 0,
                    label: Text('${widget.cartViewModel.totalItems}'),
                    backgroundColor: AppColors.emerald600,
                    child: const Icon(Icons.shopping_bag_outlined),
                  ),
                ),
                selectedIcon: const Icon(
                  Icons.shopping_bag_rounded,
                  color: AppColors.emerald900,
                ),
                label: 'Cart',
              ),
              const NavigationDestination(
                icon: Icon(Icons.person_outline_rounded),
                selectedIcon: Icon(
                  Icons.person_rounded,
                  color: AppColors.emerald900,
                ),
                label: 'Account',
              ),
            ],
          ),
        );
      },
    );
  }
}
