# Servicechai Deployment Guide

Simple setup and deployment guide for running Servicechai with Docker, Cloudflare, Microsoft Teams form workflows, persistent 30-day PDF storage, and zero-downtime updates on your Ubuntu 24.04 VPS (`2 vCPU`, `7.8 GiB RAM`, `96G` disk — see [`AGENTS.md`](AGENTS.md)).

---

## How It Works

```text
Visitor → Cloudflare Proxy (Full strict SSL) → Caddy (80 / 443, max 10 MB body)
                                                    │
                                             ┌──────┴──────┐
                                         [app-blue]   [app-green]   (blue ↔ green swaps)
                                             └──────┬──────┘
                                   Shared Docker Volumes (persist across updates):
                                   • cv_uploads   (/app/data/cvs, 30-day auto-delete)
                                   • rfp_uploads  (/app/data/rfps, 30-day auto-delete)
                                   • teams_queue  (/app/data/queue, crash-safe retries)
```

- **Docker (`Dockerfile`)**: 3-stage Next.js 16 `standalone` build (`node:22-alpine`), non-root `nextjs` user. Bundles `public/Gravity-Book.otf` and all images under `public/assets/img/team/`.
- **Caddy (`deploy/Caddyfile`)**: Ports `80`/`443`, automatic Let's Encrypt HTTPS, `zstd`/`gzip` compression, security headers, and `10 MB` request body cap.
- **Forms + Teams Queue (`lib/teams-queue.ts`)**: All 9 forms validate client + server side, persist each job atomically to `data/queue/<id>.json` before returning `202 Accepted`, recover leftovers on startup (`instrumentation.ts`), retry transient failures automatically, and move permanently failed jobs to `data/queue/failed/`.
  - **HR form** (`/careers/apply`) → `TEAMS_WEBHOOK_HR` · PDF only, **max 2.5 MB** · 30-day auto-delete + signed `Open CV (PDF)` link.
  - **Business forms (8 routes)** → `TEAMS_WEBHOOK_Business` (`/contact`, `/contact/book-a-call`, `/contact/request-a-proposal`, `/contact/site-visit`, `/solutions/agentic-ai/demo`, `/investors/enquiry`, `/insights`, `/why-bangladesh/cost-comparison`). On `/contact/request-a-proposal`, optional RFP upload is PDF only, **max 5 MB** · 30-day auto-delete + signed `Open RFP (PDF)` link.

---

## Step 1: Push Your Code to GitHub

From your local project folder:

```bash
git status
git add .
git commit -m "chore: ready for production deployment"
git push origin main
```

*(Never commit `.env.local`, `.env.production`, or `data/` — all are ignored by `.gitignore` and `.dockerignore`.)*

---

## Step 2: Configure DNS & SSL in Cloudflare

1. **Back up existing DNS first:** Cloudflare → **DNS → Records → Import and Export → Export**.
2. **Update ONLY website records:**
   - **Type:** `A` · **Name:** `@` · **IPv4:** `191.215.59.33`
   - **Proxy:** Start on **DNS only (Grey cloud)** just for first-time SSL issuance.
   - If an old `AAAA` or `CNAME` record exists for `@`, remove it so traffic doesn't split.
   - *(Optional)* Add `www` as `CNAME` → `your-domain.com` (Caddy automatically issues HTTPS for `www` and `301`-redirects it to your root domain).
3. **Never delete email / Microsoft 365 records:** Leave all `MX`, `TXT` (SPF, DMARC, verification), `autodiscover`, `selector1._domainkey`, `selector2._domainkey`, `sip`, and `lyncdiscover` records untouched.
4. **SSL/TLS settings:**
   - **SSL/TLS → Overview:** **Full (strict)** *(never "Flexible" — it causes redirect loops)*.
   - **SSL/TLS → Edge Certificates:** **Always Use HTTPS → ON**.

---

## Step 3: Create `.env.production` & Deploy on the VPS

SSH into your VPS:

```bash
ssh root@191.215.59.33
```

1. **Create your separate `.env.production` file** in `/opt/servicechai/.env.production`:

   ```bash
   mkdir -p /opt/servicechai
   nano /opt/servicechai/.env.production
   ```

   Paste and fill in your real values (generate `SITE_PASSWORD_SECRET` with `openssl rand -base64 32`):

   ```env
   DOMAIN="your-domain.com"
   SITE_PASSWORD="YourStrongPassword"
   SITE_PASSWORD_SECRET="paste-output-of-openssl-rand-base64-32"
   TEAMS_WEBHOOK_HR="https://..."
   TEAMS_WEBHOOK_Business="https://..."
   ```

   Lock down its permissions:

   ```bash
   chmod 600 /opt/servicechai/.env.production
   ```

2. **Run the one-click deploy script** (it reads `/opt/servicechai/.env.production` directly):

   ```bash
   curl -fsSL https://raw.githubusercontent.com/bibek-totol/job-task-servicecai-vesion-2-/main/scripts/deploy.sh | bash
   ```

   *(If you run this command **before** creating `.env.production`, the script will copy `.env.example` to `/opt/servicechai/.env.production` with a freshly generated `SITE_PASSWORD_SECRET` and stop so you can fill in the remaining values and re-run `cd /opt/servicechai && bash scripts/deploy.sh`.)*

   *(Or run `.\scripts\deploy-remote.ps1 -Action deploy` from Windows PowerShell.)*

### What `scripts/deploy.sh` does automatically
1. Checks/installs `git`, `curl`, `openssl`, `ufw`, and Docker Compose v2.
2. Creates a **2 GB swapfile** (your VPS has `0 B` swap at baseline) for safe Docker builds.
3. Enables **UFW firewall** allowing only `22/tcp`, `80/tcp`, `443/tcp`, `443/udp`.
4. Clones your public GitHub repo into `/opt/servicechai` (safely preserving a pre-created `.env.production`).
5. Validates `/opt/servicechai/.env.production` (and enforces `chmod 600`). If missing, generates a starter `.env.production` from `.env.example` with a random `SITE_PASSWORD_SECRET` and pauses before building.
6. Builds the Docker image, boots `app-blue` with persistent volumes, checks `/api/health`, and starts **Caddy** to issue your free Let's Encrypt HTTPS certificate.

> **Environment variable tip:** On Linux/Docker, keep **no spaces around `=`** and preserve exact casing (`TEAMS_WEBHOOK_Business`, not `TEAMS_WEBHOOK_BUSINESS`). Edit anytime with `nano /opt/servicechai/.env.production`, then run `bash scripts/update.sh`.

---

## Step 4: Turn Cloudflare Proxy ON & Verify

1. Confirm `https://your-domain.com` loads with HTTPS lock icon, then switch your `@` DNS record in Cloudflare from **Grey cloud** → **Orange cloud (Proxied)**.
2. Verify everything works end-to-end:
   - `https://your-domain.com/api/health` returns `{"status":"ok",...}`
   - Log in with `SITE_PASSWORD`
   - `/about` displays all 8 team photos from `public/assets/img/team/`
   - Submit a test PDF (≤ 2.5 MB) on `/careers/apply` → card appears in HR Teams channel → **`Open CV (PDF)`** opens the PDF
   - Submit a test form (and optional PDF ≤ 5 MB) on `/contact/request-a-proposal` → card appears in Business Teams channel → **`Open RFP (PDF)`** opens the PDF

*(Note: Keep `SITE_PASSWORD_SECRET` unchanged on updates so existing signed CV/RFP links in Teams stay valid for their full 30-day TTL.)*

---

## Step 5: Zero-Downtime Updates (Future Code Changes)

1. Push your update to GitHub:
   ```bash
   git add .
   git commit -m "your update message"
   git push origin main
   ```
2. Run the update script:
   - **On the VPS:**
     ```bash
     cd /opt/servicechai && bash scripts/update.sh
     ```
   - **From Windows PowerShell:**
     ```powershell
     .\scripts\deploy-remote.ps1 -Action update
     ```

The live container keeps serving traffic while the standby slot builds, boots, and passes `/api/health`. Caddy switches over gracefully, drains the old slot for 5 seconds, and stops it. Existing CVs, RFPs, and queued jobs stay intact inside the shared Docker volumes.

---

## Step 6: Rollback, Monitoring & Troubleshooting

**Instant rollback to previous version:**
```bash
cd /opt/servicechai && bash scripts/rollback.sh
```

**Check containers, active slot, PDFs & queue counts:**
```powershell
.\scripts\deploy-remote.ps1 -Action status
```

**View logs:**
```bash
docker logs --tail 50 servicechai-caddy
docker logs -f servicechai-app-blue   # or servicechai-app-green
```

**Inspect permanently failed Teams jobs (if any):**
```bash
SLOT=$(tr -d '[:space:]' < /opt/servicechai/.deploy/active-slot)
docker exec "servicechai-app-${SLOT}" ls -la /app/data/queue/failed/
```

**If a form returns `500`:** Check that `TEAMS_WEBHOOK_HR` and `TEAMS_WEBHOOK_Business` are both set (with no spaces around `=`) in `/opt/servicechai/.env.production`, then run `bash scripts/update.sh`.

---

## Public Repository Security Checklist
- Never commit `.env.local`, `.env.production`, webhook URLs, or passwords.
- Rotate `SITE_PASSWORD_SECRET` only if compromised (rotating invalidates active login cookies and previously issued signed CV/RFP links).
- Because your repo is **public**, consider replacing your raw server IP and hostname in [`AGENTS.md`](AGENTS.md) with placeholders if you prefer not to publish them.
