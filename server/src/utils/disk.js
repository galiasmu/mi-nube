const fs = require("fs-extra");
const path = require("path");

// Calcula el tamaño total de un directorio recursivamente (en bytes)
async function getDirSize(dirPath) {
  let total = 0;
  try {
    const entries = await fs.readdir(dirPath, { withFileTypes: true });
    for (const entry of entries) {
      const fullPath = path.join(dirPath, entry.name);
      if (entry.isDirectory()) {
        total += await getDirSize(fullPath);
      } else {
        const stat = await fs.stat(fullPath);
        total += stat.size;
      }
    }
  } catch {
    // directorio vacío o sin permiso
  }
  return total;
}

// Convierte bytes a objeto legible
function formatSize(bytes) {
  const units = ["B", "KB", "MB", "GB", "TB"];
  let i = 0;
  let value = bytes;
  while (value >= 1024 && i < units.length - 1) {
    value /= 1024;
    i++;
  }
  return {
    value: Math.round(value * 10) / 10,
    unit: units[i],
    bytes,
    display: `${Math.round(value * 10) / 10} ${units[i]}`,
  };
}

// Lee el espacio disponible en disco (Linux/Mac)
async function getDiskInfo(dirPath) {
  const { execSync } = require("child_process");
  try {
    const output = execSync(`df -B1 "${dirPath}" | tail -1`).toString();
    const parts = output.trim().split(/\s+/);
    return {
      total: parseInt(parts[1]),
      used: parseInt(parts[2]),
      available: parseInt(parts[3]),
    };
  } catch {
    return null;
  }
}

module.exports = { getDirSize, formatSize, getDiskInfo };
