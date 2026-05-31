import os
from dotenv import load_dotenv

BASE_DIR = os.path.abspath(os.path.dirname(os.path.dirname(__file__)))
load_dotenv(os.path.join(BASE_DIR, '.env'))


class Config:
    SECRET_KEY = os.environ.get('SECRET_KEY', 'attendance-secret-change-in-production')

    # Network
    WIFI_INTERFACE = os.environ.get('WIFI_INTERFACE', 'wlan0')
    AP_IP = '192.168.4.1'
    SSID = 'ATTENDANCE'
    FLASK_PORT = 5000

    # Database
    DB_DIR = os.path.join(BASE_DIR, 'data')
    DB_PATH = os.path.join(BASE_DIR, 'data', 'attendance.db')

    # Auth
    TEACHER_PIN = os.environ.get('TEACHER_PIN', '1234')

    # Attendance
    ATTENDANCE_DURATION = 120  # seconds
    ENFORCE_MAC_CHECK = os.environ.get('ENFORCE_MAC_CHECK', 'true').lower() == 'true'

    # Export
    EXPORT_DIR = os.path.join(BASE_DIR, 'exports')

    # Rate limiting
    RATE_LIMIT_ATTEMPTS = 5
    RATE_LIMIT_WINDOW = 60  # seconds
