import { useEffect, useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import { Upload, Trash2, X, ChevronLeft, ChevronRight, ZoomIn } from "lucide-react";
import { getPhotos, getThumbnailUrl, getPhotoUrl, uploadPhotos, deletePhoto } from "../api/client";
import toast from "react-hot-toast";
import { formatDate } from "../utils/helpers";

export default function Photos() {
  const [photos, setPhotos] = useState([]);
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [lightbox, setLightbox] = useState(null); // index abierto

  const load = useCallback((p = page) => {
    setLoading(true);
    getPhotos(p, 60)
      .then(data => {
        setPhotos(data.photos);
        setTotalPages(data.totalPages);
        setTotal(data.total);
        setPage(p);
      })
      .catch(() => toast.error("Error al cargar fotos"))
      .finally(() => setLoading(false));
  }, [page]);

  useEffect(() => { load(1); }, []);

  const onDrop = useCallback(async (acceptedFiles) => {
    if (!acceptedFiles.length) return;
    setUploading(true);
    try {
      await uploadPhotos(acceptedFiles, setUploadProgress);
      toast.success(`${acceptedFiles.length} foto(s) subida(s)`);
      load(1);
    } catch {
      toast.error("Error al subir fotos");
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  }, [load]);

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop, noClick: true, noKeyboard: true,
    accept: { "image/*": [".jpg", ".jpeg", ".png", ".webp", ".gif", ".heic"] },
  });

  const handleDelete = async (photo, e) => {
    e.stopPropagation();
    if (!confirm(`¿Borrar "${photo.name}"?`)) return;
    try {
      await deletePhoto(photo.name);
      toast.success("Foto eliminada");
      load(page);
      if (lightbox !== null) setLightbox(null);
    } catch {
      toast.error("Error al eliminar");
    }
  };

  const openLightbox = (i) => setLightbox(i);
  const closeLightbox = () => setLightbox(null);
  const prevPhoto = () => setLightbox((i) => (i > 0 ? i - 1 : photos.length - 1));
  const nextPhoto = () => setLightbox((i) => (i < photos.length - 1 ? i + 1 : 0));

  // Keyboard nav
  useEffect(() => {
    if (lightbox === null) return;
    const handler = (e) => {
      if (e.key === "ArrowLeft") prevPhoto();
      if (e.key === "ArrowRight") nextPhoto();
      if (e.key === "Escape") closeLightbox();
    };
    window.addEventListener("keydown", handler);
    return () => window.removeEventListener("keydown", handler);
  }, [lightbox]);

  return (
    <div {...getRootProps()} style={{ padding: "32px", minHeight: "100%", position: "relative" }}>
      <input {...getInputProps()} />

      {/* Drag overlay */}
      {isDragActive && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(34,197,94,0.1)",
          border: "2px dashed var(--success)", zIndex: 100, display: "flex",
          alignItems: "center", justifyContent: "center", pointerEvents: "none",
        }}>
          <div style={{ fontSize: 18, fontWeight: 600, color: "var(--success)" }}>
            Soltá las fotos acá
          </div>
        </div>
      )}

      {/* Lightbox */}
      {lightbox !== null && photos[lightbox] && (
        <div
          onClick={closeLightbox}
          style={{
            position: "fixed", inset: 0, background: "rgba(0,0,0,0.92)",
            zIndex: 200, display: "flex", alignItems: "center", justifyContent: "center",
          }}
        >
          {/* Close */}
          <button onClick={closeLightbox} style={{
            position: "absolute", top: 20, right: 20, background: "rgba(255,255,255,0.1)",
            color: "#fff", borderRadius: "50%", width: 36, height: 36, display: "flex",
            alignItems: "center", justifyContent: "center",
          }}>
            <X size={18} />
          </button>

          {/* Delete */}
          <button onClick={(e) => handleDelete(photos[lightbox], e)} style={{
            position: "absolute", top: 20, right: 64, background: "rgba(239,68,68,0.2)",
            color: "var(--danger)", borderRadius: "50%", width: 36, height: 36, display: "flex",
            alignItems: "center", justifyContent: "center",
          }}>
            <Trash2 size={16} />
          </button>

          {/* Prev */}
          <button onClick={(e) => { e.stopPropagation(); prevPhoto(); }} style={{
            position: "absolute", left: 20, background: "rgba(255,255,255,0.1)",
            color: "#fff", borderRadius: "50%", width: 44, height: 44, display: "flex",
            alignItems: "center", justifyContent: "center",
          }}>
            <ChevronLeft size={22} />
          </button>

          {/* Photo */}
          <img
            src={getPhotoUrl(photos[lightbox].name)}
            alt={photos[lightbox].name}
            onClick={e => e.stopPropagation()}
            style={{
              maxWidth: "90vw", maxHeight: "90vh",
              objectFit: "contain", borderRadius: 8,
            }}
          />

          {/* Next */}
          <button onClick={(e) => { e.stopPropagation(); nextPhoto(); }} style={{
            position: "absolute", right: 20, background: "rgba(255,255,255,0.1)",
            color: "#fff", borderRadius: "50%", width: 44, height: 44, display: "flex",
            alignItems: "center", justifyContent: "center",
          }}>
            <ChevronRight size={22} />
          </button>

          {/* Info */}
          <div style={{ position: "absolute", bottom: 20, left: "50%", transform: "translateX(-50%)", textAlign: "center", color: "rgba(255,255,255,0.5)", fontSize: 12 }}>
            {photos[lightbox].name} · {lightbox + 1} / {photos.length}
          </div>
        </div>
      )}

      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 600, marginBottom: 4 }}>Fotos</h1>
          <p style={{ color: "var(--text-2)", fontSize: 13 }}>{total} fotos</p>
        </div>
        <button onClick={open} style={{
          display: "flex", alignItems: "center", gap: 7, padding: "8px 16px",
          background: "var(--accent)", border: "none", borderRadius: "var(--radius)",
          color: "#fff", fontWeight: 500,
        }}>
          <Upload size={14} /> Subir fotos
        </button>
      </div>

      {/* Upload progress */}
      {uploading && (
        <div style={{
          background: "var(--bg-2)", border: "1px solid var(--border)",
          borderRadius: "var(--radius)", padding: "12px 14px", marginBottom: 20,
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-2)", marginBottom: 6 }}>
            <span>Subiendo fotos...</span><span>{uploadProgress}%</span>
          </div>
          <div style={{ height: 4, background: "var(--bg-3)", borderRadius: 2 }}>
            <div style={{ height: "100%", width: `${uploadProgress}%`, background: "var(--success)", borderRadius: 2, transition: "width 0.2s" }} />
          </div>
        </div>
      )}

      {/* Grid */}
      {loading ? (
        <div style={{ color: "var(--text-3)", textAlign: "center", padding: "60px 0" }}>Cargando fotos...</div>
      ) : photos.length === 0 ? (
        <div style={{ textAlign: "center", padding: "80px 0", color: "var(--text-3)" }}>
          <div style={{ fontSize: 48, marginBottom: 12, opacity: 0.2 }}>📷</div>
          <div style={{ marginBottom: 4 }}>No hay fotos todavía</div>
          <div style={{ fontSize: 12 }}>Arrastrá fotos acá o usá el botón Subir</div>
        </div>
      ) : (
        <>
          <div style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(160px, 1fr))",
            gap: 8,
          }}>
            {photos.map((photo, i) => (
              <div
                key={photo.name}
                onClick={() => openLightbox(i)}
                style={{
                  position: "relative", aspectRatio: "1", cursor: "pointer",
                  borderRadius: "var(--radius)", overflow: "hidden",
                  background: "var(--bg-3)", group: "1",
                }}
              >
                <img
                  src={getThumbnailUrl(photo.name)}
                  alt={photo.name}
                  loading="lazy"
                  style={{ width: "100%", height: "100%", objectFit: "cover", display: "block" }}
                />
                {/* Hover overlay */}
                <div style={{
                  position: "absolute", inset: 0,
                  background: "rgba(0,0,0,0)", transition: "background 0.15s",
                  display: "flex", alignItems: "center", justifyContent: "center",
                }}
                  onMouseEnter={e => {
                    e.currentTarget.style.background = "rgba(0,0,0,0.4)";
                    e.currentTarget.querySelector(".icon").style.opacity = "1";
                  }}
                  onMouseLeave={e => {
                    e.currentTarget.style.background = "rgba(0,0,0,0)";
                    e.currentTarget.querySelector(".icon").style.opacity = "0";
                  }}
                >
                  <ZoomIn className="icon" size={22} color="#fff" style={{ opacity: 0, transition: "opacity 0.15s" }} />
                </div>
              </div>
            ))}
          </div>

          {/* Pagination */}
          {totalPages > 1 && (
            <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 24 }}>
              <button
                onClick={() => load(page - 1)}
                disabled={page === 1}
                style={{
                  padding: "7px 14px", background: "var(--bg-2)", border: "1px solid var(--border)",
                  borderRadius: "var(--radius)", color: page === 1 ? "var(--text-3)" : "var(--text)",
                  cursor: page === 1 ? "not-allowed" : "pointer",
                }}
              >
                Anterior
              </button>
              <span style={{ padding: "7px 14px", color: "var(--text-2)", fontSize: 13 }}>
                {page} / {totalPages}
              </span>
              <button
                onClick={() => load(page + 1)}
                disabled={page === totalPages}
                style={{
                  padding: "7px 14px", background: "var(--bg-2)", border: "1px solid var(--border)",
                  borderRadius: "var(--radius)", color: page === totalPages ? "var(--text-3)" : "var(--text)",
                  cursor: page === totalPages ? "not-allowed" : "pointer",
                }}
              >
                Siguiente
              </button>
            </div>
          )}
        </>
      )}
    </div>
  );
}
