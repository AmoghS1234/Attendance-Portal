"""
Lightweight TCP listener on port 443.

When a phone tries HTTPS, we accept the TCP connection and immediately
close it. This causes a fast failure so the browser falls back to HTTP
(which our Flask serves) rather than hanging on a timeout.

We intentionally do NOT attempt TLS — modern phones reject self-signed
certs outright. A fast TCP reset is the best we can do.
"""

import socket
import threading


def handle_client(conn):
    try:
        conn.settimeout(1)
        try:
            conn.recv(1024)
        except (socket.timeout, ConnectionResetError, BrokenPipeError):
            pass
    except Exception:
        pass
    finally:
        try:
            conn.close()
        except Exception:
            pass


def run(host="0.0.0.0", port=443):
    sock = socket.socket(socket.AF_INET, socket.SOCK_STREAM)
    sock.setsockopt(socket.SOL_SOCKET, socket.SO_REUSEADDR, 1)
    sock.bind((host, port))
    sock.listen(100)
    print(f"HTTPS sink listening on {host}:{port} (fast-close)")
    while True:
        try:
            conn, _ = sock.accept()
            t = threading.Thread(target=handle_client, args=(conn,), daemon=True)
            t.start()
        except Exception:
            pass


if __name__ == "__main__":
    run()
