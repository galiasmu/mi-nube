import 'dart:io';
import 'package:flutter/material.dart';
import 'package:file_picker/file_picker.dart';
import '../services/api_service.dart';

class FilesScreen extends StatefulWidget {
  const FilesScreen({super.key});

  @override
  State<FilesScreen> createState() => _FilesScreenState();
}

class _FilesScreenState extends State<FilesScreen> {
  final _api = ApiService();
  String _currentPath = '';
  List<dynamic> _items = [];
  bool _loading = true;
  bool _uploading = false;
  double _uploadProgress = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load([String? path]) async {
    final p = path ?? _currentPath;
    setState(() => _loading = true);
    try {
      final data = await _api.listFiles(path: p);
      setState(() {
        _items = data['items'] as List;
        _currentPath = data['currentPath'] as String;
      });
    } catch (e) {
      _showSnack('Error al cargar archivos');
    } finally {
      setState(() => _loading = false);
    }
  }

  Future<void> _upload() async {
    final result = await FilePicker.platform.pickFiles(allowMultiple: true);
    if (result == null) return;

    setState(() { _uploading = true; _uploadProgress = 0; });
    try {
      for (final f in result.files) {
        if (f.path == null) continue;
        await _api.uploadFile(
          File(f.path!), _currentPath,
          onProgress: (sent, total) {
            setState(() => _uploadProgress = sent / total);
          },
        );
      }
      _showSnack('${result.files.length} archivo(s) subido(s)');
      _load();
    } catch (e) {
      _showSnack('Error al subir');
    } finally {
      setState(() => _uploading = false);
    }
  }

  Future<void> _delete(dynamic item) async {
    final confirm = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: const Color(0xFF222228),
        title: const Text('Eliminar'),
        content: Text('¿Borrar "${item['name']}"?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancelar')),
          TextButton(onPressed: () => Navigator.pop(context, true),
              child: const Text('Eliminar', style: TextStyle(color: Colors.redAccent))),
        ],
      ),
    );
    if (confirm != true) return;
    try {
      await _api.deleteFileOrFolder(item['path']);
      _showSnack('Eliminado');
      _load();
    } catch (e) {
      _showSnack('Error al eliminar');
    }
  }

  Future<void> _createFolder() async {
    final ctrl = TextEditingController();
    final name = await showDialog<String>(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: const Color(0xFF222228),
        title: const Text('Nueva carpeta'),
        content: TextField(
          controller: ctrl,
          autofocus: true,
          decoration: const InputDecoration(hintText: 'Nombre de la carpeta'),
          onSubmitted: (v) => Navigator.pop(context, v),
        ),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context), child: const Text('Cancelar')),
          TextButton(onPressed: () => Navigator.pop(context, ctrl.text), child: const Text('Crear')),
        ],
      ),
    );
    if (name == null || name.trim().isEmpty) return;
    try {
      await _api.createFolder(_currentPath, name.trim());
      _load();
    } catch (e) {
      _showSnack('Error al crear carpeta');
    }
  }

  void _showSnack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(msg), backgroundColor: const Color(0xFF222228)),
    );
  }

  List<String> get _breadcrumbs => _currentPath.isEmpty ? [] : _currentPath.split('/').where((s) => s.isNotEmpty).toList();

  void _navigateTo(int index) {
    final parts = _breadcrumbs.sublist(0, index + 1);
    _load(parts.join('/'));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: const Text('Archivos'),
        actions: [
          IconButton(icon: const Icon(Icons.create_new_folder_outlined), onPressed: _createFolder),
          IconButton(icon: const Icon(Icons.upload_file), onPressed: _upload),
        ],
      ),
      body: Column(
        children: [
          // Breadcrumb
          if (_currentPath.isNotEmpty)
            Container(
              width: double.infinity,
              color: const Color(0xFF18181C),
              padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 8),
              child: SingleChildScrollView(
                scrollDirection: Axis.horizontal,
                child: Row(
                  children: [
                    GestureDetector(
                      onTap: () => _load(''),
                      child: const Icon(Icons.home_outlined, size: 16, color: Color(0xFF6C63FF)),
                    ),
                    ..._breadcrumbs.asMap().entries.map((e) => Row(
                      children: [
                        const Icon(Icons.chevron_right, size: 14, color: Colors.white24),
                        GestureDetector(
                          onTap: () => _navigateTo(e.key),
                          child: Text(e.value,
                              style: TextStyle(
                                fontSize: 13,
                                color: e.key == _breadcrumbs.length - 1
                                    ? Colors.white
                                    : const Color(0xFF6C63FF),
                              )),
                        ),
                      ],
                    )),
                  ],
                ),
              ),
            ),

          // Upload progress
          if (_uploading)
            LinearProgressIndicator(
              value: _uploadProgress,
              backgroundColor: const Color(0xFF222228),
              color: const Color(0xFF6C63FF),
            ),

          // File list
          Expanded(
            child: _loading
                ? const Center(child: CircularProgressIndicator())
                : _items.isEmpty
                    ? Center(
                        child: Column(
                          mainAxisAlignment: MainAxisAlignment.center,
                          children: [
                            const Icon(Icons.folder_open, size: 56, color: Colors.white12),
                            const SizedBox(height: 12),
                            const Text('Carpeta vacía', style: TextStyle(color: Colors.white38)),
                            const SizedBox(height: 4),
                            const Text('Subí archivos con el botón de arriba',
                                style: TextStyle(fontSize: 12, color: Colors.white24)),
                          ],
                        ),
                      )
                    : ListView.builder(
                        itemCount: _items.length,
                        itemBuilder: (context, i) {
                          final item = _items[i];
                          final isFolder = item['type'] == 'folder';
                          return ListTile(
                            leading: Icon(
                              isFolder ? Icons.folder : _fileIcon(item['mimeType']),
                              color: isFolder ? const Color(0xFFF59E0B) : Colors.white38,
                            ),
                            title: Text(item['name'], style: const TextStyle(fontSize: 14)),
                            subtitle: Text(
                              isFolder ? 'Carpeta' : _formatSize(item['size']),
                              style: const TextStyle(fontSize: 12, color: Colors.white38),
                            ),
                            onTap: isFolder ? () => _load(item['path']) : null,
                            trailing: PopupMenuButton(
                              icon: const Icon(Icons.more_vert, size: 18, color: Colors.white38),
                              color: const Color(0xFF222228),
                              itemBuilder: (_) => [
                                if (!isFolder)
                                  const PopupMenuItem(value: 'download', child: Text('Descargar')),
                                const PopupMenuItem(
                                  value: 'delete',
                                  child: Text('Eliminar', style: TextStyle(color: Colors.redAccent)),
                                ),
                              ],
                              onSelected: (action) {
                                if (action == 'delete') _delete(item);
                              },
                            ),
                          );
                        },
                      ),
          ),
        ],
      ),
    );
  }

  IconData _fileIcon(String? mime) {
    if (mime == null) return Icons.insert_drive_file_outlined;
    if (mime.startsWith('image/')) return Icons.image_outlined;
    if (mime.startsWith('video/')) return Icons.videocam_outlined;
    if (mime.startsWith('audio/')) return Icons.audiotrack_outlined;
    if (mime.contains('pdf')) return Icons.picture_as_pdf_outlined;
    if (mime.contains('zip') || mime.contains('rar')) return Icons.archive_outlined;
    return Icons.insert_drive_file_outlined;
  }

  String _formatSize(dynamic bytes) {
    if (bytes == null) return '';
    double v = (bytes as int).toDouble();
    const units = ['B', 'KB', 'MB', 'GB'];
    int i = 0;
    while (v >= 1024 && i < units.length - 1) { v /= 1024; i++; }
    return '${v.toStringAsFixed(1)} ${units[i]}';
  }
}
