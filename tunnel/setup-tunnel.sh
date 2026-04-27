#!/bin/bash
# =============================================================
#  Mi Nube — Setup Cloudflare Tunnel
#  Corré este script en el mini PC después de instalar Docker
# =============================================================

set -e

GREEN='\033[0;32m'
YELLOW='\033[1;33m'
RED='\033[0;31m'
NC='\033[0m'

echo ""
echo -e "${GREEN}╔══════════════════════════════════════╗${NC}"
echo -e "${GREEN}║   Mi Nube — Cloudflare Tunnel Setup  ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════╝${NC}"
echo ""

# 1. Verificar que cloudflared esté instalado
if ! command -v cloudflared &> /dev/null; then
  echo -e "${YELLOW}Instalando cloudflared...${NC}"
  
  ARCH=$(uname -m)
  if [ "$ARCH" = "x86_64" ]; then
    URL="https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-amd64"
  elif [ "$ARCH" = "aarch64" ]; then
    URL="https://github.com/cloudflare/cloudflared/releases/latest/download/cloudflared-linux-arm64"
  else
    echo -e "${RED}Arquitectura no soportada: $ARCH${NC}"
    exit 1
  fi

  curl -L "$URL" -o /usr/local/bin/cloudflared
  chmod +x /usr/local/bin/cloudflared
  echo -e "${GREEN}✓ cloudflared instalado${NC}"
else
  echo -e "${GREEN}✓ cloudflared ya está instalado${NC}"
fi

echo ""
echo -e "${YELLOW}Paso 1: Autenticarse en Cloudflare${NC}"
echo "Se va a abrir el navegador para autenticarte."
echo "Si estás en un servidor sin pantalla, copiá la URL que aparece."
echo ""
cloudflared tunnel login

echo ""
echo -e "${YELLOW}Paso 2: Crear el tunnel${NC}"
read -p "Nombre para el tunnel (ej: mi-nube): " TUNNEL_NAME
TUNNEL_NAME=${TUNNEL_NAME:-mi-nube}

cloudflared tunnel create "$TUNNEL_NAME"

# Obtener el ID del tunnel recién creado
TUNNEL_ID=$(cloudflared tunnel list | grep "$TUNNEL_NAME" | awk '{print $1}')
echo -e "${GREEN}✓ Tunnel creado: $TUNNEL_ID${NC}"

echo ""
echo -e "${YELLOW}Paso 3: Configurar el dominio${NC}"
read -p "Tu dominio en Cloudflare (ej: tudominio.com): " DOMAIN
read -p "Subdominio para Mi Nube (ej: nube): " SUBDOMAIN
SUBDOMAIN=${SUBDOMAIN:-nube}
FULL_DOMAIN="${SUBDOMAIN}.${DOMAIN}"

# Crear config del tunnel
CONFIG_DIR="$HOME/.cloudflared"
mkdir -p "$CONFIG_DIR"

cat > "$CONFIG_DIR/config.yml" << EOF
tunnel: $TUNNEL_ID
credentials-file: $CONFIG_DIR/$TUNNEL_ID.json

ingress:
  - hostname: $FULL_DOMAIN
    service: http://localhost:3000
  - service: http_status:404
EOF

echo -e "${GREEN}✓ Configuración creada en $CONFIG_DIR/config.yml${NC}"

# Crear DNS record
echo ""
echo -e "${YELLOW}Paso 4: Crear registro DNS...${NC}"
cloudflared tunnel route dns "$TUNNEL_NAME" "$FULL_DOMAIN"
echo -e "${GREEN}✓ DNS configurado: $FULL_DOMAIN${NC}"

# Instalar como servicio systemd para que arranque solo
echo ""
echo -e "${YELLOW}Paso 5: Instalar como servicio del sistema...${NC}"
cloudflared service install
systemctl enable cloudflared
systemctl start cloudflared
echo -e "${GREEN}✓ Servicio instalado y corriendo${NC}"

# Guardar el dominio en el .env del proyecto
ENV_FILE="$(dirname "$0")/../.env"
if [ -f "$ENV_FILE" ]; then
  if grep -q "PUBLIC_URL" "$ENV_FILE"; then
    sed -i "s|PUBLIC_URL=.*|PUBLIC_URL=https://$FULL_DOMAIN|" "$ENV_FILE"
  else
    echo "PUBLIC_URL=https://$FULL_DOMAIN" >> "$ENV_FILE"
  fi
  echo -e "${GREEN}✓ PUBLIC_URL guardada en .env${NC}"
fi

echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║   ¡Tunnel configurado exitosamente!              ║${NC}"
echo -e "${GREEN}║                                                  ║${NC}"
echo -e "${GREEN}║   Tu nube está disponible en:                    ║${NC}"
echo -e "${GREEN}║   https://$FULL_DOMAIN                           ║${NC}"
echo -e "${GREEN}║                                                  ║${NC}"
echo -e "${GREEN}║   Podés acceder desde cualquier lugar del mundo  ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════╝${NC}"
echo ""
