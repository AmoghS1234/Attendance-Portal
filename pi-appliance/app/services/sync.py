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


def pull_metadata():
    """Download only what the Pi needs: rfid_tags, classes, students, device_registry.
    
    Security: We deliberately do NOT pull the users table (contains offline PINs,
    admin credentials). If the Pi is stolen, the attacker gets nothing sensitive.
    """
    if not supabase:
        print("[SYNC] Supabase credentials not found. Skipping.")
        return False
        
    print("[SYNC] Pulling metadata from Supabase...")
    db = get_db()
    
    try:
        # 1. Pull Classes (names for display)
        classes = supabase.table("classes").select("id, name").execute()
        for c in classes.data:
            db.execute(
                "INSERT OR REPLACE INTO classes (id, name) VALUES (?, ?)",
                (c['id'], c['name'])
            )

        # 1.5 Pull Subjects
        subjects = supabase.table("subjects").select("id, name, class_id, teacher_id").execute()
        for sub in subjects.data:
            db.execute(
                "INSERT OR REPLACE INTO subjects (id, name, class_id, teacher_id) VALUES (?, ?, ?, ?)",
                (sub['id'], sub['name'], sub['class_id'], sub['teacher_id'])
            )

        # 2. Pull Students (USN + name + class, for validation)
        students = supabase.table("students").select("usn, name, class_id").execute()
        for s in students.data:
            db.execute(
                "INSERT OR REPLACE INTO students (usn, name, class_id) VALUES (?, ?, ?)",
                (s['usn'], s['name'], s['class_id'])
            )

        # 3. Pull Device Registry (USN→MAC bindings, for anti-proxy)
        devices = supabase.table("device_registry").select("usn, mac_address, registered_at").execute()
        for d in devices.data:
            db.execute(
                "INSERT OR REPLACE INTO device_registry (usn, mac_address, registered_at, synced) VALUES (?, ?, ?, 1)",
                (d['usn'], d['mac_address'], d['registered_at'])
            )

        # 4. Pull RFID Tags (tag→subject mapping)
        tags = supabase.table("rfid_tags").select("tag_id, subject_id, label").execute()
        for t in tags.data:
            db.execute(
                "INSERT OR REPLACE INTO rfid_tags (tag_id, subject_id, label) VALUES (?, ?, ?)",
                (t['tag_id'], t['subject_id'], t['label'])
            )

        db.commit()
        print("[SYNC] Metadata pulled successfully.")
        return True
    except Exception as e:
        import traceback
        traceback.print_exc()
        print(f"[SYNC] Error pulling metadata: {e}")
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
            supabase.table("device_registry").upsert({
                "usn": d['usn'],
                "mac_address": d['mac_address'],
                "registered_at": d['registered_at']
            }).execute()
            db.execute("UPDATE device_registry SET synced = 1 WHERE usn = ?", (d['usn'],))
        
        # 2. Push Sessions
        new_sessions = db.execute("SELECT * FROM sessions WHERE synced = 0").fetchall()
        for s in new_sessions:
            if not s['subject_id']:
                continue
            supabase.table("sessions").upsert({
                "id": s['id'],
                "subject_id": s['subject_id'],
                "started_at": s['started_at'],
                "ended_at": s['ended_at'],
                "is_active": bool(s['is_active'])
            }).execute()
            if not s['is_active']:
                db.execute("UPDATE sessions SET synced = 1 WHERE id = ?", (s['id'],))

        # 3. Push Attendance
        new_attendance = db.execute("SELECT * FROM attendance WHERE synced = 0").fetchall()
        for a in new_attendance:
            sess = db.execute("SELECT subject_id FROM sessions WHERE id = ?", (a['session_id'],)).fetchone()
            if not sess or not sess['subject_id']:
                continue
                
            supabase.table("attendance").upsert({
                "id": a['id'],
                "session_id": a['session_id'],
                "usn": a['usn'],
                "mac_address": a['mac_address'],
                "ip_address": a['ip_address'],
                "submitted_at": a['submitted_at']
            }).execute()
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
