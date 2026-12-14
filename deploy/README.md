# Deploying Credex Router to production

```
Browser ──> https://openrouter.credex.rocks        Cloudflare Pages (frontend + _worker.js)
              │  files and page loads: served by Pages
              └─ /api, /v1, everything else ──┐
                                              ▼
API customers ─────────────────> https://router-api.credex.rocks   EC2: Caddy (HTTPS) → backend (Docker)
Razorpay webhook ──────────────> https://router-api.credex.rocks/api/pr/razorpay/webhook
                                              │
                                              ▼
                                       AWS RDS Postgres (private)
```

The browser only talks to `openrouter.credex.rocks`; the Pages Worker
(`web/public/_worker.js`) forwards backend requests to `router-api` with the
visitor's IP and a shared secret (`PROXY_KEY` = `CREDEX_PROXY_KEY`). Caddy
(`deploy/ec2/Caddyfile`) only trusts that IP when the secret matches. API
customers call `router-api` directly.

## 0. Before you start
- Code pushed to a private Git repo you can clone on EC2.
- `credex.rocks` DNS managed in Cloudflare.
- Generate two secrets and keep them in a password manager:
  - `openssl rand -hex 32` → **PROXY_KEY** (used by Pages and Caddy)
  - `openssl rand -hex 32` twice → **SESSION_SECRET**, **CRYPTO_SECRET**

## 1. AWS: RDS Postgres
1. RDS → Create database → PostgreSQL 16, template *Production* or *Dev/Test*.
   Start with `db.t4g.micro`/`small`, 20 GB gp3, storage autoscaling on.
2. **Public access: No.** VPC: same as the EC2 instance.
3. Initial database name: `credex`. Master user + strong password.
4. Backups: 7+ days retention; enable deletion protection.
5. Security group `credex-db`: inbound **5432 only from the EC2 security group** (`credex-api`).

## 2. AWS: EC2
1. Launch Ubuntu 24.04, **t3.medium** (building the image needs ~4 GB RAM), 30 GB gp3.
2. Security group `credex-api`: inbound 22 from **your IP only**, 80 and 443 from anywhere.
3. Allocate an **Elastic IP** and attach it.
4. Install Docker:
   ```bash
   sudo apt update && sudo apt install -y docker.io docker-compose-v2 git
   sudo usermod -aG docker $USER   # log out and back in
   ```

## 3. Cloudflare DNS
| Name | Type | Value | Proxy |
|---|---|---|---|
| `router-api` | A | EC2 Elastic IP | **DNS only (grey cloud)** |

Grey cloud matters: Cloudflare's proxy cuts responses that take >100 s to
start (error 524), which long AI requests can hit. Caddy does HTTPS instead.
`openrouter` is added automatically in step 5.

## 4. Backend on EC2
```bash
git clone <your-repo-url> credex-router && cd credex-router/deploy/ec2
cp backend.env.example backend.env   # fill in: SQL_DSN, secrets, Razorpay live keys
cp caddy.env.example caddy.env       # CREDEX_PROXY_KEY = your PROXY_KEY
chmod 600 backend.env caddy.env
docker compose up -d --build
docker compose logs -f backend       # wait for "New API ... started"
curl https://router-api.credex.rocks/api/status
```
Caddy gets the HTTPS certificate on first start (DNS from step 3 must already resolve).

## 5. Frontend on Cloudflare Pages
From your machine (or CI):
```bash
cd web && bun install && VITE_REACT_APP_VERSION=$(cat ../VERSION) bun run build
bunx wrangler login
bunx wrangler pages project create credex-openrouter --production-branch main   # first time only
bunx wrangler pages deploy dist --project-name credex-openrouter --branch main
```
Then in the Cloudflare dashboard → Workers & Pages → `credex-openrouter`:
1. **Settings → Variables and Secrets (Production):**
   `BACKEND_URL = https://router-api.credex.rocks` (text) and
   `PROXY_KEY = <your PROXY_KEY>` (secret). Redeploy after adding them.
2. **Custom domains → Add** `openrouter.credex.rocks`.

## 6. First launch (do this immediately)
1. Open `https://openrouter.credex.rocks` and complete the **setup wizard**
   right away: until an admin exists, anyone could create it.
2. System Settings:
   - **Server Address**: `https://openrouter.credex.rocks`
   - **Payment Gateway**: confirm the compliance notice; delete the
     支付宝 / 微信 / 自定义1 methods.
   - Retry count (e.g. 2–3) and automatic channel disabling.
3. Razorpay Dashboard, in the mode matching your keys (`rzp_test_` → Test
   mode, `rzp_live_` → Live mode; each mode has its own webhooks):
   **Payment capture → automatic**; webhook
   `https://router-api.credex.rocks/api/pr/razorpay/webhook`, events
   `order.paid` + `payment.captured`, secret = `RAZORPAY_WEBHOOK_SECRET`.
   Going live later: put live keys + the live webhook's secret in
   `backend.env`, then `docker compose up -d backend`.
4. Add channels (upstream API keys) and test with the Playground.

## 7. Verify
- Sign in, refresh the page: you stay signed in.
- Usage Logs / Audit Logs show **your real IP** (not a Cloudflare one).
- A streamed Playground reply appears word by word.
- A small Razorpay payment credits the wallet once.
- `curl https://router-api.credex.rocks/v1/models -H "Authorization: Bearer sk-..."` works.

## Updating
| Changed | Do |
|---|---|
| Frontend only (`web/`) | `bun run build` + `wrangler pages deploy` (no backend restart) |
| Backend (`projectrouter/`, `controller/`, `model/`, …) | on EC2: `git pull && cd deploy/ec2 && docker compose up -d --build` |
| Both | **backend first**, then frontend |

Rollback: Cloudflare Pages → Deployments → *Rollback*; backend:
`git checkout <previous-commit> && docker compose up -d --build`.
Before risky upgrades take an RDS snapshot.

## Operations
- Logs: `docker compose logs -f backend` (app logs also in `deploy/ec2/data/logs`).
- Restart: `docker compose restart backend`.
- Secrets never go in Git: `backend.env`, `caddy.env` stay on the server.
- Cloudflare Workers free plan: 100k requests/day (dashboard traffic only;
  API customers bypass it). Upgrade to Workers Paid ($5/mo) if needed.
