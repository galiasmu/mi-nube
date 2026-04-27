import 'package:flutter/material.dart';
import '../services/api_service.dart';
import '../services/sync_service.dart';
import 'login_screen.dart';

class ProfileScreen extends StatefulWidget {
  const ProfileScreen({super.key});

  @override
  State<ProfileScreen> createState() => _ProfileScreenState();
}

class _ProfileScreenState extends State<ProfileScreen> {
  final _api = ApiService();
  Map<String, dynamic>? _stats;
  DateTime? _lastSync;
  bool _loading = true;
  String _deviceName = 'Mi Nube';
  String _serverUrl = '';

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load() async {
    try {
      final results = await Future.wait([
        _api.getStats(),
        PhotoSyncService().getLastSyncDate(),
        _api.getDeviceName(),
      ]);
      setState(() {
        _stats = results[0] as Map<String, dynamic>;
        _lastSync = results[1] as DateTime?;
        _deviceName = (results[2] as String?) ?? 'Mi Nube';
        _serverUrl = _api.serverUrl;
      });
    } catch (e) {
      // ignore
    } finally {
      setState(() => _loading = false);
    }
  }

  Future<void> _logout() async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: const Color(0xFF222228),
        title: const Text('Cerrar sesión'),
        content: const Text('¿Seguro que querés salir?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancelar')),
          TextButton(
            onPressed: () => Navigator.pop(context, true),
            child: const Text('Salir', style: TextStyle(color: Colors.redAccent)),
          ),
        ],
      ),
    );
    if (confirm != true) return;
    await _api.logout();
    if (!mounted) return;
    Navigator.pushAndRemoveUntil(
      context,
      MaterialPageRoute(builder: (_) => const LoginScreen()),
      (_) => false,
    );
  }

  Future<void> _resetSync() async {
    await PhotoSyncService.resetLastSync();
    setState(() => _lastSync = null);
    ScaffoldMessenger.of(context).showSnackBar(
      const SnackBar(
        content: Text('Sync reseteado — la próxima sincronización subirá todas las fotos'),
        backgroundColor: Color(0xFF222228),
      ),
    );
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(title: const Text('Perfil')),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : ListView(
              padding: const EdgeInsets.all(16),
              children: [
                // Device card
                _Card(children: [
                  Row(children: [
                    Container(
                      width: 44, height: 44,
                      decoration: BoxDecoration(
                        color: const Color(0xFF6C63FF),
                        borderRadius: BorderRadius.circular(12),
                      ),
                      child: const Icon(Icons.cloud, color: Colors.white, size: 22),
                    ),
                    const SizedBox(width: 14),
                    Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
                      Text(_deviceName, style: const TextStyle(fontWeight: FontWeight.w600, fontSize: 16)),
                      Text(_serverUrl, style: const TextStyle(fontSize: 12, color: Colors.white38)),
                    ]),
                  ]),
                ]),
                const SizedBox(height: 12),

                // Storage stats
                if (_stats != null) ...[
                  _SectionTitle('Almacenamiento'),
                  _Card(children: [
                    _StatRow('Fotos', '${_stats!['photos']['count']} archivos · ${_stats!['photos']['size']['display']}'),
                    const Divider(color: Colors.white12, height: 20),
                    _StatRow('Archivos', '${_stats!['files']['count']} archivos · ${_stats!['files']['size']['display']}'),
                    if (_stats!['disk'] != null) ...[
                      const Divider(color: Colors.white12, height: 20),
                      _StatRow('Espacio libre', _stats!['disk']['available']['display']),
                      const SizedBox(height: 10),
                      ClipRRect(
                        borderRadius: BorderRadius.circular(4),
                        child: LinearProgressIndicator(
                          value: (_stats!['disk']['usedPercent'] as int) / 100,
                          backgroundColor: const Color(0xFF333340),
                          color: _stats!['disk']['usedPercent'] > 85
                              ? Colors.redAccent
                              : const Color(0xFF6C63FF),
                          minHeight: 6,
                        ),
                      ),
                      const SizedBox(height: 6),
                      Text(
                        '${_stats!['disk']['usedPercent']}% usado de ${_stats!['disk']['total']['display']}',
                        style: const TextStyle(fontSize: 12, color: Colors.white38),
                      ),
                    ],
                  ]),
                  const SizedBox(height: 12),
                ],

                // Sync
                _SectionTitle('Sincronización automática'),
                _Card(children: [
                  _StatRow(
                    'Último sync',
                    _lastSync != null
                        ? _formatDate(_lastSync!)
                        : 'Nunca sincronizado',
                  ),
                  const Divider(color: Colors.white12, height: 20),
                  _ActionRow(
                    icon: Icons.restart_alt,
                    label: 'Resetear sync',
                    subtitle: 'La próxima vez sube todas las fotos',
                    onTap: _resetSync,
                  ),
                ]),
                const SizedBox(height: 12),

                // Logout
                _SectionTitle('Sesión'),
                _Card(children: [
                  _ActionRow(
                    icon: Icons.logout,
                    label: 'Cerrar sesión',
                    color: Colors.redAccent,
                    onTap: _logout,
                  ),
                ]),
                const SizedBox(height: 32),
              ],
            ),
    );
  }

  String _formatDate(DateTime d) {
    final diff = DateTime.now().difference(d);
    if (diff.inMinutes < 1) return 'Hace un momento';
    if (diff.inHours < 1) return 'Hace ${diff.inMinutes} min';
    if (diff.inDays < 1) return 'Hace ${diff.inHours} h';
    return '${d.day}/${d.month}/${d.year}';
  }
}

class _Card extends StatelessWidget {
  final List<Widget> children;
  const _Card({required this.children});

  @override
  Widget build(BuildContext context) => Container(
    padding: const EdgeInsets.all(16),
    decoration: BoxDecoration(
      color: const Color(0xFF18181C),
      borderRadius: BorderRadius.circular(14),
      border: Border.all(color: Colors.white.withOpacity(0.07)),
    ),
    child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: children),
  );
}

class _SectionTitle extends StatelessWidget {
  final String text;
  const _SectionTitle(this.text);

  @override
  Widget build(BuildContext context) => Padding(
    padding: const EdgeInsets.only(left: 4, bottom: 8),
    child: Text(text, style: const TextStyle(fontSize: 12, color: Colors.white38, letterSpacing: 0.5)),
  );
}

class _StatRow extends StatelessWidget {
  final String label, value;
  const _StatRow(this.label, this.value);

  @override
  Widget build(BuildContext context) => Row(
    mainAxisAlignment: MainAxisAlignment.spaceBetween,
    children: [
      Text(label, style: const TextStyle(fontSize: 14, color: Colors.white70)),
      Text(value, style: const TextStyle(fontSize: 14, color: Colors.white38)),
    ],
  );
}

class _ActionRow extends StatelessWidget {
  final IconData icon;
  final String label;
  final String? subtitle;
  final Color color;
  final VoidCallback onTap;

  const _ActionRow({
    required this.icon,
    required this.label,
    this.subtitle,
    this.color = Colors.white,
    required this.onTap,
  });

  @override
  Widget build(BuildContext context) => GestureDetector(
    onTap: onTap,
    child: Row(children: [
      Icon(icon, size: 18, color: color),
      const SizedBox(width: 12),
      Expanded(child: Column(crossAxisAlignment: CrossAxisAlignment.start, children: [
        Text(label, style: TextStyle(fontSize: 14, color: color)),
        if (subtitle != null)
          Text(subtitle!, style: const TextStyle(fontSize: 12, color: Colors.white38)),
      ])),
      Icon(Icons.chevron_right, size: 16, color: color.withOpacity(0.5)),
    ]),
  );
}
