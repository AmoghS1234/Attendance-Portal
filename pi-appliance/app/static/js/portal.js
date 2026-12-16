// ── Student Portal JS ──────────────────────────────────────────────
// Form UX: auto-uppercase USN, loading state on submit

document.addEventListener('DOMContentLoaded', () => {
    const form = document.getElementById('attendance-form');
    const usnInput = document.getElementById('usn');
    const submitBtn = document.getElementById('submit-btn');

    // Auto-uppercase USN as user types
    if (usnInput) {
        usnInput.addEventListener('input', () => {
            usnInput.value = usnInput.value.toUpperCase();
        });
    }

    // Show loading spinner on submit
    if (form && submitBtn) {
        form.addEventListener('submit', (e) => {
            if (e.defaultPrevented) return;
            const btnText = submitBtn.querySelector('.btn-text');
            const btnLoader = submitBtn.querySelector('.btn-loader');
            if (btnText) btnText.style.display = 'none';
            if (btnLoader) btnLoader.style.display = 'inline-flex';
            submitBtn.disabled = true;
            submitBtn.style.opacity = '0.7';
        });
    }
});
