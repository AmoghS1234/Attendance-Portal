#!/bin/bash
# ── Service Installation Script ──────────────────────────────────────────
# Installs the Attendance Appliance as a systemd service to run on boot.
# Run this from the /opt/attendance-appliance directory.

set -e

if [ "$EUID" -ne 0 ]; then
    echo "ERROR: This script must be run as root (sudo)"
    exit 1
fi

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"
SERVICE_NAME="attendance-appliance.service"
SERVICE_SRC="$SCRIPT_DIR/$SERVICE_NAME"
SERVICE_DEST="/etc/systemd/system/$SERVICE_NAME"

echo "Installing $SERVICE_NAME..."

# Verify the project is in the correct location
if [ "$PROJECT_DIR" != "/opt/attendance-appliance" ]; then
    echo "WARNING: The project is not in /opt/attendance-appliance."
    echo "The service file expects this directory. Please move the project to /opt/attendance-appliance before installing."
    exit 1
fi

# Copy the service file
cp "$SERVICE_SRC" "$SERVICE_DEST"
chmod 644 "$SERVICE_DEST"

# Reload systemd and enable
systemctl daemon-reload
systemctl enable "$SERVICE_NAME"

echo "Service installed and enabled to start on boot."
echo "You can start it now with: sudo systemctl start $SERVICE_NAME"
echo "View logs with: sudo journalctl -u $SERVICE_NAME -f"
