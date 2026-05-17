# Hardware Setup & Wiring Guide

This guide details how to wire the physical components of the Attendance Appliance to the Raspberry Pi.

## Required Components
- 1x Raspberry Pi (3B+, 4, or Zero 2 W recommended)
- 1x RC522 RFID SPI Module
- 1x 0.96" I2C OLED Display (SSD1306)
- 2x Push Buttons (Momentary)
- Jumper Wires

---

## 1. I2C OLED Display (SSD1306)

Connects via the standard I2C bus (I2C1).

| OLED Pin | Raspberry Pi Pin | Pin Number |
|----------|------------------|------------|
| VCC      | 3.3V Power       | 1 or 17    |
| GND      | Ground           | 6, 9 or 14 |
| SCL      | GPIO 3 (SCL)     | 5          |
| SDA      | GPIO 2 (SDA)     | 3          |

---

## 2. SPI RC522 RFID Reader

Connects via the primary SPI bus (SPI0).

| RC522 Pin | Raspberry Pi Pin | Pin Number |
|-----------|------------------|------------|
| 3.3V      | 3.3V Power       | 1 or 17    |
| RST       | GPIO 25          | 22         |
| GND       | Ground           | 6, 9 or 14 |
| MISO      | GPIO 9 (MISO)    | 21         |
| MOSI      | GPIO 10 (MOSI)   | 19         |
| SCK       | GPIO 11 (SCLK)   | 23         |
| SDA / NSS | GPIO 8 (CE0)     | 24         |

*(Note: Ensure you use 3.3V. Using 5V will permanently damage the RC522 and the Pi).*

---

## 3. Physical Buttons

We use internal Pull-Up resistors in the software, so the buttons should be wired to connect the GPIO pin directly to Ground when pressed. **No external resistors are needed.**

### Button A (Start / Accept / Retry)
- **Pin 1:** GPIO 17 (Pin 11)
- **Pin 2:** Ground (Pin 14 or any ground)

### Button B (Cancel / Reject)
- **Pin 1:** GPIO 27 (Pin 13)
- **Pin 2:** Ground (Pin 20 or any ground)

---

## Testing

If you run `python3 appliance.py` on the Raspberry Pi:
1. It will automatically detect `RPi.GPIO` and the other libraries.
2. If it fails to import them, it will fall back to "SIMULATION mode" and ask you to type the inputs via the keyboard.

Ensure I2C and SPI are enabled on your Raspberry Pi:
```bash
sudo raspi-config
# Go to Interface Options -> Enable I2C
# Go to Interface Options -> Enable SPI
# Reboot
```
