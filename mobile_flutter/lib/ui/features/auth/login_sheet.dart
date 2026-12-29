import 'package:material_ui/material_ui.dart';
import '../../core/app_theme.dart';
import 'auth_view_model.dart';

class LoginSheet extends StatefulWidget {
  const LoginSheet({
    super.key,
    required this.authViewModel,
    this.initialRegisterMode = false,
  });

  final AuthViewModel authViewModel;
  final bool initialRegisterMode;

  @override
  State<LoginSheet> createState() => _LoginSheetState();
}

class _LoginSheetState extends State<LoginSheet> {
  late bool _isRegister;
  final _emailController = TextEditingController();
  final _passwordController = TextEditingController();
  final _confirmPasswordController = TextEditingController();
  final _nameController = TextEditingController();
  final _phoneController = TextEditingController();
  final _locationController = TextEditingController(text: 'Takoradi, Western Region');
  final _otpController = TextEditingController();
  final _nationalIdController = TextEditingController();
  final _farmNameController = TextEditingController();

  String _role = 'buyer';
  String? _otpBanner;
  bool _obscurePassword = true;
  bool _obscureConfirmPassword = true;
  String? _localError;

  @override
  void initState() {
    super.initState();
    _isRegister = widget.initialRegisterMode;
    widget.authViewModel.clearError();
  }

  @override
  void dispose() {
    _emailController.dispose();
    _passwordController.dispose();
    _confirmPasswordController.dispose();
    _nameController.dispose();
    _phoneController.dispose();
    _locationController.dispose();
    _otpController.dispose();
    _nationalIdController.dispose();
    _farmNameController.dispose();
    super.dispose();
  }

  Future<void> _submitLogin([String? demoEmail, String? demoPwd]) async {
    final ok = await widget.authViewModel.login(
      demoEmail ?? _emailController.text,
      demoPwd ?? _passwordController.text,
    );
    if (ok && mounted) {
      Navigator.of(context).pop(true);
    }
  }

  Future<void> _sendOtp() async {
    if (_emailController.text.trim().isEmpty) return;
    final msg = await widget.authViewModel.sendOtp(_emailController.text);
    if (msg != null && mounted) {
      setState(() => _otpBanner = msg);
    }
  }

  Future<void> _submitRegister() async {
    setState(() => _localError = null);
    final pwd = _passwordController.text;
    final confirmPwd = _confirmPasswordController.text;
    if (pwd.length < 8) {
      setState(
        () => _localError =
            'Password must be at least 8 characters and include letters and numbers.',
      );
      return;
    }
    if (confirmPwd != pwd) {
      setState(
        () => _localError =
            'Passwords do not match. Tap the eye icon to verify both passwords.',
      );
      return;
    }
    final ok = await widget.authViewModel.register(
      fullName: _nameController.text,
      email: _emailController.text,
      password: pwd,
      phone: _phoneController.text,
      role: _role,
      location: _locationController.text,
      otpCode: _otpController.text,
      nationalId: (_role == 'farmer' || _role == 'delivery_agent')
          ? _nationalIdController.text
          : null,
      farmName: _role == 'farmer' ? _farmNameController.text : null,
    );
    if (ok && mounted) {
      Navigator.of(context).pop(true);
    }
  }

  @override
  Widget build(BuildContext context) {
    final bottomInset = MediaQuery.viewInsetsOf(context).bottom;
    final bottomSafe = MediaQuery.paddingOf(context).bottom;

    return SingleChildScrollView(
      padding: EdgeInsets.fromLTRB(
        20,
        14,
        20,
        20 + (bottomInset > 0 ? bottomInset : bottomSafe),
      ),
      child: ListenableBuilder(
        listenable: widget.authViewModel,
        builder: (context, _) {
          final vm = widget.authViewModel;
          return Column(
            mainAxisSize: MainAxisSize.min,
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
              const SizedBox(height: 16),

              // Segmented Sign In / Register Switch
              SegmentedButton<bool>(
                segments: const [
                  ButtonSegment(value: false, label: Text('Sign In')),
                  ButtonSegment(value: true, label: Text('Create Account')),
                ],
                selected: {_isRegister},
                onSelectionChanged: (sel) {
                  vm.clearError();
                  setState(() {
                    _localError = null;
                    _isRegister = sel.first;
                  });
                },
              ),
              const SizedBox(height: 16),

              Text(
                _isRegister
                    ? 'Join AGROCONNECT Ghana'
                    : 'Sign in to AGROCONNECT',
                style: const TextStyle(
                  fontSize: 19,
                  fontWeight: FontWeight.w800,
                  color: AppColors.slate900,
                ),
              ),
              const SizedBox(height: 4),
              Text(
                _isRegister
                    ? 'Buy direct from farms or sell your harvests.'
                    : 'Sync your cart, track GPS deliveries, and chat with AgroBot.',
                style: const TextStyle(fontSize: 12.5, color: AppColors.slate500),
              ),
              const SizedBox(height: 14),

              if (_isRegister) ...[
                Wrap(
                  spacing: 8,
                  children: [
                    ChoiceChip(
                      label: const Text('🛒 Buyer'),
                      selected: _role == 'buyer',
                      onSelected: (_) => setState(() => _role = 'buyer'),
                    ),
                    ChoiceChip(
                      label: const Text('🌾 Farmer'),
                      selected: _role == 'farmer',
                      onSelected: (_) => setState(() => _role = 'farmer'),
                    ),
                    ChoiceChip(
                      label: const Text('🚚 Transporter'),
                      selected: _role == 'delivery_agent',
                      onSelected: (_) =>
                          setState(() => _role = 'delivery_agent'),
                    ),
                  ],
                ),
                const SizedBox(height: 12),
                TextField(
                  controller: _nameController,
                  decoration: const InputDecoration(
                    labelText: 'Full Name',
                    prefixIcon: Icon(Icons.person_outline_rounded, size: 18),
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _phoneController,
                  keyboardType: TextInputType.phone,
                  decoration: const InputDecoration(
                    labelText: 'Phone Number (e.g. 0241234567)',
                    prefixIcon: Icon(Icons.phone_outlined, size: 18),
                  ),
                ),
                const SizedBox(height: 10),
                TextField(
                  controller: _locationController,
                  decoration: const InputDecoration(
                    labelText: 'City / Region',
                    prefixIcon: Icon(Icons.location_on_outlined, size: 18),
                  ),
                ),
                if (_role == 'farmer' || _role == 'delivery_agent') ...[
                  if (_role == 'farmer') ...[
                    const SizedBox(height: 10),
                    TextField(
                      controller: _farmNameController,
                      decoration: const InputDecoration(
                        labelText: 'Farm Name',
                        prefixIcon: Icon(Icons.storefront_outlined, size: 18),
                      ),
                    ),
                  ],
                  const SizedBox(height: 10),
                  TextField(
                    controller: _nationalIdController,
                    decoration: const InputDecoration(
                      labelText: 'Ghana Card / National ID',
                      prefixIcon: Icon(Icons.badge_outlined, size: 18),
                    ),
                  ),
                ],
                const SizedBox(height: 10),
              ],

              TextField(
                controller: _emailController,
                keyboardType: TextInputType.emailAddress,
                decoration: const InputDecoration(
                  labelText: 'Email Address',
                  prefixIcon: Icon(Icons.email_outlined, size: 18),
                ),
              ),
              const SizedBox(height: 10),
              TextField(
                controller: _passwordController,
                obscureText: _obscurePassword,
                onSubmitted: (_) =>
                    _isRegister ? null : _submitLogin(),
                decoration: InputDecoration(
                  labelText: _isRegister
                      ? 'Password (min 8 chars, letters + numbers)'
                      : 'Password',
                  prefixIcon: const Icon(Icons.lock_outline_rounded, size: 18),
                  suffixIcon: IconButton(
                    tooltip: _obscurePassword ? 'Show password' : 'Hide password',
                    onPressed: () =>
                        setState(() => _obscurePassword = !_obscurePassword),
                    icon: Icon(
                      _obscurePassword
                          ? Icons.visibility_outlined
                          : Icons.visibility_off_outlined,
                      size: 19,
                    ),
                  ),
                ),
              ),

              if (_isRegister) ...[
                const SizedBox(height: 10),
                TextField(
                  controller: _confirmPasswordController,
                  obscureText: _obscureConfirmPassword,
                  onSubmitted: (_) => _submitRegister(),
                  decoration: InputDecoration(
                    labelText: 'Confirm Password',
                    prefixIcon: const Icon(Icons.lock_outline_rounded, size: 18),
                    suffixIcon: IconButton(
                      tooltip: _obscureConfirmPassword
                          ? 'Show password'
                          : 'Hide password',
                      onPressed: () => setState(
                        () => _obscureConfirmPassword = !_obscureConfirmPassword,
                      ),
                      icon: Icon(
                        _obscureConfirmPassword
                            ? Icons.visibility_outlined
                            : Icons.visibility_off_outlined,
                        size: 19,
                      ),
                    ),
                  ),
                ),
                const SizedBox(height: 10),
                Row(
                  children: [
                    Expanded(
                      child: TextField(
                        controller: _otpController,
                        decoration: const InputDecoration(
                          labelText: 'OTP Verification Code',
                          prefixIcon: Icon(Icons.verified_outlined, size: 18),
                        ),
                      ),
                    ),
                    const SizedBox(width: 8),
                    FilledButton.tonal(
                      onPressed: vm.isLoading ? null : _sendOtp,
                      child: const Text('Send OTP'),
                    ),
                  ],
                ),
                if (_otpBanner != null) ...[
                  const SizedBox(height: 6),
                  Text(
                    _otpBanner!,
                    style: const TextStyle(
                      fontSize: 11.5,
                      fontWeight: FontWeight.w600,
                      color: AppColors.emerald700,
                    ),
                  ),
                ],
              ],

              if (_localError != null || vm.error != null) ...[
                const SizedBox(height: 10),
                Text(
                  _localError ?? vm.error!,
                  style: const TextStyle(
                    fontSize: 12,
                    fontWeight: FontWeight.w600,
                    color: AppColors.rose600,
                  ),
                ),
              ],
              const SizedBox(height: 16),

              SizedBox(
                width: double.infinity,
                child: FilledButton(
                  onPressed: vm.isLoading
                      ? null
                      : (_isRegister ? _submitRegister : () => _submitLogin()),
                  style: FilledButton.styleFrom(
                    backgroundColor: AppColors.emerald600,
                    padding: const EdgeInsets.symmetric(vertical: 15),
                    shape: RoundedRectangleBorder(
                      borderRadius: BorderRadius.circular(16),
                    ),
                  ),
                  child: vm.isLoading
                      ? const SizedBox(
                          width: 18,
                          height: 18,
                          child: CircularProgressIndicator(
                            strokeWidth: 2,
                            color: Colors.white,
                          ),
                        )
                      : Text(
                          _isRegister ? 'Create Account' : 'Sign In',
                          style: const TextStyle(
                            fontSize: 15,
                            fontWeight: FontWeight.w800,
                          ),
                        ),
                ),
              ),

              if (!_isRegister) ...[
                const SizedBox(height: 14),
                const Text(
                  'QUICK DEMO SIGN-IN (SEEDED DB)',
                  style: TextStyle(
                    fontSize: 10,
                    fontWeight: FontWeight.w800,
                    color: AppColors.slate400,
                    letterSpacing: 0.6,
                  ),
                ),
                const SizedBox(height: 8),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: vm.isLoading
                            ? null
                            : () => _submitLogin(
                                  'buyer.emmanuel@agroconnect.com',
                                  'password123',
                                ),
                        child: const Text(
                          '🛒 Buyer',
                          style: TextStyle(fontSize: 12),
                        ),
                      ),
                    ),
                    const SizedBox(width: 6),
                    Expanded(
                      child: OutlinedButton(
                        onPressed: vm.isLoading
                            ? null
                            : () => _submitLogin(
                                  'farmer.kofi@agroconnect.com',
                                  'password123',
                                ),
                        child: const Text(
                          '🌾 Farmer',
                          style: TextStyle(fontSize: 12),
                        ),
                      ),
                    ),
                  ],
                ),
                const SizedBox(height: 6),
                Row(
                  children: [
                    Expanded(
                      child: OutlinedButton(
                        onPressed: vm.isLoading
                            ? null
                            : () => _submitLogin(
                                  'agent.yaw@agroconnect.com',
                                  'password123',
                                ),
                        child: const Text(
                          '🚚 Transporter',
                          style: TextStyle(fontSize: 12),
                        ),
                      ),
                    ),
                    const SizedBox(width: 6),
                    Expanded(
                      child: OutlinedButton(
                        onPressed: vm.isLoading
                            ? null
                            : () => _submitLogin(
                                  'admin@agroconnect.com',
                                  'admin123',
                                ),
                        child: const Text(
                          '🛡️ Admin',
                          style: TextStyle(fontSize: 12),
                        ),
                      ),
                    ),
                  ],
                ),
              ],
            ],
          );
        },
      ),
    );
  }
}
