import 'dart:math' as math;
import 'package:material_ui/material_ui.dart';
import 'app_theme.dart';

/// Presents an authentic edge-to-edge mobile viewport on phones, and wraps the
/// app inside a flagship smartphone frame when previewed on desktop/web screens
/// (Windows, macOS, Chrome) so every screen, modal sheet, and bottom bar renders
/// with true mobile proportions.
class MobileDeviceFrame extends StatefulWidget {
  const MobileDeviceFrame({
    super.key,
    required this.child,
  });

  final Widget child;

  @override
  State<MobileDeviceFrame> createState() => _MobileDeviceFrameState();
}

class _MobileDeviceFrameState extends State<MobileDeviceFrame> {
  bool _phonePreviewEnabled = true;

  String _clockLabel() {
    final now = DateTime.now();
    final hh = now.hour.toString().padLeft(2, '0');
    final mm = now.minute.toString().padLeft(2, '0');
    return '$hh:$mm';
  }

  @override
  Widget build(BuildContext context) {
    return LayoutBuilder(
      builder: (context, constraints) {
        final isDesktopViewport = constraints.maxWidth > 540;
        if (!isDesktopViewport || !_phonePreviewEnabled) {
          return Stack(
            children: [
              widget.child,
              if (isDesktopViewport && !_phonePreviewEnabled)
                Positioned(
                  top: 12,
                  right: 12,
                  child: SafeArea(
                    child: Material(
                      color: AppColors.slate900.withValues(alpha: 0.85),
                      borderRadius: BorderRadius.circular(999),
                      child: InkWell(
                        onTap: () => setState(() => _phonePreviewEnabled = true),
                        borderRadius: BorderRadius.circular(999),
                        child: const Padding(
                          padding: EdgeInsets.symmetric(
                            horizontal: 12,
                            vertical: 8,
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              Icon(
                                Icons.smartphone_rounded,
                                size: 15,
                                color: AppColors.emerald500,
                              ),
                              SizedBox(width: 6),
                              Text(
                                'Phone View',
                                style: TextStyle(
                                  fontSize: 11,
                                  fontWeight: FontWeight.w700,
                                  color: Colors.white,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ),
                    ),
                  ),
                ),
            ],
          );
        }

        final phoneWidth = math.min(406.0, constraints.maxWidth - 32);
        final phoneHeight = math.min(844.0, constraints.maxHeight - 28);
        final mq = MediaQuery.of(context);

        return Container(
          decoration: const BoxDecoration(
            gradient: LinearGradient(
              colors: [
                Color(0xFF041C16),
                Color(0xFF0B2E26),
                Color(0xFF0F172A),
              ],
              begin: Alignment.topLeft,
              end: Alignment.bottomRight,
            ),
          ),
          child: Stack(
            children: [
              // Subtle top-left brand badge on desktop backdrop
              if (constraints.maxWidth > 760)
                Positioned(
                  top: 24,
                  left: 28,
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Container(
                            width: 34,
                            height: 34,
                            decoration: BoxDecoration(
                              color: AppColors.emerald600,
                              borderRadius: BorderRadius.circular(10),
                            ),
                            child: const Icon(
                              Icons.eco_rounded,
                              color: Colors.white,
                              size: 20,
                            ),
                          ),
                          const SizedBox(width: 10),
                          const Text(
                            'AGROCONNECT',
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w900,
                              color: Colors.white,
                              letterSpacing: 0.5,
                              decoration: TextDecoration.none,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 6),
                      const Text(
                        'Mobile Application • Flutter',
                        style: TextStyle(
                          fontSize: 12,
                          color: Colors.white60,
                          fontWeight: FontWeight.w500,
                          decoration: TextDecoration.none,
                        ),
                      ),
                    ],
                  ),
                ),

              // Top-right Expand Toggle
              Positioned(
                top: 20,
                right: 24,
                child: Material(
                  color: Colors.white.withValues(alpha: 0.1),
                  borderRadius: BorderRadius.circular(999),
                  child: InkWell(
                    onTap: () => setState(() => _phonePreviewEnabled = false),
                    borderRadius: BorderRadius.circular(999),
                    child: Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 12,
                        vertical: 8,
                      ),
                      decoration: BoxDecoration(
                        borderRadius: BorderRadius.circular(999),
                        border: Border.all(
                          color: Colors.white.withValues(alpha: 0.18),
                        ),
                      ),
                      child: const Row(
                        mainAxisSize: MainAxisSize.min,
                        children: [
                          Icon(
                            Icons.open_in_full_rounded,
                            size: 14,
                            color: Colors.white70,
                          ),
                          SizedBox(width: 6),
                          Text(
                            'Expand',
                            style: TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: Colors.white,
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
                ),
              ),

              // Centered Smartphone Chassis
              Center(
                child: Container(
                  width: phoneWidth,
                  height: phoneHeight,
                  padding: const EdgeInsets.all(9),
                  decoration: BoxDecoration(
                    color: const Color(0xFF111827),
                    borderRadius: BorderRadius.circular(46),
                    border: Border.all(
                      color: const Color(0xFF334155),
                      width: 2.2,
                    ),
                    boxShadow: const [
                      BoxShadow(
                        color: Color(0x77000000),
                        blurRadius: 42,
                        offset: Offset(0, 22),
                      ),
                    ],
                  ),
                  child: ClipRRect(
                    borderRadius: BorderRadius.circular(37),
                    child: Column(
                      children: [
                        // Dedicated Smartphone Status Bar & Dynamic Island
                        Container(
                          height: 30,
                          color: AppColors.emerald950,
                          padding: const EdgeInsets.symmetric(horizontal: 20),
                          child: Row(
                            mainAxisAlignment: MainAxisAlignment.spaceBetween,
                            children: [
                              Text(
                                _clockLabel(),
                                style: const TextStyle(
                                  fontSize: 11.5,
                                  fontWeight: FontWeight.w800,
                                  color: Colors.white,
                                  decoration: TextDecoration.none,
                                ),
                              ),
                              Container(
                                width: 82,
                                height: 18,
                                decoration: BoxDecoration(
                                  color: Colors.black,
                                  borderRadius: BorderRadius.circular(999),
                                ),
                              ),
                              const Row(
                                mainAxisSize: MainAxisSize.min,
                                children: [
                                  Icon(
                                    Icons.signal_cellular_alt_rounded,
                                    size: 13,
                                    color: Colors.white,
                                  ),
                                  SizedBox(width: 4),
                                  Icon(
                                    Icons.wifi_rounded,
                                    size: 13,
                                    color: Colors.white,
                                  ),
                                  SizedBox(width: 4),
                                  Icon(
                                    Icons.battery_full_rounded,
                                    size: 14,
                                    color: Colors.white,
                                  ),
                                ],
                              ),
                            ],
                          ),
                        ),
                        Expanded(
                          child: MediaQuery(
                            data: mq.copyWith(
                              size: Size(phoneWidth - 18, phoneHeight - 48),
                              padding: const EdgeInsets.only(bottom: 10),
                              viewPadding: const EdgeInsets.only(bottom: 10),
                            ),
                            child: Stack(
                              children: [
                                Positioned.fill(child: widget.child),
                                Positioned(
                                  bottom: 4,
                                  left: 0,
                                  right: 0,
                                  child: IgnorePointer(
                                    child: Center(
                                      child: Container(
                                        width: 108,
                                        height: 4,
                                        decoration: BoxDecoration(
                                          color: AppColors.slate900.withValues(
                                            alpha: 0.22,
                                          ),
                                          borderRadius:
                                              BorderRadius.circular(999),
                                        ),
                                      ),
                                    ),
                                  ),
                                ),
                              ],
                            ),
                          ),
                        ),
                      ],
                    ),
                  ),
                ),
              ),
            ],
          ),
        );
      },
    );
  }
}
