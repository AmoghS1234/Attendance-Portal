#!/bin/bash
# ── One-time Setup Script ──────────────────────────────────────────
# Installs dependencies for Arch Linux or Raspberry Pi OS

set -e

echo "═══════════════════════════════════════════"
echo "  Attendance System — Setup"
echo "═══════════════════════════════════════════"

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

# Detect package manager
if command -v pacman &>/dev/null; then
    PM="pacman"
    echo "Detected: Arch Linux"
    sudo pacman -S --needed --noconfirm hostapd dnsmasq nftables python python-pip
elif command -v apt &>/dev/null; then
    PM="apt"
    echo "Detected: Debian/Raspberry Pi OS"
    sudo apt update
    sudo apt install -y hostapd dnsmasq nftables python3 python3-pip python3-venv i2c-tools python3-smbus
else
    echo "ERROR: Unsupported package manager. Install manually: hostapd dnsmasq nftables python3 python3-pip"
    exit 1
fi

# Disable services from auto-starting (we manage them manually)
sudo systemctl disable hostapd 2>/dev/null || true
sudo systemctl disable dnsmasq 2>/dev/null || true
sudo systemctl stop hostapd 2>/dev/null || true
sudo systemctl stop dnsmasq 2>/dev/null || true

# Create Python virtual environment
echo "Setting up Python virtual environment..."
cd "$PROJECT_DIR"
python3 -m venv venv
source venv/bin/activate
pip install -r requirements.txt

# Create data directories
mkdir -p data exports

echo ""
echo "═══════════════════════════════════════════"
echo "  ✓ Setup complete!"
echo ""
echo "  Start with:  sudo ./scripts/start.sh"
echo "═══════════════════════════════════════════"
