import 'package:material_ui/material_ui.dart';
import '../../../data/models/product.dart';
import '../../core/app_theme.dart';
import '../cart/cart_view_model.dart';
import 'chatbot_view_model.dart';

class AgroBotSheet extends StatefulWidget {
  const AgroBotSheet({
    super.key,
    required this.viewModel,
    required this.cartViewModel,
    required this.onActionRoute,
    this.activeRegion,
    this.initialPrompt,
  });

  final ChatbotViewModel viewModel;
  final CartViewModel cartViewModel;
  final ValueChanged<String> onActionRoute;
  final String? activeRegion;
  final String? initialPrompt;

  @override
  State<AgroBotSheet> createState() => _AgroBotSheetState();
}

class _AgroBotSheetState extends State<AgroBotSheet> {
  final TextEditingController _controller = TextEditingController();
  final ScrollController _scrollController = ScrollController();

  @override
  void initState() {
    super.initState();
    if (widget.initialPrompt != null && widget.initialPrompt!.trim().isNotEmpty) {
      WidgetsBinding.instance.addPostFrameCallback((_) {
        widget.viewModel.sendMessage(
          widget.initialPrompt!,
          region: widget.activeRegion,
        );
      });
    }
  }

  @override
  void dispose() {
    _controller.dispose();
    _scrollController.dispose();
    super.dispose();
  }

  void _send([String? override]) {
    final text = override ?? _controller.text;
    if (text.trim().isEmpty) return;
    if (override == null) _controller.clear();
    widget.viewModel.sendMessage(text, region: widget.activeRegion);
    Future.delayed(const Duration(milliseconds: 140), () {
      if (_scrollController.hasClients) {
        _scrollController.animateTo(
          _scrollController.position.maxScrollExtent,
          duration: const Duration(milliseconds: 240),
          curve: Curves.easeOut,
        );
      }
    });
  }

  Future<void> _addProduct(Product prod) async {
    if (!widget.cartViewModel.canPurchase) {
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
    try {
      await widget.cartViewModel.addToCart(prod.id, quantity: 1);
      if (!mounted) return;
      ScaffoldMessenger.of(context).showSnackBar(
        SnackBar(
          content: Text('Added 1 ${prod.unit} of ${prod.name} to cart'),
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

  List<TextSpan> _parseBoldSpans(String input, Color baseColor) {
    final spans = <TextSpan>[];
    final regex = RegExp(r'\*\*([^*]+)\*\*');
    int lastEnd = 0;
    for (final match in regex.allMatches(input)) {
      if (match.start > lastEnd) {
        spans.add(
          TextSpan(
            text: input.substring(lastEnd, match.start),
            style: TextStyle(color: baseColor),
          ),
        );
      }
      spans.add(
        TextSpan(
          text: match.group(1),
          style: TextStyle(
            fontWeight: FontWeight.w800,
            color: baseColor,
          ),
        ),
      );
      lastEnd = match.end;
    }
    if (lastEnd < input.length) {
      spans.add(
        TextSpan(
          text: input.substring(lastEnd),
          style: TextStyle(color: baseColor),
        ),
      );
    }
    return spans;
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    final bottomSafe = MediaQuery.paddingOf(context).bottom;

    return FractionallySizedBox(
      heightFactor: 0.88,
      child: Container(
        decoration: const BoxDecoration(
          color: AppColors.slate50,
          borderRadius: BorderRadius.vertical(top: Radius.circular(28)),
        ),
        clipBehavior: Clip.antiAlias,
        child: Column(
          children: [
            // Header
            Container(
              padding: const EdgeInsets.fromLTRB(16, 10, 10, 14),
              decoration: const BoxDecoration(
                gradient: LinearGradient(
                  colors: [AppColors.emerald950, AppColors.emerald900],
                ),
              ),
              child: Column(
                children: [
                  Container(
                    width: 40,
                    height: 4,
                    decoration: BoxDecoration(
                      color: Colors.white.withValues(alpha: 0.25),
                      borderRadius: BorderRadius.circular(999),
                    ),
                  ),
                  const SizedBox(height: 10),
                  Row(
                    children: [
                      Container(
                        width: 40,
                        height: 40,
                        decoration: BoxDecoration(
                          color: AppColors.emerald600.withValues(alpha: 0.25),
                          borderRadius: BorderRadius.circular(14),
                          border: Border.all(
                            color: AppColors.emerald100.withValues(alpha: 0.3),
                          ),
                        ),
                        child: const Icon(
                          Icons.smart_toy_rounded,
                          color: AppColors.emerald100,
                          size: 22,
                        ),
                      ),
                      const SizedBox(width: 10),
                      const Expanded(
                        child: Column(
                          crossAxisAlignment: CrossAxisAlignment.start,
                          children: [
                            Text(
                              'AgroBot AI',
                              style: TextStyle(
                                fontSize: 15,
                                fontWeight: FontWeight.w800,
                                color: Colors.white,
                              ),
                            ),
                            Text(
                              'Produce finder, prices & order help',
                              style: TextStyle(
                                fontSize: 11,
                                color: Colors.white70,
                              ),
                            ),
                          ],
                        ),
                      ),
                      IconButton(
                        onPressed: () => widget.viewModel.resetConversation(),
                        icon: const Icon(
                          Icons.refresh_rounded,
                          color: Colors.white70,
                          size: 20,
                        ),
                        tooltip: 'New chat',
                      ),
                      IconButton(
                        onPressed: () => Navigator.of(context).pop(),
                        icon: const Icon(
                          Icons.close_rounded,
                          color: Colors.white,
                          size: 20,
                        ),
                      ),
                    ],
                  ),
                ],
              ),
            ),

            // Messages List
            Expanded(
              child: ListenableBuilder(
                listenable: widget.viewModel,
                builder: (context, _) {
                  final msgs = widget.viewModel.messages;
                  return ListView.builder(
                    controller: _scrollController,
                    padding: const EdgeInsets.all(16),
                    itemCount: msgs.length + (widget.viewModel.isSending ? 1 : 0),
                    itemBuilder: (context, index) {
                      if (index >= msgs.length) {
                        return Align(
                          alignment: Alignment.centerLeft,
                          child: Container(
                            margin: const EdgeInsets.only(bottom: 12),
                            padding: const EdgeInsets.symmetric(
                              horizontal: 14,
                              vertical: 12,
                            ),
                            decoration: BoxDecoration(
                              color: Colors.white,
                              borderRadius: BorderRadius.circular(18),
                              border: Border.all(color: AppColors.slate200),
                            ),
                            child: const SizedBox(
                              width: 18,
                              height: 18,
                              child: CircularProgressIndicator(
                                strokeWidth: 2,
                                color: AppColors.emerald600,
                              ),
                            ),
                          ),
                        );
                      }

                      final msg = msgs[index];
                      final isLatestBot = !msg.isUser && index == msgs.length - 1;
                      final textColor =
                          msg.isUser ? Colors.white : AppColors.slate900;

                      return Padding(
                        padding: const EdgeInsets.only(bottom: 14),
                        child: Column(
                          crossAxisAlignment: msg.isUser
                              ? CrossAxisAlignment.end
                              : CrossAxisAlignment.start,
                          children: [
                            Container(
                              constraints: const BoxConstraints(maxWidth: 320),
                              padding: const EdgeInsets.symmetric(
                                horizontal: 14,
                                vertical: 11,
                              ),
                              decoration: BoxDecoration(
                                color: msg.isUser
                                    ? AppColors.emerald600
                                    : Colors.white,
                                borderRadius: BorderRadius.circular(18),
                                border: msg.isUser
                                    ? null
                                    : Border.all(color: AppColors.slate200),
                              ),
                              child: RichText(
                                text: TextSpan(
                                  style: const TextStyle(
                                    fontSize: 13.5,
                                    height: 1.42,
                                  ),
                                  children: _parseBoldSpans(msg.text, textColor),
                                ),
                              ),
                            ),

                            // Inline Product Cards
                            if (msg.products.isNotEmpty) ...[
                              const SizedBox(height: 8),
                              ...msg.products.map(
                                (prod) => Container(
                                  margin: const EdgeInsets.only(bottom: 6),
                                  padding: const EdgeInsets.all(8),
                                  decoration: BoxDecoration(
                                    color: Colors.white,
                                    borderRadius: BorderRadius.circular(16),
                                    border: Border.all(color: AppColors.slate200),
                                  ),
                                  child: Row(
                                    children: [
                                      ClipRRect(
                                        borderRadius: BorderRadius.circular(10),
                                        child: Image.network(
                                          prod.primaryImageUrl,
                                          width: 48,
                                          height: 48,
                                          fit: BoxFit.cover,
                                          errorBuilder: (_, __, ___) => Container(
                                            width: 48,
                                            height: 48,
                                            color: AppColors.slate100,
                                            child: const Icon(Icons.eco_outlined),
                                          ),
                                        ),
                                      ),
                                      const SizedBox(width: 10),
                                      Expanded(
                                        child: Column(
                                          crossAxisAlignment:
                                              CrossAxisAlignment.start,
                                          children: [
                                            Text(
                                              prod.name,
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: const TextStyle(
                                                fontSize: 13,
                                                fontWeight: FontWeight.w700,
                                              ),
                                            ),
                                            Text(
                                              '${prod.location} • GH₵ ${prod.priceGhs.toStringAsFixed(2)}/${prod.unit}',
                                              maxLines: 1,
                                              overflow: TextOverflow.ellipsis,
                                              style: const TextStyle(
                                                fontSize: 11.5,
                                                fontWeight: FontWeight.w600,
                                                color: AppColors.emerald700,
                                              ),
                                            ),
                                          ],
                                        ),
                                      ),
                                      if (widget.cartViewModel.canPurchase)
                                        FilledButton.tonal(
                                          onPressed: () => _addProduct(prod),
                                          style: FilledButton.styleFrom(
                                            backgroundColor:
                                                AppColors.emerald50,
                                            foregroundColor:
                                                AppColors.emerald700,
                                            padding: const EdgeInsets.symmetric(
                                              horizontal: 10,
                                            ),
                                          ),
                                          child: const Text('+ Add'),
                                        )
                                      else
                                        Container(
                                          padding: const EdgeInsets.symmetric(
                                            horizontal: 8,
                                            vertical: 5,
                                          ),
                                          decoration: BoxDecoration(
                                            color: AppColors.slate100,
                                            borderRadius:
                                                BorderRadius.circular(10),
                                          ),
                                          child: const Text(
                                            'View only',
                                            style: TextStyle(
                                              fontSize: 10.5,
                                              fontWeight: FontWeight.w700,
                                              color: AppColors.slate500,
                                            ),
                                          ),
                                        ),
                                    ],
                                  ),
                                ),
                              ),
                            ],

                            // Action Chips
                            if (msg.actions.isNotEmpty) ...[
                              const SizedBox(height: 6),
                              Wrap(
                                spacing: 6,
                                runSpacing: 6,
                                children: msg.actions
                                    .map(
                                      (act) => ActionChip(
                                        backgroundColor: AppColors.slate900,
                                        label: Text(
                                          '${act.label} →',
                                          style: const TextStyle(
                                            color: Colors.white,
                                            fontSize: 11.5,
                                            fontWeight: FontWeight.w700,
                                          ),
                                        ),
                                        onPressed: () {
                                          Navigator.of(context).pop();
                                          widget.onActionRoute(act.href);
                                        },
                                      ),
                                    )
                                    .toList(),
                              ),
                            ],

                            // Quick Suggestion Chips
                            if (isLatestBot && msg.suggestions.isNotEmpty) ...[
                              const SizedBox(height: 8),
                              Wrap(
                                spacing: 6,
                                runSpacing: 6,
                                children: msg.suggestions
                                    .map(
                                      (sug) => ActionChip(
                                        backgroundColor: Colors.white,
                                        side: const BorderSide(
                                          color: AppColors.emerald100,
                                        ),
                                        label: Text(
                                          sug,
                                          style: const TextStyle(
                                            fontSize: 11.5,
                                            fontWeight: FontWeight.w600,
                                            color: AppColors.emerald900,
                                          ),
                                        ),
                                        onPressed: () => _send(sug),
                                      ),
                                    )
                                    .toList(),
                              ),
                            ],
                          ],
                        ),
                      );
                    },
                  );
                },
              ),
            ),

            // Composer
            Container(
              padding: EdgeInsets.fromLTRB(
                12,
                10,
                12,
                10 + (bottomInset > 0 ? bottomInset : bottomSafe),
              ),
              decoration: const BoxDecoration(
                color: Colors.white,
                border: Border(top: BorderSide(color: AppColors.slate200)),
              ),
              child: Row(
                children: [
                  Expanded(
                    child: TextField(
                      controller: _controller,
                      textInputAction: TextInputAction.send,
                      onSubmitted: (_) => _send(),
                      decoration: const InputDecoration(
                        hintText: 'Ask about produce, prices, or orders...',
                      ),
                    ),
                  ),
                  const SizedBox(width: 8),
                  SizedBox(
                    width: 46,
                    height: 46,
                    child: FilledButton(
                      onPressed: () => _send(),
                      style: FilledButton.styleFrom(
                        padding: EdgeInsets.zero,
                        backgroundColor: AppColors.emerald600,
                        shape: RoundedRectangleBorder(
                          borderRadius: BorderRadius.circular(16),
                        ),
                      ),
                      child: const Icon(Icons.send_rounded, size: 20),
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
