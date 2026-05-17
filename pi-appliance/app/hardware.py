import sys
import time

try:
    # Try importing Raspberry Pi hardware libraries
    import RPi.GPIO as GPIO
    from mfrc522 import SimpleMFRC522
    import board
    import busio
    import adafruit_ssd1306
    from PIL import Image, ImageDraw, ImageFont
    
    HAS_HARDWARE = True
except ImportError:
    HAS_HARDWARE = False
    print("⚠️  Hardware libraries not found. Running in SIMULATION mode.")

# ─── PIN DEFINITIONS ─────────────────────────────────────────────────────────

# Buttons
BTN_A_PIN = 17  # GPIO 17 (Start / Accept)
BTN_B_PIN = 27  # GPIO 27 (Cancel / Reject)

# RFID (SPI0)
# SDA/NSS  -> GPIO 8 (CE0)
# SCK      -> GPIO 11 (SCLK)
# MOSI     -> GPIO 10 (MOSI)
# MISO     -> GPIO 9 (MISO)
# RST      -> GPIO 25

# OLED (I2C)
# SDA      -> GPIO 2 (SDA)
# SCL      -> GPIO 3 (SCL)
OLED_WIDTH = 128
OLED_HEIGHT = 64


# ─── HARDWARE STATE ──────────────────────────────────────────────────────────

_reader = None
_oled = None
_oled_image = None
_oled_draw = None
_oled_font = None


def setup_hardware():
    """Initialize GPIO, SPI, and I2C components."""
    global _reader, _oled, _oled_image, _oled_draw, _oled_font
    if not HAS_HARDWARE:
        return

    # Disable GPIO warnings
    GPIO.setwarnings(False)

    # Initialize Buttons (Pull-Up resistors enabled)
    GPIO.setmode(GPIO.BCM)
    GPIO.setup(BTN_A_PIN, GPIO.IN, pull_up_down=GPIO.PUD_UP)
    GPIO.setup(BTN_B_PIN, GPIO.IN, pull_up_down=GPIO.PUD_UP)

    # Initialize RFID Reader
    _reader = SimpleMFRC522()

    # Initialize OLED Display (I2C)
    try:
        i2c = busio.I2C(board.SCL, board.SDA)
        _oled = adafruit_ssd1306.SSD1306_I2C(OLED_WIDTH, OLED_HEIGHT, i2c)
        _oled.fill(0)
        _oled.show()
        
        _oled_image = Image.new("1", (OLED_WIDTH, OLED_HEIGHT))
        _oled_draw = ImageDraw.Draw(_oled_image)
        try:
            _oled_font = ImageFont.truetype("/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf", 12)
        except IOError:
            _oled_font = ImageFont.load_default()
    except Exception as e:
        print(f"Warning: OLED initialization failed: {e}")
        _oled = None


# ─── HARDWARE APIs (with Fallbacks) ──────────────────────────────────────────

def display(line1, line2="", line3=""):
    """Write text to the OLED display (or print to stdout if simulation)."""
    if HAS_HARDWARE and _oled:
        _oled_draw.rectangle((0, 0, OLED_WIDTH, OLED_HEIGHT), outline=0, fill=0)
        _oled_draw.text((0, 0), line1, font=_oled_font, fill=255)
        _oled_draw.text((0, 20), line2, font=_oled_font, fill=255)
        _oled_draw.text((0, 40), line3, font=_oled_font, fill=255)
        _oled.image(_oled_image)
        _oled.show()
    else:
        print(f"\n┌{'─'*48}┐")
        print(f"│ {line1:<46} │")
        if line2:
            print(f"│ {line2:<46} │")
        if line3:
            print(f"│ {line3:<46} │")
        print(f"└{'─'*48}┘")


def display_update(text):
    """Inline display update for countdowns."""
    if HAS_HARDWARE and _oled:
        # Just update the bottom line
        _oled_draw.rectangle((0, 40, OLED_WIDTH, OLED_HEIGHT), outline=0, fill=0)
        _oled_draw.text((0, 40), text, font=_oled_font, fill=255)
        _oled.image(_oled_image)
        _oled.show()
    else:
        sys.stdout.write(f"\r│ {text:<46} │")
        sys.stdout.flush()


def wait_for_rfid():
    """Block until an RFID tag is scanned. Returns tag UID as string."""
    if HAS_HARDWARE and _reader:
        try:
            id, text = _reader.read()
            # Beep or visual feedback could go here
            return str(id).strip()
        except Exception as e:
            print(f"RFID Error: {e}")
            time.sleep(1)
            return None
    else:
        # Simulation
        return input("\n>>> [RFID] Enter tag UID manually (or press Enter to cancel): ").strip()


def wait_for_button(prompt, valid_keys=None):
    """Block until BTN_A or BTN_B is pressed."""
    if HAS_HARDWARE:
        # Wait until a button goes LOW (pressed, since pull-up)
        while True:
            if GPIO.input(BTN_A_PIN) == GPIO.LOW:
                if valid_keys is None or 'a' in valid_keys:
                    time.sleep(0.3)  # Debounce
                    return 'a'
            if GPIO.input(BTN_B_PIN) == GPIO.LOW:
                if valid_keys is None or 'b' in valid_keys:
                    time.sleep(0.3)  # Debounce
                    return 'b'
            time.sleep(0.05)
    else:
        # Simulation
        while True:
            key = input(f"\n>>> [BTN] {prompt}: ").strip().lower()
            if valid_keys is None or key in valid_keys:
                return key
            print(f"    (Invalid. Expected one of: {valid_keys})")


def check_button_pressed(timeout=1.0):
    """Non-blocking button check during countdown. Returns 'a'/'b' or None."""
    if HAS_HARDWARE:
        start_time = time.time()
        while time.time() - start_time < timeout:
            if GPIO.input(BTN_A_PIN) == GPIO.LOW:
                time.sleep(0.3)  # Debounce
                return 'a'
            if GPIO.input(BTN_B_PIN) == GPIO.LOW:
                time.sleep(0.3)  # Debounce
                return 'b'
            time.sleep(0.05)
        return None
    else:
        # Simulation
        import select
        ready, _, _ = select.select([sys.stdin], [], [], timeout)
        if ready:
            return sys.stdin.readline().strip().lower()
        return None


def cleanup_hardware():
    """Clean up GPIO resources."""
    if HAS_HARDWARE:
        if _oled:
            _oled.fill(0)
            _oled.show()
        GPIO.cleanup()
