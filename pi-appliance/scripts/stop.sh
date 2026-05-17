#!/bin/bash
# ── Attendance System Shutdown Script ───────────────────────────────
# Usage: sudo ./scripts/stop.sh [interface]

set -e

IFACE="${1:-wlan0}"

echo "Stopping Attendance System..."

# Kill Flask
if [ -f /tmp/attendance-flask.pid ]; then
    kill "$(cat /tmp/attendance-flask.pid)" 2>/dev/null || true
    rm -f /tmp/attendance-flask.pid
fi

# Kill HTTPS redirect server
if [ -f /tmp/attendance-https.pid ]; then
    kill "$(cat /tmp/attendance-https.pid)" 2>/dev/null || true
    rm -f /tmp/attendance-https.pid
fi

# Kill hostapd
if [ -f /tmp/attendance-hostapd.pid ]; then
    kill "$(cat /tmp/attendance-hostapd.pid)" 2>/dev/null || true
    rm -f /tmp/attendance-hostapd.pid
fi
killall hostapd 2>/dev/null || true

# Kill dnsmasq
if [ -f /tmp/attendance-dnsmasq.pid ]; then
    kill "$(cat /tmp/attendance-dnsmasq.pid)" 2>/dev/null || true
    rm -f /tmp/attendance-dnsmasq.pid
fi
killall dnsmasq 2>/dev/null || true

# Flush nftables
nft delete table inet captive_portal 2>/dev/null || true

# Disable IP forwarding
sysctl -w net.ipv4.ip_forward=0 > /dev/null 2>&1 || true

# Reset interface
ip addr flush dev "$IFACE" 2>/dev/null || true
ip link set "$IFACE" down 2>/dev/null || true

# Restart NetworkManager
echo "Restoring NetworkManager..."
systemctl start NetworkManager 2>/dev/null || true
systemctl start wpa_supplicant 2>/dev/null || true

echo "✓ Attendance System stopped. NetworkManager restored."
