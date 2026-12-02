<div align="center">
  <img src="doc/demo/logo.png" width="88" alt="Dovailo" />
  <h1>Dovailo</h1>
  <p><strong>Swift as a carrier dove, light as the cloud — an all-in-one Serverless email platform powered by Cloudflare</strong></p>
  <p>
    <a href="https://www.cloudflare.com/" target="_blank">
      <img src="https://img.shields.io/badge/Cloudflare-Workers-F38020?logo=cloudflare&logoColor=white" alt="Cloudflare Workers" />
    </a>
    <a href="https://github.com/Dovailo/Dovailo/releases" target="_blank">
      <img src="https://img.shields.io/github/v/release/Dovailo/Dovailo?logo=github&logoColor=white" alt="Releases" />
    </a>
    <a href="https://github.com/Dovailo/Dovailo/stargazers" target="_blank">
      <img src="https://img.shields.io/github/stars/Dovailo/Dovailo?logo=github&color=2563EB" alt="Stars" />
    </a>
    <a href="https://github.com/Dovailo/Dovailo/blob/main/LICENSE" target="_blank">
      <img src="https://img.shields.io/badge/license-MIT-green" alt="MIT License" />
    </a>
  </p>
  <p>
    <a href="README.md">简体中文</a> · English · <a href="README-ja.md">日本語</a>
  </p>
  <p>
    <a href="#features">Features</a> ·
    <a href="#quick-start">Quick Start</a> ·
    <a href="#ai--mcp-integration">AI & MCP</a> ·
    <a href="#local-development">Development</a> ·
    <a href="doc/MIGRATION.md">Migration</a>
  </p>
  <p>
    <a href="https://deploy.workers.cloudflare.com/?url=https://github.com/Dovailo/Dovailo" target="_blank">
      <img src="https://deploy.workers.cloudflare.com/button" alt="Deploy to Cloudflare" />
    </a>
  </p>
</div>

---

**Dovailo** blends **Dove** and **Mail**. With a single custom domain, you can run a modern, multi-mailbox email platform with zero servers to manage — built natively on Cloudflare Workers, D1, KV, R2, Durable Objects, and Workers AI.

## Showcase

### Desktop

| ![](/doc/demo/en/demo.jpg) | ![](/doc/demo/en/demo1.jpg) |
| :---: | :---: |
| ![](/doc/demo/en/demo2.jpg) | ![](/doc/demo/en/demo3.jpg) |

### Mobile & WebApp

| <img src="doc/demo/webapp-inbox-dark.png" width="200" alt="WebApp Dark Inbox" /> | <img src="doc/demo/webapp-inbox-light.png" width="200" alt="WebApp Light Multi-Select" /> | <img src="doc/demo/webapp-security.png" width="200" alt="Profile & Security Settings" /> | <img src="doc/demo/webapp-theme.png" width="200" alt="Theme & Custom Accent Colors" /> |
| :---: | :---: | :---: | :---: |
| Dark Inbox · Circular Brand Avatars & Liquid Glass Dock | Light Mode · Avatar Flip Multi-Select & Pull-to-Refresh | Profile · Unified Security & MCP Settings | Appearance · 8 Accent Presets & Custom Picker |

## Features

### 1. Modern Mail, Mobile WebApp & Performance
- **Multi-Domain & Multi-Mailbox**: Bind multiple domains, create aliases on the fly, and send via Cloudflare Email or Resend.
- **Real-Time Delivery & Push**: Instant inbox updates and per-mailbox unread badges via Durable Objects WebSockets, plus PWA & iOS Home Screen Web Push notifications.
- **Native-Grade Mobile & PWA WebApp**: Full iOS safe-area support, **iOS Liquid Glass floating capsule tabbar**, silent **pull-to-refresh** across all lists (replacing mobile toolbar refresh buttons), and touch-first ergonomics.
- **Gmail-Style Circular Avatars & 3D Flip Multi-Select**: Edge-cached brand icons (preferring transparent/circular sources) paired with client-side pixel shape analysis for proportional circular framing, 12-palette initial fallback, and tap-to-flip multi-select.
- **Show Original & `.eml` Export**: Inspect raw RFC 5322 headers/source with parsed **SPF / DKIM / DMARC** authentication badges, and download complete `.eml` files with R2 / S3 / KV attachments.
- **High-Speed Zero-DOM List Engine**: Single-pass early-exit brief scanner with lean D1 column projections and `O(N+M)` attachment grouping dramatically reduces Worker CPU usage and speeds up inbox loads.
- **Custom Accent Colors & Dark Mode**: Light / Dark / System themes with email body dark-mode compatibility, plus **8 curated accent color presets and a custom color picker** with zero-flash boot hydration.
- **Recycle Bin & Attachments**: Soft-deleted emails move to Trash (restore, permanent delete, and 7-day auto-cleanup); attachments are stored on R2 / S3 with automatic KV fallback.

### 2. Built-in AI Capabilities
- **On-Demand Summary & Translation**: Summarize long emails and translate subject & body into multiple languages on demand without burning quota on every incoming message.
- **Zero-AI Foreign Language Detection**: Lightweight client-side heuristic detector automatically prompts a one-click translate banner when an email differs from your UI language.
- **Verification Code Extraction**: Automatically extracts verification codes on receipt and highlights them in lists, push alerts, and MCP responses.
- **Workers AI + 3rd-Party API Fallback**: Prefers Cloudflare Workers AI with optional automatic fallback or override to any OpenAI-compatible API (OpenAI, DeepSeek, OpenRouter, etc.) plus a built-in connection test.

### 3. Native MCP Server (24 Built-in Tools)
- **Standard Streamable HTTP (`/api/mcp`)**: Covers email search/reading (including admin global search), sending/replying/deleting, account/user/settings queries, and email analytics.
- **Two-Layer Access Control**: Personal tokens support `read_only` / `read_write` scopes combined with user RBAC permissions — tools are dynamically filtered on `tools/list` and strictly enforced on `tools/call`.
- **Opt-In Audit Logs**: Disabled by default for zero DB overhead; when enabled, logs tool calls with tool/status filters and automatically purges records older than **7 days** via daily cron.

### 4. Security, Forwarding & Admin Console
- **Unified Security & Modern Auth**: Consolidated Security panel for password, WebAuthn **Passkey** passwordless login, and **TOTP 2FA**, plus OAuth (GitHub / Google / Linux.do) and Cloudflare Turnstile protection.
- **Multi-Channel Forwarding**: Forward incoming emails to Telegram bots, external email addresses, or signed Webhooks with retry support.
- **Admin & Open API**: RBAC roles & quotas, global mail search, invite codes, ECharts analytics dashboard, customizable Login UI, and REST Open API.

---

## Quick Start

### Option 1: One-Click Deploy to Cloudflare Workers (Recommended)

1. Click **Deploy to Cloudflare** above — Cloudflare automatically forks the repo and provisions/binds **D1** and **KV**.
2. In Worker **Settings → Variables and Secrets**, configure:

| Variable | Required | Description | Example |
| --- | :---: | --- | --- |
| `domain` | Yes | Email domains as a JSON array | `["example.com","mail.example.org"]` |
| `admin` | Yes | Super admin email address | `admin@example.com` |
| `jwt_secret` | Yes | Secret key for signing JWTs | `your-random-secret-key` |
| `ai_model` | No | Default Workers AI model | `@cf/meta/llama-3.1-8b-instruct-fast` |
| `analysis_cache` | No | Cache analytics queries in KV | `false` |

3. Enable **Email Routing** for your domain in Cloudflare and set a Catch-All route to your Worker.
4. Visit `https://<your-domain>/api/init/<jwt_secret>` and confirm `success`.

### Option 2: GitHub Actions

1. Fork this repository and add `CLOUDFLARE_API_TOKEN`, `CLOUDFLARE_ACCOUNT_ID`, `DOMAIN`, `ADMIN`, and `JWT_SECRET` in **Settings → Secrets and variables → Actions**.
2. Manually run [`.github/workflows/deploy-cloudflare.yml`](.github/workflows/deploy-cloudflare.yml) to auto-provision KV/D1/R2 (gracefully falling back to KV when R2 is disabled), deploy, and initialize the database.

> Upgrading from `cloud-mail`? Follow the **[Migration Guide (doc/MIGRATION.md)](doc/MIGRATION.md)**.

---

## AI & MCP Integration

### AI Provider Setup

In **System Settings → AI Capabilities**:
- Works out of the box with Cloudflare Workers AI (`env.ai`).
- Optionally configure an OpenAI-compatible **Base URL**, **API Key**, and **Model** in `Auto Fallback` or `3rd-Party API Only` mode, and verify with **Test Connection**.

### MCP Client Setup

Go to **Settings → AI MCP Server** to generate a personal token (`Read-Only` or `Read & Write`), then add it to Cursor, Claude Desktop, Antigravity, or any Streamable HTTP MCP client:

```json
{
  "mcpServers": {
    "dovailo": {
      "url": "https://<your-domain>/api/mcp",
      "headers": {
        "Authorization": "Bearer dvl_<your-token>"
      }
    }
  }
}
```

| Category | Tools | Access |
| --- | --- | --- |
| **Mail Query & Read** | `list_mailboxes` `list_emails` `get_email` `get_latest_verification_code` | Self (`read_only` OK) |
| **Admin Global Search** | `admin_search_emails` `admin_get_email` | `all-email:query` (`read_only` OK) |
| **Send, Reply & Delete** | `send_email` `reply_email` `mark_email_read` `star_email` `delete_email` `restore_email` `permanent_delete_email` `admin_delete_email` | `read_write` + RBAC perm |
| **Account & Admin Queries** | `create_mailbox` `delete_mailbox` `get_my_profile` `admin_list_users` `admin_get_user_mailboxes` `admin_list_roles` `admin_list_reg_keys` `admin_get_settings` | Scoped by token & RBAC |
| **Analytics** | `get_mailbox_stats` `admin_get_analytics` | Self / `analysis:query` (`read_only` OK) |

---

## Tech Stack & Local Development

| Layer | Stack |
| --- | --- |
| Runtime & Realtime | Cloudflare Workers · Durable Objects · Cron Triggers |
| Backend & Storage | Hono · Drizzle ORM · Cloudflare D1 · KV · R2 / S3 |
| Frontend | Vue 3 · Element Plus · Pinia · Vue Router · ECharts · PWA |
| Mail & AI | Cloudflare Email · Resend · Workers AI / OpenAI-Compatible API |

### Local Development

```bash
# 1. Frontend dev server (mail-vue)
pnpm --dir mail-vue install
pnpm --dir mail-vue dev

# 2. Worker local dev (mail-worker)
pnpm --dir mail-worker install
pnpm --dir mail-worker dev

# 3. Build frontend static assets into mail-worker/dist
pnpm --dir mail-vue build
```

<details>
<summary>Project Structure</summary>

```text
Dovailo
├── wrangler.toml              # Root Cloudflare Worker deployment config
├── doc/                       # Migration guide & screenshots
├── mail-worker/               # Cloudflare Worker backend (Hono + Drizzle)
│   └── src/
│       ├── api/               # REST & MCP endpoints
│       ├── dao/               # Analytics queries
│       ├── email/             # Inbound email parsing & forwarding
│       ├── entity/            # D1 database schemas
│       ├── init/              # DB initialization & migrations
│       ├── push/              # Web Push / iOS notifications
│       ├── security/          # JWT & RBAC middleware
│       ├── service/           # Core services (Mail, AI, MCP, Avatar Proxy, Passkey, TOTP)
│       └── websocket/         # Durable Objects real-time hub
└── mail-vue/                  # Vue 3 + Vite frontend
    ├── public/                # PWA icons & push service worker
    └── src/
        ├── components/        # Pull-to-refresh, circular sender avatars, editor, ShadowHTML
        ├── layout/            # Navigation, Liquid Glass mobile dock, composer & shell
        ├── views/             # Inbox, detail (raw/EML), trash, settings & admin pages
        ├── request/           # API client modules
        ├── store/             # Pinia stores
        └── utils/             # Accent colors, avatar shape analysis, lang detect, WebAuthn
```

</details>

---

## License & Feedback

Licensed under the [MIT](LICENSE) License. Issues and pull requests are welcome on [GitHub Issues](https://github.com/Dovailo/Dovailo/issues).
