import 'package:flutter/services.dart';
import 'package:material_ui/material_ui.dart';
import '../../core/app_theme.dart';
import '../../core/external_link.dart';

class SupportView extends StatelessWidget {
  const SupportView({super.key});

  static const String supportEmail = 'agroconnect55@gmail.com';
  static const String supportPhoneLocal = '0595934551';
  static const String supportPhoneIntl = '+233595934551';
  static const String whatsappUrl =
      'https://wa.me/233595934551?text=Hello%20AGROCONNECT%20Support%2C%20I%20need%20help%20with%20my%20account.';

  Future<void> _copy(BuildContext context, String value, String label) async {
    await Clipboard.setData(ClipboardData(text: value));
    if (!context.mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text('$label copied: $value'),
        behavior: SnackBarBehavior.floating,
        backgroundColor: AppColors.emerald700,
      ),
    );
  }

  Future<void> _launch(BuildContext context, String url, String fallback) async {
    final ok = await openExternalUrl(url);
    if (!ok && context.mounted) {
      await _copy(context, fallback, 'Contact');
    }
  }

  @override
  Widget build(BuildContext context) {
    return ListView(
      padding: const EdgeInsets.fromLTRB(16, 12, 16, 100),
      children: [
        // Hero Header
        Container(
          padding: const EdgeInsets.all(20),
          decoration: BoxDecoration(
            gradient: const LinearGradient(
              colors: [AppColors.emerald950, AppColors.teal600],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
            borderRadius: BorderRadius.circular(24),
          ),
          child: const Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Icon(Icons.support_agent_rounded, color: Colors.white, size: 28),
                  SizedBox(width: 10),
                  Expanded(
                    child: Text(
                      'System Support',
                      style: TextStyle(
                        fontSize: 20,
                        fontWeight: FontWeight.w900,
                        color: Colors.white,
                      ),
                    ),
                  ),
                ],
              ),
              SizedBox(height: 8),
              Text(
                'Need help with OTP verification, orders, deliveries, Paystack payments, or live video? Contact us anytime via WhatsApp, call, or email.',
                style: TextStyle(
                  fontSize: 12.5,
                  color: Colors.white70,
                  height: 1.4,
                ),
              ),
            ],
          ),
        ),
        const SizedBox(height: 16),

        // WhatsApp Card
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    CircleAvatar(
                      backgroundColor: AppColors.emerald50,
                      foregroundColor: AppColors.emerald700,
                      child: Icon(Icons.chat_rounded),
                    ),
                    SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'WhatsApp Support',
                            style: TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          Text(
                            supportPhoneLocal,
                            style: TextStyle(
                              fontSize: 12.5,
                              color: AppColors.slate500,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: FilledButton.icon(
                        onPressed: () => _launch(
                          context,
                          whatsappUrl,
                          supportPhoneLocal,
                        ),
                        style: FilledButton.styleFrom(
                          backgroundColor: AppColors.emerald600,
                        ),
                        icon: const Icon(Icons.chat_rounded, size: 18),
                        label: const Text('Chat on WhatsApp'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    IconButton.outlined(
                      tooltip: 'Copy phone number',
                      onPressed: () => _copy(
                        context,
                        supportPhoneLocal,
                        'Phone number',
                      ),
                      icon: const Icon(Icons.copy_rounded, size: 18),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 10),

        // Call Card
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    CircleAvatar(
                      backgroundColor: Color(0xFFE0F2FE),
                      foregroundColor: AppColors.blue600,
                      child: Icon(Icons.call_rounded),
                    ),
                    SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Call Support',
                            style: TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          Text(
                            supportPhoneLocal,
                            style: TextStyle(
                              fontSize: 12.5,
                              color: AppColors.slate500,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: FilledButton.icon(
                        onPressed: () => _launch(
                          context,
                          'tel:$supportPhoneIntl',
                          supportPhoneLocal,
                        ),
                        style: FilledButton.styleFrom(
                          backgroundColor: AppColors.slate900,
                        ),
                        icon: const Icon(Icons.call_rounded, size: 18),
                        label: const Text('Call $supportPhoneLocal'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    IconButton.outlined(
                      tooltip: 'Copy phone number',
                      onPressed: () => _copy(
                        context,
                        supportPhoneLocal,
                        'Phone number',
                      ),
                      icon: const Icon(Icons.copy_rounded, size: 18),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 10),

        // Email Card
        Card(
          child: Padding(
            padding: const EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    CircleAvatar(
                      backgroundColor: Color(0xFFFEF3C7),
                      foregroundColor: AppColors.amber500,
                      child: Icon(Icons.email_outlined),
                    ),
                    SizedBox(width: 12),
                    Expanded(
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          Text(
                            'Email Support',
                            style: TextStyle(
                              fontSize: 15,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          Text(
                            supportEmail,
                            style: TextStyle(
                              fontSize: 12.5,
                              color: AppColors.slate500,
                              fontWeight: FontWeight.w600,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                Row(
                  children: [
                    Expanded(
                      child: FilledButton.icon(
                        onPressed: () => _launch(
                          context,
                          'mailto:$supportEmail?subject=AGROCONNECT%20Support%20Request',
                          supportEmail,
                        ),
                        style: FilledButton.styleFrom(
                          backgroundColor: AppColors.amber500,
                        ),
                        icon: const Icon(Icons.email_outlined, size: 18),
                        label: const Text('Send Email'),
                      ),
                    ),
                    const SizedBox(width: 8),
                    IconButton.outlined(
                      tooltip: 'Copy email address',
                      onPressed: () => _copy(
                        context,
                        supportEmail,
                        'Support email',
                      ),
                      icon: const Icon(Icons.copy_rounded, size: 18),
                    ),
                  ],
                ),
              ],
            ),
          ),
        ),
        const SizedBox(height: 14),

        // Hours & Security Note
        const Card(
          child: Padding(
            padding: EdgeInsets.all(16),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Row(
                  children: [
                    Icon(Icons.schedule_rounded, size: 18, color: AppColors.emerald700),
                    SizedBox(width: 8),
                    Text(
                      'Support Hours',
                      style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                    ),
                  ],
                ),
                SizedBox(height: 6),
                Text(
                  'Monday – Saturday: 8:00 AM – 6:00 PM (GMT)',
                  style: TextStyle(fontSize: 12.5, color: AppColors.slate700),
                ),
                SizedBox(height: 12),
                Row(
                  children: [
                    Icon(Icons.shield_outlined, size: 18, color: AppColors.blue600),
                    SizedBox(width: 8),
                    Text(
                      'Security Notice',
                      style: TextStyle(fontWeight: FontWeight.w800, fontSize: 14),
                    ),
                  ],
                ),
                SizedBox(height: 6),
                Text(
                  'AGROCONNECT support will never ask for your password, OTP code, or Mobile Money PIN.',
                  style: TextStyle(fontSize: 12.5, color: AppColors.slate700),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }
}
