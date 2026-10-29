from flask import Blueprint, render_template, request, redirect, jsonify
from app.config import Config
from app.services.attendance import mark_attendance, get_active_session, get_session_count, has_marked_attendance
from app.services.network import get_mac_address

portal_bp = Blueprint('portal', __name__)

# ── Captive Portal Universal Interceptor ──────────────────────────────────

@portal_bp.before_app_request
def captive_portal_intercept():
    """Intercept all foreign-domain HTTP requests and redirect or spoof success."""
    host = request.host.split(':')[0]

    # Let requests to the AP IP proceed normally
    if host in (Config.AP_IP, '127.0.0.1', 'localhost'):
        return None

    # Static assets and API
    if request.path.startswith('/static/') or request.path == '/captive-portal-api':
        return None

    # Check if the user has already marked attendance
    session = get_active_session()
    client_ip = request.remote_addr
    mac = get_mac_address(client_ip)
    
    is_authenticated = False
    if session and has_marked_attendance(session['id'], mac, client_ip):
        is_authenticated = True

    # If authenticated, spoof the exact success response the OS expects
    # so it thinks the internet is working and closes the portal popup.
    if is_authenticated:
        path = request.path
        if 'generate_204' in path:  # Android / ChromeOS
            return '', 204
        elif 'hotspot-detect.html' in path or 'success.html' in path:  # Apple macOS/iOS
            return '<HTML><HEAD><TITLE>Success</TITLE></HEAD><BODY>Success</BODY></HTML>', 200
        elif 'connecttest.txt' in path:  # Windows 10+
            return 'Microsoft Connect Test', 200
        elif 'ncsi.txt' in path:  # Legacy Windows
            return 'Microsoft NCSI', 200
        elif 'check_network_status.txt' in path:  # GNOME NetworkManager
            return 'NetworkManager is online', 200
        elif 'networkcheck' in host:  # KDE Plasma
            return 'OK', 200
        elif 'canonical.html' in path:  # Firefox
            return '<meta http-equiv="refresh" content="0;url=https://support.mozilla.org/kb/captive-portal"/>', 200
        
        # Fallback for unknown probes from authenticated users
        return '', 200

    # If NOT authenticated, return the universal 302 redirect.
    # ALL devices (Apple, Android, Windows) treat a 302 redirect as a captive portal trigger.
    return redirect(f"http://{Config.AP_IP}/", code=302)


# ── RFC 8910 Captive Portal API ─────────────────────────────────────────

@portal_bp.route('/captive-portal-api')
def captive_portal_api():
    """RFC 8910 Captive Portal API endpoint."""
    response = jsonify({
        "captive": True,
        "user-portal-url": f"http://{Config.AP_IP}/"
    })
    response.headers['Content-Type'] = 'application/captive+json'
    return response


# ── Global 404 Handler ──────────────────────────────────────────────────

@portal_bp.app_errorhandler(404)
def handle_404(e):
    """Fallback: any unknown route on our own IP redirects to index."""
    return redirect(f"http://{Config.AP_IP}/", code=302)


# ── Student-facing pages ────────────────────────────────────────────────

import re

@portal_bp.route('/')
def index():
    """Main attendance form page."""
    session = get_active_session()
    if not session:
        return render_template('portal/inactive.html')

    count = get_session_count(session['id'])
    return render_template('portal/index.html', session=session, student_count=count)


@portal_bp.route('/submit', methods=['POST'])
def submit():
    """Handle attendance form submission."""
    usn = request.form.get('usn', '').strip().upper()

    session = get_active_session()
    if not session:
        return render_template('portal/inactive.html')

    count = get_session_count(session['id'])

    # Validate inputs
    if not usn:
        return render_template('portal/index.html',
                               error="Please enter your USN",
                               session=session, student_count=count)
    
    # USN / Student ID Format Validation (letters, numbers, hyphens, slashes)
    if not re.match(r'^[A-Z0-9\-_/]{3,25}$', usn):
        return render_template('portal/index.html',
                               error="Invalid USN format. Please enter a valid University Seat Number.",
                               usn=usn, session=session, student_count=count)

    # Get MAC address from ARP table
    client_ip = request.remote_addr
    mac = get_mac_address(client_ip)

    # Mark attendance (strict checks — unknown USNs/MACs are rejected)
    success, message = mark_attendance(session['id'], usn, mac, client_ip)

    if success:
        # Kick the student off the WiFi so they can't proxy for someone else
        # We run this in a background thread with a delay so they can actually
        # see the "success.html" page before their WiFi connection drops.
        if mac:
            import threading
            import time
            import subprocess
            def deauth():
                # 1s gives the client browser enough time to receive and render success.html
                # while quickly recycling the Wi-Fi station slot for the next student
                time.sleep(1)
                try:
                    interface = Config.WIFI_INTERFACE
                    # Try both deauthenticate and disassociate to ensure the device is kicked
                    # hostapd_cli requires lowercase MAC addresses
                    subprocess.run(['sudo', 'hostapd_cli', '-i', interface, 'deauthenticate', mac.lower()], check=False)
                    subprocess.run(['sudo', 'hostapd_cli', '-i', interface, 'disassociate', mac.lower()], check=False)
                except Exception as e:
                    print(f"Failed to deauthenticate {mac}: {e}")
            
            threading.Thread(target=deauth, daemon=True).start()
            
        return render_template('portal/success.html', usn=usn)
    else:
        return render_template('portal/index.html',
                               error=message, usn=usn,
                               session=session, student_count=count)


@portal_bp.route('/override_submit', methods=['POST'])
def override_submit():
    """Handle device override submission fallback."""
    session = get_active_session()
    if not session:
        return render_template('portal/inactive.html')
    count = get_session_count(session['id'])
    return render_template('portal/index.html',
                           error="Device override is only available via online web dashboard.",
                           session=session, student_count=count)

