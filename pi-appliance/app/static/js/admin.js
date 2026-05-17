// ── Admin Dashboard JS ─────────────────────────────────────────────
// Polls the API for live attendance + OTP updates

document.addEventListener('DOMContentLoaded', () => {
    if (!SESSION_ACTIVE) return;

    let lastCount = 0;

    // ── Poll live attendance every 3 seconds ──────────────────────
    async function pollAttendance() {
        try {
            const res = await fetch('/api/attendance/live');
            const data = await res.json();

            if (!data.active) return;

            // Update count badge
            const badge = document.getElementById('student-count');
            if (badge && data.count !== lastCount) {
                badge.textContent = data.count;
                badge.style.transform = 'scale(1.3)';
                setTimeout(() => badge.style.transform = 'scale(1)', 200);
                lastCount = data.count;
            }

            // Update table
            updateTable(data.attendance, data.count);
        } catch (e) {
            // Silently fail — network hiccups are expected on a hotspot
        }
    }

    function updateTable(attendance, count) {
        const wrap = document.getElementById('attendance-table-wrap');
        if (!wrap) return;

        const emptyState = document.getElementById('empty-state');

        if (count === 0) {
            if (!emptyState) {
                wrap.innerHTML = '<div class="empty-state" id="empty-state"><p>Waiting for students to connect...</p></div>';
            }
            return;
        }

        let html = `<table class="attendance-table" id="attendance-table">
            <thead><tr><th>#</th><th>USN</th><th>MAC Address</th><th>Time</th></tr></thead>
            <tbody id="attendance-tbody">`;

        attendance.forEach((record, i) => {
            html += `<tr class="attendance-row">
                <td>${i + 1}</td>
                <td class="usn-cell">${record.usn}</td>
                <td class="mac-cell">${record.mac || 'N/A'}</td>
                <td class="time-cell">${record.time}</td>
            </tr>`;
        });

        html += '</tbody></table>';
        wrap.innerHTML = html;
    }

    // ── Start polling ─────────────────────────────────────────────
    pollAttendance();
    setInterval(pollAttendance, 3000);
});
