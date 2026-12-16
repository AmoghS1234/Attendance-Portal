#!/bin/bash
# Network toggler for the Attendance Appliance
# Usage: sudo ./scripts/toggle_network.sh [hotspot|internet] [interface] [ssid]

STATE="${1:-internet}"
IFACE="${2:-wlan0}"
SSID="${3:-ATTENDANCE}"
AP_IP="192.168.4.1"
AP_NETMASK="23" # 192.168.4.1/23 provides 500+ usable IPs (192.168.4.10 to 192.168.5.250)
SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

if [ "$EUID" -ne 0 ]; then
    echo "ERROR: Run as root"
    exit 1
fi

# Detect whether the interface is wireless or ethernet
IS_WIRELESS=0
if [[ "$IFACE" =~ ^wl ]] || [ -d "/sys/class/net/$IFACE/wireless" ] || iw dev "$IFACE" info &>/dev/null; then
    IS_WIRELESS=1
fi

if [ "$STATE" == "hotspot" ]; then
    echo "══════════════════════════════════════════════════════════════════"
    echo "Starting Attendance Network on $IFACE (Wireless: $IS_WIRELESS)"
    echo "SSID: $SSID | Gateway: $AP_IP/$AP_NETMASK"
    echo "══════════════════════════════════════════════════════════════════"
    
    # 1. Unblock Wi-Fi, set regulatory domain, and apply high-concurrency kernel sysctl tuning
    rfkill unblock wifi 2>/dev/null || true
    iw reg set IN 2>/dev/null || true
    sysctl -w net.ipv4.neigh.default.gc_thresh1=512 2>/dev/null || true
    sysctl -w net.ipv4.neigh.default.gc_thresh2=1024 2>/dev/null || true
    sysctl -w net.ipv4.neigh.default.gc_thresh3=2048 2>/dev/null || true
    sysctl -w net.core.somaxconn=1024 2>/dev/null || true
    sysctl -w net.ipv4.tcp_max_syn_backlog=2048 2>/dev/null || true
    
    # 2. Update configs to use the active interface
    sed -i "s/^interface=.*/interface=$IFACE/" "$PROJECT_DIR/network/dnsmasq.conf"
    sed -i -E "s/iifname \"[^\"]+\"/iifname \"$IFACE\"/g" "$PROJECT_DIR/network/captive-portal.nft"
    sed -i -E "s/iifname != \"[^\"]+\"/iifname != \"$IFACE\"/g" "$PROJECT_DIR/network/captive-portal.nft"
    
    if [ "$IS_WIRELESS" -eq 1 ]; then
        sed -i "s/^interface=.*/interface=$IFACE/" "$PROJECT_DIR/network/hostapd.conf"
        sed -i "s|^ssid=.*|ssid=$SSID|" "$PROJECT_DIR/network/hostapd.conf"
    fi
    
    # 3. Stop conflicting services
    if [ "$IS_WIRELESS" -eq 1 ]; then
        # If using wireless, stop NetworkManager so hostapd owns the radio
        systemctl stop NetworkManager 2>/dev/null || true
        killall wpa_supplicant 2>/dev/null || true
    fi
    
    # Stop any previous instances of hostapd or dnsmasq and remove stale leases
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
    rm -f /tmp/attendance-dnsmasq.leases
    
    # 4. Configure interface IP
    ip link set "$IFACE" down 2>/dev/null || true
    ip addr flush dev "$IFACE" 2>/dev/null || true
    ip addr add "$AP_IP/$AP_NETMASK" dev "$IFACE"
    ip link set "$IFACE" up
    
    # 5. Start hostapd FIRST when running on a wireless interface so interface AP mode settles cleanly
    if [ "$IS_WIRELESS" -eq 1 ]; then
        hostapd -B "$PROJECT_DIR/network/hostapd.conf" -P /tmp/attendance-hostapd.pid
        sleep 1
        iw dev "$IFACE" set power_save off 2>/dev/null || true
        ip addr replace "$AP_IP/$AP_NETMASK" dev "$IFACE"
    else
        echo "[INFO] Running on Ethernet ($IFACE) with external AP; hostapd omitted."
    fi

    # 6. Start dnsmasq for DHCP & DNS interception
    dnsmasq -C "$PROJECT_DIR/network/dnsmasq.conf" --pid-file=/tmp/attendance-dnsmasq.pid --dhcp-leasefile=/tmp/attendance-dnsmasq.leases
    
    # 7. Clear any leftover table and load captive portal firewall rules
    nft delete table inet captive_portal 2>/dev/null || true
    nft -f "$PROJECT_DIR/network/captive-portal.nft"
    
    echo "✓ Attendance Hotspot Active."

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
    
    # 3. Unblock WiFi radio
    rfkill unblock wifi 2>/dev/null || true
    
    # 4. Clean up interface and restart NetworkManager
    ip addr flush dev "$IFACE" 2>/dev/null || true
    
    # Restart NetworkManager to restore internet connectivity
    systemctl restart NetworkManager
    sleep 3
    
    # 5. Force a WiFi scan so NetworkManager reconnects faster
    nmcli device wifi rescan 2>/dev/null || true
    sleep 2
    
    # 6. Wait for connectivity (up to 30 seconds)
    echo "Waiting for WiFi connection..."
    CONNECTED=0
    for i in $(seq 1 30); do
        STATE_CHECK=$(nmcli -t -f STATE general 2>/dev/null || echo "unknown")
        if echo "$STATE_CHECK" | grep -qi "connected"; then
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
        echo "✓ Internet restored successfully."
    else
        echo "⚠️ WARNING: Could not establish WiFi connection."
    fi
else
    echo "Invalid state: $STATE. Use 'hotspot' or 'internet'."
    exit 1
fi
