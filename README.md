# Attendance System & Portal

A comprehensive hardware-and-cloud attendance system built for educational institutions. It is designed to be highly secure, prevent proxy attendance, and work reliably even when the hardware appliance doesn't have a stable internet connection.

This repository is split into two distinct parts:

## 1. The Raspberry Pi Appliance (`/pi-appliance`)
The physical device that teachers carry into the classroom. 
- Written in Python (Flask) and runs entirely locally on a Raspberry Pi.
- Broadcasts its own captive portal WiFi hotspot (`ATTENDANCE`).
- Uses a physical RFID scanner to authenticate teachers and start sessions.
- Built to be **Offline-First**: downloads necessary metadata (tags, classes, student lists) when internet is available, then runs the attendance session completely offline.
- **To deploy:** Copy the `pi-appliance` folder to your Raspberry Pi, place it in `/home/pi/Attendance-Portal` (or similar), and run `sudo ./scripts/setup.sh`. Check `HARDWARE_SETUP.md` for circuit wiring.

## 2. The Cloud Website (`/website`)
A unified web platform serving Administrators, Teachers, and Students.
- Built with React + TypeScript + TailwindCSS and designed for Vercel.
- Uses Supabase as the backend database and authentication provider.
- **Admin Features:** Manage classes, subjects, students, device MAC addresses, RFID tags, and view all raw session data.
- **Teacher Features:** A beautiful digital "Attendance Book" with automatic percentage calculation and one-click Excel (`.xlsx`) export functionality.
- **Student Features:** A secure, password-less (USN-only) portal displaying per-subject attendance percentages, progress bars, and recent class activity.
- **To deploy:** Run `npm run build` and deploy to Vercel.

## Architecture & Security
- **Strict Device Locking:** A student's USN is permanently bound to their specific phone's MAC address. The Pi appliance rejects unregistered devices or devices attempting to log in for multiple USNs.
- **Secure Student Access:** Instead of exposing tables via public Row Level Security (RLS) policies, student access is tightly controlled via server-side Supabase Database Functions (`SECURITY DEFINER`). Students can only query their own data.
- **Data Protection:** The Raspberry Pi never downloads administrative credentials or passwords. If the device is lost or stolen, no sensitive cloud credentials are compromised.

## Database Setup
All migrations have been consolidated into a single master schema file.
1. Create a Supabase project.
2. Execute `db-migrations/supabase_schema.sql` in your Supabase SQL Editor to initialize all tables, custom types, RLS policies, and server-side RPC functions.
3. Configure your `.env` variables in both the `website/` and `pi-appliance/` directories using your Supabase URL and keys.
