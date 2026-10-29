#!/usr/bin/env python3
import sys
import os

SCRIPT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_DIR = os.path.dirname(SCRIPT_DIR)
VENV_PYTHON = os.path.join(PROJECT_DIR, "venv", "bin", "python3")

# Auto-switch to virtual environment python if available
if os.path.exists(VENV_PYTHON) and sys.executable != VENV_PYTHON:
    os.execv(VENV_PYTHON, [VENV_PYTHON] + sys.argv)

# Add the pi-appliance directory to the Python path
sys.path.insert(0, PROJECT_DIR)

from app.hardware import setup_hardware, cleanup_hardware, display, wait_for_button

def main():
    print("Setting up hardware...")
    setup_hardware()
    
    display("Button Test", "Press A or B...")
    print("\n" + "="*40)
    print(" BUTTON TEST SCRIPT")
    print("="*40)
    print("Press Button A or B on your hardware.")
    print("Press Ctrl+C to exit.\n")
    
    try:
        while True:
            # Wait for either button to be pressed
            btn = wait_for_button("Waiting")
            btn_upper = btn.upper()
            
            # Display on terminal
            print(f">>> BUTTON {btn_upper} PRESSED! <<<")
            
            # Display on the LCD screen
            display("Button Pressed:", f"--> {btn_upper} <--")
            
    except KeyboardInterrupt:
        print("\n\nExiting test...")
    finally:
        cleanup_hardware()

if __name__ == "__main__":
    main()
