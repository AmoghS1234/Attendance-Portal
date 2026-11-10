# Raspberry Pi Attendance Appliance: Setup & Wiring Guide

This document contains everything you need to physically wire the components to your Raspberry Pi, initialize the software, and scale the network to support classes of up to **200+ students**.

---

## PART 1: Circuit Wiring Guide

Look at your Raspberry Pi. The GPIO pins are the two rows of 20 metal spikes. 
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
We need two push buttons. You don't need external resistors; the code enables the Raspberry Pi's internal pull-down/pull-up resistors.

**Button A (The "Start / Accept" Button):**
1. Connect one leg of Button A to **Physical Pin 13** (GPIO 27).
2. Connect the other leg to any **3.3V Power** pin (e.g., Physical Pin 1 or 17).

**Button B (Cancel / Reject):**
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
2. Installs required system packages (`hostapd`, `dnsmasq`, `nftables`, `i2c-tools`, `python3-venv`).
3. Tunes Linux kernel network stack for high client density (neighbor ARP tables and socket queues).
4. Creates a dedicated Python virtual environment (`venv`) and installs `flask`, `gunicorn`, `supabase`, etc.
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

---

## PART 3: Scaling to 200 Students (High-Density Network Guide)

### Why did phones get the "Wi-Fi limit reached" error?
The Raspberry Pi (Pi 3B, 3B+, 4B, and 5) uses a built-in Broadcom/Cypress Wi-Fi chip (`BCM43438` / `BCM43455` / `CYW43455`).

1. **Hardware / Firmware Association Limit**:
   The proprietary Broadcom firmware loaded by the Linux kernel has a hard-coded limit of **8 to 10 concurrent associated client stations (STAs)**. When the 9th or 11th device attempts to associate, the radio chip firmware rejects the request with 802.11 status code 17 (`WLAN_STATUS_AP_UNABLE_TO_HANDLE_NEW_STA`), causing smartphones to immediately display **"Wi-Fi limit reached"** or **"Network is full"**.
2. **RF Physics Constraints**:
   The built-in chip has a single, low-power PCB trace antenna (1x1 SISO). In 802.11 Wi-Fi, 200 smartphones in the same room attempting to connect to a single 2.4GHz 1x1 antenna will cause severe RF packet collision, airtime starvation, and dropouts.
3. **The Pi Itself is Powerful Enough**:
   The Raspberry Pi quad-core processor and Gigabit Ethernet port can comfortably handle **500+ simultaneous students**. The bottleneck is strictly the on-board Wi-Fi radio.

---

### Solution 1: External Access Point via Ethernet (Recommended for 200 Students)

> [!TIP]
> This is the enterprise industry standard used in university lecture halls and conference centers. It allows all 200 students to connect to Wi-Fi at the exact same second without queuing.

```
┌─────────────────────────────────┐           ┌────────────────────────────────┐
│  200 Students' Smartphones      │           │  Raspberry Pi Appliance        │
│  (Connect simultaneously via    │ ◄──Wi-Fi──┤  - DHCP Server (/23, 500 IPs)  │
│   2.4GHz & 5GHz Dual-Band)      │           │  - DNS Hijacker (Captive)      │
└────────────────┬────────────────┘           │  - Gunicorn Multi-Threaded WSGI│
                 │                            └───────────────┬────────────────┘
                 ▼                                            ▲
┌───────────────────────────────────────────────┐             │
│ External Access Point / Wi-Fi Router          │             │
│ (TP-Link Omada / UniFi / Any Dual-Band Router)├─ CAT6 Cable ┘
│ In "Access Point Mode" (SSID: ATTENDANCE)     │ (to eth0 port)
└───────────────────────────────────────────────┘
```

#### How to Set Up:
1. **Hardware**: Any Dual-Band Wi-Fi 6 or AC router / Access Point (e.g. TP-Link Archer C6, TP-Link Omada EAP225/EAP610, Ubiquiti UniFi, or any standard college router).
2. **Connect**:
   - Set the router/AP to **Access Point (AP) Mode** (disable its internal DHCP server).
   - Set the SSID to `ATTENDANCE` (open, or matching your desired network name).
   - Plug an Ethernet cable from the AP/router LAN port directly into the Raspberry Pi's **`eth0` Ethernet port**.
3. **Configure Appliance**:
   Edit `pi-appliance/.env`:
   ```bash
   WIFI_INTERFACE=eth0
   ```
4. **How It Works**:
   - The external AP handles 200+ simultaneous RF radio connections across dual-band channels.
   - The Raspberry Pi assigns 200 IP addresses in under 2 seconds via `dnsmasq` over the `/23` subnet (500 available IPs).
   - The high-concurrency Gunicorn WSGI server handles all captive portal submissions instantly.

---

### Solution 2: High-Density Dual-Band USB Wi-Fi Adapter

If you want a portable single-box appliance without an external router:
1. Plug a dual-band USB Wi-Fi adapter (e.g. **MediaTek MT7612U** or **Realtek RTL8812AU** with external antennas) into one of the Pi's USB ports.
2. The Linux kernel assigns this as `wlan1`.
3. In `pi-appliance/.env`, set:
   ```bash
   WIFI_INTERFACE=wlan1
   ```
4. These adapters support 32 to 64+ concurrent stations with dual-band 5GHz transmission, drastically increasing capacity over the built-in chip.

---

### Solution 3: Pure On-Board Wi-Fi with Rapid Station Cycling (No Extra Hardware)

If you must use only the built-in Raspberry Pi Wi-Fi (`wlan0`) with no extra hardware:

Because the onboard Broadcom chip can only hold ~8–10 stations at the exact same physical millisecond, the software operates as an ultra-fast **revolving door**:

1. **Instant Auto-Mark for Known Devices (`AUTO_MARK_KNOWN_MAC=True`)**:
   - In `pi-appliance/.env`, toggle `AUTO_MARK_KNOWN_MAC=True` (enabled by default).
   - When a student whose phone MAC address is already in the database connects to Wi-Fi:
     - The captive portal immediately identifies their device.
     - Their attendance is instantly logged in the database without asking them to type anything.
     - The phone displays an animated green checkmark ✓, their full name, and their USN.
     - A 2-second visual countdown is shown: *"Disconnecting in 2s to free slot for next student..."*.
     - The device is automatically kicked from the AP after 2s, vacating the radio slot for the next student.
   - **Throughput**: Each student occupies the Wi-Fi for only ~2.5 seconds total. With 8 association slots, the appliance can cycle through **~200 students in under 60–90 seconds!**
2. **First-Time / Unrecognized Device Flow**:
   - If a student is connecting from a new phone or for the first time, they see the standard USN input form.
   - When they tap **Submit**, their device MAC is automatically linked to their USN in `device_registry`.
   - From their second class onwards, they are auto-recognized in 2 seconds!
3. **Active Station Sweep Daemon**:
   - Every 2 seconds during the session countdown, `sweep_stale_stations()` checks the AP association list. Any station that has already marked attendance is immediately evicted so it cannot hog an association slot.
4. **Aggressive Inactivity Eviction (`ap_max_inactivity=20`)**:
   - Devices that connect but do not submit within 20 seconds are automatically disconnected.
5. **Expanded `/23` Subnet (500+ Usable IPs)**:
   - DHCP pool ranges from `192.168.4.10` to `192.168.5.250` with `dhcp-lease-max=1000` and fast 2-minute leases.
6. **Dynamic SSID to Stop Pocket Hoarding (`USE_DYNAMIC_SSID=True`)**:
   - In `pi-appliance/.env`, set `USE_DYNAMIC_SSID=True`.
   - This appends the class name to the SSID (e.g., `Attendance ISE-5A`), preventing phones from students in previous periods from auto-connecting in their pockets and taking up the 8 slots.
7. **Firmware Optimization**:
   - `setup.sh` checks for the official Cypress/Broadcom `-minimal.bin` firmware variant (which strips out Wi-Fi direct/mesh buffers) to boost the raw association ceiling from ~8 up to ~19 stations.
