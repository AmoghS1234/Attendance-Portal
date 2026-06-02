import os
from dotenv import load_dotenv
from supabase import create_client, Client
from app.database import get_db

load_dotenv()

url: str = os.environ.get("SUPABASE_URL")
key: str = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")

if not url or not key:
    supabase: Client = None
else:
    supabase: Client = create_client(url, key)


def check_connection():
    """Quick connectivity check — try to hit Supabase."""
    if not supabase:
        return False
    try:
        supabase.table("classes").select("id").limit(1).execute()
        return True
    except Exception:
        return False


def pull_initial_metadata():
    """Download only the metadata needed to resolve RFID scans.
    
    Security: We deliberately do NOT pull the users table (contains offline PINs,
    admin credentials). If the Pi is stolen, the attacker gets nothing sensitive.
    """
    if not supabase:
        print("[SYNC] Supabase credentials not found. Skipping.")
        return False
        
    print("[SYNC] Pulling initial metadata from Supabase...")
    db = get_db()
    
    try:
        # 1. Pull Classes (names for display)
        classes = supabase.table("classes").select("id, name").execute()
        for c in classes.data:
            db.execute(
                "INSERT OR REPLACE INTO classes (id, name) VALUES (?, ?)",
                (c['id'], c['name'])
            )

        # 1.5 Pull Subjects (with code)
        subjects = supabase.table("subjects").select("id, name, code, class_id, teacher_id").execute()
        for sub in subjects.data:
            db.execute(
                "INSERT OR REPLACE INTO subjects (id, name, code, class_id, teacher_id) VALUES (?, ?, ?, ?, ?)",
                (sub['id'], sub['name'], sub['code'], sub['class_id'], sub['teacher_id'])
            )

        # 2. Pull RFID Tags (tag→subject mapping)
        tags = supabase.table("rfid_tags").select("tag_id, subject_id, label").execute()
        for t in tags.data:
            db.execute(
                "INSERT OR REPLACE INTO rfid_tags (tag_id, subject_id, label) VALUES (?, ?, ?)",
                (t['tag_id'], t['subject_id'], t['label'])
            )

        db.commit()
        print("[SYNC] Initial metadata pulled successfully.")
        return True
    except Exception as e:
        import traceback
        traceback.print_exc()
        print(f"[SYNC] Error pulling initial metadata: {e}")
        return False
    finally:
        db.close()


def pull_class_metadata(class_id):
    """Download students and devices specifically for the class we are about to host.
    This keeps the initial sync fast and ensures data is completely up to date.
    """
    if not supabase:
        return False
        
    print(f"[SYNC] Pulling class details for {class_id}...")
    db = get_db()
    
    try:
        # 1. Pull Students for this class
        students = supabase.table("students").select("usn, name, class_id").eq("class_id", class_id).execute()
        
        for s in students.data:
            db.execute(
                "INSERT OR REPLACE INTO students (usn, name, class_id) VALUES (?, ?, ?)",
                (s['usn'], s['name'], s['class_id'])
            )

        # 2. Pull Device Registry only for students in this class
        usns = [s['usn'] for s in students.data]
        if usns:
            # Clear local synced devices to catch remote unlinks
            placeholders = ','.join(['?'] * len(usns))
            db.execute(f"DELETE FROM device_registry WHERE synced = 1 AND usn IN ({placeholders})", usns)
            
            # Note: We do this safely in batches or just pull devices for those USNs.
            # A simple way via PostgREST is an in() filter.
            devices = supabase.table("device_registry").select("usn, mac_address, registered_at").in_("usn", usns).execute()
            for d in devices.data:
                db.execute(
                    "INSERT OR REPLACE INTO device_registry (usn, mac_address, registered_at, synced) VALUES (?, ?, ?, 1)",
                    (d['usn'], d['mac_address'], d['registered_at'])
                )

        db.commit()
        print("[SYNC] Class metadata pulled successfully.")
        return True
    except Exception as e:
        print(f"[SYNC] Error pulling class metadata: {e}")
        return False
    finally:
        db.close()


def push_attendance():
    """Upload new Sessions, Attendance records, and newly registered MAC addresses to Supabase."""
    if not supabase:
        print("[SYNC] Supabase credentials not found. Skipping.")
        return False
        
    print("[SYNC] Pushing attendance to Supabase...")
    db = get_db()
    
    try:
        # 1. Push New Device Registrations (if any were created offline)
        new_devices = db.execute("SELECT * FROM device_registry WHERE synced = 0").fetchall()
        for d in new_devices:
            try:
                supabase.table("device_registry").upsert({
                    "usn": d['usn'],
                    "mac_address": d['mac_address'],
                    "registered_at": d['registered_at']
                }).execute()
                db.execute("UPDATE device_registry SET synced = 1 WHERE usn = ?", (d['usn'],))
            except Exception as e:
                print(f"[SYNC] Error pushing device {d['usn']}: {e}")
                if "foreign key constraint" in str(e).lower():
                    db.execute("UPDATE device_registry SET synced = 1 WHERE usn = ?", (d['usn'],))
        
        # 2. Push Sessions
        new_sessions = db.execute("SELECT * FROM sessions WHERE synced = 0").fetchall()
        for s in new_sessions:
            if not s['subject_id']:
                continue
            try:
                supabase.table("sessions").upsert({
                    "id": s['id'],
                    "subject_id": s['subject_id'],
                    "started_at": s['started_at'],
                    "ended_at": s['ended_at'],
                    "is_active": bool(s['is_active'])
                }).execute()
                if not s['is_active']:
                    db.execute("UPDATE sessions SET synced = 1 WHERE id = ?", (s['id'],))
            except Exception as e:
                print(f"[SYNC] Error pushing session {s['id']}: {e}")
                if "foreign key constraint" in str(e).lower():
                    db.execute("UPDATE sessions SET synced = 1 WHERE id = ?", (s['id'],))

        # 3. Push Attendance
        new_attendance = db.execute("SELECT * FROM attendance WHERE synced = 0").fetchall()
        for a in new_attendance:
            sess = db.execute("SELECT subject_id FROM sessions WHERE id = ?", (a['session_id'],)).fetchone()
            if not sess or not sess['subject_id']:
                continue
                
            try:
                supabase.table("attendance").upsert({
                    "id": a['id'],
                    "session_id": a['session_id'],
                    "usn": a['usn'],
                    "mac_address": a['mac_address'],
                    "ip_address": a['ip_address'],
                    "submitted_at": a['submitted_at']
                }).execute()
                db.execute("UPDATE attendance SET synced = 1 WHERE id = ?", (a['id'],))
            except Exception as e:
                print(f"[SYNC] Error pushing attendance {a['id']}: {e}")
                if "foreign key constraint" in str(e).lower():
                    db.execute("UPDATE attendance SET synced = 1 WHERE id = ?", (a['id'],))

        db.commit()
        print("[SYNC] Attendance pushed successfully.")
        return True
    except Exception as e:
        import traceback
        traceback.print_exc()
        print(f"[SYNC] Error pushing attendance: {e}")
        return False
    finally:
        db.close()


if __name__ == "__main__":
    success_pull = pull_metadata()
    if success_pull:
        push_attendance()
