import 'package:flutter_test/flutter_test.dart';
import 'package:material_ui/material_ui.dart';
import 'package:agroconnect_mobile/data/models/chatbot_models.dart';
import 'package:agroconnect_mobile/data/models/live_stream.dart';
import 'package:agroconnect_mobile/data/models/messaging_models.dart';
import 'package:agroconnect_mobile/data/models/order.dart';
import 'package:agroconnect_mobile/data/models/product.dart';
import 'package:agroconnect_mobile/data/models/user.dart';
import 'package:agroconnect_mobile/data/repositories/admin_repository.dart';
import 'package:agroconnect_mobile/data/repositories/auth_repository.dart';
import 'package:agroconnect_mobile/data/repositories/cart_repository.dart';
import 'package:agroconnect_mobile/data/repositories/chatbot_repository.dart';
import 'package:agroconnect_mobile/data/repositories/farmer_repository.dart';
import 'package:agroconnect_mobile/data/repositories/marketplace_repository.dart';
import 'package:agroconnect_mobile/data/repositories/messaging_repository.dart';
import 'package:agroconnect_mobile/data/services/api_client.dart';
import 'package:agroconnect_mobile/data/services/session_storage.dart';
import 'package:agroconnect_mobile/main.dart';
import 'package:agroconnect_mobile/ui/features/auth/auth_view_model.dart';
import 'package:agroconnect_mobile/ui/features/cart/cart_view_model.dart';
import 'package:agroconnect_mobile/ui/features/chatbot/chatbot_view_model.dart';
import 'package:agroconnect_mobile/ui/features/home/home_view_model.dart';
import 'package:agroconnect_mobile/ui/features/live/live_media_models.dart';
import 'package:agroconnect_mobile/ui/features/notifications/notifications_sheet.dart';

class _FakeMarketplaceRepository extends MarketplaceRepository {
  _FakeMarketplaceRepository() : super(apiClient: ApiClient());

  @override
  Future<List<Product>> fetchProducts({
    String? search,
    String? category,
    String? region,
    double? maxPrice,
  }) async {
    return const [
      Product(
        id: 1,
        farmerId: 1,
        name: 'Fresh Apem Plantain',
        category: 'Tubers & Roots',
        description: 'Sweet farm-fresh plantain from Western Region.',
        pricePesewas: 4500,
        priceGhs: 45.0,
        unit: 'bunch',
        quantity: 20,
        location: 'Takoradi, Western',
        availabilityStatus: 'available',
      ),
    ];
  }

  @override
  Future<List<Product>> fetchRecommendations({int limit = 6}) async => const [];

  @override
  Future<List<LiveStream>> fetchLiveStreams({String status = 'LIVE'}) async =>
      const [];

  @override
  Future<List<Order>> fetchOrders() async => const [];

  List<DeliveryRecord> _deliveries = const [
    DeliveryRecord(
      id: 77,
      orderId: 501,
      orderNumber: 'ORD-501',
      status: 'ASSIGNED',
      pickupLocation: 'Takoradi Farm Gate',
      deliveryLocation: '14 Harbour View, Takoradi',
      buyerName: 'Ama Buyer',
      buyerPhone: '0245556666',
      buyerEmail: 'ama@agroconnect.com',
      farmerName: 'Kofi Farm',
      farmerPhone: '0247778888',
      farmerContacts: [
        DeliveryFarmerContact(
          farmerId: 12,
          farmName: 'Kofi Organic Farms',
          farmerName: 'Kofi Mensah',
          phone: '0247778888',
          location: 'Takoradi Farm Gate',
        ),
      ],
    ),
  ];

  @override
  Future<List<DeliveryRecord>> fetchDeliveries() async =>
      List<DeliveryRecord>.from(_deliveries);

  @override
  Future<DeliveryRecord> respondToDelivery({
    required int deliveryId,
    required String decision,
    String? reason,
  }) async {
    final nextStatus = decision == 'ACCEPT' ? 'ACCEPTED' : 'DECLINED';
    final updated = DeliveryRecord(
      id: deliveryId,
      orderId: 501,
      orderNumber: 'ORD-501',
      status: nextStatus,
      myResponse: nextStatus,
      pickupLocation: 'Takoradi Farm Gate',
      deliveryLocation: '14 Harbour View, Takoradi',
      buyerName: 'Ama Buyer',
      buyerPhone: '0245556666',
      buyerEmail: 'ama@agroconnect.com',
      farmerName: 'Kofi Farm',
      farmerPhone: '0247778888',
      farmerContacts: const [
        DeliveryFarmerContact(
          farmerId: 12,
          farmName: 'Kofi Organic Farms',
          farmerName: 'Kofi Mensah',
          phone: '0247778888',
          location: 'Takoradi Farm Gate',
        ),
      ],
    );
    _deliveries = [updated];
    return updated;
  }
}

class _FakeMessagingRepository extends MessagingRepository {
  _FakeMessagingRepository() : super(apiClient: ApiClient());

  @override
  Future<List<NotificationItem>> fetchNotifications({int limit = 25}) async =>
      const [
        NotificationItem(
          id: 9,
          title: 'New Delivery Request: ORD-501',
          message:
              'Ama Buyer purchased Fresh Plantain and completed payment. Will you accept to deliver?',
          link: '/deliveries?delivery_id=77',
          isRead: false,
        ),
      ];

  @override
  Future<void> markNotificationRead(int notificationId) async {}
}

class _FakeAuthRepository extends AuthRepository {
  _FakeAuthRepository({AppUser? initialUser})
      : _initialUser = initialUser,
        super(apiClient: ApiClient(), storage: SessionStorage());

  final AppUser? _initialUser;

  @override
  Future<AppUser?> restoreSession() async => _initialUser;
}

class _FakeChatbotRepository extends ChatbotRepository {
  _FakeChatbotRepository() : super(apiClient: ApiClient());

  @override
  Future<ChatbotResponse> ask({required String message, String? region}) async {
    return const ChatbotResponse(
      reply: 'Here are fresh listings matching your request.',
      intent: 'product_search',
      suggestions: ['Show cheapest fresh produce'],
    );
  }
}

AgroConnectApp _buildTestApp({AppUser? user}) {
  final apiClient = ApiClient();
  final marketplaceRepo = _FakeMarketplaceRepository();
  final authVm = AuthViewModel(
    authRepository: _FakeAuthRepository(initialUser: user),
  );
  final homeVm = HomeViewModel(repository: marketplaceRepo);
  final cartVm = CartViewModel(
    cartRepository: CartRepository(apiClient: apiClient),
  );
  final chatVm = ChatbotViewModel(repository: _FakeChatbotRepository());

  return AgroConnectApp(
    authViewModel: authVm,
    homeViewModel: homeVm,
    cartViewModel: cartVm,
    chatbotViewModel: chatVm,
    marketplaceRepository: marketplaceRepo,
    farmerRepository: FarmerRepository(apiClient: apiClient),
    adminRepository: AdminRepository(apiClient: apiClient),
    messagingRepository: MessagingRepository(apiClient: apiClient),
  );
}

void main() {
  testWidgets('Home screen renders mobile UI, produce, and AgroBot sheet',
      (WidgetTester tester) async {
    tester.view.physicalSize = const Size(412, 892);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final app = _buildTestApp();
    await app.homeViewModel.loadAll();

    await tester.pumpWidget(app);
    await tester.pumpAndSettle();

    expect(find.text('Fresh harvests, straight from farms'), findsOneWidget);
    expect(find.text('Ask AgroBot'), findsOneWidget);

    await tester.scrollUntilVisible(
      find.text('Fresh Apem Plantain'),
      250.0,
      scrollable: find.byType(Scrollable).first,
    );
    expect(find.text('Fresh Apem Plantain'), findsOneWidget);

    await tester.tap(find.text('Ask AgroBot'));
    await tester.pumpAndSettle();

    expect(find.text('AgroBot AI'), findsOneWidget);
  });

  testWidgets('Desktop viewport renders inside mobile phone preview frame',
      (WidgetTester tester) async {
    tester.view.physicalSize = const Size(1280, 900);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final app = _buildTestApp();
    await app.homeViewModel.loadAll();

    await tester.pumpWidget(app);
    await tester.pumpAndSettle();

    expect(find.text('Mobile Application • Flutter'), findsOneWidget);
    expect(find.text('Expand'), findsOneWidget);
    expect(find.text('Fresh harvests, straight from farms'), findsOneWidget);
  });

  testWidgets('Account tab exposes all role dashboards and live studio',
      (WidgetTester tester) async {
    tester.view.physicalSize = const Size(412, 892);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    final app = _buildTestApp();
    await app.homeViewModel.loadAll();

    await tester.pumpWidget(app);
    await tester.pumpAndSettle();

    await tester.tap(find.text('Account'));
    await tester.pumpAndSettle();

    expect(find.text('Buyer Dashboard & Orders'), findsOneWidget);
    expect(find.text('Farmer Hub & Go Live Studio'), findsOneWidget);
    expect(find.text('Transporter GPS Dispatch Hub'), findsOneWidget);
    expect(find.text('Messages & Email Inbox'), findsOneWidget);

    await tester.tap(find.text('Live'));
    await tester.pumpAndSettle();
    expect(find.text('Go Live'), findsOneWidget);
  });

  testWidgets('Farmer sees purchasing restricted and lock icon on cart controls',
      (WidgetTester tester) async {
    tester.view.physicalSize = const Size(412, 892);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    const farmerUser = AppUser(
      id: 10,
      email: 'farmer@agroconnect.com',
      fullName: 'Kofi Mensah',
      role: 'farmer',
    );
    final app = _buildTestApp(user: farmerUser);
    await app.authViewModel.initialize();
    await app.cartViewModel.loadCart(
      authenticated: true,
      canPurchase: farmerUser.canPurchase,
    );
    await app.homeViewModel.loadAll();

    await tester.pumpWidget(app);
    await tester.pumpAndSettle();

    expect(find.byIcon(Icons.lock_outline_rounded), findsWidgets);

    await tester.tap(find.text('Cart'));
    await tester.pumpAndSettle();

    expect(find.text('Purchasing Restricted'), findsOneWidget);
  });

  testWidgets('Transporter hub displays farmer and buyer contacts',
      (WidgetTester tester) async {
    tester.view.physicalSize = const Size(412, 892);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    const transporterUser = AppUser(
      id: 20,
      email: 'transporter@agroconnect.com',
      fullName: 'Kwesi Driver',
      role: 'delivery_agent',
    );
    final app = _buildTestApp(user: transporterUser);
    await app.authViewModel.initialize();
    await app.homeViewModel.loadAll();

    await tester.pumpWidget(app);
    await tester.pumpAndSettle();

    await tester.tap(find.text('Account'));
    await tester.pumpAndSettle();
    await tester.tap(find.text('Transporter GPS Dispatch Hub'));
    await tester.pumpAndSettle();

    expect(find.text('FARMER CONTACT (PICKUP)'), findsOneWidget);
    expect(find.text('BUYER CONTACT (DROP-OFF)'), findsOneWidget);
    expect(find.textContaining('0247778888'), findsWidgets);
    expect(find.textContaining('0245556666'), findsWidgets);
    expect(find.text('Accept Delivery'), findsOneWidget);
    expect(find.text('Decline'), findsOneWidget);

    await tester.tap(find.text('Accept Delivery'));
    await tester.pumpAndSettle();
    expect(find.text('Confirm Picked Up'), findsOneWidget);
  });

  testWidgets('NotificationsSheet shows Accept and Decline for delivery offer',
      (WidgetTester tester) async {
    tester.view.physicalSize = const Size(412, 892);
    tester.view.devicePixelRatio = 1.0;
    addTearDown(tester.view.resetPhysicalSize);
    addTearDown(tester.view.resetDevicePixelRatio);

    int? openedDeliveryId;
    await tester.pumpWidget(
      MaterialApp(
        home: Scaffold(
          body: Builder(
            builder: (context) => Center(
              child: ElevatedButton(
                onPressed: () {
                  showModalBottomSheet<void>(
                    context: context,
                    isScrollControlled: true,
                    builder: (_) => NotificationsSheet(
                      repository: _FakeMessagingRepository(),
                      marketplaceRepository: _FakeMarketplaceRepository(),
                      canRespondDeliveries: true,
                      onNavigateLink: (_) {},
                      onOpenDelivery: (id) => openedDeliveryId = id,
                    ),
                  );
                },
                child: const Text('Open Notifications'),
              ),
            ),
          ),
        ),
      ),
    );
    await tester.tap(find.text('Open Notifications'));
    await tester.pumpAndSettle();

    expect(find.text('New Delivery Request: ORD-501'), findsOneWidget);
    expect(find.text('Accept Delivery'), findsOneWidget);
    expect(find.text('Decline'), findsOneWidget);

    await tester.tap(find.text('Accept Delivery'));
    await tester.pumpAndSettle();
    expect(openedDeliveryId, 77);
  });

  test('buildLiveWebSocketUrl derives ws/wss correctly and parses token payload',
      () {
    final httpWs = buildLiveWebSocketUrl(
      apiBaseUrl: 'http://10.38.223.219:8000/api',
      streamId: 42,
      streamToken: 'abc.def+1',
    );
    expect(
      httpWs,
      'ws://10.38.223.219:8000/api/live/ws/42?stream_token=abc.def%2B1',
    );

    final httpsWs = buildLiveWebSocketUrl(
      apiBaseUrl: 'https://demo.trycloudflare.com/api/',
      streamId: 7,
      streamToken: 'tok.sig',
    );
    expect(
      httpsWs,
      'wss://demo.trycloudflare.com/api/live/ws/7?stream_token=tok.sig',
    );

    final parsed = LiveTokenPayload.fromJson({
      'stream_id': 7,
      'channel_name': 'farm-7',
      'provider': 'webrtc_signaling',
      'role': 'host',
      'uid': 10,
      'token': 'tok.sig',
      'can_publish': true,
    });
    expect(parsed.streamId, 7);
    expect(parsed.role, 'host');
    expect(parsed.canPublish, isTrue);
  });
}
