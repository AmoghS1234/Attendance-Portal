// ── Admin Dashboard JS ─────────────────────────────────────────────
// Polls the API for live attendance updates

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
                const emptyDiv = document.createElement('div');
                emptyDiv.className = 'empty-state';
                emptyDiv.id = 'empty-state';
                const p = document.createElement('p');
                p.textContent = 'Waiting for students to connect...';
                emptyDiv.appendChild(p);
                wrap.replaceChildren(emptyDiv);
            }
            return;
        }

        const table = document.createElement('table');
        table.className = 'attendance-table';
        table.id = 'attendance-table';

        const thead = document.createElement('thead');
        const headRow = document.createElement('tr');
        ['#', 'USN', 'MAC Address', 'Time'].forEach((label) => {
            const th = document.createElement('th');
            th.textContent = label;
            headRow.appendChild(th);
        });
        thead.appendChild(headRow);
        table.appendChild(thead);

        const tbody = document.createElement('tbody');
        tbody.id = 'attendance-tbody';

        attendance.forEach((record, i) => {
            const tr = document.createElement('tr');
            tr.className = 'attendance-row';

            const tdNum = document.createElement('td');
            tdNum.textContent = String(i + 1);

            const tdUsn = document.createElement('td');
            tdUsn.className = 'usn-cell';
            tdUsn.textContent = record.usn || '';

            const tdMac = document.createElement('td');
            tdMac.className = 'mac-cell';
            tdMac.textContent = record.mac || 'N/A';

            const tdTime = document.createElement('td');
            tdTime.className = 'time-cell';
            tdTime.textContent = record.time || '';

            tr.append(tdNum, tdUsn, tdMac, tdTime);
            tbody.appendChild(tr);
        });

        table.appendChild(tbody);
        wrap.replaceChildren(table);
    }

    // ── Start polling ─────────────────────────────────────────────
    pollAttendance();
    setInterval(pollAttendance, 3000);
});
