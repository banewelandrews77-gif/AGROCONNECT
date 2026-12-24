import 'package:material_ui/material_ui.dart';
import '../../../data/models/admin_models.dart';
import '../../../data/models/live_stream.dart';
import '../../../data/models/product.dart';
import '../../../data/models/user.dart';
import '../../../data/repositories/admin_repository.dart';
import '../../core/app_theme.dart';

class AdminPortalView extends StatefulWidget {
  const AdminPortalView({super.key, required this.repository});

  final AdminRepository repository;

  @override
  State<AdminPortalView> createState() => _AdminPortalViewState();
}

class _AdminPortalViewState extends State<AdminPortalView> {
  int _tab = 0; // 0: Products, 1: Users, 2: Live, 3: Integrations, 4: AI & Audit
  bool _isLoading = true;
  String? _error;

  AdminMetrics? _metrics;
  AiMetrics? _aiMetrics;
  List<Product> _products = [];
  List<AppUser> _users = [];
  List<LiveStream> _streams = [];
  List<LiveReportItem> _reports = [];
  List<AuditLogItem> _auditLogs = [];
  IntegrationStatus? _integrations;

  String _approvalFilter = 'ALL';
  String _roleFilter = 'all';

  @override
  void initState() {
    super.initState();
    _loadAll();
  }

  Future<void> _loadAll() async {
    setState(() {
      _isLoading = true;
      _error = null;
    });
    try {
      final results = await Future.wait([
        widget.repository.fetchMetrics(),
        widget.repository.fetchAiMetrics(),
        widget.repository.fetchProducts(),
        widget.repository.fetchUsers(),
        widget.repository.fetchLiveStreams(),
        widget.repository.fetchLiveReports(),
        widget.repository.fetchAuditLogs(limit: 40),
        widget.repository.fetchIntegrations().catchError(
              (_) => const IntegrationStatus(
                paystackConfigured: false,
                paystackMode: 'test',
                paystackPublicKey: '',
                paystackSecretKeyMasked: '',
                platformCommissionPercent: 5,
                paystackBusinessName: 'AgroConnect Ghana',
                paystackSettlementBank: '',
                paystackAccountNumberMasked: '',
                emailConfigured: false,
                emailEnabled: false,
                smtpHost: 'smtp.gmail.com',
                smtpPort: 587,
                smtpUser: '',
                imapHost: 'imap.gmail.com',
                imapPort: 993,
                emailsFromEmail: '',
                emailsFromName: 'AgroConnect Ghana',
              ),
            ),
      ]);
      if (!mounted) return;
      setState(() {
        _metrics = results[0] as AdminMetrics;
        _aiMetrics = results[1] as AiMetrics;
        _products = results[2] as List<Product>;
        _users = results[3] as List<AppUser>;
        _streams = results[4] as List<LiveStream>;
        _reports = results[5] as List<LiveReportItem>;
        _auditLogs = results[6] as List<AuditLogItem>;
        _integrations = results[7] as IntegrationStatus;
      });
    } catch (e) {
      if (mounted) setState(() => _error = e.toString());
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  void _toast(String msg, {bool error = false}) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(
        content: Text(msg),
        backgroundColor: error ? AppColors.rose600 : AppColors.emerald700,
      ),
    );
  }

  Future<void> _setApproval(Product prod, String status) async {
    try {
      await widget.repository.setProductApproval(prod.id, status);
      _toast('${prod.name} marked $status');
      _loadAll();
    } catch (e) {
      _toast(e.toString(), error: true);
    }
  }

  Future<void> _deleteProduct(Product prod) async {
    try {
      await widget.repository.deleteProduct(prod.id);
      _toast('Deleted ${prod.name}');
      _loadAll();
    } catch (e) {
      _toast(e.toString(), error: true);
    }
  }

  Future<void> _toggleUserActive(AppUser u) async {
    try {
      await widget.repository.updateUser(u.id, isActive: !u.isActive);
      _toast('${u.fullName} ${!u.isActive ? 'activated' : 'suspended'}');
      _loadAll();
    } catch (e) {
      _toast(e.toString(), error: true);
    }
  }

  Future<void> _deleteUser(AppUser u) async {
    try {
      await widget.repository.deleteUser(u.id);
      _toast('Removed ${u.email}');
      _loadAll();
    } catch (e) {
      _toast(e.toString(), error: true);
    }
  }

  Future<void> _terminateStream(LiveStream s) async {
    try {
      await widget.repository.terminateStream(s.id);
      _toast('Terminated "${s.title}"');
      _loadAll();
    } catch (e) {
      _toast(e.toString(), error: true);
    }
  }

  Future<void> _resolveReport(
    LiveReportItem r, {
    bool hideComment = false,
    bool endStream = false,
    bool suspendFarmer = false,
  }) async {
    try {
      await widget.repository.moderateLiveReport(
        r.id,
        status: 'RESOLVED',
        hideComment: hideComment,
        endStream: endStream,
        suspendFarmer: suspendFarmer,
        notes: 'Moderated via Admin Mobile Portal',
      );
      _toast('Report #${r.id} resolved');
      _loadAll();
    } catch (e) {
      _toast(e.toString(), error: true);
    }
  }

  void _openPaystackConfigSheet() {
    final integ = _integrations;
    final pubCtrl = TextEditingController(text: integ?.paystackPublicKey ?? '');
    final secCtrl = TextEditingController();
    final commCtrl = TextEditingController(
      text: (integ?.platformCommissionPercent ?? 5).toStringAsFixed(0),
    );
    final bizCtrl = TextEditingController(
      text: integ?.paystackBusinessName ?? 'AgroConnect Ghana',
    );
    final bankCtrl =
        TextEditingController(text: integ?.paystackSettlementBank ?? '');
    final acctCtrl = TextEditingController();

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(
          20,
          16,
          20,
          20 + MediaQuery.viewInsetsOf(ctx).bottom,
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'Paystack Integration',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: pubCtrl,
                decoration: const InputDecoration(labelText: 'Public Key'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: secCtrl,
                obscureText: true,
                decoration: const InputDecoration(
                  labelText: 'Secret Key (leave blank to keep current)',
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: commCtrl,
                keyboardType: TextInputType.number,
                decoration:
                    const InputDecoration(labelText: 'Platform Commission (%)'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: bizCtrl,
                decoration: const InputDecoration(labelText: 'Business Name'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: bankCtrl,
                decoration: const InputDecoration(labelText: 'Settlement Bank'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: acctCtrl,
                decoration: const InputDecoration(
                  labelText: 'Settlement Account (optional)',
                ),
              ),
              const SizedBox(height: 14),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: () async {
                    try {
                      await widget.repository.updatePaystack(
                        publicKey: pubCtrl.text,
                        secretKey: secCtrl.text,
                        commissionPercent:
                            double.tryParse(commCtrl.text.trim()) ?? 5.0,
                        businessName: bizCtrl.text,
                        settlementBank: bankCtrl.text,
                        accountNumber: acctCtrl.text,
                      );
                      if (ctx.mounted) Navigator.of(ctx).pop();
                      _toast('Paystack settings saved');
                      _loadAll();
                    } catch (e) {
                      _toast(e.toString(), error: true);
                    }
                  },
                  style: FilledButton.styleFrom(
                    backgroundColor: AppColors.emerald600,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                  ),
                  child: const Text('Save Paystack Settings'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  void _openEmailConfigSheet() {
    final integ = _integrations;
    final hostCtrl =
        TextEditingController(text: integ?.smtpHost ?? 'smtp.gmail.com');
    final portCtrl =
        TextEditingController(text: '${integ?.smtpPort ?? 587}');
    final userCtrl = TextEditingController(text: integ?.smtpUser ?? '');
    final passCtrl = TextEditingController();
    final fromEmailCtrl =
        TextEditingController(text: integ?.emailsFromEmail ?? '');
    final fromNameCtrl = TextEditingController(
      text: integ?.emailsFromName ?? 'AgroConnect Ghana',
    );

    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (ctx) => Padding(
        padding: EdgeInsets.fromLTRB(
          20,
          16,
          20,
          20 + MediaQuery.viewInsetsOf(ctx).bottom,
        ),
        child: SingleChildScrollView(
          child: Column(
            mainAxisSize: MainAxisSize.min,
            crossAxisAlignment: CrossAxisAlignment.start,
            children: [
              const Text(
                'System SMTP Email Setup',
                style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900),
              ),
              const SizedBox(height: 12),
              TextField(
                controller: hostCtrl,
                decoration: const InputDecoration(labelText: 'SMTP Host'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: portCtrl,
                keyboardType: TextInputType.number,
                decoration: const InputDecoration(labelText: 'SMTP Port'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: userCtrl,
                decoration: const InputDecoration(labelText: 'SMTP Username'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: passCtrl,
                obscureText: true,
                decoration: const InputDecoration(
                  labelText: 'SMTP Password (optional)',
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: fromEmailCtrl,
                decoration: const InputDecoration(labelText: 'From Email'),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: fromNameCtrl,
                decoration: const InputDecoration(labelText: 'From Name'),
              ),
              const SizedBox(height: 14),
              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: () async {
                    try {
                      await widget.repository.updateEmail(
                        smtpHost: hostCtrl.text,
                        smtpPort: int.tryParse(portCtrl.text.trim()) ?? 587,
                        smtpUser: userCtrl.text,
                        smtpPassword: passCtrl.text,
                        fromEmail: fromEmailCtrl.text,
                        fromName: fromNameCtrl.text,
                        enabled: true,
                      );
                      if (ctx.mounted) Navigator.of(ctx).pop();
                      _toast('SMTP email integration saved');
                      _loadAll();
                    } catch (e) {
                      _toast(e.toString(), error: true);
                    }
                  },
                  style: FilledButton.styleFrom(
                    backgroundColor: AppColors.emerald600,
                    padding: const EdgeInsets.symmetric(vertical: 14),
                  ),
                  child: const Text('Save Email Settings'),
                ),
              ),
            ],
          ),
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (_isLoading) {
      return const Center(
        child: CircularProgressIndicator(color: AppColors.emerald600),
      );
    }

    if (_error != null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              const Icon(Icons.security_rounded, size: 44, color: AppColors.rose600),
              const SizedBox(height: 10),
              Text(_error!, textAlign: TextAlign.center),
              const SizedBox(height: 12),
              FilledButton(onPressed: _loadAll, child: const Text('Retry')),
            ],
          ),
        ),
      );
    }

    final filteredProducts = _products.where((p) {
      if (_approvalFilter == 'ALL') return true;
      return (p.approvalStatus ?? 'PENDING').toUpperCase() == _approvalFilter;
    }).toList();

    final filteredUsers = _users.where((u) {
      if (_roleFilter == 'all') return true;
      if (_roleFilter == 'transporter') return u.isTransporter;
      return u.role == _roleFilter;
    }).toList();

    return RefreshIndicator(
      onRefresh: _loadAll,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 100),
        children: [
          // Admin Hero KPIs
          Container(
            padding: const EdgeInsets.all(18),
            decoration: BoxDecoration(
              gradient: const LinearGradient(
                colors: [Color(0xFF3B0764), Color(0xFF6D28D9)],
                begin: Alignment.topLeft,
                end: Alignment.bottomRight,
              ),
              borderRadius: BorderRadius.circular(24),
            ),
            child: Column(
              crossAxisAlignment: CrossAxisAlignment.start,
              children: [
                const Row(
                  children: [
                    Icon(Icons.admin_panel_settings_rounded, color: Colors.white),
                    SizedBox(width: 8),
                    Text(
                      'Admin Governance Portal',
                      style: TextStyle(
                        fontSize: 17,
                        fontWeight: FontWeight.w900,
                        color: Colors.white,
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 14),
                Row(
                  children: [
                    _AdminKpi(
                      label: 'Users',
                      value: '${_metrics?.totalUsers ?? 0}',
                    ),
                    const SizedBox(width: 8),
                    _AdminKpi(
                      label: 'Pending',
                      value: '${_metrics?.pendingApprovals ?? 0}',
                    ),
                    const SizedBox(width: 8),
                    _AdminKpi(
                      label: 'Volume',
                      value:
                          'GH₵ ${(_metrics?.totalGrossVolumeGhs ?? 0).toStringAsFixed(0)}',
                    ),
                    const SizedBox(width: 8),
                    _AdminKpi(
                      label: 'Fee 5%',
                      value:
                          'GH₵ ${(_metrics?.totalPlatformCommissionGhs ?? 0).toStringAsFixed(0)}',
                    ),
                  ],
                ),
              ],
            ),
          ),

          const SizedBox(height: 14),

          // Scrollable Sub-Tabs
          SingleChildScrollView(
            scrollDirection: Axis.horizontal,
            child: Row(
              children: [
                for (final entry in const [
                  (0, 'Produce'),
                  (1, 'Users'),
                  (2, 'Live Mod'),
                  (3, 'Integrations'),
                  (4, 'AI & Audit'),
                ])
                  Padding(
                    padding: const EdgeInsets.only(right: 8),
                    child: ChoiceChip(
                      label: Text(entry.$2),
                      selected: _tab == entry.$1,
                      onSelected: (_) => setState(() => _tab = entry.$1),
                    ),
                  ),
              ],
            ),
          ),

          const SizedBox(height: 14),

          if (_tab == 0) ...[
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  for (final s in ['ALL', 'PENDING', 'APPROVED', 'REJECTED'])
                    Padding(
                      padding: const EdgeInsets.only(right: 6),
                      child: FilterChip(
                        label: Text(s),
                        selected: _approvalFilter == s,
                        onSelected: (_) => setState(() => _approvalFilter = s),
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 10),
            ...filteredProducts.map((p) {
              final st = (p.approvalStatus ?? 'PENDING').toUpperCase();
              return Card(
                margin: const EdgeInsets.only(bottom: 10),
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              '${p.name} • GH₵ ${p.priceGhs.toStringAsFixed(2)}/${p.unit}',
                              style: const TextStyle(fontWeight: FontWeight.w800),
                            ),
                          ),
                          Text(
                            st,
                            style: TextStyle(
                              fontSize: 10.5,
                              fontWeight: FontWeight.w800,
                              color: st == 'APPROVED'
                                  ? AppColors.emerald600
                                  : st == 'REJECTED'
                                      ? AppColors.rose600
                                      : AppColors.amber500,
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 4),
                      Text(
                        '${p.farmerName ?? 'Farmer'} • ${p.location} • Stock: ${p.quantity.toStringAsFixed(0)}',
                        style: const TextStyle(
                          fontSize: 12,
                          color: AppColors.slate500,
                        ),
                      ),
                      const SizedBox(height: 10),
                      Wrap(
                        spacing: 8,
                        children: [
                          if (st != 'APPROVED')
                            FilledButton(
                              onPressed: () => _setApproval(p, 'APPROVED'),
                              style: FilledButton.styleFrom(
                                backgroundColor: AppColors.emerald600,
                              ),
                              child: const Text('Approve'),
                            ),
                          if (st != 'REJECTED')
                            OutlinedButton(
                              onPressed: () => _setApproval(p, 'REJECTED'),
                              child: const Text('Reject'),
                            ),
                          IconButton(
                            onPressed: () => _deleteProduct(p),
                            icon: const Icon(
                              Icons.delete_outline,
                              color: AppColors.rose600,
                            ),
                          ),
                        ],
                      ),
                    ],
                  ),
                ),
              );
            }),
          ] else if (_tab == 1) ...[
            SingleChildScrollView(
              scrollDirection: Axis.horizontal,
              child: Row(
                children: [
                  for (final r in [
                    'all',
                    'buyer',
                    'farmer',
                    'transporter',
                    'admin',
                  ])
                    Padding(
                      padding: const EdgeInsets.only(right: 6),
                      child: FilterChip(
                        label: Text(r.toUpperCase()),
                        selected: _roleFilter == r,
                        onSelected: (_) => setState(() => _roleFilter = r),
                      ),
                    ),
                ],
              ),
            ),
            const SizedBox(height: 10),
            ...filteredUsers.map(
              (u) => Card(
                margin: const EdgeInsets.only(bottom: 10),
                child: Padding(
                  padding: const EdgeInsets.all(12),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      Row(
                        children: [
                          Expanded(
                            child: Text(
                              u.fullName,
                              style: const TextStyle(fontWeight: FontWeight.w800),
                            ),
                          ),
                          Container(
                            padding: const EdgeInsets.symmetric(
                              horizontal: 8,
                              vertical: 3,
                            ),
                            decoration: BoxDecoration(
                              color: u.isActive
                                  ? AppColors.emerald50
                                  : AppColors.rose50,
                              borderRadius: BorderRadius.circular(999),
                            ),
                            child: Text(
                              '${u.displayRole} • ${u.isActive ? 'Active' : 'Disabled'}',
                              style: TextStyle(
                                fontSize: 10.5,
                                fontWeight: FontWeight.w800,
                                color: u.isActive
                                    ? AppColors.emerald700
                                    : AppColors.rose600,
                              ),
                            ),
                          ),
                        ],
                      ),
                      const SizedBox(height: 3),
                      Text(
                        u.email,
                        style: const TextStyle(
                          fontSize: 12,
                          color: AppColors.slate500,
                        ),
                      ),
                      const SizedBox(height: 8),
                      Wrap(
                        spacing: 8,
                        children: [
                          OutlinedButton(
                            onPressed: () => _toggleUserActive(u),
                            child: Text(u.isActive ? 'Suspend' : 'Activate'),
                          ),
                          Chip(
                            avatar: const Icon(
                              Icons.lock_outline_rounded,
                              size: 14,
                              color: AppColors.slate500,
                            ),
                            label: Text('${u.displayRole} (Locked)'),
                            backgroundColor: AppColors.slate100,
                            labelStyle: const TextStyle(
                              fontSize: 11.5,
                              fontWeight: FontWeight.w700,
                              color: AppColors.slate700,
                            ),
                          ),
                          if (!u.isAdmin)
                            IconButton(
                              onPressed: () => _deleteUser(u),
                              icon: const Icon(
                                Icons.delete_outline,
                                color: AppColors.rose600,
                              ),
                            ),
                        ],
                      ),
                    ],
                  ),
                ),
              ),
            ),
          ] else if (_tab == 2) ...[
            Text(
              'Live Streams (${_streams.length})',
              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 8),
            ..._streams.map(
              (s) => Card(
                margin: const EdgeInsets.only(bottom: 8),
                child: ListTile(
                  title: Text(
                    s.title,
                    style: const TextStyle(fontWeight: FontWeight.w800),
                  ),
                  subtitle: Text(
                    '${s.farmName} • ${s.status} • ${s.viewerCount} viewers',
                  ),
                  trailing: s.status == 'LIVE'
                      ? FilledButton(
                          onPressed: () => _terminateStream(s),
                          style: FilledButton.styleFrom(
                            backgroundColor: AppColors.rose600,
                          ),
                          child: const Text('Stop'),
                        )
                      : Text(s.status),
                ),
              ),
            ),
            const SizedBox(height: 14),
            Text(
              'Moderation Reports (${_reports.length})',
              style: const TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 8),
            if (_reports.isEmpty)
              const Card(
                child: Padding(
                  padding: EdgeInsets.all(16),
                  child: Text('No live stream reports queued.'),
                ),
              )
            else
              ..._reports.map(
                (r) => Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: Padding(
                    padding: const EdgeInsets.all(12),
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.start,
                      children: [
                        Text(
                          '${r.streamTitle ?? 'Stream #${r.streamId}'} • ${r.status}',
                          style: const TextStyle(fontWeight: FontWeight.w800),
                        ),
                        Text(
                          'Reason: ${r.reason}',
                          style: const TextStyle(fontSize: 12.5),
                        ),
                        if (r.status == 'OPEN') ...[
                          const SizedBox(height: 8),
                          Wrap(
                            spacing: 6,
                            children: [
                              FilledButton.tonal(
                                onPressed: () =>
                                    _resolveReport(r, hideComment: true),
                                child: const Text('Hide Comment'),
                              ),
                              FilledButton(
                                onPressed: () => _resolveReport(
                                  r,
                                  endStream: true,
                                  suspendFarmer: true,
                                ),
                                style: FilledButton.styleFrom(
                                  backgroundColor: AppColors.rose600,
                                ),
                                child: const Text('Terminate & Suspend'),
                              ),
                            ],
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              ),
          ] else if (_tab == 3) ...[
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'Paystack Gateway',
                      style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Mode: ${_integrations?.paystackMode ?? 'test'} • Commission: ${_integrations?.platformCommissionPercent ?? 5}%',
                      style: const TextStyle(
                        fontSize: 12.5,
                        color: AppColors.slate500,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 8,
                      children: [
                        FilledButton(
                          onPressed: _openPaystackConfigSheet,
                          style: FilledButton.styleFrom(
                            backgroundColor: AppColors.emerald600,
                          ),
                          child: const Text('Configure'),
                        ),
                        OutlinedButton(
                          onPressed: () async {
                            try {
                              final msg = await widget.repository.testPaystack();
                              _toast(msg);
                            } catch (e) {
                              _toast(e.toString(), error: true);
                            }
                          },
                          child: const Text('Test Credentials'),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
            const SizedBox(height: 10),
            Card(
              child: Padding(
                padding: const EdgeInsets.all(16),
                child: Column(
                  crossAxisAlignment: CrossAxisAlignment.start,
                  children: [
                    const Text(
                      'SMTP / IMAP System Email',
                      style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
                    ),
                    const SizedBox(height: 4),
                    Text(
                      'Host: ${_integrations?.smtpHost ?? 'smtp.gmail.com'}:${_integrations?.smtpPort ?? 587} • Configured: ${_integrations?.emailConfigured == true ? 'Yes' : 'No'}',
                      style: const TextStyle(
                        fontSize: 12.5,
                        color: AppColors.slate500,
                      ),
                    ),
                    const SizedBox(height: 10),
                    Wrap(
                      spacing: 8,
                      children: [
                        FilledButton(
                          onPressed: _openEmailConfigSheet,
                          style: FilledButton.styleFrom(
                            backgroundColor: AppColors.emerald600,
                          ),
                          child: const Text('Configure SMTP'),
                        ),
                        OutlinedButton(
                          onPressed: () async {
                            try {
                              final target =
                                  _integrations?.emailsFromEmail.isNotEmpty == true
                                      ? _integrations!.emailsFromEmail
                                      : 'admin@agroconnect.com';
                              final msg =
                                  await widget.repository.sendTestEmail(target);
                              _toast(msg);
                            } catch (e) {
                              _toast(e.toString(), error: true);
                            }
                          },
                          child: const Text('Send Test Email'),
                        ),
                      ],
                    ),
                  ],
                ),
              ),
            ),
          ] else ...[
            if (_aiMetrics != null)
              Card(
                child: Padding(
                  padding: const EdgeInsets.all(16),
                  child: Column(
                    crossAxisAlignment: CrossAxisAlignment.start,
                    children: [
                      const Text(
                        'AI Recommendation Engine Metrics',
                        style: TextStyle(
                          fontSize: 15,
                          fontWeight: FontWeight.w800,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        'Model: ${_aiMetrics!.modelType}\nCold-Start: ${_aiMetrics!.coldStartStrategy}\nCoverage: ${_aiMetrics!.catalogCoveragePercent}% • Precision@K: ${_aiMetrics!.precisionAtK} • Recall@K: ${_aiMetrics!.recallAtK}',
                        style: const TextStyle(
                          fontSize: 12.5,
                          height: 1.45,
                          color: AppColors.slate700,
                        ),
                      ),
                    ],
                  ),
                ),
              ),
            const SizedBox(height: 12),
            const Text(
              'Security & Audit Log Stream',
              style: TextStyle(fontSize: 15, fontWeight: FontWeight.w800),
            ),
            const SizedBox(height: 8),
            ..._auditLogs.map(
              (log) => Card(
                margin: const EdgeInsets.only(bottom: 6),
                child: ListTile(
                  dense: true,
                  title: Text(
                    log.action,
                    style: const TextStyle(
                      fontSize: 12.5,
                      fontWeight: FontWeight.w800,
                    ),
                  ),
                  subtitle: Text(
                    '${log.userEmail ?? 'System'} • ${log.details ?? log.resource ?? ''}',
                    maxLines: 2,
                    overflow: TextOverflow.ellipsis,
                    style: const TextStyle(fontSize: 11.5),
                  ),
                ),
              ),
            ),
          ],
        ],
      ),
    );
  }
}

class _AdminKpi extends StatelessWidget {
  const _AdminKpi({required this.label, required this.value});
  final String label;
  final String value;

  @override
  Widget build(BuildContext context) {
    return Expanded(
      child: Container(
        padding: const EdgeInsets.symmetric(horizontal: 8, vertical: 8),
        decoration: BoxDecoration(
          color: Colors.white.withValues(alpha: 0.14),
          borderRadius: BorderRadius.circular(14),
        ),
        child: Column(
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            Text(
              label,
              style: const TextStyle(fontSize: 9.5, color: Colors.white70),
            ),
            Text(
              value,
              maxLines: 1,
              overflow: TextOverflow.ellipsis,
              style: const TextStyle(
                fontSize: 13,
                fontWeight: FontWeight.w900,
                color: Colors.white,
              ),
            ),
          ],
        ),
      ),
    );
  }
}
