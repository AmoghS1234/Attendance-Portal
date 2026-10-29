import sys
import time

try:
    # Try importing Raspberry Pi hardware libraries
    import RPi.GPIO as GPIO
    from mfrc522 import SimpleMFRC522
    from RPLCD.i2c import CharLCD
    HAS_HARDWARE = True
except ImportError:
    HAS_HARDWARE = False
    print("⚠️  Hardware libraries not found. Running in SIMULATION mode.")

# ─── PIN DEFINITIONS ─────────────────────────────────────────────────────────

# Buttons
BTN_A_PIN = 27  # GPIO 27 (Start / Accept)
BTN_B_PIN = 17  # GPIO 17 (Cancel / Reject)

# RFID (SPI0)
# SDA/NSS  -> GPIO 8 (CE0)
# SCK      -> GPIO 11 (SCLK)
# MOSI     -> GPIO 10 (MOSI)
# MISO     -> GPIO 9 (MISO)
# RST      -> GPIO 25

# LCD (I2C)
# SDA      -> GPIO 2 (SDA)
# SCL      -> GPIO 3 (SCL)
LCD_ADDRESS = 0x27
LCD_COLS = 16
LCD_ROWS = 2


# ─── HARDWARE STATE ──────────────────────────────────────────────────────────

_reader = None
_lcd = None


def setup_hardware():
    """Initialize GPIO, SPI, and I2C components."""
    global _reader, _lcd
    if not HAS_HARDWARE:
        return

    # Disable GPIO warnings
    GPIO.setwarnings(False)

    # Initialize Buttons (Pull-Down resistors enabled, triggers on 3.3V HIGH)
    GPIO.setmode(GPIO.BCM)
    GPIO.setup(BTN_A_PIN, GPIO.IN, pull_up_down=GPIO.PUD_DOWN)
    GPIO.setup(BTN_B_PIN, GPIO.IN, pull_up_down=GPIO.PUD_DOWN)

    # Initialize RFID Reader
    _reader = SimpleMFRC522()

    # Initialize LCD Display (I2C)
    # auto_linebreaks=False ensures writing 16 chars doesn't trigger row overflow exceptions
    try:
        _lcd = CharLCD(
            i2c_expander='PCF8574',
            address=LCD_ADDRESS,
            port=1,
            cols=LCD_COLS,
            rows=LCD_ROWS,
            dotsize=8,
            charmap='A02',
            auto_linebreaks=False,
            backlight_enabled=True
        )
        _lcd.clear()
        print("[LCD] Initialized successfully.")
    except Exception as e:
        print(f"Warning: LCD initialization failed: {e}")
        _lcd = None


# ─── HARDWARE APIs (with Fallbacks) ──────────────────────────────────────────

_last_line1 = None
_last_line2 = None

def display(line1, line2=""):
    """Write text to the LCD display (or print to stdout if simulation).
    Formats strings to fit 16 characters. Overwrites in place to prevent LCD screen flickering."""
    global _last_line1, _last_line2
    line1 = (line1 or "")[:LCD_COLS]
    line2 = (line2 or "")[:LCD_COLS]
    
    # Avoid redundant clear/rewrite cycles that cause LCD flicker
    if line1 == _last_line1 and line2 == _last_line2:
        return
        
    _last_line1 = line1
    _last_line2 = line2
    
    if HAS_HARDWARE and _lcd:
        try:
            # Overwrite rows directly with padded spaces for flicker-free rendering
            _lcd.cursor_pos = (0, 0)
            _lcd.write_string(line1.ljust(LCD_COLS))
            _lcd.cursor_pos = (1, 0)
            _lcd.write_string(line2.ljust(LCD_COLS))
        except Exception as e:
            print(f"[LCD] Display error: {e}")
    else:
        print(f"\n┌{'─'*18}┐")
        print(f"│ {line1:<16} │")
        if line2:
            print(f"│ {line2:<16} │")
        print(f"└{'─'*18}┘")


def display_update(text):
    """Inline display update for countdowns (rewrites the second line)."""
    text = text[:LCD_COLS]
    if HAS_HARDWARE and _lcd:
        try:
            _lcd.cursor_pos = (1, 0)
            # Pad with spaces to clear old text
            _lcd.write_string(text.ljust(LCD_COLS))
        except Exception as e:
            print(f"[LCD] Update error: {e}")
    else:
        sys.stdout.write(f"\r│ {text:<16} │")
        sys.stdout.flush()


def wait_for_rfid(timeout=None):
    """Block until an RFID tag is scanned. Returns tag UID as string.
    Uses read_id_no_block to read raw serial UID without requiring sector key authentication.
    """
    if HAS_HARDWARE and _reader:
        try:
            start_time = time.time()
            while True:
                id = _reader.read_id_no_block()
                if id:
                    return str(id).strip()
                if timeout and (time.time() - start_time) > timeout:
                    return None
                time.sleep(0.04)
        except Exception as e:
            print(f"[RFID ERROR] {e}")
            return None
    else:
        # Simulation
        return input("\n>>> [RFID] Enter tag UID manually (or press Enter to cancel): ").strip()


def wait_for_rfid_or_button():
    """Wait for either an RFID tag OR a button press. Returns dict {'type': 'rfid'|'button', 'value': str}"""
    if HAS_HARDWARE:
        last_a = GPIO.input(BTN_A_PIN)
        last_b = GPIO.input(BTN_B_PIN)
        
        while True:
            curr_a = GPIO.input(BTN_A_PIN)
            curr_b = GPIO.input(BTN_B_PIN)
            
            # Detect rising edge (LOW -> HIGH)
            if curr_a == GPIO.HIGH and last_a == GPIO.LOW:
                time.sleep(0.05) # Debounce
                if GPIO.input(BTN_A_PIN) == GPIO.HIGH:
                    return {'type': 'button', 'value': 'a'}
                    
            if curr_b == GPIO.HIGH and last_b == GPIO.LOW:
                time.sleep(0.05) # Debounce
                if GPIO.input(BTN_B_PIN) == GPIO.HIGH:
                    return {'type': 'button', 'value': 'b'}
                    
            last_a = curr_a
            last_b = curr_b
            
            # Check RFID
            if _reader:
                try:
                    id = _reader.read_id_no_block()
                    if id:
                        return {'type': 'rfid', 'value': str(id).strip()}
                except Exception as e:
                    print(f"[RFID WARN] {e}")
            
            time.sleep(0.01)
    else:
        # Simulation
        print("\n>>> [IDLE] Enter tag UID manually, or press 'a'/'b' for buttons:")
        import select
        while True:
            ready, _, _ = select.select([sys.stdin], [], [], 0.5)
            if ready:
                val = sys.stdin.readline().strip().lower()
                if val in ['a', 'b']:
                    return {'type': 'button', 'value': val}
                elif val:
                    return {'type': 'rfid', 'value': val.upper()}


def wait_for_button(prompt, valid_keys=None):
    """Block until BTN_A or BTN_B is pressed."""
    if HAS_HARDWARE:
        last_a = GPIO.input(BTN_A_PIN)
        last_b = GPIO.input(BTN_B_PIN)
        
        while True:
            curr_a = GPIO.input(BTN_A_PIN)
            curr_b = GPIO.input(BTN_B_PIN)
            
            if curr_a == GPIO.HIGH and last_a == GPIO.LOW:
                if valid_keys is None or 'a' in valid_keys:
                    time.sleep(0.05)
                    if GPIO.input(BTN_A_PIN) == GPIO.HIGH:
                        return 'a'
                        
            if curr_b == GPIO.HIGH and last_b == GPIO.LOW:
                if valid_keys is None or 'b' in valid_keys:
                    time.sleep(0.05)
                    if GPIO.input(BTN_B_PIN) == GPIO.HIGH:
                        return 'b'
                        
            last_a = curr_a
            last_b = curr_b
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
        last_a = GPIO.input(BTN_A_PIN)
        last_b = GPIO.input(BTN_B_PIN)
        
        start_time = time.time()
        while time.time() - start_time < timeout:
            curr_a = GPIO.input(BTN_A_PIN)
            curr_b = GPIO.input(BTN_B_PIN)
            
            if curr_a == GPIO.HIGH and last_a == GPIO.LOW:
                time.sleep(0.05)
                if GPIO.input(BTN_A_PIN) == GPIO.HIGH:
                    return 'a'
                    
            if curr_b == GPIO.HIGH and last_b == GPIO.LOW:
                time.sleep(0.05)
                if GPIO.input(BTN_B_PIN) == GPIO.HIGH:
                    return 'b'
                    
            last_a = curr_a
            last_b = curr_b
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
        if _lcd:
            try:
                _lcd.clear()
                _lcd.backlight_enabled = False
            except Exception:
                pass
        GPIO.cleanup()
