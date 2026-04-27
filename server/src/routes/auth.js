const express = require("express");
const bcrypt = require("bcryptjs");
const { generateToken } = require("../middleware/auth");

const router = express.Router();

// En producción esto vendría de una DB o archivo de config
// Por ahora usamos variable de entorno para simplicidad
const ADMIN_PASSWORD_HASH = bcrypt.hashSync(
  process.env.ADMIN_PASSWORD || "admin123",
  10
);

// POST /api/auth/login
router.post("/login", async (req, res) => {
  const { password } = req.body;

  if (!password) {
    return res.status(400).json({ error: "Contraseña requerida" });
  }

  const valid = await bcrypt.compare(password, ADMIN_PASSWORD_HASH);
  if (!valid) {
    return res.status(401).json({ error: "Contraseña incorrecta" });
  }

  const token = generateToken({
    user: "admin",
    deviceName: process.env.DEVICE_NAME || "Mi Nube",
  });

  res.json({
    token,
    deviceName: process.env.DEVICE_NAME || "Mi Nube",
    expiresIn: "7d",
  });
});

// GET /api/auth/verify  — para que el frontend valide si el token sigue activo
router.get("/verify", require("../middleware/auth").verifyToken, (req, res) => {
  res.json({ valid: true, user: req.user });
});

module.exports = router;
