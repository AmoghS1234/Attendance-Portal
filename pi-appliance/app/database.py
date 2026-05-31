import sqlite3
import os
from app.config import Config


def get_db():
    """Get a database connection with Row factory and WAL mode."""
    conn = sqlite3.connect(Config.DB_PATH)
    conn.row_factory = sqlite3.Row
    conn.execute("PRAGMA journal_mode=WAL")
    conn.execute("PRAGMA foreign_keys=ON")
    return conn


def init_db():
    """Initialize the database schema."""
    os.makedirs(os.path.dirname(Config.DB_PATH), exist_ok=True)
    conn = get_db()
    conn.executescript('''
        CREATE TABLE IF NOT EXISTS classes (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS subjects (
            id TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            code TEXT NOT NULL,
            class_id TEXT REFERENCES classes(id) NOT NULL,
            teacher_id TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS students (
            usn TEXT PRIMARY KEY,
            name TEXT NOT NULL,
            class_id TEXT REFERENCES classes(id)
        );

        CREATE TABLE IF NOT EXISTS device_registry (
            usn TEXT PRIMARY KEY REFERENCES students(usn),
            mac_address TEXT NOT NULL,
            registered_at DATETIME DEFAULT CURRENT_TIMESTAMP,
            synced BOOLEAN DEFAULT 0
        );

        CREATE TABLE IF NOT EXISTS rfid_tags (
            tag_id TEXT PRIMARY KEY,
            subject_id TEXT REFERENCES subjects(id) NOT NULL,
            label TEXT NOT NULL
        );

        CREATE TABLE IF NOT EXISTS sessions (
            id TEXT PRIMARY KEY,
            subject_id TEXT REFERENCES subjects(id),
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
    conn.close()
