#!/bin/bash
# Attendance Appliance — Quick Start Script
# Usage: sudo ./scripts/start.sh

set -e

SCRIPT_DIR="$(cd "$(dirname "$0")" && pwd)"
PROJECT_DIR="$(dirname "$SCRIPT_DIR")"

if [ "$EUID" -ne 0 ]; then
    echo "❌ ERROR: Please run as root (e.g. sudo $0)"
    exit 1
fi

cd "$PROJECT_DIR"

if [ -f "$PROJECT_DIR/venv/bin/python3" ]; then
    PYTHON_BIN="$PROJECT_DIR/venv/bin/python3"
else
    PYTHON_BIN="python3"
fi

echo "══════════════════════════════════════════════════════════"
echo "  Starting Attendance Appliance..."
echo "══════════════════════════════════════════════════════════"
exec "$PYTHON_BIN" "$PROJECT_DIR/appliance.py"
