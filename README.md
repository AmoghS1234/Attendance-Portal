# Offline-First Attendance System

A comprehensive hardware-and-cloud attendance system built for educational institutions. It is designed to be highly secure, prevent proxy attendance, and work reliably even when the hardware appliance doesn't have a stable internet connection.

This repository is split into two distinct parts:

## 1. The Raspberry Pi Appliance (`/pi-appliance`)
The physical device that teachers carry into the classroom. 
- Written in Python (Flask) and runs entirely locally.
- Broadcasts its own captive portal WiFi hotspot (`ATTENDANCE`).
- Uses a physical RFID scanner to authenticate teachers and start sessions.
- **To deploy:** Copy the `pi-appliance` folder to your Raspberry Pi, place it in `/opt/attendance-appliance`, and run `sudo ./scripts/setup.sh`. Check `HARDWARE_SETUP.md` for circuit wiring.

## 2. The Cloud Admin Portal (`/admin-portal`)
The central management dashboard for administrators.
- Built with React + TypeScript and designed for Vercel.
- Uses Supabase as the backend database.
- Admins use this to pre-register student devices (MAC addresses), assign RFID tags to teachers, and export attendance records.
- **To deploy:** Run `npm run build` and deploy to Vercel. Ensure `vercel.json` is at the root of your deployment.

## Architecture & Security
- **Strict Device Locking:** A student's USN is permanently bound to their specific phone's MAC address. The appliance rejects unregistered devices or devices attempting to log in for multiple USNs.
- **Offline-First:** The appliance downloads the necessary metadata (tags, classes, student lists) when internet is available, then runs the actual attendance session completely offline via its own hotspot.
- **Data Protection:** The Raspberry Pi never downloads administrative credentials or passwords. If the device is lost or stolen, no sensitive cloud credentials are compromised.

## Database
Execute `supabase_schema.sql` in your Supabase SQL Editor to initialize the required tables, types, and Row Level Security (RLS) policies.
