import 'dart:io';
import 'package:photo_manager/photo_manager.dart';
import 'package:shared_preferences/shared_preferences.dart';
import 'package:workmanager/workmanager.dart';
import 'api_service.dart';

const String kSyncTaskName = 'mi_nube_photo_sync';
const String kLastSyncKey = 'last_sync_timestamp';

// Entry point para WorkManager (background task)
// Tiene que estar en top-level (fuera de cualquier clase)
@pragma('vm:entry-point')
void callbackDispatcher() {
  Workmanager().executeTask((task, inputData) async {
    if (task == kSyncTaskName) {
      try {
        final service = ApiService();
        await service.init();

        final loggedIn = await service.isLoggedIn();
        if (!loggedIn) return true; // no hay sesión, skip

        await PhotoSyncService().syncNewPhotos();
        return true;
      } catch (e) {
        print('Error en sync background: $e');
        return false;
      }
    }
    return true;
  });
}

class PhotoSyncService {
  final _api = ApiService();

  // Inicia el sync periódico en background (cada 1 hora)
  static Future<void> initBackgroundSync() async {
    await Workmanager().initialize(callbackDispatcher, isInDebugMode: false);
    await Workmanager().registerPeriodicTask(
      kSyncTaskName,
      kSyncTaskName,
      frequency: const Duration(hours: 1),
      constraints: Constraints(
        networkType: NetworkType.connected,
        requiresBatteryNotLow: true,
      ),
      existingWorkPolicy: ExistingWorkPolicy.keep,
    );
  }

  // Detiene el sync en background
  static Future<void> stopBackgroundSync() async {
    await Workmanager().cancelByUniqueName(kSyncTaskName);
  }

  // Sincroniza fotos nuevas desde la última vez
  Future<SyncResult> syncNewPhotos({
    void Function(int current, int total, String name)? onProgress,
  }) async {
    // Verificar permisos
    final permission = await PhotoManager.requestPermissionExtend();
    if (!permission.isAuth) {
      return SyncResult(success: false, error: 'Sin permiso para acceder a las fotos');
    }

    final prefs = await SharedPreferences.getInstance();
    final lastSync = prefs.getInt(kLastSyncKey) ?? 0;
    final lastSyncDate = DateTime.fromMillisecondsSinceEpoch(lastSync);

    // Obtener fotos nuevas desde el último sync
    final albums = await PhotoManager.getAssetPathList(
      type: RequestType.image,
      filterOption: FilterOptionGroup(
        imageOption: const FilterOption(),
        createTimeCond: DateTimeCond(
          min: lastSyncDate,
          max: DateTime.now(),
        ),
      ),
    );

    if (albums.isEmpty) return SyncResult(success: true, synced: 0);

    // Tomar todas las fotos del album principal (Camera Roll)
    final mainAlbum = albums.first;
    final assets = await mainAlbum.getAssetListRange(
      start: 0,
      end: await mainAlbum.assetCountAsync,
    );

    if (assets.isEmpty) return SyncResult(success: true, synced: 0);

    int synced = 0;
    int failed = 0;
    final errors = <String>[];

    for (int i = 0; i < assets.length; i++) {
      final asset = assets[i];
      try {
        final file = await asset.loadFile();
        if (file == null) continue;

        final name = file.path.split('/').last;
        onProgress?.call(i + 1, assets.length, name);

        await _api.uploadPhoto(file);
        synced++;
      } catch (e) {
        failed++;
        errors.add(assets[i].title ?? 'foto_$i');
      }
    }

    // Guardar timestamp del último sync exitoso
    if (synced > 0) {
      await prefs.setInt(kLastSyncKey, DateTime.now().millisecondsSinceEpoch);
    }

    return SyncResult(
      success: true,
      synced: synced,
      failed: failed,
      errors: errors,
    );
  }

  // Sync manual (desde el botón en la app)
  Future<SyncResult> manualSync({
    void Function(int current, int total, String name)? onProgress,
  }) async {
    return syncNewPhotos(onProgress: onProgress);
  }

  // Resetear el último sync (para hacer sync completo)
  static Future<void> resetLastSync() async {
    final prefs = await SharedPreferences.getInstance();
    await prefs.remove(kLastSyncKey);
  }

  Future<DateTime?> getLastSyncDate() async {
    final prefs = await SharedPreferences.getInstance();
    final ts = prefs.getInt(kLastSyncKey);
    if (ts == null) return null;
    return DateTime.fromMillisecondsSinceEpoch(ts);
  }
}

class SyncResult {
  final bool success;
  final int synced;
  final int failed;
  final List<String> errors;
  final String? error;

  SyncResult({
    required this.success,
    this.synced = 0,
    this.failed = 0,
    this.errors = const [],
    this.error,
  });

  @override
  String toString() =>
      'SyncResult(success: $success, synced: $synced, failed: $failed)';
}
