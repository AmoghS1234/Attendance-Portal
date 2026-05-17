#!/bin/bash
# ── Attendance System Startup Script ────────────────────────────────
# Usage: sudo ./scripts/start.sh [interface]
# Example: sudo ./scripts/start.sh wlp2s0

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
IFACE="${1:-wlan0}"
AP_IP="192.168.4.1"

echo "═══════════════════════════════════════════"
echo "  Attendance System — Starting Up"
echo "  Interface: $IFACE"
echo "═══════════════════════════════════════════"

# Check root
if [ "$EUID" -ne 0 ]; then
    echo "ERROR: This script must be run as root (sudo)"
    exit 1
fi

# Update interface name in configs
sed -i "s/^interface=.*/interface=$IFACE/" "$PROJECT_DIR/network/hostapd.conf"
sed -i "s/^interface=.*/interface=$IFACE/" "$PROJECT_DIR/network/dnsmasq.conf"
sed -i "s/\"wlan0\"/\"$IFACE\"/g" "$PROJECT_DIR/network/captive-portal.nft"

# Clean up stale nftables table from previous runs
nft delete table inet captive_portal 2>/dev/null || true

# Step 1: Stop conflicting services
echo "[1/6] Stopping conflicting services..."
systemctl stop NetworkManager 2>/dev/null || true
systemctl stop wpa_supplicant 2>/dev/null || true
killall wpa_supplicant 2>/dev/null || true
killall hostapd 2>/dev/null || true
killall dnsmasq 2>/dev/null || true

# Step 2: Configure interface
echo "[2/6] Configuring $IFACE with IP $AP_IP..."
ip link set "$IFACE" down 2>/dev/null || true
ip addr flush dev "$IFACE" 2>/dev/null || true
ip addr add "$AP_IP/24" dev "$IFACE"
ip link set "$IFACE" up

# Step 3: Start dnsmasq
echo "[3/6] Starting dnsmasq (DHCP + DNS)..."
dnsmasq -C "$PROJECT_DIR/network/dnsmasq.conf" --pid-file=/tmp/attendance-dnsmasq.pid

# Step 4: Start hostapd
echo "[4/6] Starting hostapd (WiFi AP)..."
hostapd -B "$PROJECT_DIR/network/hostapd.conf" -P /tmp/attendance-hostapd.pid

# Step 5: Enable IP forwarding (required for NAT/DNAT to work)
echo "[5/7] Enabling IP forwarding..."
sysctl -w net.ipv4.ip_forward=1 > /dev/null

# Step 6: Load nftables rules
echo "[6/7] Loading firewall rules..."
nft -f "$PROJECT_DIR/network/captive-portal.nft"

# Step 7: Start Flask
echo "[7/7] Starting Flask server (port 80)..."
cd "$PROJECT_DIR"
if [ -d "venv" ]; then
    source venv/bin/activate
fi

export WIFI_INTERFACE="$IFACE"

python3 run.py &
FLASK_PID=$!
echo "$FLASK_PID" > /tmp/attendance-flask.pid

sleep 2

echo ""
echo "═══════════════════════════════════════════"
echo "  ✓ Attendance System is RUNNING"
echo ""
echo "  WiFi SSID:    ATTENDANCE"
echo "  Portal:       http://$AP_IP/"
echo "  Admin:        http://$AP_IP/admin"
echo "  Interface:    $IFACE"
echo ""
echo "  Stop with:    sudo ./scripts/stop.sh $IFACE"
echo "═══════════════════════════════════════════"

wait $FLASK_PID
