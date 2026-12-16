import sqlite3
import os
from app.config import Config


def get_db():
    """Get a database connection with Row factory, busy timeout, and foreign keys."""
    conn = sqlite3.connect(Config.DB_PATH, timeout=15.0)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA busy_timeout=15000")
    conn.execute("PRAGMA synchronous=NORMAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def init_db():
    """Initialize the database schema."""
    os.makedirs(os.path.dirname(Config.DB_PATH), exist_ok=True)
    conn = get_db()
    conn.execute("PRAGMA journal_mode=WAL")
    conn.executescript('''
        CREATE TABLE IF NOT EXISTS classes (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sub_batches (
            id TEXT PRIMARY KEY,
            class_id TEXT NOT NULL REFERENCES classes(id),
            name TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS subjects (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            code TEXT NOT NULL,
            class_id TEXT REFERENCES classes(id) NOT NULL,
            teacher_id TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS subject_classes (
            subject_id TEXT REFERENCES subjects(id) NOT NULL,
            class_id TEXT REFERENCES classes(id) NOT NULL,
            PRIMARY KEY (subject_id, class_id)
        );

        CREATE TABLE IF NOT EXISTS subject_teachers (
            subject_id TEXT REFERENCES subjects(id) NOT NULL,
            teacher_id TEXT NOT NULL,
            role TEXT DEFAULT 'co_teacher',
            PRIMARY KEY (subject_id, teacher_id)
        );

        CREATE TABLE IF NOT EXISTS students (
            usn TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            class_id TEXT REFERENCES classes(id),
            sub_batch_id TEXT REFERENCES sub_batches(id)
        );

        CREATE TABLE IF NOT EXISTS device_registry (
            usn TEXT PRIMARY KEY REFERENCES students(usn),
            mac_address TEXT NOT NULL COLLATE NOCASE UNIQUE,
            registered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            synced BOOLEAN DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS rfid_tags (
            tag_id TEXT PRIMARY KEY,
            subject_id TEXT REFERENCES subjects(id) NOT NULL,
            sub_batch_id TEXT REFERENCES sub_batches(id),
            label TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sessions (
            id TEXT PRIMARY KEY,
            subject_id TEXT REFERENCES subjects(id),
            sub_batch_id TEXT REFERENCES sub_batches(id),
            started_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            ended_at DATETIME,
            is_active BOOLEAN DEFAULT 1,
            synced BOOLEAN DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS attendance (
            id TEXT PRIMARY KEY,
            session_id TEXT NOT NULL REFERENCES sessions(id),
            usn TEXT NOT NULL REFERENCES students(usn),
            mac_address TEXT,
            ip_address TEXT,
            submitted_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            synced BOOLEAN DEFAULT 0,
            UNIQUE(session_id, usn)
        );
    ''')

    # Safe migrations for existing SQLite databases
    def ensure_column(table, column, col_type):
        try:
            cursor = conn.execute(f"PRAGMA table_info({table})")
            columns = [row[1] for row in cursor.fetchall()]
            if column not in columns:
                conn.execute(f"ALTER TABLE {table} ADD COLUMN {column} {col_type}")
        except Exception:
            pass

    ensure_column("students", "sub_batch_id", "TEXT REFERENCES sub_batches(id)")
    ensure_column("rfid_tags", "sub_batch_id", "TEXT REFERENCES sub_batches(id)")
    ensure_column("sessions", "sub_batch_id", "TEXT REFERENCES sub_batches(id)")

    conn.commit()
    conn.close()
