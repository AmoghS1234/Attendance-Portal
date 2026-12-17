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
import shutil
import socket

# Ensure project root is on the path
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))

from app.database import init_db, get_db
from app.services.sync import pull_initial_metadata, pull_class_metadata, push_attendance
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


def is_wifi_connected(timeout=2):
    """Check if we have an active internet connection via fast ICMP ping."""
    try:
        # Check Cloudflare DNS (1.1.1.1)
        res = subprocess.run(
            ["ping", "-c", "1", "-W", str(timeout), "1.1.1.1"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL
        )
        if res.returncode == 0:
            return True
        # Fallback check Google DNS (8.8.8.8)
        res = subprocess.run(
            ["ping", "-c", "1", "-W", str(timeout), "8.8.8.8"],
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL
        )
        return res.returncode == 0
    except Exception:
        return False


# ══════════════════════════════════════════════════════════════════════════════
# RFID LOOKUP
# ══════════════════════════════════════════════════════════════════════════════

def lookup_rfid(tag_id):
    """Look up an RFID tag in the local database.
    Returns dict {tag_id, subject_id, sub_batch_id, label, subject_name, subject_code, class_name, sub_batch_name} or None."""
    db = get_db()
    clean_id = str(tag_id).strip()
    result = db.execute(
        """SELECT r.tag_id, r.subject_id, r.sub_batch_id, r.label, sub.name as subject_name, sub.code as subject_code, c.name as class_name, c.id as class_id, sb.name as sub_batch_name
           FROM rfid_tags r
           JOIN subjects sub ON r.subject_id = sub.id
           LEFT JOIN classes c ON sub.class_id = c.id
           LEFT JOIN sub_batches sb ON r.sub_batch_id = sb.id
           WHERE TRIM(r.tag_id) = TRIM(?)""",
        (clean_id,)
    ).fetchone()
    if not result:
        db.close()
        return None

    res = dict(result)
    # Check if subject has combined classes
    joints = db.execute(
        """SELECT c.name FROM subject_classes sc
           LEFT JOIN classes c ON sc.class_id = c.id
           WHERE sc.subject_id = ?""",
        (res['subject_id'],)
    ).fetchall()
    if joints:
        extras = [j['name'] for j in joints if j['name'] and j['name'] != res.get('class_name')]
        if extras:
            base = res.get('class_name') or 'Class'
            res['class_name'] = f"{base} + {' + '.join(extras)}"
    db.close()
    return res


# ══════════════════════════════════════════════════════════════════════════════
# FLASK / GUNICORN SERVER MANAGEMENT (for captive portal during attendance)
# ══════════════════════════════════════════════════════════════════════════════

_flask_process = None
_flask_log_file = None

def start_flask():
    """Start the captive portal WSGI server in a background process.
    
    Uses Gunicorn with multi-threading to handle hundreds of concurrent captive
    portal probe requests during attendance bursts; falls back to Flask run() if
    Gunicorn is unavailable. Polls 127.0.0.1:80 until listening before returning.
    """
    global _flask_process, _flask_log_file
    stop_flask()

    project_dir = os.path.dirname(os.path.abspath(__file__))
    venv_gunicorn = os.path.join(project_dir, 'venv', 'bin', 'gunicorn')
    log_path = '/tmp/attendance-portal.log'
    
    gunicorn_bin = None
    if os.path.exists(venv_gunicorn):
        gunicorn_bin = venv_gunicorn
    elif shutil.which('gunicorn'):
        gunicorn_bin = shutil.which('gunicorn')

    if gunicorn_bin:
        # High-concurrency production server: 2 workers, 16 threads, 1024 connection queue
        cmd = [
            gunicorn_bin,
            "-w", "2",
            "-k", "gthread",
            "--threads", "16",
            "--backlog", "1024",
            "-b", "0.0.0.0:80",
            "--timeout", "15",
            "--access-logfile", log_path,
            "--error-logfile", log_path,
            "app:create_app()"
        ]
    else:
        cmd = [
            sys.executable, "-c",
            "from app import create_app; create_app().run(host='0.0.0.0', port=80, debug=False, threaded=True)"
        ]

    _flask_log_file = open(log_path, "a")
    _flask_process = subprocess.Popen(
        cmd,
        cwd=project_dir,
        stdout=_flask_log_file,
        stderr=_flask_log_file
    )

    # Actively wait until port 80 is accepting TCP connections (up to 8s)
    deadline = time.time() + 8.0
    while time.time() < deadline:
        if _flask_process.poll() is not None:
            print(f"[WARN] Portal server exited prematurely (check {log_path})")
            break
        try:
            with socket.create_connection(("127.0.0.1", 80), timeout=0.5):
                return
        except OSError:
            time.sleep(0.25)


def stop_flask():
    """Stop the captive portal WSGI server."""
    global _flask_process, _flask_log_file
    if _flask_process:
        try:
            _flask_process.terminate()
            _flask_process.wait(timeout=5)
        except Exception:
            try:
                _flask_process.kill()
                _flask_process.wait(timeout=2)
            except Exception:
                pass
        _flask_process = None
    if _flask_log_file:
        try:
            _flask_log_file.close()
        except Exception:
            pass
        _flask_log_file = None


def sweep_stale_stations(session_id):
    """Hygiene check: kick stations that have already marked attendance.
    
    Waits at least 5 seconds after submission so freshly marked students finish
    viewing their green tick confirmation before deauthentication.
    """
    try:
        from app.services.network import get_associated_stations, deauthenticate_client
        from app.services.attendance import has_marked_attendance

        stations = get_associated_stations()
        if not stations:
            return

        for mac in stations:
            if has_marked_attendance(session_id, mac, min_age_seconds=5):
                deauthenticate_client(mac)
    except Exception as e:
        print(f"[WARN] sweep_stale_stations error: {e}")


# ══════════════════════════════════════════════════════════════════════════════
# STATE MACHINE
# ══════════════════════════════════════════════════════════════════════════════

def state_boot():
    """Initialize the database and prepare the system."""
    display("ATTENDANCE", "Booting up...")
    init_db()
    if Config.TEACHER_PIN == '1234':
        print("[WARN] Default TEACHER_PIN ('1234') is active. Set TEACHER_PIN in .env for production.")
    
    # Close out any sessions that were interrupted by a power cut
    from app.services.attendance import cleanup_abandoned_sessions
    cleanup_abandoned_sessions()
    
    time.sleep(1)
    return "CONNECTING_WIFI"


def state_connecting_wifi():
    """Attempt to connect to the teacher's mobile hotspot."""
    display("Connecting WiFi", "Checking...")
    
    # First, quick check if we already have a working connection
    for _ in range(3):
        if is_wifi_connected(timeout=1):
            display("WiFi Connected!", "Already online")
            time.sleep(1)
            return "SYNCING"
        time.sleep(1)
    
    # Reset the network to client/internet mode if not connected
    display("Connecting WiFi", "Resetting network")
    toggle_network("internet")
    time.sleep(3)  # Let NetworkManager settle
    
    for _ in range(5):
        if is_wifi_connected(timeout=1):
            display("WiFi Connected!", "Online")
            time.sleep(1)
            return "SYNCING"
        time.sleep(1)
        
    display("WiFi Failed!", "Working Offline")
    time.sleep(2)
    return "IDLE"


def state_syncing():
    """Push any pending data, then pull fresh metadata."""
    display("SYNCING", "Connecting...")
    
    # Settle delay for DHCP and DNS resolution
    time.sleep(1.5)
    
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
    pull_result = pull_initial_metadata(retries=3, delay=2)
    
    if pull_result:
        display("Sync Complete!", "* Ready")
        time.sleep(2)
        return "IDLE"
    else:
        display("Sync Failed!", "Working Offline")
        time.sleep(2)
        return "IDLE"


_last_tag_scanned = None
_last_scan_time = 0

def state_idle():
    """Wait for an RFID tag scan or resync button."""
    global _last_tag_scanned, _last_scan_time
    display("READY", "[A] Resync")
    result = wait_for_rfid_or_button()
    
    if result['type'] == 'button':
        if result['value'] == 'a':
            return "CONNECTING_WIFI"
        return "IDLE"
        
    tag_id = result['value']
    now = time.time()
    
    if not tag_id:
        return "IDLE"
    
    clean_tag = str(tag_id).strip()
    
    # Debounce card holding: if same tag scanned within 2.0s, ignore repeated triggers
    if clean_tag == _last_tag_scanned and (now - _last_scan_time) < 2.0:
        time.sleep(0.1)
        return "IDLE"
        
    _last_tag_scanned = clean_tag
    _last_scan_time = now
    
    print(f"\n[RFID SCAN] Tag UID: {clean_tag}")
    tag_info = lookup_rfid(clean_tag)
    if not tag_info:
        print(f"⚠️  [RFID UNRECOGNIZED] Tag {clean_tag} is not registered in local database.")
        print(f"    Map it at: Field & Appliances -> RFID Cards -> Map Tag: {clean_tag}")
        display("Unknown Card!", f"ID:{clean_tag[:13]}")
        time.sleep(3)
        return "IDLE"
    
    # Store in global state for next states to use
    global _current_tag
    _current_tag = tag_info
    print(f"✅ [RFID MATCH] Course: {tag_info['subject_code']} - {tag_info.get('class_name') or 'Class'}")
    return "RFID_SCANNED"


# Global state shared between states
_current_tag = None
_current_session_id = None


def state_rfid_scanned():
    """RFID tag recognized. Show subject code/class and wait for start."""
    global _current_tag
    tag = _current_tag
    if not tag:
        return "IDLE"
    
    # Display subject code and batch/class name
    batch_info = tag['sub_batch_name'] if tag.get('sub_batch_name') else (tag.get('class_name') or 'Class')
    display(f"{tag['subject_code']} {batch_info}", "[A] OK  [B] X")
    print(f"  [A] Start Attendance  |  [B] Cancel")
    
    # Give a 250ms settle delay so card touch / RF transient doesn't misfire button edge detection
    time.sleep(0.25)
    key = wait_for_button("Press 'a' to start, 'b' to cancel", valid_keys=["a", "b"])
    
    if key == "b":
        print("  Session start cancelled.")
        display("Cancelled", "")
        time.sleep(1)
        _current_tag = None
        return "IDLE"
    
    return "ATTENDANCE_ACTIVE"


def state_attendance_active():
    """Sync class details, then 2-minute attendance window. Hotspot ON, Flask running."""
    global _current_tag, _current_session_id
    tag = _current_tag
    
    # Deferred class sync
    display("Syncing Class...", f"Class: {tag['class_name']}")
    success = pull_class_metadata(tag['class_id'], tag['subject_id'])
    
    if not success:
        # Check if we have cached students for this class/batch in local SQLite
        db = get_db()
        if tag.get('sub_batch_id'):
            local_students = db.execute(
                "SELECT COUNT(*) as count FROM students WHERE class_id = ? AND sub_batch_id = ?",
                (tag['class_id'], tag['sub_batch_id'])
            ).fetchone()['count']
        else:
            class_ids = [tag['class_id']]
            joints = db.execute("SELECT class_id FROM subject_classes WHERE subject_id = ?", (tag['subject_id'],)).fetchall()
            for j in joints:
                if j['class_id'] not in class_ids:
                    class_ids.append(j['class_id'])
            placeholders = ','.join(['?'] * len(class_ids))
            local_students = db.execute(
                f"SELECT COUNT(*) as count FROM students WHERE class_id IN ({placeholders})",
                class_ids
            ).fetchone()['count']
        db.close()
        
        if local_students > 0:
            print(f"[OFFLINE] Using cached roster for class {tag['class_name']} ({local_students} students)")
            display("Offline Mode", f"Cached ({local_students})")
            time.sleep(1.5)
        else:
            display("Sync Failed!", "[A] Retry [B] X")
            key = wait_for_button("Press 'a' to retry, 'b' to cancel", valid_keys=["a", "b"])
            if key == "a":
                return "ATTENDANCE_ACTIVE"
            else:
                _current_tag = None
                return "IDLE"
    
    # Create session in local DB (linked to optional sub_batch_id)
    session_id = create_session(subject_id=tag['subject_id'], sub_batch_id=tag.get('sub_batch_id'))
    _current_session_id = session_id
    
    # Start Flask/Gunicorn FIRST so port 80 is already listening when phones connect
    display("Starting Portal...", "Warming server...")
    start_flask()

    duration = Config.ATTENDANCE_DURATION
    cancelled = False

    try:
        # Switch to hotspot mode
        display("Starting Hotspot...", "Switching network...")
        if Config.USE_DYNAMIC_SSID:
            safe_class_name = "".join(c for c in tag['class_name'] if c.isalnum() or c in [' ', '-', '_'])
            hotspot_ssid = f"Attendance {safe_class_name}"[:32]
        else:
            hotspot_ssid = Config.SSID
        toggle_network("hotspot", ssid=hotspot_ssid)

        display("ACTIVE [A]Cancel", "Students connect")
        print(f"  Press 'a' during countdown to CANCEL")
        print(f"{'═'*50}")

        for remaining in range(duration, 0, -1):
            count = get_session_count(session_id)
            mins, secs = divmod(remaining, 60)
            display_update(f"{mins}:{secs:02d} Std:{count}")
            
            # Periodic station sweep: free AP slots held by clients who have already submitted
            if remaining % 2 == 0:
                sweep_stale_stations(session_id)
            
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
    finally:
        # Always stop Flask & restore hotspot cleanly even if an exception occurred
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
    
    # Try to connect and push with fast retries
    max_retries = 3
    for attempt in range(max_retries):
        if is_wifi_connected(timeout=1):
            success = push_attendance()
            if success:
                display("SYNCED!", "* Uploaded")
                time.sleep(2)
                _current_session_id = None
                _current_tag = None
                return "IDLE"
        
        display_update(f"Upload retry {attempt + 1}/{max_retries}")
        time.sleep(2)
    
    # After retries, keep locally and proceed
    display("Upload pending", "Will sync next boot")
    time.sleep(2)
    _current_session_id = None
    _current_tag = None
    return "IDLE"


# ══════════════════════════════════════════════════════════════════════════════
# MAIN LOOP
# ══════════════════════════════════════════════════════════════════════════════

STATE_HANDLERS = {
    "BOOT": state_boot,
    "CONNECTING_WIFI": state_connecting_wifi,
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
