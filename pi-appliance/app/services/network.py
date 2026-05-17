def get_mac_address(ip_address):
    """Extract MAC address from the ARP table for a given IP.

    Reads /proc/net/arp which is available on Linux without
    any extra privileges beyond read access.
    """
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
    return None
