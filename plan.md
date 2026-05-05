# solutionforyou247 — Website Project Plan

## 1. Project Overview

A professional marketing and signup website for solutionforyou247, a startup providing technology
education, computer repair, and cybersecurity awareness to elderly people and youth. The site captures
leads via a signup form, stores user data in a PostgreSQL database, and tracks analytics events for
business intelligence.

---

## 2. Goals

- Present the company brand and services in a clear, professional, accessible way
- Allow visitors to sign up for a service plan (Starter / Essential / Premium)
- Store signup data and payment tier selection in a database for business records
- Track analytics events (page views, CTA clicks, form submissions) for growth insights
- Run fully locally via Docker for development and testing

---

## 3. Tech Stack

| Layer       | Technology              | Why                                              |
|-------------|-------------------------|--------------------------------------------------|
| Frontend    | HTML5, CSS3, Vanilla JS | No build step needed, fast, accessible           |
| Backend     | Node.js + Express       | Lightweight, widely supported, easy to extend    |
| Database    | PostgreSQL 15           | Relational, robust, great for analytics queries  |
| Container   | Docker + Docker Compose | One command to spin up entire stack locally      |
| Validation  | express-validator       | Server-side input validation                     |
| Security    | helmet, cors            | HTTP headers + CORS protection                   |

---

## 4. Architecture

```
Browser
  │
  ▼
[Frontend — HTML/CSS/JS]   (served by Express as static files)
  │
  │  HTTP API calls
  ▼
[Express Backend — Node.js]  :3000
  │
  ├── POST /api/signup          → Store new signup
  ├── POST /api/analytics/event → Track analytics event
  └── GET  /api/analytics/summary → Signup + revenue summary
  │
  ▼
[PostgreSQL 15]  :5432
  ├── signups table
  └── analytics_events table
```

---

## 5. Project Structure

```
project-sfy247/
├── plan.md
├── docker-compose.yml
├── .env.example
├── backend/
│   ├── Dockerfile
│   ├── package.json
│   ├── server.js
│   ├── db/
│   │   ├── connection.js
│   │   └── init.sql
│   ├── middleware/
│   │   └── validate.js
│   └── routes/
│       ├── signup.js
│       └── analytics.js
└── frontend/
    ├── index.html
    ├── css/
    │   └── styles.css
    └── js/
        └── main.js
```

---

## 6. Database Schema

### signups
| Column         | Type          | Notes                              |
|----------------|---------------|------------------------------------|
| id             | SERIAL PK     |                                    |
| first_name     | VARCHAR(100)  | NOT NULL                           |
| last_name      | VARCHAR(100)  | NOT NULL                           |
| email          | VARCHAR(255)  | UNIQUE, NOT NULL                   |
| phone          | VARCHAR(20)   | Optional                           |
| audience_type  | VARCHAR(20)   | 'elderly', 'youth', 'other'        |
| service_type   | VARCHAR(100)  | Primary service of interest        |
| plan           | VARCHAR(50)   | 'starter', 'essential', 'premium'  |
| amount_paid    | DECIMAL(10,2) | Auto-set from plan                 |
| payment_status | VARCHAR(20)   | Default: 'pending'                 |
| notes          | TEXT          | Optional message from user         |
| created_at     | TIMESTAMPTZ   | Auto-set                           |
| updated_at     | TIMESTAMPTZ   | Auto-set                           |

### analytics_events
| Column       | Type        | Notes                                |
|--------------|-------------|--------------------------------------|
| id           | SERIAL PK   |                                      |
| event_type   | VARCHAR(100)| e.g. 'page_view', 'cta_click'        |
| page_section | VARCHAR(100)| Section that triggered the event     |
| user_email   | VARCHAR(255)| Optional, links event to signup      |
| metadata     | JSONB       | Flexible key-value data              |
| ip_address   | VARCHAR(45) | For geo analytics (future use)       |
| created_at   | TIMESTAMPTZ | Auto-set                             |

---

## 7. API Endpoints

| Method | Path                    | Description                        |
|--------|-------------------------|------------------------------------|
| POST   | /api/signup             | Submit a new service signup        |
| POST   | /api/analytics/event    | Record an analytics event          |
| GET    | /api/analytics/summary  | Get signup count, revenue, by plan |

### POST /api/signup — Request Body
```json
{
  "first_name": "Margaret",
  "last_name": "Thompson",
  "email": "margaret@example.com",
  "phone": "555-123-4567",
  "audience_type": "elderly",
  "service_type": "Phishing Protection",
  "plan": "essential",
  "notes": "Referred by neighbor"
}
```

### POST /api/analytics/event — Request Body
```json
{
  "event_type": "cta_click",
  "page_section": "hero",
  "user_email": null,
  "metadata": { "button": "Get Started" }
}
```

---

## 8. Website Sections

1. **Navigation** — Sticky navbar, logo, nav links, mobile hamburger menu
2. **Hero** — Bold headline, subheadline, two CTA buttons, gradient background
3. **Stats Bar** — Key numbers (clients, services, rating, support)
4. **About** — Mission, story, core values
5. **Services** — 6 service cards with icons and descriptions
6. **How It Works** — 3-step process diagram
7. **Pricing** — 3 tiers: Starter ($49), Essential ($99), Premium ($179)
8. **Testimonials** — 3 community member quotes
9. **Signup Form** — Full form with plan selector and service interest
10. **FAQ** — Accordion with common questions
11. **Footer** — Contact info, links, copyright

---

## 9. Design System

| Token        | Value     |
|--------------|-----------|
| Primary Dark | #0F2044   |
| Primary      | #1D4ED8   |
| Light Blue   | #3B82F6   |
| Amber        | #F59E0B   |
| Green        | #10B981   |
| Text Dark    | #111827   |
| Text Medium  | #374151   |
| Text Light   | #6B7280   |
| BG Light     | #F8FAFC   |
| Font         | Inter (Google Fonts) |
| Border radius| 12px cards, 8px buttons |

---

## 10. Implementation Phases

### Phase 1 — Local MVP (current)
- [x] Plan
- [ ] Docker + PostgreSQL setup
- [ ] Express backend with signup + analytics API
- [ ] Frontend: full website HTML/CSS/JS
- [ ] Local end-to-end test

### Phase 2 — Enhancements (future)
- [ ] Admin dashboard to view signups and revenue
- [ ] Email confirmation on signup (Nodemailer or SendGrid)
- [ ] Stripe payment integration
- [ ] Analytics dashboard (Chart.js graphs)
- [ ] Google Analytics integration

### Phase 3 — Production
- [ ] Deploy to cloud (Railway, Render, or DigitalOcean)
- [ ] Custom domain (solutionforyou247.com)
- [ ] SSL certificate
- [ ] Environment secrets management

---

## 11. Local Development Setup

```bash
# 1. Copy environment file
cp .env.example .env

# 2. Start all services
docker compose up --build

# 3. Open in browser
open http://localhost:3000

# 4. Check API
curl http://localhost:3000/api/analytics/summary
```

---

## 12. Future Enhancements

- Admin panel: view/export signups as CSV
- Stripe Checkout for live payment processing
- SMS reminders via Twilio for session appointments
- Blog/resources section with phishing tips and tutorials
- Client portal for session scheduling (integrate Calendly embed)
- Multi-language support (Spanish for broader community reach)
