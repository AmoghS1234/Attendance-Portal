#!/usr/bin/env python3
"""
Attendance Appliance — Master Daemon

State Machine:
  BOOT → CONNECTING_WIFI → SYNCING → IDLE → RFID_SCANNED → ATTENDANCE_ACTIVE → REVIEW → POST_SYNC → IDLE

Hardware Abstraction:
  - Display: prints to stdout (swap for I2C OLED/LCD later)
  - RFID: reads from stdin (swap for RC522/USB reader later)
  - Buttons: reads from stdin (swap for GPIO later)
"""

import time
import sys
import subprocess
import os

# Ensure project root is on the path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.database import init_db, get_db
from app.services.sync import pull_initial_metadata, pull_class_metadata, push_attendance, check_connection
from app.services.attendance import (
    create_session, end_session, delete_session_data, get_session_count
)
from app.config import Config
from app.hardware import (
    setup_hardware, cleanup_hardware, display, display_update,
    wait_for_rfid, wait_for_rfid_or_button, wait_for_button, check_button_pressed
)


# ══════════════════════════════════════════════════════════════════════════════
# NETWORK HELPERS
# ══════════════════════════════════════════════════════════════════════════════

def run_cmd(cmd):
    """Run a shell command silently."""
    subprocess.run(cmd, shell=True, check=False,
                   stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)


def toggle_network(state, ssid=None):
    """Toggle between 'internet' and 'hotspot' modes."""
    script = os.path.join(os.path.dirname(__file__), 'scripts', 'toggle_network.sh')
    if ssid:
        import shlex
        safe_ssid = shlex.quote(ssid)
        run_cmd(f"sudo {script} {state} {Config.WIFI_INTERFACE} {safe_ssid}")
    else:
        run_cmd(f"sudo {script} {state} {Config.WIFI_INTERFACE}")


def is_wifi_connected():
    """Check if we have an active WiFi connection with working DNS."""
    for _ in range(20):
        result = subprocess.run(
            ["ping", "-c", "1", "-W", "3", "google.com"],
            capture_output=True
        )
        if result.returncode == 0:
            return True
        time.sleep(1)
    return False


# ══════════════════════════════════════════════════════════════════════════════
# RFID LOOKUP
# ══════════════════════════════════════════════════════════════════════════════

def lookup_rfid(tag_id):
    """Look up an RFID tag in the local database.
    Returns dict {tag_id, subject_id, label, subject_name, subject_code, class_name} or None."""
    db = get_db()
    result = db.execute(
        """SELECT r.tag_id, r.subject_id, r.label, sub.name as subject_name, sub.code as subject_code, c.name as class_name, c.id as class_id
           FROM rfid_tags r
           JOIN subjects sub ON r.subject_id = sub.id
           JOIN classes c ON sub.class_id = c.id
           WHERE r.tag_id = ?""",
        (tag_id,)
    ).fetchone()
    db.close()
    return dict(result) if result else None


# ══════════════════════════════════════════════════════════════════════════════
# FLASK SERVER MANAGEMENT (for captive portal during attendance)
# ══════════════════════════════════════════════════════════════════════════════

_flask_process = None

def start_flask():
    """Start the Flask captive portal server in a background process."""
    global _flask_process
    _flask_process = subprocess.Popen(
        [sys.executable, "-c",
         "from app import create_app; create_app().run(host='0.0.0.0', port=80, debug=False)"],
        cwd=os.path.dirname(os.path.abspath(__file__)),
        stdout=subprocess.DEVNULL,
        stderr=subprocess.DEVNULL
    )
    time.sleep(2)  # Give Flask time to bind


def stop_flask():
    """Stop the Flask captive portal server."""
    global _flask_process
    if _flask_process:
        _flask_process.terminate()
        _flask_process.wait(timeout=5)
        _flask_process = None


# ══════════════════════════════════════════════════════════════════════════════
# STATE MACHINE
# ══════════════════════════════════════════════════════════════════════════════

def state_boot():
    """Initialize the database and prepare the system."""
    display("ATTENDANCE", "Booting up...")
    init_db()
    
    # Close out any sessions that were interrupted by a power cut
    from app.services.attendance import cleanup_abandoned_sessions
    cleanup_abandoned_sessions()
    
    time.sleep(1)
    return "CONNECTING_WIFI"


def state_connecting_wifi():
    """Attempt to connect to the teacher's mobile hotspot."""
    display("Connecting WiFi", "Checking...")
    
    # First, check if we already have a working connection
    if is_wifi_connected():
        display("WiFi Connected!", "Already online")
        time.sleep(1)
        return "SYNCING"
    
    # Only reset the network if we're NOT already connected
    display("Connecting WiFi", "Resetting network")
    toggle_network("internet")
    time.sleep(2)  # Let NetworkManager settle
    
    if is_wifi_connected():
        display("WiFi Connected!", "Online")
        time.sleep(1)
        return "SYNCING"
    else:
        return "WIFI_FAILED"


def state_wifi_failed():
    """WiFi connection failed. Wait for retry."""
    display("WiFi NOT Connected!", "[A] Retry")
    wait_for_button("Press 'a' to retry", valid_keys=["a"])
    return "CONNECTING_WIFI"


def state_syncing():
    """Push any pending data, then pull fresh metadata."""
    display("SYNCING", "Connecting...")
    
    # Force time sync so attendance timestamps are correct
    subprocess.run(["timedatectl", "set-ntp", "true"], check=False)
    
    # 1. Push first (recover from crash/power-loss)
    display("Uploading data", "Please wait...")
    push_result = push_attendance()
    if push_result:
        display("Data uploaded!", "* Upload done")
    else:
        display("No pending data", "Continuing...")
    time.sleep(1)

    # 2. Pull fresh metadata
    display("Downloading data", "Syncing...")
    pull_result = pull_initial_metadata()
    
    if pull_result:
        display("Sync Complete!", "* Ready")
        time.sleep(2)
        return "IDLE"
    else:
        display("Sync Failed!", "No server")
        time.sleep(2)
        return "WIFI_FAILED"


def state_idle():
    """Wait for an RFID tag scan or resync button."""
    display("READY", "[A] Resync")
    result = wait_for_rfid_or_button()
    
    if result['type'] == 'button':
        if result['value'] == 'a':
            return "CONNECTING_WIFI"
        return "IDLE"
        
    tag_id = result['value']
    
    if not tag_id:
        return "IDLE"
    
    tag_info = lookup_rfid(tag_id)
    if not tag_info:
        display("Unknown RFID Tag!", f"Tag: {tag_id[:16]}...")
        time.sleep(3)
        return "IDLE"
    
    # Store in global state for next states to use
    global _current_tag
    _current_tag = tag_info
    return "RFID_SCANNED"


# Global state shared between states
_current_tag = None
_current_session_id = None


def state_rfid_scanned():
    """RFID tag recognized. Show subject code/class and wait for start."""
    global _current_tag
    tag = _current_tag
    
    display(f"{tag['subject_code']} {tag['class_name']}", "[A] OK  [B] X")
    print(f"  [A] Start Attendance  |  [B] Cancel")
    
    key = wait_for_button("Press 'a' to start, 'b' to cancel", valid_keys=["a", "b"])
    
    if key == "b":
        _current_tag = None
        return "IDLE"
    
    return "ATTENDANCE_ACTIVE"


def state_attendance_active():
    """Sync class details, then 2-minute attendance window. Hotspot ON, Flask running."""
    global _current_tag, _current_session_id
    tag = _current_tag
    
    # Deferred class sync
    display("Syncing Class...", f"Class: {tag['class_name']}")
    success = pull_class_metadata(tag['class_id'])
    
    if not success:
        display("Sync Failed!", "[A] Retry [B] X")
        key = wait_for_button("Press 'a' to retry, 'b' to cancel", valid_keys=["a", "b"])
        if key == "a":
            return "ATTENDANCE_ACTIVE"
        else:
            _current_tag = None
            return "IDLE"
    
    # Create session in local DB
    session_id = create_session(subject_id=tag['subject_id'])
    _current_session_id = session_id
    
    # Switch to hotspot mode
    display("Starting Hotspot...", "Switching network...")
    # Generate dynamic SSID
    safe_class_name = "".join(c for c in tag['class_name'] if c.isalnum() or c in [' ', '-', '_'])
    dynamic_ssid = f"Attendance {safe_class_name}"
    toggle_network("hotspot", ssid=dynamic_ssid)
    time.sleep(1)
    
    # Start Flask captive portal
    start_flask()
    
    display("ACTIVE [A]Cancel", "Students connect")
    print(f"  Press 'a' during countdown to CANCEL")
    print(f"{'═'*50}")
    
    duration = Config.ATTENDANCE_DURATION
    cancelled = False
    
    for remaining in range(duration, 0, -1):
        count = get_session_count(session_id)
        mins, secs = divmod(remaining, 60)
        display_update(f"{mins}:{secs:02d} Std:{count}")
        
        # Non-blocking check if cancel button pressed
        key = check_button_pressed(timeout=1.0)
        if key == "a":
            cancelled = True
            break
    
    print()  # Clear the inline display
    
    # Give Flask a 10s grace period to process any final pending submissions
    if not cancelled:
        display_update("Finishing...")
        time.sleep(10)
    
    # Stop Flask & hotspot
    stop_flask()
    toggle_network("internet")
    
    if cancelled:
        # Cancel: delete everything as if this never happened
        display("CANCELLED", "Deleting attempt...")
        delete_session_data(session_id)
        _current_session_id = None
        _current_tag = None
        time.sleep(2)
        return "IDLE"
    
    # Time's up — end session normally
    end_session(session_id)
    return "REVIEW"


def state_review():
    """Show results. Teacher accepts or rejects."""
    global _current_session_id, _current_tag
    
    count = get_session_count(_current_session_id)
    tag = _current_tag
    
    display(f"Done! Std: {count}", "[A] Save [B] Del")
    print(f"  [A] Accept & Save  |  [B] Reject & Delete")
    
    key = wait_for_button("Press 'a' to accept, 'b' to reject", valid_keys=["a", "b"])
    
    if key == "b":
        # Reject: nuke everything
        display("REJECTED", "Deleting attempt...")
        delete_session_data(_current_session_id)
        _current_session_id = None
        _current_tag = None
        time.sleep(2)
        return "IDLE"
    
    # Accept
    return "POST_SYNC"


def state_post_sync():
    """Upload accepted attendance to the cloud."""
    global _current_session_id, _current_tag
    
    display("Connecting WiFi", "Uploading...")
    
    # Try to connect and push
    max_retries = 10
    for attempt in range(max_retries):
        if is_wifi_connected():
            success = push_attendance()
            if success:
                display("SYNCED!", "* Uploaded")
                time.sleep(3)
                _current_session_id = None
                _current_tag = None
                return "IDLE"
        
        display_update(f"Retrying upload... ({attempt + 1}/{max_retries})")
        time.sleep(3)
    
    # After max retries, save locally and move on
    display("Upload pending", "Will sync next boot")
    time.sleep(3)
    _current_session_id = None
    _current_tag = None
    return "IDLE"


# ══════════════════════════════════════════════════════════════════════════════
# MAIN LOOP
# ══════════════════════════════════════════════════════════════════════════════

STATE_HANDLERS = {
    "BOOT": state_boot,
    "CONNECTING_WIFI": state_connecting_wifi,
    "WIFI_FAILED": state_wifi_failed,
    "SYNCING": state_syncing,
    "IDLE": state_idle,
    "RFID_SCANNED": state_rfid_scanned,
    "ATTENDANCE_ACTIVE": state_attendance_active,
    "REVIEW": state_review,
    "POST_SYNC": state_post_sync,
}


def main():
    setup_hardware()
    state = "BOOT"
    
    print("\n" + "═" * 50)
    print("  ATTENDANCE APPLIANCE v2.0")
    print("═" * 50)
    
    while True:
        handler = STATE_HANDLERS.get(state)
        if not handler:
            print(f"[ERROR] Unknown state: {state}")
            state = "IDLE"
            continue
        
        try:
            next_state = handler()
            print(f"  [{state}] → [{next_state}]")
            state = next_state
        except KeyboardInterrupt:
            print("\n\n[SHUTDOWN] Cleaning up...")
            stop_flask()
            if subprocess.run(["pgrep", "-x", "hostapd"], capture_output=True).returncode == 0:
                print("  Restoring internet connection...")
                toggle_network("internet")
            display("Shutting down...", "Goodbye!")
            cleanup_hardware()
            sys.exit(0)
        except Exception as e:
            print(f"\n[ERROR] Unexpected error in state {state}: {e}")
            import traceback
            traceback.print_exc()
            # Recover: go back to IDLE
            stop_flask()
            state = "IDLE"


if __name__ == "__main__":
    main()
