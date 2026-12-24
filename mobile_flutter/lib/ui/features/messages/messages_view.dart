import 'package:material_ui/material_ui.dart';
import '../../../data/models/farmer_models.dart';
import '../../../data/models/messaging_models.dart';
import '../../../data/repositories/messaging_repository.dart';
import '../../core/app_theme.dart';
import '../auth/auth_view_model.dart';

class MessagesView extends StatefulWidget {
  const MessagesView({
    super.key,
    required this.repository,
    required this.authViewModel,
    required this.onRequestSignIn,
    this.initialFarmerIdToChat,
  });

  final MessagingRepository repository;
  final AuthViewModel authViewModel;
  final VoidCallback onRequestSignIn;
  final int? initialFarmerIdToChat;

  @override
  State<MessagesView> createState() => _MessagesViewState();
}

class _MessagesViewState extends State<MessagesView> {
  int _mode = 0; // 0 = Farm Chat, 1 = Email Inbox
  bool _isLoading = true;

  List<ConversationItem> _conversations = [];
  List<FarmerProfile> _farmers = [];
  List<EmailMessageItem> _emails = [];
  String _emailBox = 'all';

  @override
  void initState() {
    super.initState();
    _loadData();
    widget.authViewModel.addListener(_loadData);
  }

  @override
  void didUpdateWidget(covariant MessagesView oldWidget) {
    super.didUpdateWidget(oldWidget);
    if (widget.initialFarmerIdToChat != null &&
        widget.initialFarmerIdToChat != oldWidget.initialFarmerIdToChat) {
      _startAndOpenFarmerChat(widget.initialFarmerIdToChat!);
    }
  }

  @override
  void dispose() {
    widget.authViewModel.removeListener(_loadData);
    super.dispose();
  }

  Future<void> _loadData() async {
    if (widget.authViewModel.user == null) {
      if (mounted) setState(() => _isLoading = false);
      return;
    }
    setState(() => _isLoading = true);
    try {
      final results = await Future.wait([
        widget.repository.fetchConversations(),
        widget.repository.fetchFarmers(),
        widget.repository.fetchEmailInbox(box: _emailBox),
      ]);
      if (!mounted) return;
      setState(() {
        _conversations = results[0] as List<ConversationItem>;
        _farmers = results[1] as List<FarmerProfile>;
        _emails = results[2] as List<EmailMessageItem>;
      });
    } catch (_) {
    } finally {
      if (mounted) setState(() => _isLoading = false);
    }
  }

  Future<void> _startAndOpenFarmerChat(int farmerId) async {
    if (widget.authViewModel.user == null) {
      widget.onRequestSignIn();
      return;
    }
    try {
      final conv = await widget.repository.startConversation(farmerId);
      if (!mounted) return;
      await _loadData();
      if (!mounted) return;
      _openConversationSheet(conv);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context).showSnackBar(
          SnackBar(content: Text(e.toString())),
        );
      }
    }
  }

  void _openConversationSheet(ConversationItem conv) {
    showModalBottomSheet<void>(
      context: context,
      isScrollControlled: true,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (_) => _ChatThreadSheet(
        conversation: conv,
        currentUserId: widget.authViewModel.user?.id ?? 0,
        repository: widget.repository,
      ),
    ).then((_) => _loadData());
  }

  void _openNewChatPicker() {
    showModalBottomSheet<void>(
      context: context,
      backgroundColor: Colors.white,
      shape: const RoundedRectangleBorder(
        borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
      ),
      builder: (ctx) => Padding(
        padding: const EdgeInsets.all(16),
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Message a Verified Farmer',
              style: TextStyle(fontSize: 17, fontWeight: FontWeight.w900),
            ),
            const SizedBox(height: 10),
            if (_farmers.isEmpty)
              const Padding(
                padding: EdgeInsets.all(16),
                child: Text('No farmers loaded yet.'),
              )
            else
              Flexible(
                child: ListView.builder(
                  shrinkWrap: true,
                  itemCount: _farmers.length,
                  itemBuilder: (_, idx) {
                    final f = _farmers[idx];
                    return ListTile(
                      leading: const CircleAvatar(
                        backgroundColor: AppColors.emerald100,
                        child: Icon(Icons.storefront, color: AppColors.emerald700),
                      ),
                      title: Text(
                        f.farmName,
                        style: const TextStyle(fontWeight: FontWeight.w700),
                      ),
                      subtitle: Text(f.location),
                      onTap: () {
                        Navigator.of(ctx).pop();
                        _startAndOpenFarmerChat(f.id);
                      },
                    );
                  },
                ),
              ),
          ],
        ),
      ),
    );
  }

  void _openComposeEmailSheet() {
    final toCtrl = TextEditingController();
    final subjCtrl = TextEditingController();
    final bodyCtrl = TextEditingController();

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
        child: Column(
          mainAxisSize: MainAxisSize.min,
          crossAxisAlignment: CrossAxisAlignment.start,
          children: [
            const Text(
              'Compose Email Message',
              style: TextStyle(fontSize: 18, fontWeight: FontWeight.w900),
            ),
            const SizedBox(height: 12),
            TextField(
              controller: toCtrl,
              keyboardType: TextInputType.emailAddress,
              decoration: const InputDecoration(labelText: 'Recipient Email'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: subjCtrl,
              decoration: const InputDecoration(labelText: 'Subject'),
            ),
            const SizedBox(height: 10),
            TextField(
              controller: bodyCtrl,
              maxLines: 3,
              decoration: const InputDecoration(labelText: 'Message'),
            ),
            const SizedBox(height: 14),
            SizedBox(
              width: double.infinity,
              child: FilledButton.icon(
                onPressed: () async {
                  if (toCtrl.text.trim().isEmpty ||
                      subjCtrl.text.trim().isEmpty) {
                    return;
                  }
                  try {
                    await widget.repository.sendEmail(
                      recipientEmail: toCtrl.text,
                      subject: subjCtrl.text,
                      body: bodyCtrl.text,
                    );
                    if (ctx.mounted) Navigator.of(ctx).pop();
                    _loadData();
                    if (mounted) {
                      ScaffoldMessenger.of(context).showSnackBar(
                        const SnackBar(
                          content: Text('Email dispatched!'),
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
                  }
                },
                style: FilledButton.styleFrom(
                  backgroundColor: AppColors.emerald600,
                  padding: const EdgeInsets.symmetric(vertical: 14),
                ),
                icon: const Icon(Icons.send_rounded, size: 17),
                label: const Text('Send Email'),
              ),
            ),
          ],
        ),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    if (widget.authViewModel.user == null) {
      return Center(
        child: Padding(
          padding: const EdgeInsets.all(24),
          child: Column(
            mainAxisSize: MainAxisSize.min,
            children: [
              Container(
                width: 68,
                height: 68,
                decoration: BoxDecoration(
                  color: AppColors.emerald50,
                  borderRadius: BorderRadius.circular(22),
                ),
                child: const Icon(
                  Icons.chat_bubble_outline_rounded,
                  size: 34,
                  color: AppColors.emerald600,
                ),
              ),
              const SizedBox(height: 14),
              const Text(
                'Sign in to message farmers',
                style: TextStyle(fontSize: 17, fontWeight: FontWeight.w800),
              ),
              const SizedBox(height: 6),
              const Text(
                'Chat directly with farm owners and view your AgroConnect email inbox.',
                textAlign: TextAlign.center,
                style: TextStyle(fontSize: 13, color: AppColors.slate500),
              ),
              const SizedBox(height: 16),
              FilledButton(
                onPressed: widget.onRequestSignIn,
                style: FilledButton.styleFrom(
                  backgroundColor: AppColors.emerald600,
                ),
                child: const Text('Sign In'),
              ),
            ],
          ),
        ),
      );
    }

    return RefreshIndicator(
      onRefresh: _loadData,
      child: ListView(
        padding: const EdgeInsets.fromLTRB(16, 12, 16, 100),
        children: [
          SegmentedButton<int>(
            segments: const [
              ButtonSegment(value: 0, label: Text('Direct Farm Chat')),
              ButtonSegment(value: 1, label: Text('Email Inbox')),
            ],
            selected: {_mode},
            onSelectionChanged: (sel) => setState(() => _mode = sel.first),
          ),
          const SizedBox(height: 14),

          if (_isLoading)
            const Padding(
              padding: EdgeInsets.all(32),
              child: Center(child: CircularProgressIndicator()),
            )
          else if (_mode == 0) ...[
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                Text(
                  'Conversations (${_conversations.length})',
                  style: const TextStyle(
                    fontSize: 15,
                    fontWeight: FontWeight.w800,
                  ),
                ),
                FilledButton.icon(
                  onPressed: _openNewChatPicker,
                  style: FilledButton.styleFrom(
                    backgroundColor: AppColors.emerald600,
                  ),
                  icon: const Icon(Icons.add_comment_outlined, size: 17),
                  label: const Text('New Chat'),
                ),
              ],
            ),
            const SizedBox(height: 10),
            if (_conversations.isEmpty)
              const Card(
                child: Padding(
                  padding: EdgeInsets.all(24),
                  child: Text(
                    'No farm chats yet. Tap "New Chat" to message any farmer.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: AppColors.slate500),
                  ),
                ),
              )
            else
              ..._conversations.map((c) {
                final user = widget.authViewModel.user!;
                final title = user.isFarmer
                    ? (c.buyerName ?? 'Buyer #${c.buyerId}')
                    : (c.farmerName ?? 'Farm #${c.farmerId}');
                return Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    leading: CircleAvatar(
                      backgroundColor: AppColors.emerald100,
                      child: Text(
                        title[0].toUpperCase(),
                        style: const TextStyle(
                          fontWeight: FontWeight.w800,
                          color: AppColors.emerald900,
                        ),
                      ),
                    ),
                    title: Text(
                      title,
                      style: const TextStyle(fontWeight: FontWeight.w800),
                    ),
                    subtitle: Text(
                      c.lastMessage?.text ?? 'Tap to start messaging...',
                      maxLines: 1,
                      overflow: TextOverflow.ellipsis,
                    ),
                    trailing: const Icon(Icons.chevron_right_rounded),
                    onTap: () => _openConversationSheet(c),
                  ),
                );
              }),
          ] else ...[
            Row(
              mainAxisAlignment: MainAxisAlignment.spaceBetween,
              children: [
                DropdownButton<String>(
                  value: _emailBox,
                  items: const [
                    DropdownMenuItem(value: 'all', child: Text('All Mail')),
                    DropdownMenuItem(value: 'inbox', child: Text('Inbox')),
                    DropdownMenuItem(value: 'sent', child: Text('Sent')),
                  ],
                  onChanged: (v) {
                    if (v != null) {
                      setState(() => _emailBox = v);
                      _loadData();
                    }
                  },
                ),
                Row(
                  children: [
                    IconButton(
                      tooltip: 'Sync IMAP',
                      onPressed: () async {
                        await widget.repository.syncEmails().catchError((_) {});
                        _loadData();
                      },
                      icon: const Icon(Icons.sync_rounded),
                    ),
                    FilledButton.icon(
                      onPressed: _openComposeEmailSheet,
                      style: FilledButton.styleFrom(
                        backgroundColor: AppColors.emerald600,
                      ),
                      icon: const Icon(Icons.edit_outlined, size: 16),
                      label: const Text('Compose'),
                    ),
                  ],
                ),
              ],
            ),
            const SizedBox(height: 8),
            if (_emails.isEmpty)
              const Card(
                child: Padding(
                  padding: EdgeInsets.all(24),
                  child: Text(
                    'No email messages yet.',
                    textAlign: TextAlign.center,
                    style: TextStyle(color: AppColors.slate500),
                  ),
                ),
              )
            else
              ..._emails.map(
                (em) => Card(
                  margin: const EdgeInsets.only(bottom: 8),
                  child: ListTile(
                    title: Text(
                      em.subject,
                      style: TextStyle(
                        fontWeight:
                            em.isRead ? FontWeight.w600 : FontWeight.w900,
                      ),
                    ),
                    subtitle: Text(
                      '${em.direction == 'INBOUND' ? em.senderEmail : 'To: ${em.recipientEmail}'}\n${em.bodyText}',
                      maxLines: 2,
                      overflow: TextOverflow.ellipsis,
                    ),
                    onTap: () async {
                      if (!em.isRead) {
                        await widget.repository
                            .markEmailRead(em.id)
                            .catchError((_) {});
                      }
                      if (!context.mounted) return;
                      showDialog<void>(
                        context: context,
                        builder: (ctx) => AlertDialog(
                          title: Text(em.subject),
                          content: SingleChildScrollView(
                            child: Text(
                              'From: ${em.senderEmail}\nTo: ${em.recipientEmail}\n\n${em.bodyText}',
                            ),
                          ),
                          actions: [
                            TextButton(
                              onPressed: () => Navigator.of(ctx).pop(),
                              child: const Text('Close'),
                            ),
                          ],
                        ),
                      );
                    },
                  ),
                ),
              ),
          ],
        ],
      ),
    );
  }
}

class _ChatThreadSheet extends StatefulWidget {
  const _ChatThreadSheet({
    required this.conversation,
    required this.currentUserId,
    required this.repository,
  });

  final ConversationItem conversation;
  final int currentUserId;
  final MessagingRepository repository;

  @override
  State<_ChatThreadSheet> createState() => _ChatThreadSheetState();
}

class _ChatThreadSheetState extends State<_ChatThreadSheet> {
  final _textController = TextEditingController();
  List<DirectMessageItem> _messages = [];
  bool _loading = true;

  @override
  void initState() {
    super.initState();
    _load();
  }

  @override
  void dispose() {
    _textController.dispose();
    super.dispose();
  }

  Future<void> _load() async {
    try {
      final list = await widget.repository.fetchMessages(widget.conversation.id);
      if (mounted) setState(() => _messages = list);
    } catch (_) {
    } finally {
      if (mounted) setState(() => _loading = false);
    }
  }

  Future<void> _send() async {
    final txt = _textController.text.trim();
    if (txt.isEmpty) return;
    _textController.clear();
    try {
      final created =
          await widget.repository.sendMessage(widget.conversation.id, txt);
      if (mounted) setState(() => _messages = [..._messages, created]);
    } catch (e) {
      if (mounted) {
        ScaffoldMessenger.of(context)
            .showSnackBar(SnackBar(content: Text(e.toString())));
      }
    }
  }

  @override
  Widget build(BuildContext context) {
    final title = widget.conversation.farmerName ??
        widget.conversation.buyerName ??
        'Farm Chat';
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    final bottomSafe = MediaQuery.paddingOf(context).bottom;

    return FractionallySizedBox(
      heightFactor: 0.85,
      child: Padding(
        padding: EdgeInsets.fromLTRB(
          16,
          12,
          16,
          12 + (bottomInset > 0 ? bottomInset : bottomSafe),
        ),
        child: Column(
          children: [
            Row(
              children: [
                Expanded(
                  child: Text(
                    title,
                    style: const TextStyle(
                      fontSize: 16,
                      fontWeight: FontWeight.w900,
                    ),
                  ),
                ),
                IconButton(
                  onPressed: () => Navigator.of(context).pop(),
                  icon: const Icon(Icons.close_rounded),
                ),
              ],
            ),
            const Divider(height: 1),
            Expanded(
              child: _loading
                  ? const Center(child: CircularProgressIndicator())
                  : _messages.isEmpty
                      ? const Center(child: Text('Say hello!'))
                      : ListView.builder(
                          padding: const EdgeInsets.symmetric(vertical: 12),
                          itemCount: _messages.length,
                          itemBuilder: (_, idx) {
                            final m = _messages[idx];
                            final mine = m.senderId == widget.currentUserId;
                            return Align(
                              alignment: mine
                                  ? Alignment.centerRight
                                  : Alignment.centerLeft,
                              child: Container(
                                margin: const EdgeInsets.only(bottom: 8),
                                padding: const EdgeInsets.symmetric(
                                  horizontal: 13,
                                  vertical: 9,
                                ),
                                decoration: BoxDecoration(
                                  color: mine
                                      ? AppColors.emerald600
                                      : AppColors.slate100,
                                  borderRadius: BorderRadius.circular(16),
                                ),
                                child: Text(
                                  m.text,
                                  style: TextStyle(
                                    color: mine
                                        ? Colors.white
                                        : AppColors.slate900,
                                  ),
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
                    controller: _textController,
                    onSubmitted: (_) => _send(),
                    decoration: const InputDecoration(
                      hintText: 'Write a message...',
                    ),
                  ),
                ),
                const SizedBox(width: 8),
                IconButton.filled(
                  onPressed: _send,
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
