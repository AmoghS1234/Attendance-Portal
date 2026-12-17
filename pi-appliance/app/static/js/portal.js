// ── Student Portal JS ──────────────────────────────────────────────
// Form UX: auto-uppercase USN, iOS WebKit-safe loading state on submit

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('attendance-form');
    const usnInput = document.getElementById('usn');
    const submitBtn = document.getElementById('submit-btn');
    let resetTimer = null;

    function resetSubmitButton() {
        if (!submitBtn) return;
        const btnText = submitBtn.querySelector('.btn-text');
        const btnLoader = submitBtn.querySelector('.btn-loader');
        if (btnText) btnText.style.display = '';
        if (btnLoader) btnLoader.style.display = 'none';
        submitBtn.disabled = false;
        submitBtn.style.opacity = '';
    }

    // Restore button state if iOS CNA restores page from bfcache
    window.addEventListener('pageshow', () => {
        if (resetTimer) {
            clearTimeout(resetTimer);
            resetTimer = null;
        }
        resetSubmitButton();
    });

    // Auto-uppercase USN as user types
    if (usnInput) {
        usnInput.addEventListener('input', () => {
            usnInput.value = usnInput.value.toUpperCase();
        });
    }

    // Show loading spinner cleanly without blocking iOS WebKit form submission
    if (form && submitBtn) {
        form.addEventListener('submit', (e) => {
            if (e.defaultPrevented) return;
            const btnText = submitBtn.querySelector('.btn-text');
            const btnLoader = submitBtn.querySelector('.btn-loader');
            if (btnText) btnText.style.display = 'none';
            if (btnLoader) btnLoader.style.display = 'inline-flex';
            // Defer disabling button until after form submission dispatches in iOS CNA WebKit
            setTimeout(() => {
                submitBtn.disabled = true;
                submitBtn.style.opacity = '0.7';
            }, 0);
            // Safety recovery if network stalls so the student can retry
            if (resetTimer) clearTimeout(resetTimer);
            resetTimer = setTimeout(resetSubmitButton, 8000);
        });
    }
});
