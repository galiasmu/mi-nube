const express = require("express");
const path = require("path");
const fs = require("fs-extra");
const multer = require("multer");
const sharp = require("sharp");
const mime = require("mime-types");

const router = express.Router();
const STORAGE_PATH = path.resolve(process.env.STORAGE_PATH || "./storage");
const PHOTOS_PATH = path.join(STORAGE_PATH, "photos");
const THUMBS_PATH = path.join(STORAGE_PATH, "thumbnails");

const PHOTO_MIMES = new Set(["image/jpeg", "image/png", "image/webp", "image/heic", "image/gif"]);
const THUMB_SIZE = 300;

// Multer para fotos
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    fs.ensureDirSync(PHOTOS_PATH);
    cb(null, PHOTOS_PATH);
  },
  filename: (req, file, cb) => {
    const originalName = Buffer.from(file.originalname, "latin1").toString("utf8");
    // Si ya existe, agrega timestamp para no pisar
    const ext = path.extname(originalName);
    const base = path.basename(originalName, ext);
    const dest = path.join(PHOTOS_PATH, originalName);
    if (fs.existsSync(dest)) {
      cb(null, `${base}_${Date.now()}${ext}`);
    } else {
      cb(null, originalName);
    }
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 500 * 1024 * 1024 }, // 500MB por foto
  fileFilter: (req, file, cb) => {
    const mimeType = mime.lookup(file.originalname);
    if (PHOTO_MIMES.has(mimeType)) {
      cb(null, true);
    } else {
      cb(new Error(`Formato no soportado: ${mimeType}`));
    }
  },
});

// GET /api/photos?page=1&limit=50
// Lista todas las fotos con paginación
router.get("/", async (req, res) => {
  try {
    const page = parseInt(req.query.page) || 1;
    const limit = parseInt(req.query.limit) || 50;

    const allPhotos = await getAllPhotos(PHOTOS_PATH);

    // Más recientes primero
    allPhotos.sort((a, b) => b.modifiedAt - a.modifiedAt);

    const total = allPhotos.length;
    const start = (page - 1) * limit;
    const paginated = allPhotos.slice(start, start + limit);

    res.json({
      total,
      page,
      totalPages: Math.ceil(total / limit),
      photos: paginated,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al listar fotos" });
  }
});

// GET /api/photos/thumbnail?name=foto.jpg
// Devuelve el thumbnail (lo genera si no existe)
router.get("/thumbnail", async (req, res) => {
  try {
    const name = req.query.name;
    if (!name) return res.status(400).json({ error: "name requerido" });

    const thumbPath = path.join(THUMBS_PATH, name.replace(/[^a-zA-Z0-9._-]/g, "_") + ".webp");

    if (!await fs.pathExists(thumbPath)) {
      const originalPath = path.join(PHOTOS_PATH, name);
      if (!await fs.pathExists(originalPath)) {
        return res.status(404).json({ error: "Foto no encontrada" });
      }
      await fs.ensureDir(THUMBS_PATH);
      await sharp(originalPath)
        .resize(THUMB_SIZE, THUMB_SIZE, { fit: "cover", position: "centre" })
        .webp({ quality: 80 })
        .toFile(thumbPath);
    }

    res.setHeader("Content-Type", "image/webp");
    res.setHeader("Cache-Control", "public, max-age=86400"); // cache 1 día
    res.sendFile(thumbPath);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al generar thumbnail" });
  }
});

// GET /api/photos/view?name=foto.jpg
// Sirve la foto original
router.get("/view", async (req, res) => {
  try {
    const name = req.query.name;
    if (!name) return res.status(400).json({ error: "name requerido" });

    const photoPath = path.join(PHOTOS_PATH, name);
    if (!await fs.pathExists(photoPath)) {
      return res.status(404).json({ error: "Foto no encontrada" });
    }

    const mimeType = mime.lookup(name) || "image/jpeg";
    res.setHeader("Content-Type", mimeType);
    res.setHeader("Cache-Control", "public, max-age=3600");
    res.sendFile(photoPath);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al servir foto" });
  }
});

// POST /api/photos/upload
// Sube una o más fotos y genera thumbnails automáticamente
router.post("/upload", upload.array("photos"), async (req, res) => {
  try {
    const results = await Promise.all(
      req.files.map(async (file) => {
        // Generar thumbnail en background
        const thumbName = file.filename.replace(/[^a-zA-Z0-9._-]/g, "_") + ".webp";
        const thumbPath = path.join(THUMBS_PATH, thumbName);
        try {
          await fs.ensureDir(THUMBS_PATH);
          await sharp(file.path)
            .resize(THUMB_SIZE, THUMB_SIZE, { fit: "cover" })
            .webp({ quality: 80 })
            .toFile(thumbPath);
        } catch (e) {
          console.error("Error generando thumbnail:", e.message);
        }

        return {
          name: file.filename,
          size: file.size,
          hasThumbnail: await fs.pathExists(thumbPath),
        };
      })
    );

    res.json({ uploaded: results });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al subir fotos" });
  }
});

// DELETE /api/photos?name=foto.jpg
// Borra foto y su thumbnail
router.delete("/", async (req, res) => {
  try {
    const name = req.query.name;
    if (!name) return res.status(400).json({ error: "name requerido" });

    const photoPath = path.join(PHOTOS_PATH, name);
    const thumbPath = path.join(THUMBS_PATH, name.replace(/[^a-zA-Z0-9._-]/g, "_") + ".webp");

    await Promise.all([
      fs.remove(photoPath),
      fs.remove(thumbPath),
    ]);

    res.json({ deleted: true });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al borrar foto" });
  }
});

// --- helpers ---

async function getAllPhotos(dirPath, results = []) {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        await getAllPhotos(fullPath, results);
      } else {
        const mimeType = mime.lookup(entry.name);
        if (PHOTO_MIMES.has(mimeType)) {
          const stat = await fs.stat(fullPath);
          results.push({
            name: entry.name,
            mimeType,
            size: stat.size,
            modifiedAt: stat.mtimeMs,
            modifiedAtISO: new Date(stat.mtimeMs).toISOString(),
          });
        }
      }
    }
  } catch {}
  return results;
}

module.exports = router;
