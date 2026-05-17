#!/bin/bash
# ── Diagnostic: Capture what the phone actually sends ───────────
# Run this ALONGSIDE start.sh to see DNS queries and HTTP requests
# Usage: sudo ./scripts/debug.sh wlan0

IFACE="${1:-wlan0}"

echo "═══════════════════════════════════════════"
echo "  Captive Portal Diagnostics"
echo "  Listening on: $IFACE"
echo "  Press Ctrl+C to stop"
echo "═══════════════════════════════════════════"
echo ""
echo "Connect your phone now. Watching for:"
echo "  - DNS queries (what domains the phone looks up)"
echo "  - HTTP requests on port 80 (what Flask receives)"
echo "  - HTTPS attempts on port 443"
echo ""

# Capture DNS queries, HTTP, and HTTPS traffic
tcpdump -i "$IFACE" -n -l '(port 53 or port 80 or port 443)' 2>/dev/null | while read line; do
    # Highlight key captive portal detection traffic
    if echo "$line" | grep -qi "generate_204\|connectivitycheck\|gstatic\|success.txt\|samsung\|captive.apple\|detectportal"; then
        echo -e "\033[1;32m[CAPTIVE PORTAL PROBE] $line\033[0m"
    elif echo "$line" | grep -qi "\.53:"; then
        echo -e "\033[1;33m[DNS] $line\033[0m"
    elif echo "$line" | grep -qi "\.443:"; then
        echo -e "\033[1;31m[HTTPS] $line\033[0m"
    elif echo "$line" | grep -qi "\.80:\|HTTP"; then
        echo -e "\033[1;36m[HTTP] $line\033[0m"
    else
        echo "$line"
    fi
done
