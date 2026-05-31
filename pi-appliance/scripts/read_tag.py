#!/usr/bin/env python3
import sys
import os
import time

# Ensure project root is on the path
sys.path.insert(0, os.path.dirname(os.path.dirname(os.path.abspath(__file__))))

from app.hardware import setup_hardware, wait_for_rfid, cleanup_hardware

def main():
    setup_hardware()
    print("\n" + "═" * 50)
    print("  RFID TAG READER UTILITY")
    print("═" * 50)
    print("\n>>> Please tap your RFID card on the reader now...")
    
    try:
        uid = wait_for_rfid()
        if uid:
            print(f"\n✅ Successfully read tag!")
            print(f"UID: {uid}")
            print("\nCopy the UID above and paste it into the Web Dashboard.")
        else:
            print("\n❌ Failed to read tag.")
    except KeyboardInterrupt:
        print("\nCancelled.")
    finally:
        cleanup_hardware()

if __name__ == "__main__":
    main()
