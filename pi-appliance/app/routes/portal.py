from flask import Blueprint, render_template, request, redirect, jsonify, make_response
from app.config import Config
from app.database import get_db
from app.services.attendance import (
    mark_attendance, get_active_session, get_session_count,
    has_marked_attendance, get_registered_student_by_mac
)
from app.services.network import get_mac_address, deauthenticate_client
import threading
import time
import re

portal_bp = Blueprint('portal', __name__)


def _no_cache(response):
    """Attach strict no-cache headers so captive probes and portal pages never cache."""
    response.headers['Cache-Control'] = 'no-store, no-cache, must-revalidate, max-age=0'
    response.headers['Pragma'] = 'no-cache'
    return response


def _is_captive_probe_ua():
    """Return True if the request comes from a headless OS background probe daemon."""
    ua = request.headers.get('User-Agent', '')
    return any(tok in ua for tok in ('CaptiveNetworkSupport', 'wispr', 'Dalvik', 'ConnectivityCheck'))


def _async_deauth(mac, delay=3.0):
    """Safely kick a student station in the background to free the AP slot.

    Default delay is 3.0s so the student has sufficient time to clearly view
    the animated green tick mark and confirmation details before disconnect.
    """
    if not mac:
        return

    def worker():
        time.sleep(delay)
        deauthenticate_client(mac)

    threading.Thread(target=worker, daemon=True).start()


# ── Captive Portal Universal Interceptor ──────────────────────────────────

@portal_bp.before_app_request
def captive_portal_intercept():
    """Intercept all foreign-domain HTTP requests and redirect or spoof success."""
    host = request.host.split(':')[0]

    # Let requests to the AP IP proceed normally
    if host in (Config.AP_IP, '127.0.0.1', 'localhost'):
        return None

    # Static assets, API, and form submissions (never 302-redirect POSTs or submit endpoints!)
    if (
        request.method == 'POST'
        or request.path.startswith('/static/')
        or request.path in ('/captive-portal-api', '/submit', '/override_submit')
    ):
        return None

    # Check if the user has already marked attendance
    session = get_active_session()
    client_ip = request.remote_addr
    mac = get_mac_address(client_ip)

    is_authenticated = False
    if session and has_marked_attendance(session['id'], mac, client_ip):
        is_authenticated = True

    # If already authenticated, spoof the exact response the OS probe expects
    # and schedule a background deauth so lingering phones do not hold AP slots.
    if is_authenticated:
        if mac:
            _async_deauth(mac, delay=3.0)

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
    # All major mobile OSs (iOS, Android, Windows) treat a 302 redirect
    # as the trigger to launch the Captive Portal Assistant browser.
    return _no_cache(redirect(f"http://{Config.AP_IP}/", code=302))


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

@portal_bp.route('/')
def index():
    """Main attendance landing page.

    Supports instant auto-marking for recognized device MACs (toggleable via .env).
    """
    session = get_active_session()
    if not session:
        return _no_cache(make_response(render_template('portal/inactive.html')))

    # Headless OS probe daemons (CaptiveNetworkSupport / WISPr / Dalvik) must NOT
    # auto-mark or trigger deauth silently before the visible CNA sheet opens.
    if _is_captive_probe_ua():
        probe_html = (
            '<!DOCTYPE html><html><head><title>Sign In</title></head>'
            '<body>Redirecting to Attendance Portal...</body></html>'
        )
        return _no_cache(make_response(probe_html, 200))

    client_ip = request.remote_addr
    mac = get_mac_address(client_ip)

    # 1. Already marked attendance in this session:
    if mac and has_marked_attendance(session['id'], mac, client_ip):
        student = get_registered_student_by_mac(mac)
        usn = student['usn'] if student else ''
        name = student['name'] if student else ''
        _async_deauth(mac, delay=3.0)
        return _no_cache(make_response(render_template(
            'portal/success.html',
            usn=usn,
            student_name=name,
            already_marked=True
        )))

    # 2. Auto-mark recognized device (toggleable via AUTO_MARK_KNOWN_MAC in .env):
    if Config.AUTO_MARK_KNOWN_MAC and mac:
        student = get_registered_student_by_mac(mac)
        if student:
            # Device belongs to a registered student — automatically record attendance!
            success, message = mark_attendance(session['id'], student['usn'], mac, client_ip)
            if success:
                # Kick in background after 3.0s so student sees the green tick mark
                _async_deauth(mac, delay=3.0)
                return _no_cache(make_response(render_template(
                    'portal/success.html',
                    usn=student['usn'],
                    student_name=student['name'],
                    auto_marked=True
                )))
            else:
                # Auto-mark failed (e.g. wrong batch or not enrolled) -> show form with specific error
                count = get_session_count(session['id'])
                return _no_cache(make_response(render_template(
                    'portal/index.html',
                    error=message,
                    usn=student['usn'],
                    session=session,
                    student_count=count
                )))

    # 3. Unrecognized device or manual mode: show input form
    count = get_session_count(session['id'])
    return _no_cache(make_response(render_template('portal/index.html', session=session, student_count=count)))


@portal_bp.route('/submit', methods=['POST'])
def submit():
    """Handle manual attendance form submission (for new devices or when auto-mark is off)."""
    usn = request.form.get('usn', '').strip().upper()

    session = get_active_session()
    if not session:
        return _no_cache(make_response(render_template('portal/inactive.html')))

    count = get_session_count(session['id'])

    # Validate inputs
    if not usn:
        return _no_cache(make_response(render_template(
            'portal/index.html',
            error="Please enter your USN",
            session=session,
            student_count=count
        )))

    # USN / Student ID Format Validation (letters, numbers, hyphens, slashes)
    if not re.match(r'^[A-Z0-9\-_/]{3,25}$', usn):
        return _no_cache(make_response(render_template(
            'portal/index.html',
            error="Invalid USN format. Please enter a valid University Seat Number.",
            usn=usn,
            session=session,
            student_count=count
        )))

    # Get MAC address from ARP table / dnsmasq leases
    client_ip = request.remote_addr
    mac = get_mac_address(client_ip)

    # Mark attendance (strict checks — unknown USNs/MACs are rejected)
    success, message = mark_attendance(session['id'], usn, mac, client_ip)

    if success:
        # Retrieve student name for display
        db = get_db()
        st_row = db.execute("SELECT name FROM students WHERE usn = ?", (usn,)).fetchone()
        db.close()
        student_name = st_row['name'] if st_row else ''

        # Kick student in background after 3.0s to allow them to view confirmation
        if mac:
            _async_deauth(mac, delay=3.0)

        return _no_cache(make_response(render_template('portal/success.html', usn=usn, student_name=student_name)))
    else:
        return _no_cache(make_response(render_template(
            'portal/index.html',
            error=message,
            usn=usn,
            session=session,
            student_count=count
        )))


@portal_bp.route('/override_submit', methods=['POST'])
def override_submit():
    """Handle device override submission fallback."""
    session = get_active_session()
    if not session:
        return _no_cache(make_response(render_template('portal/inactive.html')))
    count = get_session_count(session['id'])
    return _no_cache(make_response(render_template(
        'portal/index.html',
        error="Device override is only available via online web dashboard.",
        session=session,
        student_count=count
    )))
