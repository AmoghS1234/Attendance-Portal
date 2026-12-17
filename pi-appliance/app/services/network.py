import os
import subprocess
from app.config import Config


def get_mac_address(ip_address):
    """Extract MAC address from the kernel ARP / neighbor table for a given IP.
    
    Tries /proc/net/arp first (fast in-memory read), and falls back to
    'ip neigh show' if not present in /proc/net/arp.
    """
    if not ip_address or ip_address in ('127.0.0.1', '::1'):
        return None

    # Method 1: /proc/net/arp
    try:
        with open('/proc/net/arp', 'r') as f:
            for line in f:
                fields = line.strip().split()
                if len(fields) >= 4 and fields[0] == ip_address:
                    mac = fields[3]
                    if mac != '00:00:00:00:00:00':
                        return mac.upper()
    except (FileNotFoundError, PermissionError):
        pass

    # Method 2: ip neigh show <ip>
    try:
        res = subprocess.run(
            ['ip', 'neigh', 'show', ip_address],
            capture_output=True,
            text=True,
            timeout=1
        )
        for line in res.stdout.splitlines():
            parts = line.strip().split()
            # Format: 192.168.4.25 dev wlan0 lladdr aa:bb:cc:dd:ee:ff REACHABLE
            if 'lladdr' in parts:
                idx = parts.index('lladdr')
                if idx + 1 < len(parts):
                    mac = parts[idx + 1].strip()
                    if mac != '00:00:00:00:00:00':
                        return mac.upper()
    except Exception:
        pass

    # Method 3: dnsmasq DHCP leases file (<expiry> <mac> <ip> <hostname> <client-id>)
    for lease_file in ('/tmp/attendance-dnsmasq.leases', '/var/lib/misc/dnsmasq.leases'):
        try:
            with open(lease_file, 'r') as f:
                for line in f:
                    fields = line.strip().split()
                    if len(fields) >= 3 and fields[2] == ip_address:
                        mac = fields[1].strip()
                        if mac and mac != '00:00:00:00:00:00':
                            return mac.upper()
        except (FileNotFoundError, PermissionError):
            pass

    return None


def deauthenticate_client(mac, iface=None):
    """Deauthenticate and disassociate a client station using hostapd_cli.
    
    Immediately frees the physical Wi-Fi association slot on the AP radio so
    the next student in line can connect.
    Safe to call: skips silently if the active interface is Ethernet (e.g. eth0).
    """
    if not mac:
        return False

    target_iface = iface or Config.WIFI_INTERFACE
    # If running on an external AP bridged over Ethernet, hostapd is not running
    if target_iface.startswith('eth') or target_iface.startswith('en'):
        return False

    clean_mac = mac.strip().lower()
    try:
        base_cmd = ['hostapd_cli', '-p', '/var/run/hostapd', '-i', target_iface]
        if os.geteuid() != 0:
            base_cmd = ['sudo'] + base_cmd

        subprocess.run(base_cmd + ['deauthenticate', clean_mac],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False)
        subprocess.run(base_cmd + ['disassociate', clean_mac],
                       stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL, check=False)
        return True
    except Exception as e:
        print(f"[WARN] Failed to deauthenticate station {clean_mac}: {e}")
        return False


def get_associated_stations(iface=None):
    """Return a list of MAC addresses currently associated with the hostapd AP.
    
    Returns an empty list if hostapd is not active or if using an Ethernet interface.
    """
    target_iface = iface or Config.WIFI_INTERFACE
    if target_iface.startswith('eth') or target_iface.startswith('en'):
        return []

    try:
        base_cmd = ['hostapd_cli', '-p', '/var/run/hostapd', '-i', target_iface, 'list_sta']
        if os.geteuid() != 0:
            base_cmd = ['sudo'] + base_cmd

        res = subprocess.run(base_cmd, capture_output=True, text=True, timeout=2)
        if res.returncode == 0:
            stations = [line.strip().upper() for line in res.stdout.splitlines() if line.strip()]
            return stations
    except Exception:
        pass
    return []
