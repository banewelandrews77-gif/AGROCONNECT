import 'package:material_ui/material_ui.dart';
import 'data/repositories/admin_repository.dart';
import 'data/repositories/auth_repository.dart';
import 'data/repositories/cart_repository.dart';
import 'data/repositories/chatbot_repository.dart';
import 'data/repositories/farmer_repository.dart';
import 'data/repositories/marketplace_repository.dart';
import 'data/repositories/messaging_repository.dart';
import 'data/services/api_client.dart';
import 'data/services/session_storage.dart';
import 'ui/app_shell.dart';
import 'ui/core/app_theme.dart';
import 'ui/core/mobile_device_frame.dart';
import 'ui/features/auth/auth_view_model.dart';
import 'ui/features/cart/cart_view_model.dart';
import 'ui/features/chatbot/chatbot_view_model.dart';
import 'ui/features/home/home_view_model.dart';

void main() {
  WidgetsFlutterBinding.ensureInitialized();

  final apiClient = ApiClient();
  final storage = SessionStorage();

  final authRepository = AuthRepository(apiClient: apiClient, storage: storage);
  final marketplaceRepository = MarketplaceRepository(apiClient: apiClient);
  final cartRepository = CartRepository(apiClient: apiClient);
  final chatbotRepository = ChatbotRepository(apiClient: apiClient);
  final farmerRepository = FarmerRepository(apiClient: apiClient);
  final adminRepository = AdminRepository(apiClient: apiClient);
  final messagingRepository = MessagingRepository(apiClient: apiClient);

  final authViewModel = AuthViewModel(authRepository: authRepository);
  final homeViewModel = HomeViewModel(repository: marketplaceRepository);
  final cartViewModel = CartViewModel(cartRepository: cartRepository);
  final chatbotViewModel = ChatbotViewModel(repository: chatbotRepository);

  authViewModel.initialize().then((_) {
    final user = authViewModel.user;
    cartViewModel.loadCart(
      authenticated: user != null,
      canPurchase: user?.canPurchase ?? true,
    );
    if (user != null) {
      chatbotViewModel.resetConversation(firstName: user.firstName);
    }
  });
  homeViewModel.loadAll();

  runApp(
    AgroConnectApp(
      authViewModel: authViewModel,
      homeViewModel: homeViewModel,
      cartViewModel: cartViewModel,
      chatbotViewModel: chatbotViewModel,
      marketplaceRepository: marketplaceRepository,
      farmerRepository: farmerRepository,
      adminRepository: adminRepository,
      messagingRepository: messagingRepository,
    ),
  );
}

class AgroConnectApp extends StatelessWidget {
  const AgroConnectApp({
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
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'AGROCONNECT',
      debugShowCheckedModeBanner: false,
      theme: AppTheme.light(),
      builder: (context, child) {
        return MobileDeviceFrame(
          child: child ?? const SizedBox.shrink(),
        );
      },
      home: AppShell(
        authViewModel: authViewModel,
        homeViewModel: homeViewModel,
        cartViewModel: cartViewModel,
        chatbotViewModel: chatbotViewModel,
        marketplaceRepository: marketplaceRepository,
        farmerRepository: farmerRepository,
        adminRepository: adminRepository,
        messagingRepository: messagingRepository,
      ),
    );
  }
}
