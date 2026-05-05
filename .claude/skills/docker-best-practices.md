# Skill: docker-best-practices

Docker and Docker Compose best practices for the SFY project, drawn from the official Docker documentation (docs.docker.com/develop/develop-images/dockerfile_best-practices), Docker's official Node.js guide, and production container patterns.

## Trigger

User asks about Dockerfile optimization, Docker Compose configuration, container security, build speed, volume management, environment variables in Docker, health checks, or anything related to containerizing the application.

---

## 1. Dockerfile — Production-Grade Structure

```dockerfile
# Use a specific version tag — never 'latest' (breaks reproducible builds)
FROM node:20-alpine AS base

# Set working directory
WORKDIR /app

# Create a non-root user — running as root is a security risk
RUN addgroup -S appgroup && adduser -S appuser -G appgroup

# ── Dependencies stage ─────────────────────────────────────────
FROM base AS deps

COPY package*.json ./

# If package-lock.json exists: use npm ci (faster, stricter)
# If not: use npm install --omit=dev
RUN npm install --omit=dev

# ── Production stage ───────────────────────────────────────────
FROM base AS production

# Copy node_modules from deps stage (only prod deps)
COPY --from=deps /app/node_modules ./node_modules

# Copy application source
COPY --chown=appuser:appgroup . .

# Switch to non-root user
USER appuser

# Document which port the app listens on
EXPOSE 3000

# Use exec form — receives SIGTERM correctly for graceful shutdown
# Shell form (CMD "node server.js") wraps in /bin/sh and blocks signals
CMD ["node", "server.js"]
```

---

## 2. .dockerignore — Always Include This

Without `.dockerignore`, Docker copies everything (including `node_modules` and `.env`) into the build context, making builds slow and potentially leaking secrets.

```dockerignore
# Dependencies — reinstalled in container
node_modules/

# Environment variables — never bake into image
.env
.env.*
!.env.example

# Git history — not needed in container
.git
.gitignore

# Logs
*.log
logs/

# OS files
.DS_Store
Thumbs.db

# Editor
.vscode/
.idea/

# Docker files themselves
Dockerfile
docker-compose*.yml

# Test and docs
*.test.js
*.spec.js
coverage/
```

---

## 3. Docker Compose — Production-Ready Config

```yaml
version: '3.9'

services:
  app:
    build:
      context: ./backend
      target: production         # Use the production stage from multi-stage build
    container_name: sfy247_app
    restart: unless-stopped      # Auto-restart on crash (not on manual stop)
    ports:
      - "127.0.0.1:3000:3000"   # Bind to localhost only — don't expose to internet directly
    environment:
      NODE_ENV:     production
      PORT:         3000
      DATABASE_URL: postgresql://${DB_USER}:${DB_PASS}@db:5432/${DB_NAME}
    env_file:
      - .env                     # Load additional env vars from file
    depends_on:
      db:
        condition: service_healthy
    healthcheck:
      test:     ["CMD", "wget", "-qO-", "http://localhost:3000/health"]
      interval: 30s
      timeout:  10s
      retries:  3
      start_period: 15s          # Grace period before health check starts
    networks:
      - sfy247_net
    logging:
      driver: "json-file"
      options:
        max-size: "10m"
        max-file: "3"

  db:
    image: postgres:15-alpine
    container_name: sfy247_db
    restart: unless-stopped
    environment:
      POSTGRES_DB:       ${DB_NAME}
      POSTGRES_USER:     ${DB_USER}
      POSTGRES_PASSWORD: ${DB_PASS}
    volumes:
      - postgres_data:/var/lib/postgresql/data    # Named volume = data persists
      - ./backend/db/init.sql:/docker-entrypoint-initdb.d/001_init.sql:ro
    healthcheck:
      test:     ["CMD-SHELL", "pg_isready -U ${DB_USER} -d ${DB_NAME}"]
      interval: 5s
      timeout:  5s
      retries:  10
      start_period: 10s
    networks:
      - sfy247_net
    logging:
      driver: "json-file"
      options:
        max-size: "5m"
        max-file: "2"

volumes:
  postgres_data:
    driver: local

networks:
  sfy247_net:
    driver: bridge
```

---

## 4. Layer Caching — Speed Up Builds

Docker rebuilds all layers after the first changed layer. Copy files in order of how often they change.

```dockerfile
# CORRECT — dependencies layer is cached unless package.json changes
COPY package*.json ./
RUN npm install --omit=dev
COPY . .                        # Source code changes don't invalidate npm cache

# WRONG — any source change invalidates the npm install cache
COPY . .
RUN npm install --omit=dev      # Re-runs on every build
```

---

## 5. Environment Variables — Three Ways

| Method | Use for | Security |
|---|---|---|
| `environment:` in compose | Non-secret config (PORT, NODE_ENV) | OK |
| `env_file: .env` | Local dev secrets | OK if .env is gitignored |
| Platform secrets (Railway, Render) | Production secrets | Best |

**Rules:**
- Never hardcode values in `docker-compose.yml`
- Use `${VARIABLE}` substitution so values come from `.env` or shell
- Never commit `.env` — commit only `.env.example`

```bash
# .env (gitignored)
DB_NAME=sfy247_db
DB_USER=sfy247_user
DB_PASS=strongpassword123
```

```yaml
# docker-compose.yml — values come from .env
environment:
  POSTGRES_DB:       ${DB_NAME}
  POSTGRES_USER:     ${DB_USER}
  POSTGRES_PASSWORD: ${DB_PASS}
```

---

## 6. Named Volumes vs Bind Mounts

| Type | Use for | Persists? |
|---|---|---|
| Named volume (`postgres_data:`) | Database data | Yes — survives `down` |
| Bind mount (`./frontend:/app/frontend`) | Dev hot-reload | Yes — mirrors host |
| Anonymous volume | Temp container data | No — lost on `down` |

```yaml
volumes:
  # Named — DB data survives container restarts
  postgres_data:/var/lib/postgresql/data

  # Bind mount — frontend files reflect changes immediately in dev
  ./frontend:/app/frontend:ro   # :ro = read-only inside container
```

**Never** put a named volume on database data that you'd want to back up without a proper backup strategy.

---

## 7. Health Checks — Required for Depends_on

Without a health check, `depends_on` only waits for the container to start, not for the service inside to be ready. PostgreSQL takes several seconds to be ready after the container starts.

```yaml
# DB health check
healthcheck:
  test: ["CMD-SHELL", "pg_isready -U ${DB_USER} -d ${DB_NAME}"]

# App health check — hits your /health endpoint
healthcheck:
  test: ["CMD", "wget", "--no-verbose", "--tries=1", "--spider", "http://localhost:3000/health"]

# Then in depends_on:
depends_on:
  db:
    condition: service_healthy   # NOT just service_started
```

---

## 8. Common Docker Commands for This Project

```bash
# Start everything (build if needed)
docker compose up --build

# Start in background
docker compose up -d --build

# View logs (follow)
docker compose logs -f app

# Restart just the app (after code change)
docker compose restart app

# Stop everything (keep volumes)
docker compose down

# Stop and DELETE volumes (wipes database)
docker compose down -v

# Open a shell inside the running container
docker compose exec app sh

# Run a one-off command (e.g. migration)
docker compose run --rm app node db/migrate.js

# Check container status and health
docker compose ps
```

---

## 9. Security Rules

- Never run as root — use a non-root user in Dockerfile
- Never put secrets in `ENV` in Dockerfile — they appear in `docker inspect`
- Bind to `127.0.0.1:3000:3000` in production — never `0.0.0.0` without a firewall
- Use Alpine-based images — smaller attack surface (`node:20-alpine`)
- Keep images updated — rebuild regularly for security patches
- Run `docker scout` or `trivy` to scan images for vulnerabilities
- Use `--read-only` filesystem where possible

---

## 10. Production vs Development Compose

Keep two compose files:

```yaml
# docker-compose.yml — base (used in both)
# docker-compose.override.yml — dev overrides (auto-loaded locally)
# docker-compose.prod.yml — production overrides
```

```bash
# Dev (auto-loads override)
docker compose up

# Production
docker compose -f docker-compose.yml -f docker-compose.prod.yml up
```

---

## Output Format

When triggered, produce one of:
- **Dockerfile** — generate or review a Dockerfile for the project
- **Compose config** — complete docker-compose.yml for a given setup
- **Debug guide** — diagnose a Docker error or container issue
- **Optimization** — improve build speed or image size
- **Security review** — check container configuration for security issues
