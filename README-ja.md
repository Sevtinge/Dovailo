<div align="center">
  <img src="doc/demo/logo.png" width="88" alt="Dovailo" />
  <h1>Dovailo</h1>
  <p><strong>伝書鳩のように軽やかに、クラウドのように俊敏に —— Cloudflare で動くオールインワン Serverless メールプラットフォーム</strong></p>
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
    <a href="README.md">简体中文</a> · <a href="README-en.md">English</a> · 日本語
  </p>
  <p>
    <a href="#主な機能">主な機能</a> ·
    <a href="#クイックスタート">クイックスタート</a> ·
    <a href="#ai--mcp-連携">AI & MCP</a> ·
    <a href="#ローカル開発">ローカル開発</a> ·
    <a href="doc/MIGRATION.md">移行ガイド</a>
  </p>
  <p>
    <a href="https://deploy.workers.cloudflare.com/?url=https://github.com/Dovailo/Dovailo" target="_blank">
      <img src="https://deploy.workers.cloudflare.com/button" alt="Deploy to Cloudflare" />
    </a>
  </p>
</div>

---

**Dovailo** は **Dove（伝書鳩）** と **Mail（メール）** を組み合わせた名前です。独自ドメイン 1 つで、サーバー管理不要のモダンなマルチメールボックス環境を Cloudflare Workers・D1・KV・R2・Durable Objects・Workers AI 上に構築できます。

## スクリーンショット

### デスクトップ

| ![](/doc/demo/en/demo.jpg) | ![](/doc/demo/en/demo1.jpg) |
| :---: | :---: |
| ![](/doc/demo/en/demo2.jpg) | ![](/doc/demo/en/demo3.jpg) |

### モバイル & Web アプリ

| <img src="doc/demo/webapp-inbox-dark.png" width="200" alt="Web アプリ ダーク受信トレイ" /> | <img src="doc/demo/webapp-inbox-light.png" width="200" alt="Web アプリ ライト複数選択" /> | <img src="doc/demo/webapp-security.png" width="200" alt="プロフィールとセキュリティ設定" /> | <img src="doc/demo/webapp-theme.png" width="200" alt="テーマとカスタムアクセントカラー" /> |
| :---: | :---: | :---: | :---: |
| ダーク受信トレイ · 円形ブランドアイコン＆リキッドガラス | ライトモード · アバター反転複数選択＆プル更新 | プロフィール · 統合セキュリティ＆MCP | テーマ · 8 種プリセット＆カスタムテーマ色 |

## 主な機能

### 1. モダンなメール体験・モバイル Web アプリ・高速化
- **マルチドメイン＆マルチアドレス**：複数ドメインに対応し、Cloudflare Email / Resend で柔軟に送受信・一括送信が可能。
- **リアルタイム受信＆プッシュ通知**：Durable Objects WebSocket による即時反映とメールボックス別未読バッジ、PWA・iOS ホーム画面 Web アプリ通知に対応。
- **ネイティブ品質のモバイル＆PWA 体験**：iOS セーフエリア対応、**iOS リキッドガラス風フローティング下部タブバー**、全リストの**プルダウン更新**（モバイル更新ボタン廃止・無点滅サイレント更新）を搭載。
- **Gmail 風円形アバター＆3D 反転複数選択**：Worker エッジキャッシュによるブランドアイコン取得（透過・円形ソース優先）＋フロントエンドピクセル解析による比例円形スケーリングと 12 色イニシャルフォールバックに対応し、アバタータップで一括選択が可能。
- **原文表示＆`.eml` ダウンロード**：RFC 5322 原文・ヘッダー表示、**SPF / DKIM / DMARC** 認証バッジ解析、および R2 / S3 / KV 添付ファイル込みの `.eml` エクスポートに対応。
- **高速ゼロ DOM 一覧エンジン**：シングルパス早期終了のゼロ DOM 抜粋スキャナと D1 必要列プロジェクションにより Worker CPU 消費を抑え、一覧読み込みを大幅に高速化。
- **カスタムテーマ色＆ダークモード**：ライト／ダーク／システム連動・メール本文ダーク互換に加え、**8 種のプリセット＋カスタムカラーピッカー**（初回描画フリッカー防止）を搭載。
- **ゴミ箱＆添付ファイル管理**：削除メールはゴミ箱へ移動（復元・完全削除・7 日間自動削除）、添付ファイルは R2 / S3 に保存（R2 未有効時は KV へ自動フォールバック）。

### 2. AI スマート機能
- **長文メール要約＆多言語翻訳**：詳細画面からオンデマンドで要約・翻訳でき、通常受信時の推論コストを消費しません。
- **非 AI 外国語自動検出**：クライアント側のみで軽量に言語を判定し、UI 言語と異なる場合のみワンクリック翻訳バナーを表示。
- **認証コード自動抽出**：受信メールから認証コードを抽出し、一覧・プッシュ通知・MCP レスポンスに分かりやすく表示。
- **Workers AI 優先＋サードパーティ API フォールバック**：Cloudflare Workers AI を優先しつつ、OpenAI 互換 API（OpenAI / DeepSeek / OpenRouter 等）への自動フォールバック・単独指定・接続テストに対応。

### 3. 内蔵 MCP サーバー（24 ツール）
- **標準 Streamable HTTP（`/api/mcp`）**：メール検索・閲覧（管理者グローバル検索含む）、送信・返信・削除、アカウント／ユーザー／設定参照、統計分析まで網羅。
- **二層権限制御**：個人トークンの「読み取り専用 / 読み書き」スコープとユーザー RBAC 権限を組み合わせ、`tools/list` と `tools/call` の双方で厳格に制御。
- **オプトイン監査ログ**：デフォルト無効で DB 容量を消費せず、有効化時はツール名・ステータス絞り込みと **7 日間自動削除** に対応。

### 4. セキュリティ・転送・管理機能
- **統合セキュリティ＆モダン認証**：パスワード・WebAuthn **パスキー**・**TOTP 2FA** を 1 つのセキュリティ設定に集約し、OAuth（GitHub / Google / Linux.do）および Cloudflare Turnstile に対応。
- **マルチチャネル転送**：Telegram ボット・外部メール・署名付き Webhook（リトライ対応）への自動転送。
- **管理コンソール＆オープン API**：RBAC 権限・クォータ、全メール検索、招待コード、ECharts ダッシュボード、ログイン画面カスタマイズ、REST API を完備。

---

## クイックスタート

### 方法 1：Cloudflare Workers へワンクリックデプロイ（推奨）

1. 上部の **Deploy to Cloudflare** ボタンをクリックすると、リポジトリの Fork と **D1 / KV の自動作成・バインド** が完了します。
2. Worker の **Settings → Variables and Secrets** に以下を設定します：

| 変数名 | 必須 | 説明 | 例 |
| --- | :---: | --- | --- |
| `domain` | はい | メールドメイン一覧（JSON 配列） | `["example.com","mail.example.org"]` |
| `admin` | はい | 管理者メールアドレス | `admin@example.com` |
| `jwt_secret` | はい | JWT 署名用シークレット（任意のランダム文字列） | `your-random-secret-key` |
| `ai_model` | いいえ | デフォルト Workers AI モデル | `@cf/meta/llama-3.1-8b-instruct-fast` |
| `analysis_cache` | いいえ | 統計データの KV キャッシュ有効化 | `false` |

3. Cloudflare の **Email Routing** を有効化し、Catch-All ルートを本 Worker に設定します。
4. `https://<ドメイン>/api/init/<jwt_secret>` にアクセスし、`success` が返れば初期化完了です。

### 方法 2：GitHub Actions デプロイ

1. リポジトリを Fork し、Secrets に `CLOUDFLARE_API_TOKEN`、`CLOUDFLARE_ACCOUNT_ID`、`DOMAIN`、`ADMIN`、`JWT_SECRET` を設定します。
2. [`.github/workflows/deploy-cloudflare.yml`](.github/workflows/deploy-cloudflare.yml) を手動実行すると、KV・D1・R2（未有効時は自動で KV フォールバック）の作成・バインドと DB 初期化まで自動完了します。

> 既存の `cloud-mail` からの移行は **[移行ガイド（doc/MIGRATION.md）](doc/MIGRATION.md)** を参照してください。

---

## AI & MCP 連携

### AI プロバイダー設定

**システム設定 → AI 機能** から Workers AI のバインド状態を確認できるほか、OpenAI 互換の **Base URL**・**API Key**・**モデル名** を設定して「自動フォールバック」または「サードパーティ API のみ」に切り替え、**接続テスト** を実行できます。

### MCP クライアント接続

**個人設定 → AI MCP** からトークン（読み取り専用／読み書き）を発行し、Cursor・Claude Desktop・Antigravity などに貼り付けます：

```json
{
  "mcpServers": {
    "dovailo": {
      "url": "https://<ドメイン>/api/mcp",
      "headers": {
        "Authorization": "Bearer dvl_<トークン>"
      }
    }
  }
}
```

| カテゴリ | 提供ツール | 権限 |
| --- | --- | --- |
| **メール検索・閲覧** | `list_mailboxes` `list_emails` `get_email` `get_latest_verification_code` | 本人（読み取り専用可） |
| **管理者グローバル検索** | `admin_search_emails` `admin_get_email` | `all-email:query`（読み取り専用可） |
| **送信・返信・削除** | `send_email` `reply_email` `mark_email_read` `star_email` `delete_email` `restore_email` `permanent_delete_email` `admin_delete_email` | 読み書き＋RBAC 権限 |
| **アカウント・管理参照** | `create_mailbox` `delete_mailbox` `get_my_profile` `admin_list_users` `admin_get_user_mailboxes` `admin_list_roles` `admin_list_reg_keys` `admin_get_settings` | スコープ＋RBAC 権限 |
| **メール統計分析** | `get_mailbox_stats` `admin_get_analytics` | 本人 / `analysis:query`（読み取り専用可） |

---

## 技術スタック＆ローカル開発

| レイヤー | 採用技術 |
| --- | --- |
| ランタイム＆リアルタイム | Cloudflare Workers · Durable Objects · Cron Triggers |
| バックエンド＆ストレージ | Hono · Drizzle ORM · Cloudflare D1 · KV · R2 / S3 |
| フロントエンド | Vue 3 · Element Plus · Pinia · Vue Router · ECharts · PWA |
| メール＆AI | Cloudflare Email · Resend · Workers AI / OpenAI 互換 API |

### ローカル開発

```bash
# 1. フロントエンド開発サーバー（mail-vue）
pnpm --dir mail-vue install
pnpm --dir mail-vue dev

# 2. Worker ローカル起動（mail-worker）
pnpm --dir mail-worker install
pnpm --dir mail-worker dev

# 3. 本番用フロントエンドビルド（mail-worker/dist へ出力）
pnpm --dir mail-vue build
```

<details>
<summary>プロジェクト構成</summary>

```text
Dovailo
├── wrangler.toml              # ルート Cloudflare Worker デプロイ設定
├── doc/                       # 移行ガイド・デモ画像
├── mail-worker/               # Cloudflare Worker バックエンド（Hono + Drizzle）
│   └── src/
│       ├── api/               # REST & MCP エンドポイント
│       ├── dao/               # 統計クエリ層
│       ├── email/             # 受信メール解析＆転送処理
│       ├── entity/            # D1 スキーマ定義
│       ├── init/              # DB 初期化・マイグレーション
│       ├── push/              # Web Push / iOS 通知
│       ├── security/          # JWT・RBAC 認可
│       ├── service/           # コアサービス（メール・AI・MCP・アバタープロキシ・Passkey・TOTP）
│       └── websocket/         # Durable Objects リアルタイムハブ
└── mail-vue/                  # Vue 3 + Vite フロントエンド
    ├── public/                # PWA アイコン・Service Worker
    └── src/
        ├── components/        # プル更新・円形アバター・エディタ・ShadowHTML
        ├── layout/            # サイドバー・リキッドガラス下部バー・作成モーダル
        ├── views/             # 受信トレイ・詳細（原文/EML）・ゴミ箱・設定・管理画面
        ├── request/           # API クライアント
        ├── store/             # Pinia ストア
        └── utils/             # テーマ色・アバター形状解析・言語判定・WebAuthn
```

</details>

---

## ライセンス＆フィードバック

本プロジェクトは [MIT](LICENSE) ライセンスで公開されています。ご要望や不具合報告は [GitHub Issues](https://github.com/Dovailo/Dovailo/issues) までお寄せください。
