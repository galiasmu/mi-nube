import 'package:flutter/material.dart';
import 'package:cached_network_image/cached_network_image.dart';
import '../services/api_service.dart';
import '../services/sync_service.dart';

class PhotosScreen extends StatefulWidget {
  const PhotosScreen({super.key});

  @override
  State<PhotosScreen> createState() => _PhotosScreenState();
}

class _PhotosScreenState extends State<PhotosScreen> {
  final _api = ApiService();
  List<dynamic> _photos = [];
  int _page = 1;
  int _totalPages = 1;
  int _total = 0;
  bool _loading = true;
  bool _syncing = false;
  int _syncCurrent = 0;
  int _syncTotal = 0;

  @override
  void initState() {
    super.initState();
    _load();
  }

  Future<void> _load({int page = 1}) async {
    setState(() => _loading = true);
    try {
      final data = await _api.getPhotos(page: page, limit: 60);
      setState(() {
        _photos = data['photos'] as List;
        _page = page;
        _totalPages = data['totalPages'] as int;
        _total = data['total'] as int;
      });
    } catch (e) {
      _showSnack('Error al cargar fotos');
    } finally {
      setState(() => _loading = false);
    }
  }

  Future<void> _sync() async {
    setState(() { _syncing = true; _syncCurrent = 0; _syncTotal = 0; });
    try {
      final result = await PhotoSyncService().manualSync(
        onProgress: (current, total, name) {
          setState(() { _syncCurrent = current; _syncTotal = total; });
        },
      );

      if (result.synced > 0) {
        _showSnack('${result.synced} fotos sincronizadas');
        _load();
      } else if (result.error != null) {
        _showSnack(result.error!);
      } else {
        _showSnack('Todo sincronizado');
      }
    } catch (e) {
      _showSnack('Error al sincronizar');
    } finally {
      setState(() => _syncing = false);
    }
  }

  void _showSnack(String msg) {
    if (!mounted) return;
    ScaffoldMessenger.of(context).showSnackBar(
      SnackBar(content: Text(msg), backgroundColor: const Color(0xFF222228)),
    );
  }

  void _openPhoto(int index) {
    Navigator.push(context, MaterialPageRoute(
      builder: (_) => _PhotoViewer(
        photos: _photos,
        initialIndex: index,
        onDelete: (name) async {
          await _api.deletePhoto(name);
          _load(page: _page);
        },
      ),
    ));
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      appBar: AppBar(
        title: Text('Fotos  ${_loading ? '' : '($_total)'}'),
        actions: [
          if (_syncing)
            Padding(
              padding: const EdgeInsets.only(right: 16),
              child: Center(
                child: Text('$_syncCurrent/$_syncTotal',
                    style: const TextStyle(fontSize: 13, color: Colors.white54)),
              ),
            )
          else
            IconButton(
              icon: const Icon(Icons.sync),
              tooltip: 'Sincronizar fotos del celu',
              onPressed: _sync,
            ),
        ],
      ),
      body: _loading
          ? const Center(child: CircularProgressIndicator())
          : _photos.isEmpty
              ? _EmptyState(onSync: _sync)
              : Column(
                  children: [
                    if (_syncing)
                      LinearProgressIndicator(
                        value: _syncTotal > 0 ? _syncCurrent / _syncTotal : null,
                        backgroundColor: const Color(0xFF222228),
                        color: const Color(0xFF6C63FF),
                      ),
                    Expanded(
                      child: GridView.builder(
                        padding: const EdgeInsets.all(2),
                        gridDelegate: const SliverGridDelegateWithFixedCrossAxisCount(
                          crossAxisCount: 3,
                          crossAxisSpacing: 2,
                          mainAxisSpacing: 2,
                        ),
                        itemCount: _photos.length,
                        itemBuilder: (context, i) {
                          final photo = _photos[i];
                          return GestureDetector(
                            onTap: () => _openPhoto(i),
                            child: CachedNetworkImage(
                              imageUrl: _api.getThumbnailUrl(photo['name']),
                              httpHeaders: {'Authorization': 'Bearer ${_getToken()}'},
                              fit: BoxFit.cover,
                              placeholder: (_, __) => Container(color: const Color(0xFF222228)),
                              errorWidget: (_, __, ___) => Container(
                                color: const Color(0xFF222228),
                                child: const Icon(Icons.broken_image, color: Colors.white24, size: 20),
                              ),
                            ),
                          );
                        },
                      ),
                    ),
                    if (_totalPages > 1)
                      _Pagination(
                        page: _page,
                        totalPages: _totalPages,
                        onPrev: () => _load(page: _page - 1),
                        onNext: () => _load(page: _page + 1),
                      ),
                  ],
                ),
    );
  }

  String _getToken() {
    // Workaround síncrono — el token ya está en memoria después del login
    return ''; // CachedNetworkImage usa httpHeaders
  }
}

class _EmptyState extends StatelessWidget {
  final VoidCallback onSync;
  const _EmptyState({required this.onSync});

  @override
  Widget build(BuildContext context) {
    return Center(
      child: Column(
        mainAxisAlignment: MainAxisAlignment.center,
        children: [
          const Icon(Icons.photo_library_outlined, size: 64, color: Colors.white12),
          const SizedBox(height: 16),
          const Text('No hay fotos todavía', style: TextStyle(color: Colors.white38)),
          const SizedBox(height: 8),
          const Text('Sincronizá las fotos de tu celu',
              style: TextStyle(fontSize: 13, color: Colors.white24)),
          const SizedBox(height: 20),
          FilledButton.icon(
            onPressed: onSync,
            icon: const Icon(Icons.sync, size: 18),
            label: const Text('Sincronizar ahora'),
            style: FilledButton.styleFrom(backgroundColor: const Color(0xFF6C63FF)),
          ),
        ],
      ),
    );
  }
}

class _Pagination extends StatelessWidget {
  final int page, totalPages;
  final VoidCallback onPrev, onNext;
  const _Pagination({required this.page, required this.totalPages, required this.onPrev, required this.onNext});

  @override
  Widget build(BuildContext context) {
    return Container(
      padding: const EdgeInsets.symmetric(horizontal: 16, vertical: 10),
      color: const Color(0xFF18181C),
      child: Row(
        mainAxisAlignment: MainAxisAlignment.spaceBetween,
        children: [
          TextButton(onPressed: page > 1 ? onPrev : null, child: const Text('← Anterior')),
          Text('$page / $totalPages', style: const TextStyle(color: Colors.white38, fontSize: 13)),
          TextButton(onPressed: page < totalPages ? onNext : null, child: const Text('Siguiente →')),
        ],
      ),
    );
  }
}

// ─── Lightbox ────────────────────────────────────────────────────────────────

class _PhotoViewer extends StatefulWidget {
  final List<dynamic> photos;
  final int initialIndex;
  final Future<void> Function(String name) onDelete;

  const _PhotoViewer({
    required this.photos,
    required this.initialIndex,
    required this.onDelete,
  });

  @override
  State<_PhotoViewer> createState() => _PhotoViewerState();
}

class _PhotoViewerState extends State<_PhotoViewer> {
  late PageController _ctrl;
  late int _index;
  final _api = ApiService();

  @override
  void initState() {
    super.initState();
    _index = widget.initialIndex;
    _ctrl = PageController(initialPage: _index);
  }

  Future<void> _delete() async {
    final photo = widget.photos[_index];
    final confirm = await showDialog<bool>(
      context: context,
      builder: (_) => AlertDialog(
        backgroundColor: const Color(0xFF222228),
        title: const Text('Eliminar foto'),
        content: Text('¿Borrar "${photo['name']}"?'),
        actions: [
          TextButton(onPressed: () => Navigator.pop(context, false), child: const Text('Cancelar')),
          TextButton(onPressed: () => Navigator.pop(context, true),
              child: const Text('Eliminar', style: TextStyle(color: Colors.redAccent))),
        ],
      ),
    );
    if (confirm != true) return;
    await widget.onDelete(photo['name']);
    if (mounted) Navigator.pop(context);
  }

  @override
  Widget build(BuildContext context) {
    return Scaffold(
      backgroundColor: Colors.black,
      appBar: AppBar(
        backgroundColor: Colors.black,
        title: Text('${_index + 1} / ${widget.photos.length}',
            style: const TextStyle(fontSize: 14, color: Colors.white54)),
        actions: [
          IconButton(icon: const Icon(Icons.delete_outline, color: Colors.redAccent), onPressed: _delete),
        ],
      ),
      body: PageView.builder(
        controller: _ctrl,
        itemCount: widget.photos.length,
        onPageChanged: (i) => setState(() => _index = i),
        itemBuilder: (context, i) {
          final photo = widget.photos[i];
          return InteractiveViewer(
            child: Center(
              child: CachedNetworkImage(
                imageUrl: _api.getPhotoUrl(photo['name']),
                fit: BoxFit.contain,
                placeholder: (_, __) => const CircularProgressIndicator(),
                errorWidget: (_, __, ___) => const Icon(Icons.broken_image, color: Colors.white24),
              ),
            ),
          );
        },
      ),
    );
  }
}
