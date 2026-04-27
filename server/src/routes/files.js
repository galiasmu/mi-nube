const express = require("express");
const path = require("path");
const fs = require("fs-extra");
const multer = require("multer");
const mime = require("mime-types");

const router = express.Router();
const STORAGE_PATH = path.resolve(process.env.STORAGE_PATH || "./storage");
const FILES_PATH = path.join(STORAGE_PATH, "files");

// Multer: guarda el archivo en la carpeta correcta
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    const subdir = req.query.path || "";
    const destPath = safeJoin(FILES_PATH, subdir);
    fs.ensureDirSync(destPath);
    cb(null, destPath);
  },
  filename: (req, file, cb) => {
    // Decodifica el nombre original (puede venir en UTF-8)
    const originalName = Buffer.from(file.originalname, "latin1").toString("utf8");
    cb(null, originalName);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 5 * 1024 * 1024 * 1024 }, // 5GB máx por archivo
});

// GET /api/files?path=carpeta/subcarpeta
// Lista el contenido de un directorio
router.get("/", async (req, res) => {
  try {
    const subdir = req.query.path || "";
    const dirPath = safeJoin(FILES_PATH, subdir);

    if (!await fs.pathExists(dirPath)) {
      return res.status(404).json({ error: "Carpeta no encontrada" });
    }

    const entries = await fs.readdir(dirPath, { withFileTypes: true });

    const items = await Promise.all(
      entries.map(async (entry) => {
        const fullPath = path.join(dirPath, entry.name);
        const stat = await fs.stat(fullPath);
        return {
          name: entry.name,
          type: entry.isDirectory() ? "folder" : "file",
          size: entry.isFile() ? stat.size : null,
          mimeType: entry.isFile() ? mime.lookup(entry.name) || "application/octet-stream" : null,
          modifiedAt: stat.mtimeMs,
          modifiedAtISO: new Date(stat.mtimeMs).toISOString(),
          path: path.join(subdir, entry.name).replace(/\\/g, "/"),
        };
      })
    );

    // Carpetas primero, luego archivos, ambos por nombre
    items.sort((a, b) => {
      if (a.type !== b.type) return a.type === "folder" ? -1 : 1;
      return a.name.localeCompare(b.name, "es");
    });

    res.json({
      currentPath: subdir,
      items,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al listar archivos" });
  }
});

// POST /api/files/upload?path=carpeta
// Sube uno o más archivos
router.post("/upload", upload.array("files"), (req, res) => {
  try {
    const uploaded = req.files.map((f) => ({
      name: f.originalname,
      size: f.size,
      path: path.relative(FILES_PATH, f.path).replace(/\\/g, "/"),
    }));
    res.json({ uploaded });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al subir archivos" });
  }
});

// GET /api/files/download?path=carpeta/archivo.pdf
// Descarga un archivo
router.get("/download", async (req, res) => {
  try {
    const filePath = safeJoin(FILES_PATH, req.query.path || "");
    if (!await fs.pathExists(filePath)) {
      return res.status(404).json({ error: "Archivo no encontrado" });
    }
    const stat = await fs.stat(filePath);
    if (stat.isDirectory()) {
      return res.status(400).json({ error: "No se puede descargar una carpeta directamente" });
    }
    res.download(filePath);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al descargar" });
  }
});

// DELETE /api/files?path=carpeta/archivo.pdf
// Borra un archivo o carpeta
router.delete("/", async (req, res) => {
  try {
    const targetPath = safeJoin(FILES_PATH, req.query.path || "");
    if (!await fs.pathExists(targetPath)) {
      return res.status(404).json({ error: "No encontrado" });
    }
    await fs.remove(targetPath);
    res.json({ deleted: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al borrar" });
  }
});

// POST /api/files/mkdir
// Crea una carpeta nueva
router.post("/mkdir", async (req, res) => {
  try {
    const { path: subdir, name } = req.body;
    if (!name) return res.status(400).json({ error: "Nombre requerido" });

    const newPath = safeJoin(FILES_PATH, subdir || "", name);
    if (await fs.pathExists(newPath)) {
      return res.status(409).json({ error: "Ya existe una carpeta con ese nombre" });
    }
    await fs.ensureDir(newPath);
    res.json({ created: true, path: path.join(subdir || "", name).replace(/\\/g, "/") });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al crear carpeta" });
  }
});

// POST /api/files/rename
// Renombra un archivo o carpeta
router.post("/rename", async (req, res) => {
  try {
    const { path: filePath, newName } = req.body;
    if (!filePath || !newName) {
      return res.status(400).json({ error: "path y newName requeridos" });
    }
    const oldPath = safeJoin(FILES_PATH, filePath);
    const newPath = path.join(path.dirname(oldPath), newName);

    if (!await fs.pathExists(oldPath)) {
      return res.status(404).json({ error: "Archivo no encontrado" });
    }
    await fs.rename(oldPath, newPath);
    res.json({ renamed: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al renombrar" });
  }
});

// --- helpers ---

// Evita path traversal (ej: ../../etc/passwd)
function safeJoin(base, ...parts) {
  const joined = path.resolve(base, ...parts.map((p) => p || ""));
  if (!joined.startsWith(base)) {
    throw new Error("Ruta inválida");
  }
  return joined;
}

module.exports = router;
