#!/usr/bin/env python3
import sys
import os
import subprocess
import time

# Auto-switch to virtual environment python if available
SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(SCRIPT_DIR)
VENV_PYTHON = os.path.join(PROJECT_DIR, "venv", "bin", "python3")

if os.path.exists(VENV_PYTHON) and sys.executable != VENV_PYTHON:
    os.execv(VENV_PYTHON, [VENV_PYTHON] + sys.argv)

sys.path.insert(0, PROJECT_DIR)

from app.hardware import setup_hardware, wait_for_rfid, cleanup_hardware


def check_active_service():
    """Check if attendance.service is competing for SPI bus."""
    try:
        res = subprocess.run(
            ["systemctl", "is-active", "attendance.service"],
            capture_output=True,
            text=True,
            check=False
        )
        if res.stdout.strip() == "active":
            print("┌──────────────────────────────────────────────────────────────┐")
            print("│ ⚠️  NOTICE: 'attendance.service' is running in the background! │")
            print("│ It holds the SPI bus and may intercept card scans.          │")
            print("│ If scans do not appear, temporarily stop the daemon:         │")
            print("│   sudo systemctl stop attendance.service                     │")
            print("└──────────────────────────────────────────────────────────────┘\n")
    except Exception:
        pass


def main():
    check_active_service()
    setup_hardware()
    
    print("═" * 60)
    print("           RFID TAG READER & DIAGNOSTIC TOOL")
    print("═" * 60)
    print(">>> Hold an RFID card / tag / phone NFC against the RC522 reader.")
    print(">>> Press Ctrl+C at any time to exit.\n")

    last_tag = None
    last_time = 0

    try:
        while True:
            uid = wait_for_rfid(timeout=0.5)
            now = time.time()
            if uid:
                # Debounce same card scan within 1.5s
                if uid == last_tag and (now - last_time) < 1.5:
                    time.sleep(0.05)
                    continue
                last_tag = uid
                last_time = now
                print(f"  ✅ [SCAN DETECTED] Tag UID: {uid}")
                print(f"     ➔ Copy & Paste into Web Portal: {uid}\n")
            time.sleep(0.05)
    except KeyboardInterrupt:
        print("\n\nExiting RFID reader.")
    finally:
        cleanup_hardware()


if __name__ == "__main__":
    main()
