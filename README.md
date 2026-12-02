<div align="center">
  <img src="doc/demo/logo.png" width="88" alt="Dovailo" />
  <h1>Dovailo</h1>
  <p><strong>轻盈如信鸽，迅捷如云端 —— 基于 Cloudflare 的一站式 Serverless 邮箱平台</strong></p>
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
    简体中文 · <a href="README-en.md">English</a> · <a href="README-ja.md">日本語</a>
  </p>
  <p>
    <a href="#核心功能">核心功能</a> ·
    <a href="#快速部署">快速部署</a> ·
    <a href="#ai-与-mcp-接入">AI 与 MCP</a> ·
    <a href="#本地开发">本地开发</a> ·
    <a href="doc/MIGRATION.md">无损迁移</a>
  </p>
  <p>
    <a href="https://deploy.workers.cloudflare.com/?url=https://github.com/Dovailo/Dovailo" target="_blank">
      <img src="https://deploy.workers.cloudflare.com/button" alt="Deploy to Cloudflare" />
    </a>
  </p>
</div>

---

**Dovailo** 取意自 **Dove（信鸽）** 与 **Mail（邮箱）**。只需一个自有域名，即可零服务器运行属于自己的现代化多邮箱服务，原生构建于 Cloudflare Workers、D1、KV、R2、Durable Objects 与 Workers AI 之上。

## 界面预览

### 桌面端

| ![](/doc/demo/demo.jpg) | ![](/doc/demo/demo1.jpg) |
| :---: | :---: |
| ![](/doc/demo/demo2.jpg) | ![](/doc/demo/demo3.jpg) |

### 移动端 & WebApp

| <img src="doc/demo/webapp-inbox-dark.png" width="200" alt="WebApp 深色收件箱" /> | <img src="doc/demo/webapp-inbox-light.png" width="200" alt="WebApp 浅色多选" /> | <img src="doc/demo/webapp-security.png" width="200" alt="个人资料与安全设置" /> | <img src="doc/demo/webapp-theme.png" width="200" alt="主题样式与自定义主题色" /> |
| :---: | :---: | :---: | :---: |
| 深色收件箱 · 圆形品牌头像与液态玻璃底栏 | 浅色模式 · 头像翻转多选与下拉刷新 | 个人资料 · 统一安全设置与 MCP | 主题样式 · 8 款预设与自定义主题色 |

## 核心功能

### 1. 现代化邮件、移动 WebApp 与极致性能
- **多域名与多子邮箱**：支持绑定多个域名、创建管理多个子邮箱，通过 Cloudflare Email / Resend 灵活收发与群发。
- **实时收信与推送**：基于 Durable Objects WebSocket 实时推送新邮件与各子邮箱未读角标；支持 PWA 与 iOS 主屏幕 Web App 新邮件推送通知。
- **原生级移动 WebApp 体验**：全面适配移动端与 iOS PWA 安全区，内置 **iOS 液态玻璃浮动胶囊底栏**、全列表**下拉刷新**（静默无缝更新，告别繁琐刷新按钮）与防误触手势优化。
- **Gmail 风格发件人头像与多选**：通过 Worker 边缘缓存品牌图标（优先透明/圆形源）结合前端像素级自适应成圆与比例缩放，无图标域名平滑回退 12 色首字头像；点击头像 3D 翻转即可批量多选。
- **原始邮件查验与 `.eml` 导出**：支持查看完整 RFC 5322 源码与原始邮件头，自动解析展示 **SPF / DKIM / DMARC** 认证徽章，并可一键下载含 R2 / S3 / KV 附件的标准 `.eml` 文件。
- **高吞吐零 DOM 列表引擎**：采用单遍早停零 DOM 摘要扫描器配合 D1 精简列投影与线性附件聚合，大幅降低 Worker CPU 开销、显著提速列表加载。
- **个性化外观与主题色**：支持浅色 / 深色 / 跟随系统与邮件正文暗色兼容，内置 **8 款精选主题色 + 自定义色盘**（首屏零闪烁预水合）。
- **回收站与附件存储**：删除邮件先进入回收站（支持恢复、彻底删除与 7 天自动清理）；附件支持 R2 / 外部 S3 存储，未开通 R2 时自动降级至 KV。

### 2. AI 智能能力
- **长邮件一键摘要 & 多语言翻译**：邮件详情页按需触发总结与翻译，不消耗日常收信配额。
- **非 AI 本地外语识别**：纯前端零依赖检测邮件语种，与当前界面语言不一致时自动弹出「点击翻译」快捷横幅。
- **入站验证码自动提取**：自动提取邮件中的验证码并在列表、通知与 MCP 中直观呈现。
- **双引擎与无缝回退**：优先调用 Cloudflare Workers AI，同时预留第三方 OpenAI 兼容 API（OpenAI / DeepSeek / OpenRouter 等）配置，支持自动回退、单独指定与后台一键测速。

### 3. 内置 MCP 服务器（AI Agent 原生接入）
- **标准 Streamable HTTP 端点（`/api/mcp`）**：内置 **24 个工具**，覆盖邮件检索（含管理员全局搜索）、发信/回复/删除、账户与系统查询及统计分析。
- **双层安全管控**：个人密钥支持「仅只读 / 读写」权限分级，叠加用户 RBAC 权限动态裁剪可见工具并拦截越权调用。
- **按需审计日志**：用户可自由开关 MCP 调用审计（默认关闭、零存储占用），开启后支持按工具与状态筛选，并由定时任务 **每 7 天自动清理**过期日志。

### 4. 安全认证、转发与运维后台
- **统一安全中心与现代认证**：个人设置聚合密码、**Passkey（WebAuthn）** 免密登录与 **TOTP 2FA** 双重验证，同时支持 GitHub / Google / Linux.do OAuth 登录及 Cloudflare Turnstile 防护。
- **多渠道转发**：支持自动转发至 Telegram 机器人、外部邮箱或自定义 Webhook（含签名与重试）。
- **管理后台与开放 API**：内置 RBAC 细粒度权限与配额、全站邮件检索、邀请码、ECharts 统计面板、登录页 UI 深度自定义与 REST 开放接口。

---

## 快速部署

### 方式一：一键部署到 Cloudflare Workers（推荐）

1. 点击上方 **Deploy to Cloudflare** 按钮，Cloudflare 将自动 Fork 仓库并自动创建、绑定 **D1** 与 **KV**（无需手动填写 ID）。
2. 部署完成后，在 Cloudflare Worker 的 **Settings → Variables and Secrets** 中添加以下环境变量：

| 变量名 | 必填 | 说明 | 示例 |
| --- | :---: | --- | --- |
| `domain` | 是 | 邮件域名列表（JSON 数组） | `["example.com","mail.example.org"]` |
| `admin` | 是 | 超级管理员登录邮箱 | `admin@example.com` |
| `jwt_secret` | 是 | JWT 签名密钥（任意随机高强度字符串） | `your-random-secret-key` |
| `ai_model` | 否 | 默认 Workers AI 模型 | `@cf/meta/llama-3.1-8b-instruct-fast` |
| `analysis_cache` | 否 | 是否开启统计面板 KV 缓存 | `false` |

3. 在 Cloudflare 域名控制台开启 **Email Routing** 并配置 Catch-All 路由指向当前 Worker。
4. 访问 `https://<你的域名>/api/init/<jwt_secret>`，看到返回 `success` 即完成初始化。

### 方式二：GitHub Actions 部署

1. Fork 本仓库，在仓库 **Settings → Secrets and variables → Actions** 中配置：`CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`、`DOMAIN`、`ADMIN`、`JWT_SECRET`。
2. 在 Actions 中手动触发 [`.github/workflows/deploy-cloudflare.yml`](.github/workflows/deploy-cloudflare.yml)，工作流会自动创建并关联 KV、D1、R2（未开通 R2 时自动降级 KV）并执行数据库初始化。

> 从旧版 `cloud-mail` 升级？请参考 **[无损迁移指南（doc/MIGRATION.md）](doc/MIGRATION.md)**。

---

## AI 与 MCP 接入

### 配置 AI 模型（Workers AI / 第三方 API）

登录管理员后台前往 **系统设置 → AI 智能能力**：
- 默认优先使用 Cloudflare Workers AI（需确保 Worker 已绑定 `ai`）。
- 如需接入 OpenAI、DeepSeek、OpenRouter 等兼容接口，可填入 **Base URL**、**API Key** 与 **模型名称**，选择「自动回退」或「仅第三方 API」，并点击 **测试连接** 验证。

### 连接 MCP 客户端

前往 **个人设置 → AI MCP 接入** 创建密钥（可选「仅只读」或「读写权限」），将生成的配置粘贴到 Cursor、Claude Desktop、Antigravity 等支持 Streamable HTTP 的客户端：

```json
{
  "mcpServers": {
    "dovailo": {
      "url": "https://<你的域名>/api/mcp",
      "headers": {
        "Authorization": "Bearer dvl_<你的密钥>"
      }
    }
  }
}
```

| 能力分类 | 内置工具 | 权限要求 |
| --- | --- | --- |
| **邮件查询与读取** | `list_mailboxes` `list_emails` `get_email` `get_latest_verification_code` | 本人（只读可用） |
| **管理员全局检索** | `admin_search_emails` `admin_get_email` | `all-email:query`（只读可用） |
| **发信、回复与管理** | `send_email` `reply_email` `mark_email_read` `star_email` `delete_email` `restore_email` `permanent_delete_email` `admin_delete_email` | 读写密钥 + 对应 RBAC 权限 |
| **账户与系统查询** | `create_mailbox` `delete_mailbox` `get_my_profile` `admin_list_users` `admin_get_user_mailboxes` `admin_list_roles` `admin_list_reg_keys` `admin_get_settings` | 按读写与 RBAC 权限动态授权 |
| **邮件统计分析** | `get_mailbox_stats` `admin_get_analytics` | 本人 / `analysis:query`（只读可用） |

---

## 技术栈与本地开发

| 层级 | 技术选型 |
| --- | --- |
| 运行时与实时通信 | Cloudflare Workers · Durable Objects · Cron Triggers |
| 后端与数据 | Hono · Drizzle ORM · Cloudflare D1 · KV · R2 / S3 |
| 前端界面 | Vue 3 · Element Plus · Pinia · Vue Router · ECharts · PWA |
| 邮件与智能 | Cloudflare Email · Resend · Workers AI / OpenAI 兼容 API |

### 本地开发

```bash
# 1. 启动前端开发服务（mail-vue）
pnpm --dir mail-vue install
pnpm --dir mail-vue dev

# 2. 启动 Worker 本地调试（mail-worker）
pnpm --dir mail-worker install
pnpm --dir mail-worker dev

# 3. 生产构建前端静态资源（输出至 mail-worker/dist）
pnpm --dir mail-vue build
```

<details>
<summary>查看项目目录结构</summary>

```text
Dovailo
├── wrangler.toml              # 根目录 Cloudflare Worker 统一部署配置
├── doc/                       # 迁移指南与演示截图
├── mail-worker/               # Cloudflare Worker 后端（Hono + Drizzle）
│   └── src/
│       ├── api/               # REST & MCP 接口路由
│       ├── dao/               # 数据统计查询层
│       ├── email/             # 入站邮件解析与转发流水线
│       ├── entity/            # D1 数据库表结构定义
│       ├── init/              # 数据库初始化与增量迁移
│       ├── push/              # Web Push / iOS 推送实现
│       ├── security/          # JWT、RBAC 鉴权与上下文
│       ├── service/           # 业务服务（邮件、AI、MCP、品牌头像代理、Passkey、TOTP 等）
│       └── websocket/         # Durable Objects 实时连接中心
└── mail-vue/                  # Vue 3 + Vite 前端应用
    ├── public/                # PWA 图标与 Service Worker
    └── src/
        ├── components/        # 公共组件（下拉刷新、圆形发件人头像、编辑器、搜索、ShadowHTML）
        ├── layout/            # 侧边栏、液态玻璃底栏、写信弹窗、主布局
        ├── views/             # 收件箱、详情（含源码/EML）、回收站、设置与管理后台
        ├── request/           # API 请求封装
        ├── store/             # Pinia 状态管理
        └── utils/             # 主题色、头像形状分析、外语检测、暗色适配、WebAuthn 等工具
```

</details>

---

## 开源协议与反馈

本项目基于 [MIT](LICENSE) 协议开源。欢迎通过 [GitHub Issues](https://github.com/Dovailo/Dovailo/issues) 提交建议、反馈问题或参与贡献。
