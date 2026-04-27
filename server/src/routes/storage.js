const express = require("express");
const path = require("path");
const fs = require("fs-extra");
const { getDirSize, formatSize, getDiskInfo } = require("../utils/disk");

const router = express.Router();
const STORAGE_PATH = path.resolve(process.env.STORAGE_PATH || "./storage");

// GET /api/storage/stats
// Devuelve espacio usado, disponible y conteo de archivos/fotos
router.get("/stats", async (req, res) => {
  try {
    const filesPath = path.join(STORAGE_PATH, "files");
    const photosPath = path.join(STORAGE_PATH, "photos");

    const [filesSize, photosSize, diskInfo] = await Promise.all([
      getDirSize(filesPath),
      getDirSize(photosPath),
      getDiskInfo(STORAGE_PATH),
    ]);

    // Contar archivos y fotos
    const filesCount = await countFiles(filesPath);
    const photosCount = await countFiles(photosPath);

    const totalUsed = filesSize + photosSize;

    res.json({
      used: formatSize(totalUsed),
      files: {
        size: formatSize(filesSize),
        count: filesCount,
      },
      photos: {
        size: formatSize(photosSize),
        count: photosCount,
      },
      disk: diskInfo
        ? {
            total: formatSize(diskInfo.total),
            used: formatSize(diskInfo.used),
            available: formatSize(diskInfo.available),
            usedPercent: Math.round((diskInfo.used / diskInfo.total) * 100),
          }
        : null,
    });
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al leer el almacenamiento" });
  }
});

// GET /api/storage/activity
// Últimos archivos modificados/subidos (para el dashboard)
router.get("/activity", async (req, res) => {
  try {
    const limit = parseInt(req.query.limit) || 10;
    const filesPath = path.join(STORAGE_PATH, "files");
    const photosPath = path.join(STORAGE_PATH, "photos");

    const [recentFiles, recentPhotos] = await Promise.all([
      getRecentFiles(filesPath, "file"),
      getRecentFiles(photosPath, "photo"),
    ]);

    const all = [...recentFiles, ...recentPhotos]
      .sort((a, b) => b.modifiedAt - a.modifiedAt)
      .slice(0, limit);

    res.json(all);
  } catch (err) {
    console.error(err);
    res.status(500).json({ error: "Error al leer actividad" });
  }
});

// --- helpers ---

async function countFiles(dirPath) {
  let count = 0;
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    for (const e of entries) {
      if (e.isDirectory()) {
        count += await countFiles(path.join(dirPath, e.name));
      } else {
        count++;
      }
    }
  } catch {}
  return count;
}

async function getRecentFiles(dirPath, type, results = []) {
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        await getRecentFiles(fullPath, type, results);
      } else {
        const stat = await fs.stat(fullPath);
        const relativePath = path.relative(
          path.resolve(process.env.STORAGE_PATH || "./storage"),
          fullPath
        );
        results.push({
          name: entry.name,
          type,
          path: relativePath,
          size: formatSize(stat.size),
          modifiedAt: stat.mtimeMs,
          modifiedAtISO: new Date(stat.mtimeMs).toISOString(),
        });
      }
    }
  } catch {}
  return results;
}

module.exports = router;
