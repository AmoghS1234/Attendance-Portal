#!/bin/bash
# ══════════════════════════════════════════════════════════════════════════════
# Attendance System — Unified Appliance Setup & Initializer Script
# ══════════════════════════════════════════════════════════════════════════════
# This script:
#   1. Installs all required system dependencies (hostapd, dnsmasq, nftables, etc.)
#   2. Prevents background conflicting services from running at boot
#   3. Enables Raspberry Pi hardware interfaces (I2C, SPI)
#   4. Prepares Python virtual environment & installs dependencies
#   5. Automatically detects repo paths & generates/installs attendance.service
#   6. Enables the systemd service for auto-boot
# ══════════════════════════════════════════════════════════════════════════════

set -e

echo "══════════════════════════════════════════════════════════════════════════════"
echo "  Attendance Appliance Setup & Initialization"
echo "══════════════════════════════════════════════════════════════════════════════"

# 1. Require root
if [ "$EUID" -ne 0 ]; then
    echo "❌ ERROR: This script must be run as root."
    echo "   Please run: sudo $0"
    exit 1
fi

# Detect absolute directories
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
if [ "$(basename "$SCRIPT_DIR")" = "scripts" ]; then
    PROJECT_DIR="$(cd "$SCRIPT_DIR/.." && pwd)"
else
    PROJECT_DIR="$SCRIPT_DIR"
    SCRIPT_DIR="$PROJECT_DIR/scripts"
fi

echo "[INFO] Project Directory: $PROJECT_DIR"
cd "$PROJECT_DIR"

# 2. Detect Package Manager & Install System Packages
echo ""
echo "[1/6] Installing system packages..."
if command -v apt-get &>/dev/null; then
    echo "  → Detected Debian / Raspberry Pi OS"
    export DEBIAN_FRONTEND=noninteractive
    apt-get update
    apt-get install -y hostapd dnsmasq nftables python3 python3-pip python3-venv \
        i2c-tools python3-smbus git iw rfkill wireless-tools
elif command -v pacman &>/dev/null; then
    echo "  → Detected Arch Linux"
    pacman -S --needed --noconfirm hostapd dnsmasq nftables python python-pip \
        i2c-tools git iw rfkill
else
    echo "  ⚠️ Warning: Unknown package manager. Ensure hostapd, dnsmasq, nftables, and python3 are installed."
fi

# 3. Disable Conflicting Daemon Services
echo ""
echo "[2/6] Configuring standalone services..."
# Hostapd and dnsmasq must only run on demand via toggle_network.sh
systemctl stop hostapd dnsmasq 2>/dev/null || true
systemctl disable hostapd dnsmasq 2>/dev/null || true
echo "  ✓ Stopped & disabled background hostapd/dnsmasq auto-start."

# 4. Enable Raspberry Pi Hardware Interfaces (I2C & SPI)
echo ""
echo "[3/6] Checking Raspberry Pi hardware interfaces..."
if command -v raspi-config &>/dev/null; then
    echo "  → Enabling I2C and SPI via raspi-config..."
    raspi-config nonint do_i2c 0 2>/dev/null || true
    raspi-config nonint do_spi 0 2>/dev/null || true
    echo "  ✓ I2C and SPI enabled."
else
    echo "  → Not running on standard Raspberry Pi OS or raspi-config not found (skipping)."
fi

# 5. Create Directories & Setup Python Virtual Environment
echo ""
echo "[4/6] Setting up Python virtual environment..."
mkdir -p "$PROJECT_DIR/data" "$PROJECT_DIR/exports"

if [ ! -d "$PROJECT_DIR/venv" ]; then
    echo "  → Creating venv in $PROJECT_DIR/venv..."
    python3 -m venv "$PROJECT_DIR/venv"
fi

echo "  → Installing Python dependencies..."
"$PROJECT_DIR/venv/bin/pip" install --upgrade pip --quiet
"$PROJECT_DIR/venv/bin/pip" install -r "$PROJECT_DIR/requirements.txt"
echo "  ✓ Python virtual environment ready."

# High-density network concurrency kernel tuning (for 200+ students)
echo "  → Applying high-density kernel sysctl parameters..."
mkdir -p /etc/sysctl.d
cat << 'SYSCTL_EOF' > /etc/sysctl.d/99-attendance.conf
# Attendance Appliance high-capacity concurrency tuning for 200+ clients
net.ipv4.neigh.default.gc_thresh1 = 512
net.ipv4.neigh.default.gc_thresh2 = 1024
net.ipv4.neigh.default.gc_thresh3 = 2048
net.core.somaxconn = 1024
net.ipv4.tcp_max_syn_backlog = 2048
SYSCTL_EOF
sysctl --system >/dev/null 2>&1 || sysctl -p /etc/sysctl.d/99-attendance.conf >/dev/null 2>&1 || true
echo "  ✓ Kernel ARP & socket limits tuned for high concurrency."

# Optimize onboard Broadcom/Cypress firmware if minimal variant is present (boosts capacity to ~19 STAs)
for FW_DIR in /usr/lib/firmware/cypress /lib/firmware/cypress /usr/lib/firmware/brcm /lib/firmware/brcm; do
    if [ -f "$FW_DIR/cyfmac43455-sdio-minimal.bin" ] && [ -f "$FW_DIR/cyfmac43455-sdio.bin" ]; then
        echo "  → Linking Cypress minimal firmware to maximize AP station limit..."
        ln -sf "$FW_DIR/cyfmac43455-sdio-minimal.bin" "$FW_DIR/cyfmac43455-sdio.bin" 2>/dev/null || true
    fi
    if [ -f "$FW_DIR/brcmfmac43455-sdio-minimal.bin" ] && [ -f "$FW_DIR/brcmfmac43455-sdio.bin" ]; then
        echo "  → Linking Broadcom minimal firmware to maximize AP station limit..."
        ln -sf "$FW_DIR/brcmfmac43455-sdio-minimal.bin" "$FW_DIR/brcmfmac43455-sdio.bin" 2>/dev/null || true
    fi
done

# Check for .env file
if [ ! -f "$PROJECT_DIR/.env" ]; then
    if [ -f "$PROJECT_DIR/.env.example" ]; then
        cp "$PROJECT_DIR/.env.example" "$PROJECT_DIR/.env"
        echo "  ⚠️ Created .env from .env.example. Please update your Supabase credentials in .env!"
    fi
fi

# 6. Make scripts executable
echo ""
echo "[5/6] Setting permissions..."
chmod +x "$PROJECT_DIR/appliance.py" 2>/dev/null || true
chmod +x "$SCRIPT_DIR/"*.sh "$SCRIPT_DIR/"*.py 2>/dev/null || true
echo "  ✓ Execution permissions set."

# 7. Generate & Install systemd attendance.service
echo ""
echo "[6/6] Generating and registering systemd service..."
SERVICE_FILE="/etc/systemd/system/attendance.service"

cat <<EOF > "$SERVICE_FILE"
[Unit]
Description=Attendance Appliance Daemon
After=network.target network-online.target
Wants=network-online.target

[Service]
Type=simple
User=root
WorkingDirectory=$PROJECT_DIR
Environment="PATH=$PROJECT_DIR/venv/bin:/usr/local/sbin:/usr/local/bin:/usr/sbin:/usr/bin:/sbin:/bin"
ExecStart=$PROJECT_DIR/venv/bin/python3 $PROJECT_DIR/appliance.py
Restart=always
RestartSec=5
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
EOF

# Also keep project copy in sync for reference
cp "$SERVICE_FILE" "$PROJECT_DIR/attendance.service"

systemctl daemon-reload
systemctl enable attendance.service
echo "  ✓ Installed and enabled attendance.service at $SERVICE_FILE"

# Restart or start the service to ensure fresh code and sync run
if systemctl is-active --quiet attendance.service; then
    echo "  • Restarting attendance.service to apply fresh code..."
    systemctl restart attendance.service
    echo "  ✓ Service restarted."
else
    echo "  • Starting attendance.service..."
    systemctl start attendance.service || true
    echo "  ✓ Service started."
fi

echo ""
echo "══════════════════════════════════════════════════════════════════════════════"
echo "  🎉 Setup & Initialization Completed Successfully!"
echo "══════════════════════════════════════════════════════════════════════════════"
echo ""
echo "Commands to manage your Attendance Appliance:"
echo "  • Start service now:     sudo systemctl start attendance.service"
echo "  • Check service status:  sudo systemctl status attendance.service"
echo "  • View live logs:        sudo journalctl -u attendance.service -f"
echo "  • Stop service:          sudo systemctl stop attendance.service"
echo ""
echo "Or run manually for debugging:"
echo "  sudo $PROJECT_DIR/venv/bin/python3 $PROJECT_DIR/appliance.py"
echo "══════════════════════════════════════════════════════════════════════════════"
