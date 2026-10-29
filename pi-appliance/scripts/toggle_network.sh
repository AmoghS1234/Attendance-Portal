#!/bin/bash
# Network toggler for the Attendance Appliance
# Usage: sudo ./scripts/toggle_network.sh [hotspot|internet] [interface]

STATE="${1:-internet}"
IFACE="${2:-wlan0}"
SSID="${3:-ATTENDANCE}"
AP_IP="192.168.4.1"
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

if [ "$EUID" -ne 0 ]; then
    echo "ERROR: Run as root"
    exit 1
fi

if [ "$STATE" == "hotspot" ]; then
    echo "Starting Isolated Hotspot on $IFACE with SSID: $SSID..."
    
    # Ensure configs use correct interface
    sed -i "s/^interface=.*/interface=$IFACE/" "$PROJECT_DIR/network/hostapd.conf"
    sed -i "s/^ssid=.*/ssid=$SSID/" "$PROJECT_DIR/network/hostapd.conf"
    sed -i "s/^interface=.*/interface=$IFACE/" "$PROJECT_DIR/network/dnsmasq.conf"
    sed -i -E "s/iifname \"[^\"]+\"/iifname \"$IFACE\"/g" "$PROJECT_DIR/network/captive-portal.nft"
    sed -i -E "s/iifname != \"[^\"]+\"/iifname != \"$IFACE\"/g" "$PROJECT_DIR/network/captive-portal.nft"
    
    # 1. Kill Internet (NetworkManager)
    systemctl stop NetworkManager 2>/dev/null || true
    killall wpa_supplicant 2>/dev/null || true
    killall hostapd 2>/dev/null || true
    killall dnsmasq 2>/dev/null || true
    
    # 2. Configure interface
    ip link set "$IFACE" down 2>/dev/null || true
    ip addr flush dev "$IFACE" 2>/dev/null || true
    ip addr add "$AP_IP/24" dev "$IFACE"
    ip link set "$IFACE" up
    
    # 3. Start dnsmasq & hostapd
    dnsmasq -C "$PROJECT_DIR/network/dnsmasq.conf" --pid-file=/tmp/attendance-dnsmasq.pid
    hostapd -B "$PROJECT_DIR/network/hostapd.conf" -P /tmp/attendance-hostapd.pid
    
    # 4. Load captive portal rules
    nft -f "$PROJECT_DIR/network/captive-portal.nft"
    
    echo "Hotspot Active."

elif [ "$STATE" == "internet" ]; then
    echo "Restoring Internet connection..."
    
    # 1. Kill hotspot services
    if [ -f /tmp/attendance-hostapd.pid ]; then
        kill $(cat /tmp/attendance-hostapd.pid) 2>/dev/null || true
        rm -f /tmp/attendance-hostapd.pid
    fi
    if [ -f /tmp/attendance-dnsmasq.pid ]; then
        kill $(cat /tmp/attendance-dnsmasq.pid) 2>/dev/null || true
        rm -f /tmp/attendance-dnsmasq.pid
    fi
    killall hostapd 2>/dev/null || true
    killall dnsmasq 2>/dev/null || true
    
    # 2. Remove captive portal rules
    nft delete table inet captive_portal 2>/dev/null || true
    
    # 3. Unblock WiFi radio (some Pi models soft-block after hotspot mode)
    rfkill unblock wifi 2>/dev/null || true
    
    # 4. Clean up interface and restart NetworkManager
    ip addr flush dev "$IFACE" 2>/dev/null || true
    systemctl restart NetworkManager
    sleep 3
    
    # 5. Force a WiFi scan so NetworkManager finds the hotspot faster
    nmcli device wifi rescan 2>/dev/null || true
    sleep 2
    
    # 6. Wait for connectivity (up to 30 seconds)
    echo "Waiting for WiFi connection..."
    CONNECTED=0
    for i in $(seq 1 30); do
        STATE_CHECK=$(nmcli -t -f STATE general 2>/dev/null || echo "unknown")
        if echo "$STATE_CHECK" | grep -qi "connected"; then
            # Double-check with a ping
            if ping -c 1 -W 2 1.1.1.1 >/dev/null 2>&1; then
                CONNECTED=1
                echo "WiFi connected after ${i}s"
                break
            fi
        fi
        sleep 1
    done
    
    # 7. If still not connected, retry once
    if [ "$CONNECTED" -eq 0 ]; then
        echo "First attempt failed. Restarting NetworkManager and retrying..."
        systemctl restart NetworkManager
        sleep 3
        nmcli device wifi rescan 2>/dev/null || true
        
        for i in $(seq 1 20); do
            if ping -c 1 -W 2 1.1.1.1 >/dev/null 2>&1; then
                CONNECTED=1
                echo "WiFi connected on retry after ${i}s"
                break
            fi
            sleep 1
        done
    fi
    
    if [ "$CONNECTED" -eq 1 ]; then
        echo "Internet restored successfully."
    else
        echo "WARNING: Could not establish WiFi connection."
    fi
else
    echo "Invalid state: $STATE. Use 'hotspot' or 'internet'."
    exit 1
fi
