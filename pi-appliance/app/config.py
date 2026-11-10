import os
import secrets
from dotenv import load_dotenv

BASE_DIR = os.path.abspath(os.path.dirname(os.path.dirname(__file__)))
load_dotenv(os.path.join(BASE_DIR, '.env'))


def get_secret_key():
    """Retrieve secret key from env or load/generate a persistent random key."""
    env_key = os.environ.get('SECRET_KEY')
    if env_key:
        return env_key
    
    key_file = os.path.join(BASE_DIR, '.secret_key')
    if os.path.exists(key_file):
        try:
            with open(key_file, 'r') as f:
                return f.read().strip()
        except Exception:
            pass
            
    # Generate and store persistent random key
    new_key = secrets.token_hex(32)
    try:
        with open(key_file, 'w') as f:
            f.write(new_key)
        os.chmod(key_file, 0o600)
    except Exception:
        pass
    return new_key


class Config:
    SECRET_KEY = get_secret_key()

    # Network
    WIFI_INTERFACE = os.environ.get('WIFI_INTERFACE', 'wlan0')
    AP_IP = '192.168.4.1'
    AP_NETMASK = '255.255.254.0'
    AP_CIDR = '23'
    SSID = os.environ.get('HOTSPOT_SSID', 'ATTENDANCE')
    # Dynamic SSID prevents devices from previous classes auto-connecting in pockets and consuming slots
    USE_DYNAMIC_SSID = os.environ.get('USE_DYNAMIC_SSID', 'false').lower() == 'true'
    FLASK_PORT = 5000

    # Database
    DB_DIR = os.path.join(BASE_DIR, 'data')
    DB_PATH = os.path.join(BASE_DIR, 'data', 'attendance.db')

    # Auth
    TEACHER_PIN = os.environ.get('TEACHER_PIN', '1234')

    # Attendance
    ATTENDANCE_DURATION = int(os.environ.get('ATTENDANCE_DURATION', '180'))  # Default 3 minutes for high-density turnover
    ENFORCE_MAC_CHECK = os.environ.get('ENFORCE_MAC_CHECK', 'true').lower() == 'true'
    # Auto-mark recognized MAC address immediately upon Wi-Fi connection (toggleable via .env)
    AUTO_MARK_KNOWN_MAC = os.environ.get('AUTO_MARK_KNOWN_MAC', 'true').lower() == 'true'

    # Export
    EXPORT_DIR = os.path.join(BASE_DIR, 'exports')

    # Rate limiting
    RATE_LIMIT_ATTEMPTS = 5
    RATE_LIMIT_WINDOW = 60  # seconds
