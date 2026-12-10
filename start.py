#!/usr/bin/env python3
"""Lazem Blox — tiny local server, no install needed.

Double-click index.html works for single player. Run this when you want:
  - two windows / two devices on the same Wi-Fi to play in the same room
  - the browser to behave like a real website (some features need http://)

    python start.py            # then open http://localhost:8000
    python start.py 9000       # custom port
"""
import http.server
import socket
import socketserver
import sys
import os

PORT = int(sys.argv[1]) if len(sys.argv) > 1 else 8000
os.chdir(os.path.dirname(os.path.abspath(__file__)))


class Handler(http.server.SimpleHTTPRequestHandler):
    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, fmt, *args):
        pass


def lan_ip():
    s = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
    try:
        s.connect(("8.8.8.8", 80))
        return s.getsockname()[0]
    except Exception:
        return "127.0.0.1"
    finally:
        s.close()


if __name__ == "__main__":
    socketserver.TCPServer.allow_reuse_address = True
    with socketserver.ThreadingTCPServer(("0.0.0.0", PORT), Handler) as httpd:
        print("Lazem Blox شغالة:")
        print("  انت:      http://localhost:%d" % PORT)
        print("  الشبكة:   http://%s:%d" % (lan_ip(), PORT))
        print("  (Ctrl+C عشان تقفل)")
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            print("\nقفلت.")
