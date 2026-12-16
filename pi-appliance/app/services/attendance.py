import uuid
import csv
import io
from app.database import get_db
from app.config import Config


def normalize_mac(mac):
    """Normalize a MAC address to uppercase colon-separated form."""
    if not mac:
        return None
    return mac.upper().strip().replace('-', ':')


def create_session(subject_id, sub_batch_id=None):
    """Create a new attendance session. Returns the session UUID."""
    session_id = str(uuid.uuid4())
    db = get_db()
    db.execute(
        "INSERT INTO sessions (id, subject_id, sub_batch_id) VALUES (?, ?, ?)",
        (session_id, subject_id, sub_batch_id)
    )
    db.commit()
    db.close()
    return session_id


def end_session(session_id):
    """Mark a session as ended."""
    db = get_db()
    db.execute(
        "UPDATE sessions SET is_active = 0, ended_at = CURRENT_TIMESTAMP WHERE id = ?",
        (session_id,)
    )
    db.commit()
    db.close()


def cleanup_abandoned_sessions():
    """Find any sessions marked as active and force them to end (e.g. after a power cut)."""
    db = get_db()
    db.execute(
        "UPDATE sessions SET is_active = 0, ended_at = CURRENT_TIMESTAMP WHERE is_active = 1"
    )
    db.commit()
    db.close()


def delete_session_data(session_id):
    """Permanently delete a session and all its attendance records.
    Used when a teacher rejects/cancels an attendance attempt."""
    db = get_db()
    db.execute("DELETE FROM attendance WHERE session_id = ?", (session_id,))
    db.execute("DELETE FROM sessions WHERE id = ?", (session_id,))
    db.commit()
    db.close()


def get_active_session():
    """Get the currently active session, if any."""
    db = get_db()
    session = db.execute(
        """SELECT s.*, sub.name as subject_name, c.name as class_name, sb.name as sub_batch_name 
           FROM sessions s 
           LEFT JOIN subjects sub ON s.subject_id = sub.id 
           LEFT JOIN classes c ON sub.class_id = c.id 
           LEFT JOIN sub_batches sb ON s.sub_batch_id = sb.id 
           WHERE s.is_active = 1 
           ORDER BY s.started_at DESC LIMIT 1"""
    ).fetchone()
    db.close()
    return session


def mark_attendance(session_id, usn, mac_address, ip_address):
    """Record attendance with anti-proxy checks.

    Security model (when ENFORCE_MAC_CHECK is True):
    - Existing USN->MAC bindings in device_registry are strictly enforced
    - Unbound USNs auto-register their submitting device MAC on first submission
      unless that MAC is already bound to another student
    - One device can only submit for one USN per session

    When ENFORCE_MAC_CHECK is False:
    - Only USN existence, session activity, and class enrollment are checked
    - Any device can submit for any registered USN

    Returns (success, message).
    """
    usn = usn.upper().strip()
    mac_address = normalize_mac(mac_address)
    db = get_db()
    
    try:
        # 1. Check if USN exists in students table
        student = db.execute("SELECT usn, class_id, sub_batch_id FROM students WHERE usn = ?", (usn,)).fetchone()
        if not student:
            return False, "Unknown USN. You are not registered in this class."

        # 2. Check if session is active and USN belongs to the class or any linked class in subject_classes
        session = db.execute(
            """SELECT s.is_active, s.sub_batch_id, sub.class_id, sub.id as subject_id, sb.name as sub_batch_name 
               FROM sessions s
               JOIN subjects sub ON s.subject_id = sub.id
               LEFT JOIN sub_batches sb ON s.sub_batch_id = sb.id
               WHERE s.id = ?""", (session_id,)
        ).fetchone()
        
        if not session or not session['is_active']:
            return False, "This attendance session has ended."

        is_class_enrolled = (student['class_id'] == session['class_id'])
        if not is_class_enrolled:
            linked = db.execute(
                "SELECT 1 FROM subject_classes WHERE subject_id = ? AND class_id = ?",
                (session['subject_id'], student['class_id'])
            ).fetchone()
            if linked:
                is_class_enrolled = True

        if not is_class_enrolled:
            return False, "You are not enrolled in this class."

        if session['sub_batch_id'] and student['sub_batch_id'] != session['sub_batch_id']:
            batch_name = session['sub_batch_name'] or "this lab batch"
            return False, f"You are not assigned to {batch_name}."

        # 3-5. MAC address checks (only when enabled)
        if Config.ENFORCE_MAC_CHECK:
            if not mac_address:
                return False, "Could not verify device MAC address. Please reconnect to the Wi-Fi."

            mac_clean = mac_address

            # 3. Check if USN has a registered device
            registered = db.execute("SELECT mac_address FROM device_registry WHERE usn = ?", (usn,)).fetchone()
            
            if not registered:
                # Check if this MAC is already registered to SOMEONE ELSE
                mac_owner = db.execute(
                    "SELECT usn FROM device_registry WHERE UPPER(REPLACE(mac_address, '-', ':')) = ?",
                    (mac_clean,)
                ).fetchone()
                if mac_owner:
                    return False, f"Anti-Proxy: This device is already registered to another student ({mac_owner['usn']})."

                # Auto-register this device for the USN
                db.execute(
                    "INSERT INTO device_registry (usn, mac_address, synced) VALUES (?, ?, 0)",
                    (usn, mac_clean)
                )
                db.commit()
            else:
                # 4. Check if the connecting MAC matches the registered MAC
                if normalize_mac(registered['mac_address']) != mac_clean:
                    return False, "Anti-Proxy: This device does not match the one registered to your USN."

            # 5. Per-session MAC check — prevent 1 device submitting for 2 USNs
            session_mac = db.execute(
                "SELECT usn FROM attendance WHERE session_id = ? AND UPPER(REPLACE(mac_address, '-', ':')) = ?",
                (session_id, mac_clean)
            ).fetchone()
            if session_mac and session_mac['usn'] != usn:
                return False, "Anti-Proxy: This device already submitted attendance for a different USN."

            mac_address = mac_clean

        # 6. All checks passed — record attendance
        attendance_id = str(uuid.uuid4())
        db.execute(
            """INSERT INTO attendance (id, session_id, usn, mac_address, ip_address)
               VALUES (?, ?, ?, ?, ?)""",
            (attendance_id, session_id, usn, mac_address, ip_address)
        )
        db.commit()
        return True, "Attendance marked successfully."
        
    except Exception as e:
        if "UNIQUE constraint" in str(e):
            return False, "Attendance already marked for this session."
        return False, str(e)
    finally:
        db.close()


def has_marked_attendance(session_id, mac_address, ip_address=None, min_age_seconds=None):
    """Check if a device has already marked attendance.

    Uses verified MAC identity whenever available so recycled DHCP IPs never trigger
    false confirmation for a different student.
    """
    db = get_db()
    mac_clean = normalize_mac(mac_address)
    age_clause = ""
    params = [session_id]

    if mac_clean:
        where_device = "UPPER(REPLACE(mac_address, '-', ':')) = ?"
        params.append(mac_clean)
    elif ip_address:
        where_device = "ip_address = ?"
        params.append(ip_address)
    else:
        db.close()
        return False

    if min_age_seconds is not None:
        age_clause = " AND submitted_at <= datetime('now', ?)"
        params.append(f"-{int(min_age_seconds)} seconds")

    record = db.execute(
        f"SELECT id FROM attendance WHERE session_id = ? AND {where_device}{age_clause}",
        tuple(params)
    ).fetchone()
    db.close()
    return record is not None


def get_registered_student_by_mac(mac_address):
    """Lookup student information registered to a given MAC address.
    
    Returns a dict {usn, name, class_id, sub_batch_id} or None.
    """
    mac_clean = normalize_mac(mac_address)
    if not mac_clean:
        return None
    db = get_db()
    student = db.execute(
        """SELECT s.usn, s.name, s.class_id, s.sub_batch_id 
           FROM device_registry dr 
           JOIN students s ON dr.usn = s.usn 
           WHERE UPPER(REPLACE(dr.mac_address, '-', ':')) = ?""",
        (mac_clean,)
    ).fetchone()
    db.close()
    return dict(student) if student else None


def get_session_attendance(session_id):
    """Get all attendance records for a session."""
    db = get_db()
    records = db.execute(
        """SELECT usn, mac_address, ip_address, submitted_at
           FROM attendance WHERE session_id = ? ORDER BY submitted_at DESC""",
        (session_id,)
    ).fetchall()
    db.close()
    return records


def get_session_count(session_id):
    """Get the number of students who marked attendance in a session."""
    db = get_db()
    count = db.execute(
        "SELECT COUNT(*) FROM attendance WHERE session_id = ?",
        (session_id,)
    ).fetchone()[0]
    db.close()
    return count


def get_all_sessions():
    """Get all sessions with their student counts."""
    db = get_db()
    sessions = db.execute(
        """SELECT s.*, sub.name as subject_name, c.name as class_name, sb.name as sub_batch_name, COUNT(a.id) as student_count
           FROM sessions s 
           LEFT JOIN subjects sub ON s.subject_id = sub.id
           LEFT JOIN classes c ON sub.class_id = c.id
           LEFT JOIN sub_batches sb ON s.sub_batch_id = sb.id
           LEFT JOIN attendance a ON s.id = a.session_id
           GROUP BY s.id ORDER BY s.started_at DESC"""
    ).fetchall()
    db.close()
    return sessions


def export_csv(session_id):
    """Generate CSV content for a session. Returns (csv_string, session_row)."""
    db = get_db()
    session = db.execute(
        """SELECT s.*, sub.name as subject_name, c.name as class_name, sb.name as sub_batch_name
           FROM sessions s 
           LEFT JOIN subjects sub ON s.subject_id = sub.id
           LEFT JOIN classes c ON sub.class_id = c.id
           LEFT JOIN sub_batches sb ON s.sub_batch_id = sb.id
           WHERE s.id = ?""",
        (session_id,)
    ).fetchone()
    if not session:
        db.close()
        return "", None

    records = db.execute(
        """SELECT usn, mac_address, ip_address, submitted_at
           FROM attendance WHERE session_id = ? ORDER BY usn""",
        (session_id,)
    ).fetchall()
    db.close()

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(['Subject', session['subject_name'] or 'N/A'])
    writer.writerow(['Class', session['class_name'] or 'N/A'])
    if 'sub_batch_name' in session.keys() and session['sub_batch_name']:
        writer.writerow(['Lab Batch', session['sub_batch_name']])
    writer.writerow(['Date', session['started_at']])
    writer.writerow([])
    writer.writerow(['#', 'USN', 'MAC Address', 'IP Address', 'Time'])
    for i, record in enumerate(records, 1):
        writer.writerow([
            i, record['usn'], record['mac_address'],
            record['ip_address'], record['submitted_at']
        ])

    return output.getvalue(), session
