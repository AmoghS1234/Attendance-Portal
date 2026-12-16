import os
import time
import traceback
from dotenv import load_dotenv
from supabase import create_client, Client
from app.database import get_db

BASE_DIR = os.path.abspath(os.path.dirname(os.path.dirname(os.path.dirname(__file__))))
load_dotenv(os.path.join(BASE_DIR, '.env'))
# Fallback to local working directory .env if present
load_dotenv()

url: str = os.environ.get("SUPABASE_URL")
key: str = os.environ.get("SUPABASE_SERVICE_ROLE_KEY")

if not url or not key:
    supabase: Client = None
else:
    supabase: Client = create_client(url, key)


def _normalize_mac(mac):
    if not mac:
        return None
    return mac.upper().strip().replace('-', ':')


def _fetch_all(table_name, columns, filters=None, in_filters=None, order_by=None, page_size=1000):
    """Fetch all matching rows from Supabase using range pagination (bypasses 1000-row API cap)."""
    rows = []
    offset = 0
    while True:
        query = supabase.table(table_name).select(columns)
        if filters:
            for col, val in filters.items():
                query = query.eq(col, val)
        if in_filters:
            for col, vals in in_filters.items():
                query = query.in_(col, vals)
        if order_by:
            query = query.order(order_by)
        res = query.range(offset, offset + page_size - 1).execute()
        batch = res.data or []
        rows.extend(batch)
        if len(batch) < page_size:
            break
        offset += page_size
    return rows


def check_connection():
    """Quick connectivity check — try to hit Supabase."""
    if not supabase:
        return False
    try:
        supabase.table("classes").select("id").limit(1).execute()
        return True
    except Exception:
        return False


def pull_initial_metadata(retries=3, delay=2):
    """Download only the metadata needed to resolve RFID scans and attendance.

    Security: We deliberately do NOT pull the users table (contains offline PINs,
    admin credentials). If the Pi is stolen, the attacker gets nothing sensitive.
    """
    if not supabase:
        print("[SYNC] Supabase credentials not found. Skipping.")
        return False

    print("[SYNC] Pulling initial metadata from Supabase...")

    for attempt in range(1, retries + 1):
        db = get_db()
        try:
            # Disable foreign key checks during cloud synchronization
            # to prevent constraint deadlocks when refreshing cache tables out of order
            db.execute("PRAGMA foreign_keys=OFF")

            # 1. Pull Classes (paginated)
            classes_data = _fetch_all("classes", "id, name", order_by="id")
            remote_class_ids = [c['id'] for c in classes_data]
            if remote_class_ids:
                placeholders = ','.join(['?'] * len(remote_class_ids))
                db.execute(
                    f"DELETE FROM classes WHERE id NOT IN ({placeholders}) AND id NOT IN (SELECT DISTINCT class_id FROM subjects)",
                    remote_class_ids
                )
            else:
                db.execute("DELETE FROM classes WHERE id NOT IN (SELECT DISTINCT class_id FROM subjects)")
            for c in classes_data:
                db.execute(
                    "INSERT OR REPLACE INTO classes (id, name) VALUES (?, ?)",
                    (c['id'], c['name'])
                )

            # 1.2 Pull Sub-Batches (paginated)
            sub_batches_data = _fetch_all("sub_batches", "id, class_id, name", order_by="id")
            remote_sb_ids = [sb['id'] for sb in sub_batches_data]
            if remote_sb_ids:
                placeholders = ','.join(['?'] * len(remote_sb_ids))
                db.execute(f"DELETE FROM sub_batches WHERE id NOT IN ({placeholders})", remote_sb_ids)
            else:
                db.execute("DELETE FROM sub_batches")
            for sb in sub_batches_data:
                db.execute(
                    "INSERT OR REPLACE INTO sub_batches (id, class_id, name) VALUES (?, ?, ?)",
                    (sb['id'], sb['class_id'], sb['name'])
                )

            # 1.5 Pull Subjects (paginated)
            subjects_data = _fetch_all("subjects", "id, name, code, class_id, teacher_id", order_by="id")
            remote_sub_ids = [sub['id'] for sub in subjects_data]
            if remote_sub_ids:
                placeholders = ','.join(['?'] * len(remote_sub_ids))
                db.execute(
                    f"DELETE FROM subjects WHERE id NOT IN ({placeholders}) AND id NOT IN (SELECT DISTINCT subject_id FROM sessions WHERE synced = 0)",
                    remote_sub_ids
                )
            for sub in subjects_data:
                db.execute(
                    "INSERT OR REPLACE INTO subjects (id, name, code, class_id, teacher_id) VALUES (?, ?, ?, ?, ?)",
                    (sub['id'], sub['name'], sub['code'], sub['class_id'], sub['teacher_id'])
                )

            # 1.6 Pull Subject Classes (paginated)
            subject_classes_data = _fetch_all("subject_classes", "subject_id, class_id", order_by="subject_id")
            db.execute("DELETE FROM subject_classes")
            for sc in subject_classes_data:
                db.execute(
                    "INSERT OR REPLACE INTO subject_classes (subject_id, class_id) VALUES (?, ?)",
                    (sc['subject_id'], sc['class_id'])
                )

            # 1.7 Pull Subject Teachers (paginated)
            try:
                subject_teachers_data = _fetch_all("subject_teachers", "subject_id, teacher_id, role", order_by="subject_id")
                db.execute("DELETE FROM subject_teachers")
                for st in subject_teachers_data:
                    db.execute(
                        "INSERT OR REPLACE INTO subject_teachers (subject_id, teacher_id, role) VALUES (?, ?, ?)",
                        (st['subject_id'], st['teacher_id'], st.get('role', 'co_teacher'))
                    )
            except Exception:
                pass

            # 2. Pull RFID Tags (paginated)
            tags_data = _fetch_all("rfid_tags", "tag_id, subject_id, sub_batch_id, label", order_by="tag_id")
            remote_tag_ids = [str(t['tag_id']).strip() for t in tags_data]
            if remote_tag_ids:
                placeholders = ','.join(['?'] * len(remote_tag_ids))
                db.execute(f"DELETE FROM rfid_tags WHERE tag_id NOT IN ({placeholders})", remote_tag_ids)
            else:
                db.execute("DELETE FROM rfid_tags")
            for t in tags_data:
                db.execute(
                    "INSERT OR REPLACE INTO rfid_tags (tag_id, subject_id, sub_batch_id, label) VALUES (?, ?, ?, ?)",
                    (str(t['tag_id']).strip(), t['subject_id'], t.get('sub_batch_id'), t['label'])
                )

            # 3. Pull all Students (paginated — prevents truncation/false pruning past 1000 rows)
            students_data = _fetch_all("students", "usn, name, class_id, sub_batch_id", order_by="usn")
            remote_usns = [s['usn'] for s in students_data]
            if remote_usns:
                placeholders = ','.join(['?'] * len(remote_usns))
                db.execute(
                    f"DELETE FROM students WHERE usn NOT IN ({placeholders}) AND usn NOT IN (SELECT DISTINCT usn FROM attendance WHERE synced = 0)",
                    remote_usns
                )
            else:
                db.execute("DELETE FROM students WHERE usn NOT IN (SELECT DISTINCT usn FROM attendance WHERE synced = 0)")
            for s in students_data:
                db.execute(
                    "INSERT OR REPLACE INTO students (usn, name, class_id, sub_batch_id) VALUES (?, ?, ?, ?)",
                    (s['usn'], s['name'], s['class_id'], s.get('sub_batch_id'))
                )

            # 4. Pull all registered Devices (paginated & normalized)
            devices_data = _fetch_all("device_registry", "usn, mac_address, registered_at", order_by="usn")
            db.execute("DELETE FROM device_registry WHERE synced = 1")
            for d in devices_data:
                db.execute(
                    "INSERT OR REPLACE INTO device_registry (usn, mac_address, registered_at, synced) VALUES (?, ?, ?, 1)",
                    (d['usn'], _normalize_mac(d['mac_address']), d['registered_at'])
                )

            # Clean up orphaned mappings
            db.execute("DELETE FROM subject_classes WHERE subject_id NOT IN (SELECT id FROM subjects) OR class_id NOT IN (SELECT id FROM classes)")
            db.execute("DELETE FROM subject_teachers WHERE subject_id NOT IN (SELECT id FROM subjects)")
            db.execute("DELETE FROM rfid_tags WHERE subject_id NOT IN (SELECT id FROM subjects)")

            db.execute("PRAGMA foreign_keys=ON")
            db.commit()
            print("[SYNC] Initial metadata pulled successfully.")
            return True
        except Exception as e:
            print(f"[SYNC] Attempt {attempt}/{retries} error pulling initial metadata: {e}")
            traceback.print_exc()
            if attempt < retries:
                print(f"[SYNC] Retrying sync in {delay}s...")
                time.sleep(delay)
            else:
                return False
        finally:
            try:
                db.execute("PRAGMA foreign_keys=ON")
            except Exception:
                pass
            db.close()
    return False


def pull_class_metadata(class_id, subject_id=None):
    """Download students and devices specifically for the class(es) we are about to host.
    Prunes removed students/class links so revoked enrollments cannot mark attendance.
    """
    if not supabase:
        return False

    db = get_db()

    try:
        db.execute("PRAGMA foreign_keys=OFF")
        class_ids = [class_id] if class_id else []
        if subject_id:
            try:
                remote_sc = _fetch_all(
                    "subject_classes", "class_id", filters={"subject_id": subject_id}
                )
                # Replace local subject_classes for this subject so revoked class links are removed
                db.execute("DELETE FROM subject_classes WHERE subject_id = ?", (subject_id,))
                for r in remote_sc:
                    cid_link = r['class_id']
                    db.execute(
                        "INSERT OR REPLACE INTO subject_classes (subject_id, class_id) VALUES (?, ?)",
                        (subject_id, cid_link)
                    )
                    if cid_link not in class_ids:
                        class_ids.append(cid_link)
            except Exception:
                joints = db.execute("SELECT class_id FROM subject_classes WHERE subject_id = ?", (subject_id,)).fetchall()
                for j in joints:
                    if j['class_id'] not in class_ids:
                        class_ids.append(j['class_id'])

        print(f"[SYNC] Pulling class details for {class_ids}...")
        all_usns = []

        for cid in class_ids:
            # 1. Pull and prune Sub-batches for this class
            sb_data = _fetch_all("sub_batches", "id, class_id, name", filters={"class_id": cid}, order_by="id")
            remote_sb_ids = [sb['id'] for sb in sb_data]
            if remote_sb_ids:
                placeholders = ','.join(['?'] * len(remote_sb_ids))
                db.execute(f"DELETE FROM sub_batches WHERE class_id = ? AND id NOT IN ({placeholders})", [cid] + remote_sb_ids)
            else:
                db.execute("DELETE FROM sub_batches WHERE class_id = ?", (cid,))
            for sb in sb_data:
                db.execute(
                    "INSERT OR REPLACE INTO sub_batches (id, class_id, name) VALUES (?, ?, ?)",
                    (sb['id'], sb['class_id'], sb['name'])
                )

            # 2. Pull and prune Students for this class
            students_data = _fetch_all(
                "students", "usn, name, class_id, sub_batch_id", filters={"class_id": cid}, order_by="usn"
            )
            remote_class_usns = [s['usn'] for s in students_data]
            if remote_class_usns:
                placeholders = ','.join(['?'] * len(remote_class_usns))
                db.execute(
                    f"DELETE FROM students WHERE class_id = ? AND usn NOT IN ({placeholders}) AND usn NOT IN (SELECT DISTINCT usn FROM attendance WHERE synced = 0)",
                    [cid] + remote_class_usns
                )
            else:
                db.execute(
                    "DELETE FROM students WHERE class_id = ? AND usn NOT IN (SELECT DISTINCT usn FROM attendance WHERE synced = 0)",
                    (cid,)
                )
            for s in students_data:
                db.execute(
                    "INSERT OR REPLACE INTO students (usn, name, class_id, sub_batch_id) VALUES (?, ?, ?, ?)",
                    (s['usn'], s['name'], s['class_id'], s.get('sub_batch_id'))
                )
                all_usns.append(s['usn'])

        # 3. Pull Device Registry only for students in these classes (paginated per chunk)
        if all_usns:
            placeholders = ','.join(['?'] * len(all_usns))
            db.execute(f"DELETE FROM device_registry WHERE synced = 1 AND usn IN ({placeholders})", all_usns)

            chunk_size = 100
            for i in range(0, len(all_usns), chunk_size):
                chunk = all_usns[i:i + chunk_size]
                devices_data = _fetch_all(
                    "device_registry", "usn, mac_address, registered_at", in_filters={"usn": chunk}, order_by="usn"
                )
                for d in devices_data:
                    db.execute(
                        "INSERT OR REPLACE INTO device_registry (usn, mac_address, registered_at, synced) VALUES (?, ?, ?, 1)",
                        (d['usn'], _normalize_mac(d['mac_address']), d['registered_at'])
                    )

        db.execute("PRAGMA foreign_keys=ON")
        db.commit()
        print("[SYNC] Class metadata pulled successfully.")
        return True
    except Exception as e:
        print(f"[SYNC] Error pulling class metadata: {e}")
        return False
    finally:
        try:
            db.execute("PRAGMA foreign_keys=ON")
        except Exception:
            pass
        db.close()


def push_attendance():
    """Upload new Sessions, Attendance records, and newly registered MAC addresses to Supabase.
    Leaves rejected records unsynced for retry and returns True only if all pending rows synced.
    """
    if not supabase:
        print("[SYNC] Supabase credentials not found. Skipping.")
        return False

    print("[SYNC] Pushing attendance to Supabase...")
    db = get_db()
    all_synced = True

    try:
        # 1. Push New Device Registrations (with MAC conflict resolution)
        new_devices = db.execute("SELECT * FROM device_registry WHERE synced = 0").fetchall()
        for d in new_devices:
            mac_clean = _normalize_mac(d['mac_address'])
            try:
                supabase.table("device_registry").upsert({
                    "usn": d['usn'],
                    "mac_address": mac_clean,
                    "registered_at": d['registered_at']
                }).execute()
                db.execute("UPDATE device_registry SET synced = 1 WHERE usn = ?", (d['usn'],))
                db.commit()
            except Exception as e:
                err_str = str(e).lower()
                print(f"[SYNC] Error pushing device {d['usn']}: {e}")
                if "duplicate key" in err_str or "unique constraint" in err_str or "unique_mac" in err_str:
                    print(f"[SYNC] MAC conflict for USN {d['usn']}. Removing conflicting offline device.")
                    db.execute("DELETE FROM device_registry WHERE usn = ?", (d['usn'],))
                    db.commit()
                else:
                    # Keep unsynced on FK/transient errors so future syncs can retry after metadata update
                    all_synced = False

        # 2. Push Sessions (including optional sub_batch_id)
        new_sessions = db.execute("SELECT * FROM sessions WHERE synced = 0").fetchall()
        for s in new_sessions:
            if not s['subject_id']:
                continue
            payload = {
                "id": s['id'],
                "subject_id": s['subject_id'],
                "started_at": s['started_at'],
                "ended_at": s['ended_at'],
                "is_active": bool(s['is_active'])
            }
            if 'sub_batch_id' in s.keys() and s['sub_batch_id']:
                payload['sub_batch_id'] = s['sub_batch_id']
            try:
                supabase.table("sessions").upsert(payload).execute()
                if not s['is_active']:
                    db.execute("UPDATE sessions SET synced = 1 WHERE id = ?", (s['id'],))
                    db.commit()
            except Exception as e:
                print(f"[SYNC] Error pushing session {s['id']}: {e}")
                all_synced = False

        # 3. Push Attendance (in batches with item fallback)
        new_attendance = db.execute("SELECT * FROM attendance WHERE synced = 0").fetchall()
        valid_records = []
        for a in new_attendance:
            sess = db.execute("SELECT subject_id FROM sessions WHERE id = ?", (a['session_id'],)).fetchone()
            if sess and sess['subject_id']:
                valid_records.append(a)

        batch_size = 50
        for i in range(0, len(valid_records), batch_size):
            batch = valid_records[i:i + batch_size]
            att_batch = [{
                "id": a['id'],
                "session_id": a['session_id'],
                "usn": a['usn'],
                "mac_address": _normalize_mac(a['mac_address']),
                "ip_address": a['ip_address'],
                "submitted_at": a['submitted_at']
            } for a in batch]
            try:
                supabase.table("attendance").upsert(att_batch).execute()
                for a in batch:
                    db.execute("UPDATE attendance SET synced = 1 WHERE id = ?", (a['id'],))
                db.commit()
            except Exception as e:
                print(f"[SYNC] Batch upsert failed, retrying item-by-item: {e}")
                for a in batch:
                    try:
                        supabase.table("attendance").upsert({
                            "id": a['id'],
                            "session_id": a['session_id'],
                            "usn": a['usn'],
                            "mac_address": _normalize_mac(a['mac_address']),
                            "ip_address": a['ip_address'],
                            "submitted_at": a['submitted_at']
                        }).execute()
                        db.execute("UPDATE attendance SET synced = 1 WHERE id = ?", (a['id'],))
                        db.commit()
                    except Exception as item_err:
                        print(f"[SYNC] Error pushing attendance {a['id']}: {item_err}")
                        all_synced = False

        if all_synced:
            print("[SYNC] Attendance pushed successfully.")
        else:
            print("[SYNC] Attendance push completed with pending/failed records; will retry on next sync.")
        return all_synced
    except Exception as e:
        print(f"[SYNC] Error pushing attendance (offline?): {e}")
        return False
    finally:
        db.close()


if __name__ == "__main__":
    success_pull = pull_initial_metadata()
    if success_pull:
        push_attendance()
