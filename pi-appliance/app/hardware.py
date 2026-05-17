import sys
import time

try:
    # Try importing Raspberry Pi hardware libraries
    import RPi.GPIO as GPIO
    from mfrc522 import SimpleMFRC522
    import smbus2 as smbus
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

# LCD (I2C)
LCD_ADDRESS = 0x27
LCD_COLS = 16

# LCD Raw Commands
LCD_CHR = 1 # Mode - Sending data
LCD_CMD = 0 # Mode - Sending command
LCD_LINE_1 = 0x80 # LCD RAM address for the 1st line
LCD_LINE_2 = 0xC0 # LCD RAM address for the 2nd line
LCD_BACKLIGHT  = 0x08  # On
# LCD_BACKLIGHT = 0x00  # Off
ENABLE = 0b00000100 # Enable bit

# Timing constants
E_PULSE = 0.0005
E_DELAY = 0.0005

# ─── HARDWARE STATE ──────────────────────────────────────────────────────────

_reader = None
_bus = None

def lcd_toggle_enable(bits):
    time.sleep(E_DELAY)
    _bus.write_byte(LCD_ADDRESS, (bits | ENABLE))
    time.sleep(E_PULSE)
    _bus.write_byte(LCD_ADDRESS, (bits & ~ENABLE))
    time.sleep(E_DELAY)

def lcd_byte(bits, mode):
    bits_high = mode | (bits & 0xF0) | LCD_BACKLIGHT
    bits_low = mode | ((bits << 4) & 0xF0) | LCD_BACKLIGHT

    _bus.write_byte(LCD_ADDRESS, bits_high)
    lcd_toggle_enable(bits_high)

    _bus.write_byte(LCD_ADDRESS, bits_low)
    lcd_toggle_enable(bits_low)

def lcd_string(message, line):
    message = message.ljust(LCD_COLS, " ")
    lcd_byte(line, LCD_CMD)
    for i in range(LCD_COLS):
        lcd_byte(ord(message[i]), LCD_CHR)

def lcd_clear():
    lcd_byte(0x01, LCD_CMD) # 000001 Clear display
    time.sleep(0.002)


def setup_hardware():
    """Initialize GPIO, SPI, and I2C components."""
    global _reader, _bus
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

    # Initialize LCD Display (I2C) via raw smbus
    try:
        _bus = smbus.SMBus(1)
        # LCD Initialization sequence
        lcd_byte(0x33, LCD_CMD) # 110011 Initialise
        lcd_byte(0x32, LCD_CMD) # 110010 Initialise
        lcd_byte(0x06, LCD_CMD) # 000110 Cursor move direction
        lcd_byte(0x0C, LCD_CMD) # 001100 Display On,Cursor Off, Blink Off 
        lcd_byte(0x28, LCD_CMD) # 101000 Data length, number of lines, font size
        lcd_byte(0x01, LCD_CMD) # 000001 Clear display
        time.sleep(E_DELAY)
    except Exception as e:
        print(f"Warning: LCD initialization failed: {e}")
        _bus = None


# ─── HARDWARE APIs (with Fallbacks) ──────────────────────────────────────────

def display(line1, line2=""):
    """Write text to the LCD display (or print to stdout if simulation).
    Formats strings to fit 16 characters."""
    
    # Trim to 16 chars
    line1 = line1[:LCD_COLS]
    line2 = line2[:LCD_COLS]
    
    if HAS_HARDWARE and _bus:
        lcd_clear()
        lcd_string(line1, LCD_LINE_1)
        if line2:
            lcd_string(line2, LCD_LINE_2)
    else:
        print(f"\n┌{'─'*18}┐")
        print(f"│ {line1:<16} │")
        if line2:
            print(f"│ {line2:<16} │")
        print(f"└{'─'*18}┘")


def display_update(text):
    """Inline display update for countdowns (rewrites the second line)."""
    text = text[:LCD_COLS]
    if HAS_HARDWARE and _bus:
        lcd_string(text, LCD_LINE_2)
    else:
        sys.stdout.write(f"\r│ {text:<16} │")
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
        if _bus:
            lcd_clear()
        GPIO.cleanup()
