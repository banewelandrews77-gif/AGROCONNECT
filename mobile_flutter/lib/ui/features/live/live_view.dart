import 'package:material_ui/material_ui.dart';
import '../../../data/models/live_stream.dart';
import '../../../data/models/product.dart';
import '../../../data/repositories/farmer_repository.dart';
import '../../../data/repositories/marketplace_repository.dart';
import '../../core/app_theme.dart';
import '../auth/auth_view_model.dart';
import '../cart/cart_view_model.dart';
import '../home/home_view_model.dart';
import 'live_media_engine.dart';

class LiveView extends StatefulWidget {
  const LiveView({
    super.key,
    required this.homeViewModel,
    required this.authViewModel,
    required this.marketplaceRepository,
    required this.farmerRepository,
    required this.cartViewModel,
    required this.onRequestSignIn,
  });

  final HomeViewModel homeViewModel;
  final AuthViewModel authViewModel;
  final MarketplaceRepository marketplaceRepository;
  final FarmerRepository farmerRepository;
  final CartViewModel cartViewModel;
  final VoidCallback onRequestSignIn;

  @override
  State<LiveView> createState() => _LiveViewState();
}

class _LiveViewState extends State<LiveView> {
  int _mode = 0; // 0 = Live Now, 1 = Go Live Studio, 2 = Replays
  List<LiveStream> _pastStreams = [];
  List<Product> _myApprovedProducts = [];
  final Set<int> _selectedProductIds = {};
  LiveStream? _activeHostStream;
  bool _isBusy = false;

  // Host WebRTC / Camera / Mic State
  late final LiveMediaEngine _hostEngine;
  bool _hostPreviewStarted = false;
  bool _isInsecureOrigin = false;
  bool _hasVideoTrack = false;
  bool _hasAudioTrack = false;
  bool _isCamOn = true;
  bool _isMicOn = true;
  String? _hostMediaError;
  String _hostConnectionState = 'idle'; // idle, connecting, connected, reconnecting, ended
  int _hostViewerCount = 0;
  int _buyerSpeakerCount = 0;

  final _titleCtrl = TextEditingController();
  final _descCtrl = TextEditingController();

  @override
  void initState() {
    super.initState();
    _hostEngine = LiveMediaEngine(
      role: 'host',
      viewId: 'agro-live-host-preview',
    );
    _isInsecureOrigin =
        _hostEngine.isSupported && !_hostEngine.isSecureContextSupported;
    _hostEngine.setEventListener(_onHostMediaEvent);
    _loadExtras();
    widget.authViewModel.addListener(_loadExtras);
  }

  @override
  void dispose() {
    widget.authViewModel.removeListener(_loadExtras);
    _hostEngine.stop(stopLocalMedia: true);
    _hostEngine.dispose();
    _titleCtrl.dispose();
    _descCtrl.dispose();
    super.dispose();
  }

  void _onHostMediaEvent(LiveMediaEvent ev) {
    if (!mounted) return;
    switch (ev.event) {
      case 'host_media':
        setState(() {
          _hasVideoTrack = ev.hasVideoTrack;
          _hasAudioTrack = ev.hasAudioTrack;
          _isCamOn = ev.isCamOn;
          _isMicOn = ev.isMicOn;
          _isInsecureOrigin = ev.isInsecureOrigin;
          _hostMediaError = ev.error;
        });
        break;
      case 'connection_state':
        setState(() => _hostConnectionState = ev.state ?? 'idle');
        break;
      case 'viewer_count':
        if (ev.viewerCount != null) {
          setState(() => _hostViewerCount = ev.viewerCount!);
        }
        break;
      case 'buyer_speakers':
        setState(() => _buyerSpeakerCount = ev.speakerCount ?? 0);
        break;
      case 'stream_ended':
        setState(() {
          _hostConnectionState = 'ended';
          _activeHostStream = null;
        });
        break;
    }
  }

  Future<void> _ensureHostPreview() async {
    if (!_hostEngine.isSupported) return;
    await _hostEngine.startHostPreview();
    if (mounted) setState(() => _hostPreviewStarted = true);
  }

  Future<void> _loadExtras() async {
    try {
      final past =
          await widget.marketplaceRepository.fetchLiveStreams(status: 'ENDED');
      if (mounted) setState(() => _pastStreams = past);
    } catch (_) {}

    final user = widget.authViewModel.user;
    if (user != null && (user.isFarmer || user.isAdmin)) {
      try {
        final profile = await widget.farmerRepository.fetchMyProfile();
        final prods = await widget.farmerRepository.fetchMyProducts(profile.id);
        final myStreams = await widget.farmerRepository.fetchMyLiveStreams();
        final running = myStreams.cast<LiveStream?>().firstWhere(
              (s) => s?.status == 'LIVE',
              orElse: () => null,
            );
        if (!mounted) return;
        setState(() {
          _myApprovedProducts = prods
              .where(
                (p) =>
                    !p.isOutOfStock &&
                    (p.approvalStatus ?? 'PENDING') == 'APPROVED',
              )
              .toList();
          _activeHostStream = running;
          if (running != null && _hostViewerCount == 0) {
            _hostViewerCount = running.viewerCount;
          }
        });
      } catch (_) {}
    }
  }

  Future<void> _startBroadcast() async {
    if (_titleCtrl.text.trim().isEmpty) {
      ScaffoldMessenger.of(context).showSnackBar(
        const SnackBar(content: Text('Enter a broadcast title first.')),
      );
      return;
    }
    setState(() => _isBusy = true);
    try {
      if (_hostEngine.isSupported && !_hasVideoTrack && !_hasAudioTrack) {
        await _hostEngine.startHostPreview();
        _hostPreviewStarted = true;
      }

      final created = await widget.marketplaceRepository.createLiveStream(
        title: _titleCtrl.text,
        description: _descCtrl.text,
        productIds: _selectedProductIds.toList(),
      );
      final creds = await widget.marketplaceRepository.startLiveStream(
        created.id,
      );

      if (_hostEngine.isSupported && creds.token.isNotEmpty) {
        final wsUrl = buildLiveWebSocketUrl(
          apiBaseUrl: widget.marketplaceRepository.apiBaseUrl,
          streamId: created.id,
          streamToken: creds.token,
        );
        _hostEngine.connectHost(wsUrl);
      }

      await widget.homeViewModel.loadLiveStreams();
      await _loadExtras();
      if (!mounted) return;
      _titleCtrl.clear();
      _descCtrl.clear();
      _selectedProductIds.clear();
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text(
            _isInsecureOrigin
                ? 'Stream is LIVE (chat only). Use HTTPS on phone for camera & voice.'
                : 'You are LIVE! Buyers can now watch & hear your broadcast.',
          ),
          backgroundColor: AppColors.emerald700,
        ),
      );
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString())),
        );
      }
    } finally {
      if (mounted) setState(() => _isBusy = false);
    }
  }

  Future<void> _resumeHostMedia(LiveStream stream) async {
    setState(() => _isBusy = true);
    try {
      if (_hostEngine.isSupported) {
        await _hostEngine.startHostPreview();
        _hostPreviewStarted = true;
      }
      final creds = await widget.marketplaceRepository.startLiveStream(
        stream.id,
      );
      if (_hostEngine.isSupported && creds.token.isNotEmpty) {
        final wsUrl = buildLiveWebSocketUrl(
          apiBaseUrl: widget.marketplaceRepository.apiBaseUrl,
          streamId: stream.id,
          streamToken: creds.token,
        );
        _hostEngine.connectHost(wsUrl);
      }
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Camera & voice connected to your live stream.'),
            backgroundColor: AppColors.emerald700,
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString())),
        );
      }
    } finally {
      if (mounted) setState(() => _isBusy = false);
    }
  }

  Future<void> _endBroadcast(LiveStream stream) async {
    setState(() => _isBusy = true);
    try {
      _hostEngine.stop(stopLocalMedia: true);
      await widget.marketplaceRepository.endLiveStream(stream.id);
      await widget.homeViewModel.loadLiveStreams();
      await _loadExtras();
      if (mounted) {
        setState(() {
          _activeHostStream = null;
          _hostConnectionState = 'idle';
          _hostPreviewStarted = false;
          _hasVideoTrack = false;
          _hasAudioTrack = false;
          _hostViewerCount = 0;
        });
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(content: Text('Live broadcast ended.')),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
      }
    } finally {
      if (mounted) setState(() => _isBusy = false);
    }
  }

  void _openStreamSheet(LiveStream stream, {bool isHostChatOnly = false}) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (_) => _LiveStreamSheet(
        stream: stream,
        repository: widget.marketplaceRepository,
        cartViewModel: widget.cartViewModel,
        isAuthenticated: widget.authViewModel.user != null,
        isHostChatOnly: isHostChatOnly,
        onRequestSignIn: widget.onRequestSignIn,
      ),
    ).then((_) => widget.homeViewModel.loadLiveStreams());
  }

  Widget _buildSecureContextBanner() {
    if (!_isInsecureOrigin) return const SizedBox.shrink();
    return Container(
      margin: const EdgeInsets.only(bottom: 12),
      padding: const EdgeInsets.all(12),
      decoration: BoxDecoration(
        color: AppColors.amber500.withValues(alpha: 0.12),
        borderRadius: BorderRadius.circular(14),
        border: Border.all(
          color: AppColors.amber500.withValues(alpha: 0.45),
        ),
      ),
      child: const Row(
        crossAxisAlignment: CrossAxisAlignment.start,
        children: [
          Icon(
            Icons.lock_outline_rounded,
            size: 18,
            color: AppColors.amber500,
          ),
          SizedBox(width: 8),
          Expanded(
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                Text(
                  'HTTPS required for phone camera & mic',
                  style: TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w800,
                    color: AppColors.slate900,
                  ),
                ),
                SizedBox(height: 2),
                Text(
                  'Mobile browsers block camera & microphone on plain http:// Wi-Fi addresses. Open this app via HTTPS (or enable chrome://flags/#unsafely-treat-insecure-origin-as-secure for this origin) to stream video & voice.',
                  style: TextStyle(
                    fontSize: 11.5,
                    color: AppColors.slate700,
                    height: 1.35,
                  ),
                ),
              ],
            ),
          ),
        ],
      ),
    );
  }

  Widget _buildHostPreviewBox({required bool isLive}) {
    final showOverlay = !_hostEngine.isSupported || !_hasVideoTrack || !_isCamOn;
    return Column(
      crossAxisAlignment: CrossAxisAlignment.start,
      children: [
        ClipRRect(
          borderRadius: BorderRadius.circular(20),
          child: AspectRatio(
            aspectRatio: 16 / 10,
            child: Stack(
              fit: StackFit.expand,
              children: [
                _hostEngine.buildVideoView(),
                if (showOverlay)
                  Container(
                    decoration: const BoxDecoration(
                      gradient: LinearGradient(
                        begin: Alignment.topLeft,
                        end: Alignment.bottomRight,
                        colors: [AppColors.emerald950, AppColors.slate900],
                      ),
                    ),
                    padding: const EdgeInsets.all(16),
                    child: Column(
                      mainAxisAlignment: MainAxisAlignment.center,
                      children: [
                        Icon(
                          _hasAudioTrack && _isMicOn
                              ? Icons.graphic_eq_rounded
                              : Icons.videocam_off_rounded,
                          color: Colors.white,
                          size: 34,
                        ),
                        const SizedBox(height: 8),
                        Text(
                          _hasAudioTrack && _isMicOn
                              ? 'Voice-Only Mode Active'
                              : _isInsecureOrigin
                                  ? 'Camera Blocked on HTTP'
                                  : 'Camera Preview Off',
                          textAlign: TextAlign.center,
                          style: const TextStyle(
                            color: Colors.white,
                            fontSize: 14,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        const SizedBox(height: 4),
                        Text(
                          _hostMediaError ??
                              'Tap Retry Camera to allow camera & microphone access.',
                          textAlign: TextAlign.center,
                          maxLines: 3,
                          overflow: TextOverflow.ellipsis,
                          style: const TextStyle(
                            color: Colors.white70,
                            fontSize: 11.5,
                          ),
                        ),
                      ],
                    ),
                  ),
                Positioned(
                  top: 10,
                  left: 10,
                  child: Row(
                    mainAxisSize: MainAxisSize.min,
                    children: [
                      Container(
                        padding: const EdgeInsets.symmetric(
                          horizontal: 9,
                          vertical: 4,
                        ),
                        decoration: BoxDecoration(
                          color: isLive
                              ? AppColors.rose600
                              : Colors.black.withValues(alpha: 0.6),
                          borderRadius: BorderRadius.circular(999),
                        ),
                        child: Text(
                          isLive
                              ? (_hostConnectionState == 'connected'
                                  ? 'LIVE • ${_hasVideoTrack && _isCamOn ? "VIDEO" : "VOICE"}'
                                  : _hostConnectionState.toUpperCase())
                              : 'SELF PREVIEW',
                          style: const TextStyle(
                            fontSize: 10,
                            fontWeight: FontWeight.w800,
                            color: Colors.white,
                          ),
                        ),
                      ),
                      if (isLive && _buyerSpeakerCount > 0) ...[
                        const SizedBox(width: 6),
                        Container(
                          padding: const EdgeInsets.symmetric(
                            horizontal: 9,
                            vertical: 4,
                          ),
                          decoration: BoxDecoration(
                            color: AppColors.emerald600,
                            borderRadius: BorderRadius.circular(999),
                          ),
                          child: Row(
                            mainAxisSize: MainAxisSize.min,
                            children: [
                              const Icon(
                                Icons.mic_rounded,
                                size: 12,
                                color: Colors.white,
                              ),
                              const SizedBox(width: 3),
                              Text(
                                '$_buyerSpeakerCount speaking',
                                style: const TextStyle(
                                  fontSize: 10,
                                  fontWeight: FontWeight.w800,
                                  color: Colors.white,
                                ),
                              ),
                            ],
                          ),
                        ),
                      ],
                    ],
                  ),
                ),
                Positioned(
                  bottom: 10,
                  left: 10,
                  right: 10,
                  child: Wrap(
                    spacing: 8,
                    runSpacing: 6,
                    alignment: WrapAlignment.center,
                    children: [
                      _MediaControlPill(
                        icon: _isMicOn && _hasAudioTrack
                            ? Icons.mic_rounded
                            : Icons.mic_off_rounded,
                        label: _isMicOn && _hasAudioTrack ? 'Mic On' : 'Muted',
                        active: _isMicOn && _hasAudioTrack,
                        onTap: () {
                          if (!_hasAudioTrack) {
                            _ensureHostPreview();
                          } else {
                            _hostEngine.setHostMicEnabled(!_isMicOn);
                          }
                        },
                      ),
                      _MediaControlPill(
                        icon: _isCamOn && _hasVideoTrack
                            ? Icons.videocam_rounded
                            : Icons.videocam_off_rounded,
                        label: _isCamOn && _hasVideoTrack ? 'Cam On' : 'Cam Off',
                        active: _isCamOn && _hasVideoTrack,
                        onTap: () {
                          if (!_hasVideoTrack) {
                            _ensureHostPreview();
                          } else {
                            _hostEngine.setHostCamEnabled(!_isCamOn);
                          }
                        },
                      ),
                      _MediaControlPill(
                        icon: Icons.flip_camera_android_rounded,
                        label: 'Flip',
                        active: true,
                        onTap: () => _hostEngine.flipHostCamera(),
                      ),
                      if (!_hasVideoTrack && !_hasAudioTrack)
                        _MediaControlPill(
                          icon: Icons.refresh_rounded,
                          label: 'Retry',
                          active: true,
                          highlight: true,
                          onTap: _ensureHostPreview,
                        ),
                    ],
                  ),
                ),
              ],
            ),
          ),
        ),
      ],
    );
  }

  @override
  Widget build(BuildContext context) {
    return ListenableBuilder(
      listenable: Listenable.merge([widget.homeViewModel, widget.authViewModel]),
      builder: (context, _) {
        final streams = widget.homeViewModel.liveStreams;
        final user = widget.authViewModel.user;
        final canHost = user != null && (user.isFarmer || user.isAdmin);

        return RefreshIndicator(
          onRefresh: () async {
            await widget.homeViewModel.loadLiveStreams();
            await _loadExtras();
          },
          child: ListView(
            padding: const EdgeInsets.fromLTRB(16, 12, 16, 100),
            children: [
              // Mode Selector
              SegmentedButton<int>(
                segments: [
                  ButtonSegment(
                    value: 0,
                    label: Text('Live (${streams.length})'),
                  ),
                  const ButtonSegment(value: 1, label: Text('Go Live')),
                  const ButtonSegment(value: 2, label: Text('Replays')),
                ],
                selected: {_mode},
                onSelectionChanged: (sel) {
                  final next = sel.first;
                  setState(() => _mode = next);
                  if (next == 1 && canHost) {
                    if (_activeHostStream != null &&
                        _hostConnectionState != 'connected') {
                      _resumeHostMedia(_activeHostStream!);
                    } else if (!_hostPreviewStarted || !_hasVideoTrack) {
                      _ensureHostPreview();
                    }
                  }
                },
              ),
              const SizedBox(height: 14),

              if (_mode == 0) ...[
                if (streams.isEmpty)
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(24),
                      child: Column(
                        children: [
                          Container(
                            width: 64,
                            height: 64,
                            decoration: BoxDecoration(
                              color: AppColors.rose50,
                              borderRadius: BorderRadius.circular(20),
                            ),
                            child: const Icon(
                              Icons.sensors_rounded,
                              size: 34,
                              color: AppColors.rose600,
                            ),
                          ),
                          const SizedBox(height: 12),
                          const Text(
                            'No live broadcasts right now',
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 6),
                          const Text(
                            'Farmers stream live harvest walkthroughs here. Pull down to refresh or tap Go Live if you are a farmer.',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontSize: 12.5,
                              color: AppColors.slate500,
                            ),
                          ),
                        ],
                      ),
                    ),
                  )
                else
                  ...streams.map((s) => _buildStreamCard(s, isLive: true)),
              ] else if (_mode == 1) ...[
                if (!canHost)
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(20),
                      child: Column(
                        children: [
                          const Icon(
                            Icons.videocam_outlined,
                            size: 46,
                            color: AppColors.rose600,
                          ),
                          const SizedBox(height: 10),
                          const Text(
                            'Farmer Broadcast Studio',
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w800,
                            ),
                          ),
                          const SizedBox(height: 6),
                          const Text(
                            'Sign in with a Farmer or Admin account to start live harvest streams and pin produce directly to viewers.',
                            textAlign: TextAlign.center,
                            style: TextStyle(
                              fontSize: 12.5,
                              color: AppColors.slate500,
                            ),
                          ),
                          const SizedBox(height: 14),
                          if (user == null)
                            FilledButton(
                              onPressed: widget.onRequestSignIn,
                              style: FilledButton.styleFrom(
                                backgroundColor: AppColors.emerald600,
                              ),
                              child: const Text('Sign In as Farmer'),
                            ),
                        ],
                      ),
                    ),
                  )
                else if (_activeHostStream != null)
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          _buildSecureContextBanner(),
                          Row(
                            children: [
                              Container(
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 8,
                                  vertical: 4,
                                ),
                                decoration: BoxDecoration(
                                  color: AppColors.rose600,
                                  borderRadius: BorderRadius.circular(999),
                                ),
                                child: const Text(
                                  'BROADCASTING LIVE',
                                  style: TextStyle(
                                    fontSize: 10,
                                    fontWeight: FontWeight.w800,
                                    color: Colors.white,
                                  ),
                                ),
                              ),
                              const Spacer(),
                              Text(
                                '$_hostViewerCount viewers',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(height: 10),
                          _buildHostPreviewBox(isLive: true),
                          const SizedBox(height: 12),
                          Text(
                            _activeHostStream!.title,
                            style: const TextStyle(
                              fontSize: 17,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                          const SizedBox(height: 4),
                          Text(
                            'Status: ${_hostConnectionState == 'connected' ? 'Streaming to viewers' : 'Tap Resume Camera & Voice to stream'}',
                            style: const TextStyle(
                              fontSize: 12,
                              color: AppColors.slate500,
                            ),
                          ),
                          const SizedBox(height: 12),
                          if (_hostConnectionState != 'connected') ...[
                            SizedBox(
                              width: double.infinity,
                              child: FilledButton.icon(
                                onPressed: _isBusy
                                    ? null
                                    : () => _resumeHostMedia(_activeHostStream!),
                                style: FilledButton.styleFrom(
                                  backgroundColor: AppColors.emerald600,
                                ),
                                icon: const Icon(Icons.videocam_rounded),
                                label: const Text('Resume Camera & Voice'),
                              ),
                            ),
                            const SizedBox(height: 8),
                          ],
                          Row(
                            children: [
                              Expanded(
                                child: FilledButton.tonal(
                                  onPressed: () => _openStreamSheet(
                                    _activeHostStream!,
                                    isHostChatOnly: true,
                                  ),
                                  child: const Text('Open Live Chat'),
                                ),
                              ),
                              const SizedBox(width: 10),
                              Expanded(
                                child: FilledButton(
                                  onPressed: _isBusy
                                      ? null
                                      : () => _endBroadcast(_activeHostStream!),
                                  style: FilledButton.styleFrom(
                                    backgroundColor: AppColors.rose600,
                                  ),
                                  child: const Text('End Broadcast'),
                                ),
                              ),
                            ],
                          ),
                        ],
                      ),
                    ),
                  )
                else
                  Card(
                    child: Padding(
                      padding: const EdgeInsets.all(16),
                      child: Column(
                        crossAxisAlignment: CrossAxisAlignment.start,
                        children: [
                          _buildSecureContextBanner(),
                          const Text(
                            'Start New Farm Broadcast',
                            style: TextStyle(
                              fontSize: 16,
                              fontWeight: FontWeight.w900,
                            ),
                          ),
                          const SizedBox(height: 10),
                          _buildHostPreviewBox(isLive: false),
                          const SizedBox(height: 12),
                          TextField(
                            controller: _titleCtrl,
                            decoration: const InputDecoration(
                              labelText:
                                  'Broadcast Title (e.g. Morning Yam Harvest)',
                            ),
                          ),
                          const SizedBox(height: 10),
                          TextField(
                            controller: _descCtrl,
                            maxLines: 2,
                            decoration: const InputDecoration(
                              labelText: 'Description (Optional)',
                            ),
                          ),
                          if (_myApprovedProducts.isNotEmpty) ...[
                            const SizedBox(height: 12),
                            const Text(
                              'Pin Approved Produce to Stream',
                              style: TextStyle(
                                fontSize: 12.5,
                                fontWeight: FontWeight.w800,
                              ),
                            ),
                            const SizedBox(height: 6),
                            Wrap(
                              spacing: 6,
                              runSpacing: 6,
                              children: _myApprovedProducts.map((p) {
                                final selected =
                                    _selectedProductIds.contains(p.id);
                                return FilterChip(
                                  label: Text(
                                    '${p.name} (GH₵ ${p.priceGhs.toStringAsFixed(0)})',
                                  ),
                                  selected: selected,
                                  onSelected: (val) {
                                    setState(() {
                                      if (val) {
                                        _selectedProductIds.add(p.id);
                                      } else {
                                        _selectedProductIds.remove(p.id);
                                      }
                                    });
                                  },
                                );
                              }).toList(),
                            ),
                          ],
                          const SizedBox(height: 16),
                          SizedBox(
                            width: double.infinity,
                            child: FilledButton.icon(
                              onPressed: _isBusy ? null : _startBroadcast,
                              style: FilledButton.styleFrom(
                                backgroundColor: AppColors.rose600,
                                padding:
                                    const EdgeInsets.symmetric(vertical: 14),
                              ),
                              icon: const Icon(Icons.sensors_rounded),
                              label: Text(
                                _isBusy ? 'Starting...' : 'Go Live Now',
                                style: const TextStyle(
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                            ),
                          ),
                        ],
                      ),
                    ),
                  ),
              ] else ...[
                if (_pastStreams.isEmpty)
                  const Card(
                    child: Padding(
                      padding: EdgeInsets.all(24),
                      child: Text(
                        'No past farm broadcasts recorded yet.',
                        textAlign: TextAlign.center,
                        style: TextStyle(color: AppColors.slate500),
                      ),
                    ),
                  )
                else
                  ..._pastStreams.map((s) => _buildStreamCard(s, isLive: false)),
              ],
            ],
          ),
        );
      },
    );
  }

  Widget _buildStreamCard(LiveStream s, {required bool isLive}) {
    return Card(
      margin: const EdgeInsets.only(bottom: 10),
      child: InkWell(
        borderRadius: BorderRadius.circular(20),
        onTap: () => _openStreamSheet(s),
        child: Padding(
          padding: const EdgeInsets.all(14),
          child: Column(
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              Row(
                children: [
                  Container(
                    width: 44,
                    height: 44,
                    decoration: BoxDecoration(
                      color: isLive ? AppColors.rose50 : AppColors.slate100,
                      borderRadius: BorderRadius.circular(14),
                    ),
                    child: Icon(
                      Icons.videocam_rounded,
                      color: isLive ? AppColors.rose600 : AppColors.slate500,
                    ),
                  ),
                  const SizedBox(width: 12),
                  Expanded(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          s.title,
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                        Text(
                          '${s.farmName} • ${s.farmerLocation}',
                          style: const TextStyle(
                            fontSize: 12,
                            color: AppColors.slate500,
                          ),
                        ),
                      ],
                    ),
                  ),
                  Container(
                    padding: const EdgeInsets.symmetric(
                      horizontal: 9,
                      vertical: 4,
                    ),
                    decoration: BoxDecoration(
                      color: isLive ? AppColors.rose600 : AppColors.slate200,
                      borderRadius: BorderRadius.circular(999),
                    ),
                    child: Text(
                      isLive ? 'LIVE • ${s.viewerCount}' : s.status,
                      style: TextStyle(
                        fontSize: 10,
                        fontWeight: FontWeight.w800,
                        color: isLive ? Colors.white : AppColors.slate700,
                      ),
                    ),
                  ),
                ],
              ),
              if (s.attachedProducts.isNotEmpty) ...[
                const SizedBox(height: 10),
                Text(
                  '${s.attachedProducts.length} harvest item(s) pinned • Tap to watch & shop',
                  style: const TextStyle(
                    fontSize: 11.5,
                    fontWeight: FontWeight.w700,
                    color: AppColors.emerald700,
                  ),
                ),
              ],
            ],
          ),
        ),
      ),
    );
  }
}

class _MediaControlPill extends StatelessWidget {
  const _MediaControlPill({
    required this.icon,
    required this.label,
    required this.active,
    required this.onTap,
    this.highlight = false,
  });

  final IconData icon;
  final String label;
  final bool active;
  final bool highlight;
  final VoidCallback onTap;

  @override
  Widget build(BuildContext context) {
    final bg = highlight
        ? AppColors.emerald600
        : active
            ? Colors.black.withValues(alpha: 0.68)
            : AppColors.rose600;
    return Material(
      color: bg,
      borderRadius: BorderRadius.circular(999),
      child: InkWell(
        onTap: onTap,
        borderRadius: BorderRadius.circular(999),
        child: Padding(
          padding: const EdgeInsets.symmetric(horizontal: 10, vertical: 6),
          child: Row(
            mainAxisSize: MainAxisSize.min,
            children: [
              Icon(icon, size: 15, color: Colors.white),
              const SizedBox(width: 4),
              Text(
                label,
                style: const TextStyle(
                  fontSize: 11,
                  fontWeight: FontWeight.w700,
                  color: Colors.white,
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }
}

class _LiveStreamSheet extends StatefulWidget {
  const _LiveStreamSheet({
    required this.stream,
    required this.repository,
    required this.cartViewModel,
    required this.isAuthenticated,
    required this.onRequestSignIn,
    this.isHostChatOnly = false,
  });

  final LiveStream stream;
  final MarketplaceRepository repository;
  final CartViewModel cartViewModel;
  final bool isAuthenticated;
  final bool isHostChatOnly;
  final VoidCallback onRequestSignIn;

  @override
  State<_LiveStreamSheet> createState() => _LiveStreamSheetState();
}

class _LiveStreamSheetState extends State<_LiveStreamSheet> {
  final _commentController = TextEditingController();
  late final LiveMediaEngine? _viewerEngine;

  List<LiveComment> _comments = [];
  bool _loadingComments = true;
  late String _status;
  late int _viewerCount;
  String _connState = 'idle';
  bool _hostOnline = false;
  bool _hostHasVideo = false;
  bool _hostHasAudio = false;
  bool _hasRemoteMedia = false;
  bool _isMuted = false;
  bool _autoplayBlocked = false;
  bool _isViewerMicOn = false;
  String _rtcState = '';

  @override
  void initState() {
    super.initState();
    _status = widget.stream.status;
    _viewerCount = widget.stream.viewerCount;

    if (!widget.isHostChatOnly && _status == 'LIVE') {
      _viewerEngine = LiveMediaEngine(
        role: 'audience',
        viewId: 'agro-live-viewer-${widget.stream.id}',
      );
      _viewerEngine?.setEventListener(_onViewerMediaEvent);
    } else {
      _viewerEngine = null;
    }

    _loadComments();
    if (!widget.isHostChatOnly && widget.isAuthenticated && _status == 'LIVE') {
      _joinAndConnect();
    }
  }

  @override
  void dispose() {
    if (!widget.isHostChatOnly &&
        widget.isAuthenticated &&
        widget.stream.status == 'LIVE') {
      widget.repository.leaveLiveStream(widget.stream.id).catchError((_) {});
    }
    _viewerEngine?.stop(stopLocalMedia: false);
    _viewerEngine?.dispose();
    _commentController.dispose();
    super.dispose();
  }

  void _onViewerMediaEvent(LiveMediaEvent ev) {
    if (!mounted) return;
    switch (ev.event) {
      case 'connection_state':
        setState(() => _connState = ev.state ?? 'idle');
        break;
      case 'rtc_state':
        setState(() => _rtcState = ev.state ?? '');
        break;
      case 'host_media_status':
        setState(() {
          _hostOnline = ev.hostOnline;
          _hostHasVideo = ev.hasVideo;
          _hostHasAudio = ev.hasAudio;
        });
        break;
      case 'remote_media':
        setState(() {
          _hasRemoteMedia = ev.hasMedia;
          if (ev.hasMedia) {
            _hostHasVideo = ev.hasVideo || _hostHasVideo;
            _hostHasAudio = ev.hasAudio || _hostHasAudio;
          }
        });
        break;
      case 'playback_state':
        setState(() {
          _isMuted = ev.muted;
          _autoplayBlocked = ev.autoplayBlocked;
        });
        break;
      case 'viewer_mic':
        setState(() => _isViewerMicOn = ev.enabled);
        if (ev.error != null && mounted) {
          ScaffoldMessenger.of(context).showSnackBar(
            SnackBar(content: Text(ev.error!)),
          );
        }
        break;
      case 'viewer_count':
        if (ev.viewerCount != null) {
          setState(() => _viewerCount = ev.viewerCount!);
        }
        break;
      case 'new_comment':
        final incoming = ev.comment;
        if (incoming != null && !_comments.any((c) => c.id == incoming.id)) {
          setState(() => _comments = [..._comments, incoming]);
        }
        break;
      case 'comment_hidden':
        if (ev.commentId != null) {
          setState(() {
            _comments = _comments.where((c) => c.id != ev.commentId).toList();
          });
        }
        break;
      case 'stream_ended':
        setState(() {
          _status = ev.status ?? 'ENDED';
          _connState = 'ended';
          _hasRemoteMedia = false;
        });
        break;
    }
  }

  Future<void> _joinAndConnect() async {
    try {
      final creds = await widget.repository.joinLiveStream(widget.stream.id);
      if (!mounted) return;
      final engine = _viewerEngine;
      if (engine != null && engine.isSupported && creds.token.isNotEmpty) {
        final wsUrl = buildLiveWebSocketUrl(
          apiBaseUrl: widget.repository.apiBaseUrl,
          streamId: widget.stream.id,
          streamToken: creds.token,
        );
        engine.connectViewer(wsUrl);
      }
    } catch (e) {
      if (mounted) {
        setState(() => _connState = 'reconnecting');
      }
    }
  }

  Future<void> _loadComments() async {
    try {
      final list = await widget.repository.fetchLiveComments(widget.stream.id);
      if (mounted) setState(() => _comments = list);
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loadingComments = false);
    }
  }

  Future<void> _postComment() async {
    if (!widget.isAuthenticated) {
      widget.onRequestSignIn();
      return;
    }
    final txt = _commentController.text.trim();
    if (txt.isEmpty) return;
    _commentController.clear();
    try {
      final created =
          await widget.repository.postLiveComment(widget.stream.id, txt);
      if (mounted && !_comments.any((c) => c.id == created.id)) {
        setState(() => _comments = [..._comments, created]);
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString())),
        );
      }
    }
  }

  Future<void> _reportStream() async {
    if (!widget.isAuthenticated) {
      widget.onRequestSignIn();
      return;
    }
    try {
      await widget.repository.reportLiveStream(
        streamId: widget.stream.id,
        reason: 'Misleading produce quality or pricing',
      );
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          const SnackBar(
            content: Text('Stream reported to Admin moderation queue.'),
          ),
        );
      }
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  Widget _buildPlayer() {
    if (widget.isHostChatOnly) {
      return Container(
        padding: const EdgeInsets.symmetric(horizontal: 14, vertical: 10),
        decoration: BoxDecoration(
          color: AppColors.emerald50,
          borderRadius: BorderRadius.circular(14),
          border: Border.all(color: AppColors.emerald100),
        ),
        child: const Row(
          children: [
            Icon(Icons.sensors_rounded, color: AppColors.rose600, size: 18),
            SizedBox(width: 8),
            Expanded(
              child: Text(
                'Your camera & voice remain live in the Studio behind this chat.',
                style: TextStyle(
                  fontSize: 12,
                  fontWeight: FontWeight.w700,
                  color: AppColors.emerald900,
                ),
              ),
            ),
          ],
        ),
      );
    }

    if (_status != 'LIVE') {
      return Container(
        height: 140,
        width: double.infinity,
        decoration: BoxDecoration(
          gradient: const LinearGradient(
            colors: [AppColors.emerald950, AppColors.slate900],
          ),
          borderRadius: BorderRadius.circular(20),
        ),
        child: const Column(
          mainAxisAlignment: MainAxisAlignment.center,
          children: [
            Icon(Icons.history_rounded, color: Colors.white70, size: 34),
            SizedBox(height: 6),
            Text(
              'Recorded Broadcast Summary',
              style: TextStyle(
                color: Colors.white,
                fontWeight: FontWeight.w800,
              ),
            ),
          ],
        ),
      );
    }

    final engine = _viewerEngine;
    final iceConnected = _rtcState == 'connected' || _rtcState == 'completed';
    final showVideoOverlay = !widget.isAuthenticated ||
        !_hasRemoteMedia ||
        !_hostHasVideo ||
        !iceConnected ||
        _connState != 'connected';

    String statusLabel;
    if (!widget.isAuthenticated) {
      statusLabel = 'Sign in to watch live video & hear audio';
    } else if (_connState == 'connecting') {
      statusLabel = 'Connecting to farmer broadcast...';
    } else if (_connState == 'reconnecting') {
      statusLabel = 'Connection interrupted — tap Retry';
    } else if (_rtcState == 'failed') {
      statusLabel =
          'Video connection blocked by mobile network. Try same Wi-Fi or configure TURN server.';
    } else if (_hasRemoteMedia && !_hostHasVideo && _hostHasAudio) {
      statusLabel = 'Live Voice Audio Active';
    } else if (!_hostOnline || (!_hostHasVideo && !_hostHasAudio)) {
      statusLabel = 'Waiting for farmer video & voice...';
    } else {
      statusLabel = 'Receiving live video & audio...';
    }

    return ClipRRect(
      borderRadius: BorderRadius.circular(20),
      child: AspectRatio(
        aspectRatio: 16 / 10,
        child: Stack(
          fit: StackFit.expand,
          children: [
            if (engine != null)
              engine.buildVideoView()
            else
              const ColoredBox(color: Color(0xFF020617)),
            if (showVideoOverlay)
              Container(
                decoration: BoxDecoration(
                  gradient: LinearGradient(
                    begin: Alignment.topLeft,
                    end: Alignment.bottomRight,
                    colors: [
                      AppColors.emerald950.withValues(
                        alpha: _hasRemoteMedia && _hostHasAudio ? 0.92 : 0.96,
                      ),
                      AppColors.slate900.withValues(alpha: 0.96),
                    ],
                  ),
                ),
                padding: const EdgeInsets.all(16),
                child: Column(
                  mainAxisAlignment: MainAxisAlignment.center,
                  children: [
                    Icon(
                      _hasRemoteMedia && _hostHasAudio
                          ? Icons.graphic_eq_rounded
                          : Icons.sensors_rounded,
                      color: _hasRemoteMedia && _hostHasAudio
                          ? AppColors.emerald500
                          : Colors.white,
                      size: 36,
                    ),
                    const SizedBox(height: 8),
                    Text(
                      statusLabel,
                      textAlign: TextAlign.center,
                      style: const TextStyle(
                        color: Colors.white,
                        fontSize: 13.5,
                        fontWeight: FontWeight.w800,
                      ),
                    ),
                    const SizedBox(height: 6),
                    if (widget.isAuthenticated)
                      Text(
                        'WS: $_connState • Host: ${_hostOnline ? "online" : "offline"} '
                        '(${_hostHasVideo ? "V" : "-"}${_hostHasAudio ? "A" : "-"}) '
                        '• RTC: ${_rtcState.isEmpty ? "waiting" : _rtcState} '
                        '• Media: ${_hasRemoteMedia ? "yes" : "no"}',
                        textAlign: TextAlign.center,
                        style: const TextStyle(
                          color: Colors.white60,
                          fontSize: 10,
                          fontWeight: FontWeight.w600,
                        ),
                      ),
                    const SizedBox(height: 8),
                    if (!widget.isAuthenticated)
                      FilledButton(
                        onPressed: widget.onRequestSignIn,
                        style: FilledButton.styleFrom(
                          backgroundColor: AppColors.emerald600,
                        ),
                        child: const Text('Sign In to Watch'),
                      )
                    else if (_connState == 'reconnecting')
                      FilledButton.icon(
                        onPressed: () {
                          engine?.reconnect();
                          _joinAndConnect();
                        },
                        style: FilledButton.styleFrom(
                          backgroundColor: AppColors.emerald600,
                        ),
                        icon: const Icon(Icons.refresh_rounded, size: 16),
                        label: const Text('Retry Connection'),
                      ),
                  ],
                ),
              ),
            Positioned(
              top: 10,
              left: 10,
              child: Container(
                padding: const EdgeInsets.symmetric(horizontal: 9, vertical: 4),
                decoration: BoxDecoration(
                  color: AppColors.rose600,
                  borderRadius: BorderRadius.circular(999),
                ),
                child: Text(
                  'LIVE • $_viewerCount watching',
                  style: const TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.w800,
                    color: Colors.white,
                  ),
                ),
              ),
            ),
            if (widget.isAuthenticated && _connState == 'connected')
              Positioned(
                bottom: 10,
                left: 10,
                right: 10,
                child: Wrap(
                  spacing: 8,
                  runSpacing: 6,
                  alignment: WrapAlignment.spaceBetween,
                  children: [
                    _MediaControlPill(
                      icon: _isViewerMicOn
                          ? Icons.mic_rounded
                          : Icons.mic_off_rounded,
                      label: _isViewerMicOn ? 'Speaking' : 'Speak',
                      active: _isViewerMicOn,
                      highlight: _isViewerMicOn,
                      onTap: () =>
                          engine?.setViewerMicEnabled(!_isViewerMicOn),
                    ),
                    if (_hasRemoteMedia)
                      _MediaControlPill(
                        icon: _isMuted || _autoplayBlocked
                            ? Icons.volume_off_rounded
                            : Icons.volume_up_rounded,
                        label: _autoplayBlocked
                            ? 'Tap for Sound'
                            : _isMuted
                                ? 'Unmute'
                                : 'Sound On',
                        active: !(_isMuted || _autoplayBlocked),
                        highlight: _autoplayBlocked,
                        onTap: () => engine?.setViewerMuted(!_isMuted),
                      ),
                  ],
                ),
              ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    final bottomSafe = MediaQuery.paddingOf(context).bottom;

    return FractionallySizedBox(
      heightFactor: 0.90,
      child: Padding(
        padding: EdgeInsets.fromLTRB(
          16,
          12,
          16,
          12 + (bottomInset > 0 ? bottomInset : bottomSafe),
        ),
        child: Column(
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
            const SizedBox(height: 12),
            Row(
              children: [
                Container(
                  padding: const EdgeInsets.symmetric(
                    horizontal: 8,
                    vertical: 4,
                  ),
                  decoration: BoxDecoration(
                    color: _status == 'LIVE'
                        ? AppColors.rose600
                        : AppColors.slate400,
                    borderRadius: BorderRadius.circular(999),
                  ),
                  child: Text(
                    _status,
                    style: const TextStyle(
                      fontSize: 10,
                      fontWeight: FontWeight.w800,
                      color: Colors.white,
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                Expanded(
                  child: Text(
                    widget.stream.title,
                    maxLines: 1,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                ),
                IconButton(
                  tooltip: 'Report stream',
                  onPressed: _reportStream,
                  icon: const Icon(Icons.flag_outlined, size: 19),
                ),
                IconButton(
                  onPressed: () => Navigator.of(context).pop(),
                  icon: const Icon(Icons.close_rounded),
                ),
              ],
            ),
            Text(
              '${widget.stream.farmName} • ${widget.stream.farmerLocation}',
              style: const TextStyle(fontSize: 12, color: AppColors.slate500),
            ),
            const SizedBox(height: 10),
            _buildPlayer(),
            if (widget.stream.attachedProducts.isNotEmpty) ...[
              const SizedBox(height: 12),
              SizedBox(
                height: 68,
                child: ListView.separated(
                  scrollDirection: Axis.horizontal,
                  itemCount: widget.stream.attachedProducts.length,
                  separatorBuilder: (_, __) => const SizedBox(width: 8),
                  itemBuilder: (_, idx) {
                    final p = widget.stream.attachedProducts[idx];
                    return Container(
                      padding: const EdgeInsets.symmetric(
                        horizontal: 10,
                        vertical: 8,
                      ),
                      decoration: BoxDecoration(
                        color: AppColors.emerald50,
                        borderRadius: BorderRadius.circular(14),
                        border: Border.all(color: AppColors.emerald100),
                      ),
                      child: Row(
                        children: [
                          Column(
                            crossAxisAlignment: CrossAxisAlignment.start,
                            mainAxisAlignment: MainAxisAlignment.center,
                            children: [
                              Text(
                                p.name,
                                style: const TextStyle(
                                  fontSize: 12.5,
                                  fontWeight: FontWeight.w800,
                                ),
                              ),
                              Text(
                                'GH₵ ${p.priceGhs.toStringAsFixed(2)}/${p.unit}',
                                style: const TextStyle(
                                  fontSize: 11,
                                  color: AppColors.emerald700,
                                  fontWeight: FontWeight.w700,
                                ),
                              ),
                            ],
                          ),
                          const SizedBox(width: 8),
                          if (widget.cartViewModel.canPurchase)
                            FilledButton(
                              onPressed: () async {
                                try {
                                  await widget.cartViewModel.addToCart(p.id);
                                  if (!context.mounted) return;
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text('Added ${p.name} to cart'),
                                      behavior: SnackBarBehavior.floating,
                                      backgroundColor: AppColors.emerald700,
                                    ),
                                  );
                                } catch (e) {
                                  if (!context.mounted) return;
                                  ScaffoldMessenger.of(context).showSnackBar(
                                    SnackBar(
                                      content: Text(e.toString()),
                                      behavior: SnackBarBehavior.floating,
                                      backgroundColor: AppColors.rose600,
                                    ),
                                  );
                                }
                              },
                              style: FilledButton.styleFrom(
                                backgroundColor: AppColors.emerald600,
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 10,
                                ),
                              ),
                              child: const Text('+ Cart'),
                            ),
                        ],
                      ),
                    );
                  },
                ),
              ),
            ],
            const SizedBox(height: 12),
            const Text(
              'Live Viewer Chat',
              style: TextStyle(fontSize: 13, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 8),
            Expanded(
              child: _loadingComments
                  ? const Center(child: CircularProgressIndicator())
                  : _comments.isEmpty
                      ? const Center(
                          child: Text(
                            'No comments yet. Say hello to the farmer!',
                            style: TextStyle(
                              fontSize: 12.5,
                              color: AppColors.slate500,
                            ),
                          ),
                        )
                      : ListView.builder(
                          itemCount: _comments.length,
                          itemBuilder: (_, idx) {
                            final c = _comments[idx];
                            return Padding(
                              padding: const EdgeInsets.only(bottom: 8),
                              child: RichText(
                                text: TextSpan(
                                  style: const TextStyle(
                                    fontSize: 13,
                                    color: AppColors.slate900,
                                  ),
                                  children: [
                                    TextSpan(
                                      text: '${c.senderName}: ',
                                      style: const TextStyle(
                                        fontWeight: FontWeight.w800,
                                        color: AppColors.emerald700,
                                      ),
                                    ),
                                    TextSpan(text: c.text),
                                  ],
                                ),
                              ),
                            );
                          },
                        ),
            ),
            Row(
              children: [
                Expanded(
                  child: TextField(
                    controller: _commentController,
                    onSubmitted: (_) => _postComment(),
                    decoration: const InputDecoration(
                      hintText: 'Comment on harvest...',
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton.filled(
                  onPressed: _postComment,
                  style: IconButton.styleFrom(
                    backgroundColor: AppColors.emerald600,
                  ),
                  icon: const Icon(Icons.send_rounded),
                ),
              ],
            ),
          ],
        ),
      ),
    );
  }
}
