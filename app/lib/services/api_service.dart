import 'dart:io';
import 'package:dio/dio.dart';
import 'package:flutter_secure_storage/flutter_secure_storage.dart';

class ApiService {
  static final ApiService _instance = ApiService._internal();
  factory ApiService() => _instance;
  ApiService._internal();

  final _storage = const FlutterSecureStorage();
  late Dio _dio;
  String? _baseUrl;

  Future<void> init() async {
    _baseUrl = await _storage.read(key: 'server_url') ?? '';
    _dio = Dio(BaseOptions(
      baseUrl: '$_baseUrl/api',
      connectTimeout: const Duration(seconds: 15),
      receiveTimeout: const Duration(seconds: 60),
    ));

    // Adjunta el token en cada request
    _dio.interceptors.add(InterceptorsWrapper(
      onRequest: (options, handler) async {
        final token = await _storage.read(key: 'token');
        if (token != null) {
          options.headers['Authorization'] = 'Bearer $token';
        }
        return handler.next(options);
      },
      onError: (error, handler) {
        if (error.response?.statusCode == 401 ||
            error.response?.statusCode == 403) {
          // Token expirado — limpiar sesión
          logout();
        }
        return handler.next(error);
      },
    ));
  }

  // Actualiza la URL base (cuando el user configura el servidor)
  Future<void> setServerUrl(String url) async {
    _baseUrl = url.trimRight().replaceAll(RegExp(r'/$'), '');
    await _storage.write(key: 'server_url', value: _baseUrl);
    _dio.options.baseUrl = '$_baseUrl/api';
  }

  String get serverUrl => _baseUrl ?? '';

  // ─── Auth ───────────────────────────────────────────────

  Future<Map<String, dynamic>> login(String password) async {
    final res = await _dio.post('/auth/login', data: {'password': password});
    final token = res.data['token'] as String;
    await _storage.write(key: 'token', value: token);
    await _storage.write(key: 'device_name', value: res.data['deviceName']);
    return res.data;
  }

  Future<void> logout() async {
    await _storage.delete(key: 'token');
  }

  Future<bool> isLoggedIn() async {
    final token = await _storage.read(key: 'token');
    if (token == null) return false;
    try {
      await _dio.get('/auth/verify');
      return true;
    } catch (_) {
      return false;
    }
  }

  Future<String?> getDeviceName() => _storage.read(key: 'device_name');

  // ─── Storage stats ───────────────────────────────────────

  Future<Map<String, dynamic>> getStats() async {
    final res = await _dio.get('/storage/stats');
    return res.data;
  }

  Future<List<dynamic>> getActivity({int limit = 10}) async {
    final res = await _dio.get('/storage/activity?limit=$limit');
    return res.data;
  }

  // ─── Photos ──────────────────────────────────────────────

  Future<Map<String, dynamic>> getPhotos({int page = 1, int limit = 60}) async {
    final res = await _dio.get('/photos?page=$page&limit=$limit');
    return res.data;
  }

  String getThumbnailUrl(String name) {
    final encodedName = Uri.encodeComponent(name);
    return '$_baseUrl/api/photos/thumbnail?name=$encodedName';
  }

  String getPhotoUrl(String name) {
    final encodedName = Uri.encodeComponent(name);
    return '$_baseUrl/api/photos/view?name=$encodedName';
  }

  Future<Map<String, dynamic>> uploadPhoto(
    File file, {
    void Function(int sent, int total)? onProgress,
  }) async {
    final fileName = file.path.split('/').last;
    final formData = FormData.fromMap({
      'photos': await MultipartFile.fromFile(file.path, filename: fileName),
    });

    final res = await _dio.post(
      '/photos/upload',
      data: formData,
      onSendProgress: onProgress,
    );
    return res.data;
  }

  Future<void> deletePhoto(String name) async {
    await _dio.delete('/photos?name=${Uri.encodeComponent(name)}');
  }

  // ─── Files ───────────────────────────────────────────────

  Future<Map<String, dynamic>> listFiles({String path = ''}) async {
    final res = await _dio.get('/files?path=${Uri.encodeComponent(path)}');
    return res.data;
  }

  Future<Map<String, dynamic>> uploadFile(
    File file,
    String path, {
    void Function(int sent, int total)? onProgress,
  }) async {
    final fileName = file.path.split('/').last;
    final formData = FormData.fromMap({
      'files': await MultipartFile.fromFile(file.path, filename: fileName),
    });

    final res = await _dio.post(
      '/files/upload?path=${Uri.encodeComponent(path)}',
      data: formData,
      onSendProgress: onProgress,
    );
    return res.data;
  }

  Future<void> deleteFileOrFolder(String path) async {
    await _dio.delete('/files?path=${Uri.encodeComponent(path)}');
  }

  Future<void> createFolder(String path, String name) async {
    await _dio.post('/files/mkdir', data: {'path': path, 'name': name});
  }

  String getFileDownloadUrl(String path) {
    return '$_baseUrl/api/files/download?path=${Uri.encodeComponent(path)}';
  }

  // ─── Dio getter (para headers de auth en imágenes) ───────

  Future<Map<String, String>> get authHeaders async {
    final token = await _storage.read(key: 'token');
    return {'Authorization': 'Bearer ${token ?? ''}'};
  }
}
