import axios from "axios";

const api = axios.create({
  baseURL: "/api",
  timeout: 30000,
});

// Adjunta el token en cada request
api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (token) config.headers.Authorization = `Bearer ${token}`;
  return config;
});

// Si el token expiró, redirige al login
api.interceptors.response.use(
  (res) => res,
  (err) => {
    if (err.response?.status === 401 || err.response?.status === 403) {
      localStorage.removeItem("token");
      window.location.href = "/login";
    }
    return Promise.reject(err);
  }
);

// --- Auth ---
export const login = (password) =>
  api.post("/auth/login", { password }).then((r) => r.data);

export const verifyToken = () =>
  api.get("/auth/verify").then((r) => r.data);

// --- Storage ---
export const getStats = () =>
  api.get("/storage/stats").then((r) => r.data);

export const getActivity = (limit = 10) =>
  api.get(`/storage/activity?limit=${limit}`).then((r) => r.data);

// --- Files ---
export const listFiles = (path = "") =>
  api.get(`/files?path=${encodeURIComponent(path)}`).then((r) => r.data);

export const uploadFiles = (files, path = "", onProgress) => {
  const form = new FormData();
  files.forEach((f) => form.append("files", f));
  return api.post(`/files/upload?path=${encodeURIComponent(path)}`, form, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (e) => {
      if (onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    },
  }).then((r) => r.data);
};

export const downloadFile = (path) => {
  const token = localStorage.getItem("token");
  const url = `/api/files/download?path=${encodeURIComponent(path)}`;
  const a = document.createElement("a");
  a.href = url;
  a.setAttribute("download", "");
  // Agrega el token como query param para la descarga directa
  a.href = `${url}&token=${token}`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
};

export const deleteFile = (path) =>
  api.delete(`/files?path=${encodeURIComponent(path)}`).then((r) => r.data);

export const createFolder = (path, name) =>
  api.post("/files/mkdir", { path, name }).then((r) => r.data);

export const renameFile = (path, newName) =>
  api.post("/files/rename", { path, newName }).then((r) => r.data);

// --- Photos ---
export const getPhotos = (page = 1, limit = 50) =>
  api.get(`/photos?page=${page}&limit=${limit}`).then((r) => r.data);

export const getThumbnailUrl = (name) =>
  `/api/photos/thumbnail?name=${encodeURIComponent(name)}&token=${localStorage.getItem("token")}`;

export const getPhotoUrl = (name) =>
  `/api/photos/view?name=${encodeURIComponent(name)}&token=${localStorage.getItem("token")}`;

export const uploadPhotos = (files, onProgress) => {
  const form = new FormData();
  files.forEach((f) => form.append("photos", f));
  return api.post("/photos/upload", form, {
    headers: { "Content-Type": "multipart/form-data" },
    onUploadProgress: (e) => {
      if (onProgress) onProgress(Math.round((e.loaded / e.total) * 100));
    },
  }).then((r) => r.data);
};

export const deletePhoto = (name) =>
  api.delete(`/photos?name=${encodeURIComponent(name)}`).then((r) => r.data);

export default api;
