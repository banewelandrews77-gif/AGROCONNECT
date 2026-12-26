import 'package:material_ui/material_ui.dart';
import '../../core/app_theme.dart';
import '../home/home_view_model.dart';
import 'auth_view_model.dart';

class AccountView extends StatelessWidget {
  const AccountView({
    super.key,
    required this.authViewModel,
    required this.homeViewModel,
    required this.apiBaseUrl,
    required this.onRequestSignIn,
    required this.onRequestRegister,
    required this.onOpenChatbot,
    required this.onNavigateTab,
    required this.onOpenHub,
    required this.onOpenMessages,
    required this.onOpenNotifications,
    required this.onOpenSupport,
    required this.onSignedOut,
  });

  final AuthViewModel authViewModel;
  final HomeViewModel homeViewModel;
  final String apiBaseUrl;
  final VoidCallback onRequestSignIn;
  final VoidCallback onRequestRegister;
  final VoidCallback onOpenChatbot;
  final ValueChanged<int> onNavigateTab;
  final ValueChanged<String> onOpenHub;
  final VoidCallback onOpenMessages;
  final VoidCallback onOpenNotifications;
  final VoidCallback onOpenSupport;
  final VoidCallback onSignedOut;

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([authViewModel, homeViewModel]),
      builder: (context, _) {
        final user = authViewModel.user;

        return ListView(
          padding: const EdgeInsets.fromLTRB(16, 12, 16, 100),
          children: [
            // Profile Card
            Container(
              padding: const EdgeInsets.all(20),
              decoration: BoxDecoration(
                gradient: const LinearGradient(
                  colors: [AppColors.emerald950, Color(0xFF0F766E)],
                  begin: Alignment.topLeft,
                  end: Alignment.bottomRight,
                ),
                borderRadius: BorderRadius.circular(24),
              ),
              child: user == null
                  ? Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        const Text(
                          'Welcome to AGROCONNECT',
                          style: TextStyle(
                            fontSize: 18,
                            fontWeight: FontWeight.w900,
                            color: Colors.white,
                          ),
                        ),
                        const SizedBox(height: 6),
                        const Text(
                          'Sign in to access Buyer Orders, Farmer Hub, Transporter Dispatch, or Admin Governance.',
                          style: TextStyle(fontSize: 12.5, color: Colors.white70),
                        ),
                        const SizedBox(height: 16),
                        Row(
                          children: [
                            Expanded(
                              child: FilledButton(
                                onPressed: onRequestSignIn,
                                style: FilledButton.styleFrom(
                                  backgroundColor: Colors.white,
                                  foregroundColor: AppColors.emerald950,
                                ),
                                child: const Text(
                                  'Sign In',
                                  style: TextStyle(fontWeight: FontWeight.w800),
                                ),
                              ),
                            ),
                            const SizedBox(width: 10),
                            Expanded(
                              child: OutlinedButton(
                                onPressed: onRequestRegister,
                                style: OutlinedButton.styleFrom(
                                  foregroundColor: Colors.white,
                                  side: const BorderSide(color: Colors.white54),
                                ),
                                child: const Text(
                                  'Register',
                                  style: TextStyle(fontWeight: FontWeight.w800),
                                ),
                              ),
                            ),
                          ],
                        ),
                      ],
                    )
                  : Row(
                      children: [
                        CircleAvatar(
                          radius: 28,
                          backgroundColor: AppColors.emerald500,
                          child: Text(
                            user.firstName[0].toUpperCase(),
                            style: const TextStyle(
                              fontSize: 22,
                              fontWeight: FontWeight.w900,
                              color: Colors.white,
                            ),
                          ),
                        ),
                        const SizedBox(width: 14),
                        Expanded(
                          child: Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            children: [
                              Text(
                                user.fullName,
                                style: const TextStyle(
                                  fontSize: 17,
                                  fontWeight: FontWeight.w900,
                                  color: Colors.white,
                                ),
                              ),
                              Text(
                                user.email,
                                style: const TextStyle(
                                  fontSize: 12,
                                  color: Colors.white70,
                                ),
                              ),
                              const SizedBox(height: 6),
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 9,
                                  vertical: 3,
                                ),
                                decoration: BoxDecoration(
                                  color: Colors.white.withValues(alpha: 0.16),
                                  borderRadius: BorderRadius.circular(999),
                                ),
                                child: Text(
                                  user.displayRole.toUpperCase(),
                                  style: const TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w800,
                                    color: AppColors.emerald100,
                                  ),
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ),
            ),

            const SizedBox(height: 18),
            const Text(
              'ROLE DASHBOARDS & WORKSPACES',
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w800,
                color: AppColors.slate400,
                letterSpacing: 0.6,
              ),
            ),
            const SizedBox(height: 8),

            Card(
              child: Column(
                children: [
                  ListTile(
                    leading: const Icon(
                      Icons.receipt_long_outlined,
                      color: AppColors.emerald600,
                    ),
                    title: const Text(
                      'Buyer Dashboard & Orders',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: const Text('Track purchases, reviews & receipts'),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => onOpenHub('buyer'),
                  ),
                  if (user == null || user.isFarmer || user.isAdmin) ...[
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(
                        Icons.agriculture_rounded,
                        color: AppColors.emerald700,
                      ),
                      title: const Text(
                        'Farmer Hub & Go Live Studio',
                        style: TextStyle(fontWeight: FontWeight.w700),
                      ),
                      subtitle: const Text(
                        'Manage produce, fulfill orders & Paystack payouts',
                      ),
                      trailing: const Icon(Icons.chevron_right_rounded),
                      onTap: () => onOpenHub('farmer'),
                    ),
                  ],
                  const Divider(height: 1),
                  ListTile(
                    leading: const Icon(
                      Icons.local_shipping_outlined,
                      color: AppColors.blue600,
                    ),
                    title: const Text(
                      'Transporter GPS Dispatch Hub',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: const Text(
                      'Update delivery status & push Ghana GPS checkpoints',
                    ),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => onOpenHub('transporter'),
                  ),
                  if (user != null && user.isAdmin) ...[
                    const Divider(height: 1),
                    ListTile(
                      leading: const Icon(
                        Icons.admin_panel_settings_outlined,
                        color: AppColors.violet600,
                      ),
                      title: const Text(
                        'Admin Governance Portal',
                        style: TextStyle(fontWeight: FontWeight.w700),
                      ),
                      subtitle: const Text(
                        'Approve listings, users, live mod & integrations',
                      ),
                      trailing: const Icon(Icons.chevron_right_rounded),
                      onTap: () => onOpenHub('admin'),
                    ),
                  ],
                ],
              ),
            ),

            const SizedBox(height: 16),
            const Text(
              'COMMUNICATION & AI',
              style: TextStyle(
                fontSize: 11,
                fontWeight: FontWeight.w800,
                color: AppColors.slate400,
                letterSpacing: 0.6,
              ),
            ),
            const SizedBox(height: 8),

            Card(
              child: Column(
                children: [
                  ListTile(
                    leading: const Icon(
                      Icons.chat_bubble_outline_rounded,
                      color: AppColors.emerald600,
                    ),
                    title: const Text(
                      'Messages & Email Inbox',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: const Text('Direct farm chat & SMTP/IMAP inbox'),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: onOpenMessages,
                  ),
                  const Divider(height: 1),
                  ListTile(
                    leading: const Icon(
                      Icons.notifications_none_rounded,
                      color: AppColors.amber500,
                    ),
                    title: const Text(
                      'Notifications & Live Alerts',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: const Text('View live broadcast & approval alerts'),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: onOpenNotifications,
                  ),
                  const Divider(height: 1),
                  ListTile(
                    leading: const Icon(
                      Icons.smart_toy_outlined,
                      color: AppColors.emerald600,
                    ),
                    title: const Text(
                      'AgroBot AI Assistant',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: const Text('Ask for prices, crops & order status'),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: onOpenChatbot,
                  ),
                  const Divider(height: 1),
                  ListTile(
                    leading: const Icon(
                      Icons.sensors_rounded,
                      color: AppColors.rose600,
                    ),
                    title: const Text(
                      'AgroConnect Live & Go Live',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: const Text('Watch or broadcast live harvests'),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => onNavigateTab(1),
                  ),
                  const Divider(height: 1),
                  ListTile(
                    leading: const Icon(
                      Icons.support_agent_rounded,
                      color: AppColors.teal600,
                    ),
                    title: const Text(
                      'System Support & Help',
                      style: TextStyle(fontWeight: FontWeight.w700),
                    ),
                    subtitle: const Text('Call / WhatsApp 0595934551 • Email'),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: onOpenSupport,
                  ),
                ],
              ),
            ),

            const SizedBox(height: 16),
            Card(
              child: ListTile(
                leading: Icon(
                  homeViewModel.isOfflineDemo
                      ? Icons.cloud_off_rounded
                      : Icons.cloud_done_rounded,
                  color: homeViewModel.isOfflineDemo
                      ? AppColors.amber500
                      : AppColors.emerald600,
                ),
                title: Text(
                  homeViewModel.isOfflineDemo
                      ? 'Offline Preview Mode'
                      : 'Connected to AGROCONNECT',
                  style: const TextStyle(fontWeight: FontWeight.w700),
                ),
                subtitle: Text(
                  homeViewModel.isOfflineDemo
                      ? 'Check your internet connection and refresh'
                      : 'Tap refresh to sync latest harvests',
                  style: const TextStyle(fontSize: 11.5),
                ),
                trailing: IconButton(
                  onPressed: homeViewModel.loadAll,
                  icon: const Icon(Icons.refresh_rounded),
                ),
              ),
            ),

            if (user != null) ...[
              const SizedBox(height: 16),
              OutlinedButton.icon(
                onPressed: () async {
                  await authViewModel.logout();
                  onSignedOut();
                },
                style: OutlinedButton.styleFrom(
                  foregroundColor: AppColors.rose600,
                  side: const BorderSide(color: AppColors.rose600),
                  padding: const EdgeInsets.symmetric(vertical: 14),
                  shape: RoundedRectangleBorder(
                    borderRadius: BorderRadius.circular(16),
                  ),
                ),
                icon: const Icon(Icons.logout_rounded),
                label: const Text(
                  'Sign Out',
                  style: TextStyle(fontWeight: FontWeight.w800),
                ),
              ),
            ],
          ],
        );
      },
    );
  }
}
