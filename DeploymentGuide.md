# Servicechai Deployment Guide

Simple setup and deployment guide for running Servicechai with Docker and zero-downtime updates on your Ubuntu 24.04 VPS (`2 vCPU`, `7.8 GiB RAM`, `96G` disk — see [`AGENTS.md`](AGENTS.md)).

---

## How It Works (Simple Overview)

```text
Internet (80 / 443)
        │
     [Caddy]  ← Automatic HTTPS + Compression
        │
   ┌────┴────┐
[blue]    [green]   ← Only one runs normally; updates boot the other
```

- **Docker (`Dockerfile`)**: Builds Next.js 16 in `standalone` mode on `node:22-alpine`.
- **Caddy (`deploy/Caddyfile`)**: Handles ports `80`/`443` and automatic SSL certificates.
- **`scripts/deploy.sh`**: First-time one-click VPS setup and launch.
- **`scripts/update.sh`**: Zero-downtime update from your public GitHub repo (`blue ↔ green`).
- **`scripts/rollback.sh`**: Switches back instantly to the previous version if needed.
- **`scripts/deploy-remote.ps1`**: Optional one-click launcher from Windows PowerShell.

---

## Step 1: Push Your Code to GitHub

From your local project folder:

```bash
git add .
git commit -m "chore: add Docker and deployment scripts"
git push origin main
```

---

## Step 2: One-Click First Deploy on the VPS

### Option A — Run directly on the VPS (Recommended)

SSH into your server and run this single command:

```bash
ssh root@191.215.59.33
curl -fsSL https://raw.githubusercontent.com/bibek-totol/job-task-servicecai-vesion-2-/main/scripts/deploy.sh | bash
```

### Option B — Run from your Windows PC

```powershell
.\scripts\deploy-remote.ps1 -Action deploy
```

### What happens automatically
1. Installs missing tools (`git`, `curl`, `openssl`, `ufw`, Docker Compose).
2. Creates a **2 GB swapfile** (your VPS currently has `0 B` swap) so builds never run out of memory.
3. Turns on the **UFW firewall** (`22`, `80`, `443` only).
4. Clones your public GitHub repo into `/opt/servicechai`.
5. Creates `/opt/servicechai/.env.production` (auto-generates `SITE_PASSWORD_SECRET` and a random `SITE_PASSWORD` if run non-interactively).
6. Builds the Docker image, starts `app-blue`, checks `/api/health`, and starts Caddy.

> **Check your generated password:**
> ```bash
> cat /opt/servicechai/.env.production
> ```

---

## Step 3: Connect Your Domain (for HTTPS & Login Cookies)

Because production login cookies require HTTPS (`secure: true` in `app/login/actions.ts`), connect your domain right after initial deploy:

1. Point your domain's DNS **`A` record** to `191.215.59.33`.
2. Edit `/opt/servicechai/.env.production` on the VPS:
   ```bash
   nano /opt/servicechai/.env.production
   ```
   Update:
   ```env
   DOMAIN="your-domain.com"
   SITE_PASSWORD="YourStrongPasswordHere"
   ```
3. Apply the change with zero downtime:
   ```bash
   cd /opt/servicechai && bash scripts/update.sh
   ```

Caddy will automatically issue and renew a free Let's Encrypt HTTPS certificate.

*(If you change `NEXT_PUBLIC_FORM_ENDPOINT`, running `update.sh` also rebuilds the image with the new value.)*

---

## Step 4: Zero-Downtime Updates (Whenever You Update Code)

1. Push your changes to GitHub:
   ```bash
   git add .
   git commit -m "your update message"
   git push origin main
   ```
2. Run the update script:

   **On the VPS:**
   ```bash
   cd /opt/servicechai && bash scripts/update.sh
   ```

   **Or from Windows PowerShell:**
   ```powershell
   .\scripts\deploy-remote.ps1 -Action update
   ```

### Why there is zero downtime
- The live container keeps serving visitors while the new image builds.
- The new version starts in the inactive slot (`green` or `blue`) and is checked via `/api/health`.
- If it fails the health check, the update **stops automatically** and your live site stays untouched.
- Once healthy, Caddy gracefully switches traffic to the new container, drains the old one for 5 seconds, and stops it to free RAM.

---

## Step 5: Rollback & Useful Commands

**Instant rollback to the previous version:**
```bash
cd /opt/servicechai && bash scripts/rollback.sh
```

**Check status:**
```bash
cat /opt/servicechai/.deploy/active-slot
docker ps --filter "name=servicechai"
```

**View logs:**
```bash
docker logs -f servicechai-caddy
docker logs -f servicechai-app-blue   # or servicechai-app-green
```

---

## Security Reminder (Public Repository)

- Never commit `.env.production`, `.env.local`, or passwords to GitHub (already ignored by `.gitignore` and `.dockerignore`).
- Since your repository is **public**, consider replacing your server's IP/hostname in `AGENTS.md` with placeholders if you don't want them publicly visible.
