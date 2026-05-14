/* solutionforyou247 — Main JS */

const API_BASE = '/api';

// ── Navbar scroll ───────────────────────────────────────────────
const navbar = document.getElementById('navbar');
window.addEventListener('scroll', () => {
  navbar.classList.toggle('scrolled', window.scrollY > 60);
}, { passive: true });

// ── Mobile menu ─────────────────────────────────────────────────
const hamburger    = document.getElementById('hamburger');
const mobileMenu   = document.getElementById('mobileMenu');
const mobileClose  = document.getElementById('mobileClose');

hamburger.addEventListener('click',   () => mobileMenu.classList.add('open'));
mobileClose.addEventListener('click', () => mobileMenu.classList.remove('open'));
mobileMenu.querySelectorAll('a').forEach(a =>
  a.addEventListener('click', () => mobileMenu.classList.remove('open'))
);

// ── Scroll-reveal ────────────────────────────────────────────────
const revealObserver = new IntersectionObserver((entries) => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      e.target.classList.add('visible');
      revealObserver.unobserve(e.target);
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll('.reveal').forEach(el => revealObserver.observe(el));

// ── Counter animation ────────────────────────────────────────────
function animateCounter(el) {
  const target = parseInt(el.dataset.target, 10);
  const duration = 1600;
  const step = target / (duration / 16);
  let current = 0;
  const timer = setInterval(() => {
    current = Math.min(current + step, target);
    el.textContent = Math.floor(current) + (el.dataset.suffix || '');
    if (current >= target) clearInterval(timer);
  }, 16);
}

const counterObserver = new IntersectionObserver((entries) => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      e.target.querySelectorAll('[data-target]').forEach(animateCounter);
      counterObserver.unobserve(e.target);
    }
  });
}, { threshold: 0.5 });

const statsBar = document.querySelector('.stats-bar');
if (statsBar) counterObserver.observe(statsBar);

// ── FAQ accordion ────────────────────────────────────────────────
document.querySelectorAll('.faq-question').forEach(btn => {
  btn.addEventListener('click', () => {
    const item = btn.closest('.faq-item');
    const isOpen = item.classList.contains('open');
    document.querySelectorAll('.faq-item.open').forEach(i => i.classList.remove('open'));
    if (!isOpen) item.classList.add('open');
  });
});

// ── Plan selector highlight ──────────────────────────────────────
document.querySelectorAll('.plan-option input[type="radio"]').forEach(radio => {
  radio.addEventListener('change', () => {
    document.querySelectorAll('.plan-option label').forEach(l => l.classList.remove('selected'));
    if (radio.checked) radio.nextElementSibling.classList.add('selected');
  });
});

// ── Analytics event helper ───────────────────────────────────────
async function trackEvent(event_type, page_section, metadata = {}) {
  try {
    await fetch(`${API_BASE}/analytics/event`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ event_type, page_section, metadata }),
    });
  } catch { /* non-blocking */ }
}

// Track page view
trackEvent('page_view', 'landing');

// Track CTA clicks
document.querySelectorAll('[data-track]').forEach(el => {
  el.addEventListener('click', () => {
    trackEvent('cta_click', el.dataset.trackSection || 'unknown', { label: el.textContent.trim() });
  });
});

// Track section views
const sectionObserver = new IntersectionObserver((entries) => {
  entries.forEach(e => {
    if (e.isIntersecting) {
      trackEvent('section_view', e.target.id || e.target.className.split(' ')[0]);
      sectionObserver.unobserve(e.target);
    }
  });
}, { threshold: 0.4 });

document.querySelectorAll('section[id]').forEach(s => sectionObserver.observe(s));

// ── Signup form ──────────────────────────────────────────────────
const signupForm = document.getElementById('signupForm');
const alertSuccess = document.getElementById('alertSuccess');
const alertError   = document.getElementById('alertError');

function showAlert(el, message) {
  el.textContent = message;
  el.classList.add('show');
  setTimeout(() => el.classList.remove('show'), 6000);
}

function validateField(input) {
  const group = input.closest('.form-group');
  const errorEl = group?.querySelector('.field-error');
  let msg = '';

  if (input.required && !input.value.trim()) {
    msg = 'This field is required.';
  } else if (input.type === 'email' && input.value && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.value)) {
    msg = 'Please enter a valid email address.';
  } else if (input.type === 'tel' && input.value && !/^[\d\s\-\+\(\)]{7,20}$/.test(input.value)) {
    msg = 'Please enter a valid phone number.';
  }

  if (msg) {
    input.classList.add('error');
    if (errorEl) { errorEl.textContent = msg; errorEl.classList.add('show'); }
    return false;
  } else {
    input.classList.remove('error');
    if (errorEl) errorEl.classList.remove('show');
    return true;
  }
}

// Live validation on blur
signupForm?.querySelectorAll('input, select, textarea').forEach(input => {
  input.addEventListener('blur', () => validateField(input));
  input.addEventListener('input', () => {
    if (input.classList.contains('error')) validateField(input);
  });
});

signupForm?.addEventListener('submit', async (e) => {
  e.preventDefault();

  // Validate all fields
  const fields = signupForm.querySelectorAll('input:not([type="radio"]), select, textarea');
  let valid = true;
  fields.forEach(f => { if (!validateField(f)) valid = false; });

  // Check plan radio
  const selectedPlan = signupForm.querySelector('input[name="plan"]:checked');
  if (!selectedPlan) {
    document.getElementById('planError').classList.add('show');
    valid = false;
  } else {
    document.getElementById('planError').classList.remove('show');
  }

  if (!valid) return;

  const submitBtn = signupForm.querySelector('.form-submit');
  submitBtn.disabled = true;
  submitBtn.innerHTML = '<i class="fa-solid fa-spinner fa-spin"></i> Submitting...';

  const payload = {
    first_name:    signupForm.querySelector('#firstName').value.trim(),
    last_name:     signupForm.querySelector('#lastName').value.trim(),
    email:         signupForm.querySelector('#email').value.trim(),
    phone:         signupForm.querySelector('#phone').value.trim(),
    audience_type: signupForm.querySelector('#audienceType').value,
    service_type:  signupForm.querySelector('#serviceType').value,
    plan:          selectedPlan.value,
    notes:         signupForm.querySelector('#notes').value.trim(),
  };

  trackEvent('form_submit', 'signup', { plan: payload.plan, audience: payload.audience_type });

  try {
    const res  = await fetch(`${API_BASE}/signup`, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(payload),
    });
    const data = await res.json();

    if (res.ok && data.success) {
      showAlert(alertSuccess, data.message);
      signupForm.reset();
      signupForm.querySelectorAll('.error').forEach(el => el.classList.remove('error'));

      if (data.checkout_url) {
        window.location.assign(data.checkout_url);
      }
    } else {
      const msg = data.errors ? data.errors.map(e => e.message).join(' · ') : data.message;
      showAlert(alertError, msg || 'Something went wrong. Please try again.');
    }
  } catch {
    showAlert(alertError, 'Network error. Please check your connection and try again.');
  } finally {
    submitBtn.disabled = false;
    submitBtn.innerHTML = '<i class="fa-solid fa-paper-plane"></i> Submit My Signup';
  }
});
