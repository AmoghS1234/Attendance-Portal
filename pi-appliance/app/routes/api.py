from flask import Blueprint, jsonify, session, request
from app.services.attendance import get_active_session, get_session_attendance

api_bp = Blueprint('api', __name__, url_prefix='/api')


@api_bp.route('/attendance/live')
def live_attendance():
    """Live attendance data for the admin dashboard polling.
    Protected against unauthenticated hotspot clients to prevent USN/MAC scraping.
    """
    if not session.get('admin_logged_in') and request.remote_addr not in ('127.0.0.1', 'localhost'):
        return jsonify({'error': 'Unauthorized'}), 403

    sess = get_active_session()
    if not sess:
        return jsonify({'active': False, 'attendance': [], 'count': 0})

    records = get_session_attendance(sess['id'])
    attendance = [{
        'usn': r['usn'],
        'mac': r['mac_address'] or 'N/A',
        'ip': r['ip_address'] or 'N/A',
        'time': r['submitted_at']
    } for r in records]

    return jsonify({
        'active': True,
        'session_id': sess['id'],
        'class_name': sess['class_name'],
        'started_at': sess['started_at'],
        'attendance': attendance,
        'count': len(attendance)
    })





@api_bp.route('/session/status')
def session_status():
    """Check if there's an active session."""
    sess = get_active_session()
    if not sess:
        return jsonify({'active': False})

    return jsonify({
        'active': True,
        'session_id': sess['id'],
        'class_name': sess['class_name'],
        'started_at': sess['started_at']
    })
