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

Once your circuit is built and you have booted up the Raspberry Pi, follow these exact steps to make the system run automatically.

### Step 1: Enable Hardware Interfaces
The Raspberry Pi needs to be told to allow the screen and RFID reader to talk to it.
1. Open a terminal on the Pi and run: `sudo raspi-config`
2. Go to **Interface Options**.
3. Select **I2C** and enable it.
4. Select **SPI** and enable it.
5. Exit and reboot if it asks you to.

### Step 2: Put the Files in the Right Place
1. Copy this entire `pi-appliance` folder onto your Raspberry Pi.
2. Move it to the `/opt/` directory and rename it so the exact path is `/opt/attendance-appliance`.
   *(Command: `sudo mv pi-appliance /opt/attendance-appliance`)*

### Step 3: Run the Setup Scripts
Now, you will install the required software and tell the Pi to run this program every time it turns on.

Open a terminal and run these commands one by one:

```bash
# 1. Go into the folder
cd /opt/attendance-appliance

# 2. Run the setup script. This installs Python libraries, sets up the virtual environment, and installs WiFi tools.
# (This will take a few minutes. Make sure the Pi is connected to the internet!)
sudo ./scripts/setup.sh

# 3. Install the background service. This makes the code start automatically on boot.
sudo ./scripts/install_service.sh
```

### Step 4: You're Done!
The Raspberry Pi is now fully configured. 
- You can manually start the system right now by typing: `sudo systemctl start attendance-appliance.service`
- Or, you can just unplug the Pi and plug it back in. It will boot up, turn on the OLED screen, and wait for a teacher to scan their RFID tag!
