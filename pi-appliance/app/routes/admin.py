import io
import os
import time
from functools import wraps

from flask import (Blueprint, render_template, request, redirect,
                   url_for, session, send_file)
from app.config import Config
from app.services.attendance import (
    create_session, end_session, get_active_session,
    get_session_attendance, get_all_sessions,
    export_csv
)

admin_bp = Blueprint('admin', __name__, url_prefix='/admin')

# Simple in-memory rate limiting
_login_attempts = {}


def login_required(f):
    """Decorator to protect admin routes with PIN auth."""
    @wraps(f)
    def decorated(*args, **kwargs):
        if not session.get('admin_logged_in'):
            return redirect(url_for('admin.login'))
        return f(*args, **kwargs)
    return decorated


def _check_rate_limit(ip):
    now = time.time()
    if ip in _login_attempts:
        attempts = [t for t in _login_attempts[ip] if now - t < Config.RATE_LIMIT_WINDOW]
        _login_attempts[ip] = attempts
        if len(attempts) >= Config.RATE_LIMIT_ATTEMPTS:
            return False
    return True


def _record_attempt(ip):
    if ip not in _login_attempts:
        _login_attempts[ip] = []
    _login_attempts[ip].append(time.time())


# ── Auth ────────────────────────────────────────────────────────────────

@admin_bp.route('/login', methods=['GET', 'POST'])
def login():
    if session.get('admin_logged_in'):
        return redirect(url_for('admin.dashboard'))

    if request.method == 'POST':
        ip = request.remote_addr
        if not _check_rate_limit(ip):
            return render_template('admin/login.html',
                                   error="Too many attempts. Wait a minute.")

        _record_attempt(ip)
        pin = request.form.get('pin', '')

        if pin == Config.TEACHER_PIN:
            session['admin_logged_in'] = True
            return redirect(url_for('admin.dashboard'))
        else:
            return render_template('admin/login.html', error="Invalid PIN")

    return render_template('admin/login.html')


@admin_bp.route('/logout')
def logout():
    session.pop('admin_logged_in', None)
    return redirect(url_for('admin.login'))


# ── Dashboard ───────────────────────────────────────────────────────────

@admin_bp.route('/')
@admin_bp.route('/dashboard')
@login_required
def dashboard():
    active_session = get_active_session()
    all_sessions = get_all_sessions()

    attendance = []
    count = 0
    if active_session:
        attendance = get_session_attendance(active_session['id'])
        count = len(attendance)

    return render_template('admin/dashboard.html',
                           active_session=active_session,
                           attendance=attendance,
                           student_count=count,
                           all_sessions=all_sessions)

@admin_bp.route('/projector')
@login_required
def projector():
    """Minimal view for a physical display attached to the Raspberry Pi."""
    active_session = get_active_session()
    count = 0
    if active_session:
        from app.services.attendance import get_session_count
        count = get_session_count(active_session['id'])

    return render_template('admin/projector.html',
                           active_session=active_session,
                           student_count=count)

# ── Session control removed (handled by appliance hardware) ──────────────


# ── Export ──────────────────────────────────────────────────────────────

@admin_bp.route('/export/<session_id>')
@login_required
def export(session_id):
    csv_content, sess = export_csv(session_id)

    date_str = (sess['started_at'] or 'unknown').split(' ')[0]
    filename = f"attendance_{date_str}.csv"

    os.makedirs(Config.EXPORT_DIR, exist_ok=True)
    filepath = os.path.join(Config.EXPORT_DIR, filename)
    with open(filepath, 'w') as f:
        f.write(csv_content)

    return send_file(
        io.BytesIO(csv_content.encode()),
        mimetype='text/csv',
        as_attachment=True,
        download_name=filename
    )
