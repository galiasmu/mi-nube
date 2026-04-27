import { useEffect, useState, useCallback } from "react";
import { useDropzone } from "react-dropzone";
import {
  Folder, File, Upload, FolderPlus, Download,
  Trash2, ChevronRight, Home, MoreVertical, X, Check
} from "lucide-react";
import {
  listFiles, uploadFiles, deleteFile,
  createFolder, downloadFile, renameFile
} from "../api/client";
import toast from "react-hot-toast";
import { getMimeIcon, formatSize, formatDate } from "../utils/helpers";

export default function Files() {
  const [currentPath, setCurrentPath] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [uploading, setUploading] = useState(false);
  const [uploadProgress, setUploadProgress] = useState(0);
  const [newFolderMode, setNewFolderMode] = useState(false);
  const [newFolderName, setNewFolderName] = useState("");
  const [selected, setSelected] = useState(null); // path seleccionado para acciones

  const load = useCallback((path = currentPath) => {
    setLoading(true);
    listFiles(path)
      .then(data => { setItems(data.items); setCurrentPath(data.currentPath); })
      .catch(() => toast.error("Error al cargar archivos"))
      .finally(() => setLoading(false));
  }, [currentPath]);

  useEffect(() => { load(""); }, []);

  const onDrop = useCallback(async (acceptedFiles) => {
    if (!acceptedFiles.length) return;
    setUploading(true);
    try {
      await uploadFiles(acceptedFiles, currentPath, setUploadProgress);
      toast.success(`${acceptedFiles.length} archivo(s) subido(s)`);
      load();
    } catch {
      toast.error("Error al subir archivos");
    } finally {
      setUploading(false);
      setUploadProgress(0);
    }
  }, [currentPath, load]);

  const { getRootProps, getInputProps, isDragActive, open } = useDropzone({
    onDrop, noClick: true, noKeyboard: true,
  });

  const handleNavigate = (item) => {
    if (item.type === "folder") load(item.path);
  };

  const handleBreadcrumb = (index) => {
    const parts = currentPath.split("/").filter(Boolean);
    const newPath = parts.slice(0, index + 1).join("/");
    load(newPath);
  };

  const handleDelete = async (item) => {
    if (!confirm(`¿Borrar "${item.name}"?`)) return;
    try {
      await deleteFile(item.path);
      toast.success("Eliminado");
      load();
    } catch {
      toast.error("Error al eliminar");
    }
    setSelected(null);
  };

  const handleCreateFolder = async () => {
    if (!newFolderName.trim()) return;
    try {
      await createFolder(currentPath, newFolderName.trim());
      toast.success("Carpeta creada");
      setNewFolderMode(false);
      setNewFolderName("");
      load();
    } catch (err) {
      toast.error(err.response?.data?.error || "Error al crear carpeta");
    }
  };

  const breadcrumbs = currentPath ? currentPath.split("/").filter(Boolean) : [];

  return (
    <div
      {...getRootProps()}
      style={{ padding: "32px", minHeight: "100%", position: "relative" }}
    >
      <input {...getInputProps()} />

      {/* Drag overlay */}
      {isDragActive && (
        <div style={{
          position: "fixed", inset: 0, background: "rgba(108,99,255,0.12)",
          border: "2px dashed var(--accent)", zIndex: 100, display: "flex",
          alignItems: "center", justifyContent: "center", borderRadius: 16,
          pointerEvents: "none",
        }}>
          <div style={{ fontSize: 18, fontWeight: 600, color: "var(--accent)" }}>
            Soltá los archivos acá
          </div>
        </div>
      )}

      {/* Header */}
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 20 }}>
        <div>
          <h1 style={{ fontSize: 20, fontWeight: 600, marginBottom: 6 }}>Archivos</h1>
          {/* Breadcrumb */}
          <div style={{ display: "flex", alignItems: "center", gap: 4, fontSize: 13, color: "var(--text-2)" }}>
            <button onClick={() => load("")} style={{ background: "none", color: currentPath ? "var(--accent)" : "var(--text)", display: "flex", alignItems: "center" }}>
              <Home size={13} />
            </button>
            {breadcrumbs.map((crumb, i) => (
              <span key={i} style={{ display: "flex", alignItems: "center", gap: 4 }}>
                <ChevronRight size={12} color="var(--text-3)" />
                <button
                  onClick={() => handleBreadcrumb(i)}
                  style={{ background: "none", color: i === breadcrumbs.length - 1 ? "var(--text)" : "var(--accent)" }}
                >
                  {crumb}
                </button>
              </span>
            ))}
          </div>
        </div>

        <div style={{ display: "flex", gap: 8 }}>
          <button onClick={() => setNewFolderMode(true)} style={{
            display: "flex", alignItems: "center", gap: 7, padding: "8px 14px",
            background: "var(--bg-2)", border: "1px solid var(--border)", borderRadius: "var(--radius)",
            color: "var(--text-2)", transition: "all 0.15s",
          }}
            onMouseEnter={e => e.currentTarget.style.borderColor = "var(--border-hover)"}
            onMouseLeave={e => e.currentTarget.style.borderColor = "var(--border)"}
          >
            <FolderPlus size={14} /> Nueva carpeta
          </button>
          <button onClick={open} style={{
            display: "flex", alignItems: "center", gap: 7, padding: "8px 14px",
            background: "var(--accent)", border: "none", borderRadius: "var(--radius)",
            color: "#fff", fontWeight: 500,
          }}>
            <Upload size={14} /> Subir
          </button>
        </div>
      </div>

      {/* New folder input */}
      {newFolderMode && (
        <div style={{
          background: "var(--bg-2)", border: "1px solid var(--border)",
          borderRadius: "var(--radius)", padding: "12px 14px",
          display: "flex", alignItems: "center", gap: 10, marginBottom: 14,
        }}>
          <Folder size={16} color="var(--warning)" />
          <input
            autoFocus
            value={newFolderName}
            onChange={e => setNewFolderName(e.target.value)}
            onKeyDown={e => { if (e.key === "Enter") handleCreateFolder(); if (e.key === "Escape") setNewFolderMode(false); }}
            placeholder="Nombre de la carpeta"
            style={{ flex: 1, background: "transparent", border: "none", padding: 0, outline: "none" }}
          />
          <button onClick={handleCreateFolder} style={{ background: "none", color: "var(--success)", display: "flex" }}><Check size={16} /></button>
          <button onClick={() => setNewFolderMode(false)} style={{ background: "none", color: "var(--text-3)", display: "flex" }}><X size={16} /></button>
        </div>
      )}

      {/* Upload progress */}
      {uploading && (
        <div style={{
          background: "var(--bg-2)", border: "1px solid var(--border)",
          borderRadius: "var(--radius)", padding: "12px 14px", marginBottom: 14,
        }}>
          <div style={{ display: "flex", justifyContent: "space-between", fontSize: 12, color: "var(--text-2)", marginBottom: 6 }}>
            <span>Subiendo...</span><span>{uploadProgress}%</span>
          </div>
          <div style={{ height: 4, background: "var(--bg-3)", borderRadius: 2 }}>
            <div style={{ height: "100%", width: `${uploadProgress}%`, background: "var(--accent)", borderRadius: 2, transition: "width 0.2s" }} />
          </div>
        </div>
      )}

      {/* File list */}
      {loading ? (
        <div style={{ color: "var(--text-3)", padding: "40px 0", textAlign: "center" }}>Cargando...</div>
      ) : items.length === 0 ? (
        <div style={{ textAlign: "center", padding: "60px 0", color: "var(--text-3)" }}>
          <FolderPlus size={40} style={{ marginBottom: 12, opacity: 0.3 }} />
          <div>Carpeta vacía</div>
          <div style={{ fontSize: 12, marginTop: 4 }}>Arrastrá archivos acá o usá el botón Subir</div>
        </div>
      ) : (
        <div style={{
          background: "var(--bg-2)", border: "1px solid var(--border)",
          borderRadius: "var(--radius-lg)", overflow: "hidden",
        }}>
          {/* Table header */}
          <div style={{
            display: "grid", gridTemplateColumns: "1fr 100px 140px 44px",
            padding: "10px 16px", borderBottom: "1px solid var(--border)",
            fontSize: 11, color: "var(--text-3)", fontWeight: 500,
            textTransform: "uppercase", letterSpacing: "0.05em",
          }}>
            <span>Nombre</span><span>Tamaño</span><span>Modificado</span><span />
          </div>

          {items.map((item) => (
            <div
              key={item.path}
              style={{
                display: "grid", gridTemplateColumns: "1fr 100px 140px 44px",
                padding: "11px 16px", borderBottom: "1px solid var(--border)",
                alignItems: "center", cursor: item.type === "folder" ? "pointer" : "default",
                transition: "background 0.1s",
                background: selected === item.path ? "var(--bg-3)" : "transparent",
              }}
              onMouseEnter={e => e.currentTarget.style.background = "var(--bg-3)"}
              onMouseLeave={e => e.currentTarget.style.background = selected === item.path ? "var(--bg-3)" : "transparent"}
              onClick={() => item.type === "folder" && handleNavigate(item)}
            >
              {/* Name */}
              <div style={{ display: "flex", alignItems: "center", gap: 10, minWidth: 0 }}>
                {item.type === "folder"
                  ? <Folder size={16} color="var(--warning)" style={{ flexShrink: 0 }} />
                  : <File size={16} color="var(--text-3)" style={{ flexShrink: 0 }} />
                }
                <span style={{ overflow: "hidden", textOverflow: "ellipsis", whiteSpace: "nowrap", fontSize: 13 }}>
                  {item.name}
                </span>
              </div>

              {/* Size */}
              <span style={{ fontSize: 12, color: "var(--text-3)" }}>
                {item.size ? formatSize(item.size) : "—"}
              </span>

              {/* Date */}
              <span style={{ fontSize: 12, color: "var(--text-3)" }}>
                {formatDate(item.modifiedAt)}
              </span>

              {/* Actions */}
              <div style={{ display: "flex", justifyContent: "center" }} onClick={e => e.stopPropagation()}>
                <div style={{ position: "relative" }}>
                  <button
                    onClick={() => setSelected(selected === item.path ? null : item.path)}
                    style={{ background: "none", color: "var(--text-3)", display: "flex", padding: 4, borderRadius: 4 }}
                  >
                    <MoreVertical size={14} />
                  </button>
                  {selected === item.path && (
                    <div style={{
                      position: "absolute", right: 0, top: "100%", zIndex: 50,
                      background: "var(--bg-2)", border: "1px solid var(--border)",
                      borderRadius: "var(--radius)", minWidth: 130, boxShadow: "0 8px 24px rgba(0,0,0,0.4)",
                    }}>
                      {item.type === "file" && (
                        <button
                          onClick={() => { downloadFile(item.path); setSelected(null); }}
                          style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 14px", width: "100%", background: "none", color: "var(--text)", fontSize: 13 }}
                        >
                          <Download size={13} /> Descargar
                        </button>
                      )}
                      <button
                        onClick={() => handleDelete(item)}
                        style={{ display: "flex", alignItems: "center", gap: 8, padding: "9px 14px", width: "100%", background: "none", color: "var(--danger)", fontSize: 13 }}
                      >
                        <Trash2 size={13} /> Eliminar
                      </button>
                    </div>
                  )}
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
