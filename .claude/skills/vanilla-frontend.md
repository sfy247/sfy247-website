# Skill: vanilla-frontend

Best practices for building professional, accessible, and performant websites with vanilla HTML5, CSS3, and JavaScript — no framework required. Based on MDN Web Docs (developer.mozilla.org), WCAG 2.1 accessibility guidelines, and web performance best practices from web.dev (Google).

## Trigger

User asks about HTML structure, CSS organization, JavaScript patterns, form handling, fetch API, animations, accessibility, responsive design, or anything related to the SFY frontend without a framework.

---

## 1. HTML — Semantic Structure First

```html
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="description" content="150-160 char page description for SEO" />
  <!-- Preconnect to external domains to speed up font/icon load -->
  <link rel="preconnect" href="https://fonts.googleapis.com" />
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
  <title>Page Title — Site Name</title>
  <!-- CSS before body — prevents flash of unstyled content -->
  <link rel="stylesheet" href="css/styles.css" />
</head>
<body>
  <!-- Semantic elements — not just divs -->
  <header role="banner">
    <nav role="navigation" aria-label="Main navigation">...</nav>
  </header>

  <main id="main-content">
    <section aria-labelledby="services-heading">
      <h2 id="services-heading">Our Services</h2>
    </section>
  </main>

  <footer role="contentinfo">...</footer>

  <!-- JS at end of body — doesn't block HTML parsing -->
  <script src="js/main.js"></script>
</body>
</html>
```

**Semantic elements to use:**
- `<header>`, `<nav>`, `<main>`, `<section>`, `<article>`, `<aside>`, `<footer>`
- `<h1>–<h6>` in order — one `<h1>` per page
- `<button>` for actions, `<a>` for navigation — never a `<div>` for either
- `<form>`, `<label>`, `<input>`, `<fieldset>`, `<legend>` for forms

---

## 2. CSS — Custom Properties and Organization

```css
/* 1. Variables (custom properties) — always at :root */
:root {
  --color-primary:    #0D9488;
  --color-dark:       #111827;
  --color-light:      #F8FAFC;
  --font-sans:        'Inter', sans-serif;
  --shadow-md:        0 4px 16px rgba(0,0,0,.10);
  --radius-md:        12px;
  --transition:       .25s ease;
  --container-width:  1160px;
}

/* 2. Reset */
*, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }

/* 3. Base styles */
/* 4. Layout utilities (.container, .grid, .flex) */
/* 5. Components (cards, buttons, forms, nav) */
/* 6. Page-specific sections */
/* 7. Utilities (.text-center, .sr-only) */
/* 8. Media queries (mobile-first) */
```

**CSS Rules:**
- Use CSS custom properties for every repeated value — makes theme changes one-line edits
- Mobile-first: write base styles for mobile, add `@media (min-width: 768px)` for larger screens
- Avoid `!important` — indicates a specificity problem
- Use `clamp()` for responsive typography: `font-size: clamp(1.2rem, 3vw, 2rem)`
- Prefer `gap` over margins for grid/flex spacing
- Use `transition` on specific properties, not `transition: all`

---

## 3. CSS Responsive Design — Mobile First

```css
/* Base: mobile (375px+) */
.services-grid {
  display: grid;
  grid-template-columns: 1fr;
  gap: 16px;
}

/* Tablet (768px+) */
@media (min-width: 768px) {
  .services-grid {
    grid-template-columns: 1fr 1fr;
  }
}

/* Desktop (1024px+) */
@media (min-width: 1024px) {
  .services-grid {
    grid-template-columns: repeat(3, 1fr);
  }
}
```

**Breakpoints to use:**
- `480px`  — large mobile
- `768px`  — tablet
- `1024px` — small desktop
- `1280px` — large desktop

---

## 4. JavaScript — Modern Patterns Without a Framework

```javascript
// Use DOMContentLoaded — don't run JS before DOM is ready
document.addEventListener('DOMContentLoaded', () => {
  initNavbar();
  initScrollAnimations();
  initFaqAccordion();
  initSignupForm();
});

// Group related functionality into init functions
function initNavbar() {
  const navbar = document.getElementById('navbar');
  window.addEventListener('scroll', () => {
    navbar.classList.toggle('scrolled', window.scrollY > 60);
  }, { passive: true }); // passive: true improves scroll performance
}

// IntersectionObserver — efficient scroll animations (not scroll events)
function initScrollAnimations() {
  const observer = new IntersectionObserver(
    (entries) => entries.forEach(e => {
      if (e.isIntersecting) {
        e.target.classList.add('visible');
        observer.unobserve(e.target); // Stop observing once animated
      }
    }),
    { threshold: 0.15 }
  );
  document.querySelectorAll('.reveal').forEach(el => observer.observe(el));
}
```

**JavaScript Rules:**
- Use `const` by default, `let` only when reassigning, never `var`
- Prefer `async/await` over `.then()` chains for readability
- Use `{ passive: true }` on scroll/touch listeners
- Never manipulate the DOM in a scroll listener (use IntersectionObserver instead)
- Debounce resize and input handlers

---

## 5. Fetch API — Calling the Backend

```javascript
// utils/api.js — centralized fetch wrapper
const API_BASE = '/api';

async function apiFetch(path, options = {}) {
  const defaultOptions = {
    headers: { 'Content-Type': 'application/json' },
  };

  const res = await fetch(`${API_BASE}${path}`, { ...defaultOptions, ...options });
  const data = await res.json();

  if (!res.ok) {
    const error = new Error(data.message || 'Request failed');
    error.status = res.status;
    error.data = data;
    throw error;
  }

  return data;
}

// Usage
async function submitSignup(formData) {
  try {
    const result = await apiFetch('/signup', {
      method: 'POST',
      body: JSON.stringify(formData),
    });
    showSuccess(result.message);
  } catch (err) {
    if (err.status === 409) {
      showError('This email is already registered.');
    } else if (err.status === 400 && err.data?.errors) {
      showFieldErrors(err.data.errors);
    } else {
      showError('Something went wrong. Please try again.');
    }
  }
}
```

---

## 6. Form Handling Best Practices

```javascript
function initSignupForm() {
  const form = document.getElementById('signupForm');

  // Validate on blur (when user leaves a field)
  form.querySelectorAll('input, select, textarea').forEach(field => {
    field.addEventListener('blur', () => validateField(field));
  });

  form.addEventListener('submit', async (e) => {
    e.preventDefault();

    // Validate all fields before submitting
    const fields = form.querySelectorAll('input, select, textarea');
    const allValid = [...fields].every(validateField);
    if (!allValid) return;

    const btn = form.querySelector('[type="submit"]');
    setLoading(btn, true);

    try {
      const data = getFormData(form);
      await submitSignup(data);
      form.reset();
    } finally {
      setLoading(btn, false);
    }
  });
}

function getFormData(form) {
  return Object.fromEntries(new FormData(form));
}

function setLoading(btn, loading) {
  btn.disabled = loading;
  btn.textContent = loading ? 'Submitting...' : 'Submit';
}

function validateField(field) {
  const errorEl = field.closest('.form-group')?.querySelector('.field-error');
  let message = '';

  if (field.required && !field.value.trim()) message = 'This field is required.';
  else if (field.type === 'email' && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(field.value)) {
    message = 'Please enter a valid email address.';
  }

  field.classList.toggle('error', !!message);
  if (errorEl) {
    errorEl.textContent = message;
    errorEl.classList.toggle('show', !!message);
  }
  return !message;
}
```

---

## 7. Accessibility (WCAG 2.1) Essentials

```html
<!-- Every image needs alt text -->
<img src="team.jpg" alt="SFY team member explaining computer basics to a senior" />
<img src="decoration.svg" alt="" role="presentation" /> <!-- Decorative = empty alt -->

<!-- Form labels must be associated with inputs -->
<label for="email">Email Address <span aria-hidden="true">*</span></label>
<input id="email" type="email" name="email" required aria-required="true"
       aria-describedby="emailError" />
<div id="emailError" class="field-error" role="alert"></div>

<!-- Buttons need descriptive text -->
<button type="submit">Submit My Signup</button>     <!-- Good -->
<button type="button" aria-label="Close menu">✕</button> <!-- Icon buttons need aria-label -->

<!-- Skip link for keyboard users -->
<a href="#main-content" class="skip-link">Skip to main content</a>
```

```css
/* Visible focus ring — don't remove outline */
:focus-visible {
  outline: 2px solid var(--color-primary);
  outline-offset: 3px;
  border-radius: 4px;
}

/* Screen-reader only utility */
.sr-only {
  position: absolute;
  width: 1px; height: 1px;
  padding: 0; margin: -1px;
  overflow: hidden;
  clip: rect(0,0,0,0);
  white-space: nowrap;
  border: 0;
}
```

**Accessibility Checklist:**
- [ ] Color contrast ratio ≥ 4.5:1 for normal text (check with WebAIM contrast checker)
- [ ] All interactive elements reachable and usable by keyboard
- [ ] All images have `alt` text
- [ ] All form inputs have associated `<label>`
- [ ] Error messages use `role="alert"` so screen readers announce them
- [ ] Page has a single `<h1>`, headings in logical order
- [ ] Buttons vs links used correctly (action vs navigation)

---

## 8. Performance Best Practices

```html
<!-- Preload critical resources -->
<link rel="preload" href="css/styles.css" as="style" />
<link rel="preload" href="js/main.js" as="script" />

<!-- Defer non-critical scripts -->
<script src="js/analytics.js" defer></script>

<!-- Lazy-load images below the fold -->
<img src="services.jpg" alt="..." loading="lazy" />
```

```javascript
// Debounce expensive operations
function debounce(fn, ms = 200) {
  let timer;
  return (...args) => {
    clearTimeout(timer);
    timer = setTimeout(() => fn(...args), ms);
  };
}

window.addEventListener('resize', debounce(() => {
  // Expensive resize logic here
}, 250));

// Use passive listeners for scroll/touch
window.addEventListener('scroll', handler, { passive: true });
```

---

## 9. CSS Animation Best Practices

```css
/* Animate only transform and opacity — GPU accelerated, no layout reflow */
.card {
  transition: transform .25s ease, opacity .25s ease, box-shadow .25s ease;
}
.card:hover {
  transform: translateY(-6px);
  box-shadow: 0 12px 40px rgba(0,0,0,.15);
}

/* Respect user's motion preference */
@media (prefers-reduced-motion: reduce) {
  *, *::before, *::after {
    animation-duration: .01ms !important;
    transition-duration: .01ms !important;
  }
  .reveal { opacity: 1; transform: none; }
}
```

---

## Output Format

When triggered, produce one of:
- **HTML section** — semantic, accessible markup for a new page section
- **CSS component** — styles for a card, button, form, or layout
- **JS feature** — vanilla JS implementation for a UI behavior
- **Form** — complete form with validation, submission, and error handling
- **Accessibility audit** — check existing HTML/CSS against WCAG rules
- **Performance fix** — identify and fix a performance bottleneck
