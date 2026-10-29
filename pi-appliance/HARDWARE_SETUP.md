# Raspberry Pi Attendance Appliance: Setup & Wiring Guide

This document contains everything you need to physically wire the components to your Raspberry Pi and initialize the software.

---

## PART 1: Circuit Wiring Guide

This section is written for total beginners. Look at your Raspberry Pi. The GPIO pins are the two rows of 20 metal spikes. 
**Pin 1** is the pin closest to the SD card slot (on the inside row).

> [!WARNING]
> ALWAYS turn off the Raspberry Pi and unplug it from power before connecting wires. Connecting wires while powered on can fry the Pi.

### Component 1: 1602 LCD Screen (I2C)
This uses 4 wires. It's an I2C device (usually address 0x27 or 0x3F).

1. Connect LCD **VCC** -> to **Physical Pin 1** (3.3V Power) or **Physical Pin 2/4** (5V Power)
   *(Note: Most 1602 LCDs need 5V to run the backlight brightly. Try 5V if 3.3V is too dim).*
2. Connect LCD **GND** -> to **Physical Pin 9** (Ground)
3. Connect LCD **SCL** -> to **Physical Pin 5** (GPIO 3)
4. Connect LCD **SDA** -> to **Physical Pin 3** (GPIO 2)

### Component 2: RFID Reader (RC522)
This uses 7 wires. It's an SPI device.

1. Connect RC522 **3.3V** -> to **Physical Pin 17** (3.3V Power)
   *(CRITICAL: Do NOT connect to 5V. It will permanently destroy the RC522).*
2. Connect RC522 **RST** -> to **Physical Pin 22** (GPIO 25)
3. Connect RC522 **GND** -> to **Physical Pin 6** (Ground)
4. Connect RC522 **MISO** -> to **Physical Pin 21** (GPIO 9)
5. Connect RC522 **MOSI** -> to **Physical Pin 19** (GPIO 10)
6. Connect RC522 **SCK** -> to **Physical Pin 23** (GPIO 11)
7. Connect RC522 **SDA** (or NSS) -> to **Physical Pin 24** (GPIO 8)

### Component 3: The Physical Buttons
We need two push buttons. You don't need resistors; the code uses the Raspberry Pi's internal resistors.
Each button has two legs. It doesn't matter which leg goes where.

**Button A (The "Start / Accept" Button):**
1. Connect one leg of Button A to **Physical Pin 13** (GPIO 27).
2. Connect the other leg to any **3.3V Power** pin (e.g., Physical Pin 1 or 17).

### Button B (Cancel / Reject)
1. Connect one leg of Button B to **Physical Pin 11** (GPIO 17).
2. Connect the other leg to any **3.3V Power** pin (e.g., Physical Pin 1 or 17).

---

## PART 2: Initializing the Raspberry Pi

Once your circuit is built and you have booted up the Raspberry Pi, initializing the system takes just one automated step.

### Step 1: Clone or Copy the Repository
Copy the `pi-appliance` folder onto your Raspberry Pi (any folder, e.g. `/home/pi/pi-appliance` or `/opt/attendance-appliance`).

### Step 2: Run the Unified Initializer
Open a terminal, enter the folder, and run:

```bash
cd pi-appliance

# Run the unified setup script as root:
sudo ./setup.sh
```

**What this automated script does for you:**
1. Automatically detects and enables Raspberry Pi hardware interfaces (`I2C` and `SPI`).
2. Installs all required packages (`hostapd`, `dnsmasq`, `nftables`, `i2c-tools`, `python3-venv`).
3. Disables conflicting standalone background services.
4. Creates a dedicated Python virtual environment (`venv`) and installs all dependencies.
5. Dynamically detects the installation path and installs `/etc/systemd/system/attendance.service`.
6. Enables the background service to start automatically on every boot.

### Step 3: Configure Credentials
Make sure your `.env` file in `pi-appliance/` contains your Supabase credentials:
```bash
cp .env.example .env
nano .env
```
Fill in `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY`.

### Step 4: Verification & Commands
- **Start service now:**
  ```bash
  sudo systemctl start attendance.service
  ```
- **Check service status:**
  ```bash
  sudo systemctl status attendance.service
  ```
- **View live real-time logs:**
  ```bash
  sudo journalctl -u attendance.service -f
  ```
- **Or run interactively in terminal:**
  ```bash
  sudo ./scripts/start.sh
  ```
