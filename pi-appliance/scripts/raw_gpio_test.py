#!/usr/bin/env python3
import time
import RPi.GPIO as GPIO

# Pins
BTN_A_PIN = 27  # Physical Pin 13
BTN_B_PIN = 17  # Physical Pin 11

def main():
    print("Initializing Raw GPIO Test...")
    GPIO.setmode(GPIO.BCM)
    GPIO.setwarnings(False)
    
    # Setup pins with internal pull-ups
    GPIO.setup(BTN_A_PIN, GPIO.IN, pull_up_down=GPIO.PUD_UP)
    GPIO.setup(BTN_B_PIN, GPIO.IN, pull_up_down=GPIO.PUD_UP)
    
    print("="*40)
    print(" RAW GPIO STATE TEST")
    print("="*40)
    print("Both pins should read '1' (HIGH) when NOT pressed.")
    print("When you connect the pin to Ground, it should drop to '0' (LOW).")
    print("Press Ctrl+C to exit.\n")
    
    try:
        while True:
            val_a = GPIO.input(BTN_A_PIN)
            val_b = GPIO.input(BTN_B_PIN)
            print(f"Button A (Pin 13 / GPIO 27): {val_a}  |  Button B (Pin 11 / GPIO 17): {val_b}")
            time.sleep(0.5)
    except KeyboardInterrupt:
        print("\nExiting...")
    finally:
        GPIO.cleanup()

if __name__ == "__main__":
    main()
