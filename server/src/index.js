require("dotenv").config();
const express = require("express");
const cors = require("cors");
const path = require("path");
const fs = require("fs-extra");
const rateLimit = require("express-rate-limit");

const authRoutes = require("./routes/auth");
const filesRoutes = require("./routes/files");
const photosRoutes = require("./routes/photos");
const storageRoutes = require("./routes/storage");
const { verifyToken } = require("./middleware/auth");

const app = express();
const PORT = process.env.PORT || 3000;
const STORAGE_PATH = path.resolve(process.env.STORAGE_PATH || "./storage");

// Crear carpetas base si no existen
fs.ensureDirSync(path.join(STORAGE_PATH, "files"));
fs.ensureDirSync(path.join(STORAGE_PATH, "photos"));
fs.ensureDirSync(path.join(STORAGE_PATH, "thumbnails"));

// Middlewares globales
app.use(cors());
app.use(express.json());

// Rate limiting para login (evitar fuerza bruta)
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutos
  max: 10,
  message: { error: "Demasiados intentos. Intentá en 15 minutos." },
});

// Rutas públicas
app.use("/api/auth", loginLimiter, authRoutes);

// Rutas protegidas (requieren JWT)
app.use("/api/files", verifyToken, filesRoutes);
app.use("/api/photos", verifyToken, photosRoutes);
app.use("/api/storage", verifyToken, storageRoutes);

// Servir archivos estáticos del panel web (cuando esté buildeado)
app.use(express.static(path.join(__dirname, "../../web/dist")));
app.get("*", (req, res) => {
  const indexPath = path.join(__dirname, "../../web/dist/index.html");
  if (fs.existsSync(indexPath)) {
    res.sendFile(indexPath);
  } else {
    res.json({ status: "ok", message: "Mi Nube API corriendo" });
  }
});

app.listen(PORT, () => {
  console.log(`
  ╔══════════════════════════════╗
  ║   Mi Nube - Servidor listo   ║
  ║   http://localhost:${PORT}      ║
  ║   Storage: ${STORAGE_PATH}
  ╚══════════════════════════════╝
  `);
});

module.exports = app;
