# Dovailo 自定义主题开发指南（`.dtp` 封装规范 & 3B 插件协议 v1）

Dovailo 采用统一的 **`.dtp`（Dovailo Theme Package）** 主题包格式，管理员可直接上传 `.dtp` 文件，在不重新编译部署主项目的前提下，实现从**配色变量、样式表覆盖**到**页面视图组件 / 布局插件动态替换**的全方位定制。

> **快捷体验**：在后台「系统设置 → 个性化设置 → 自定义主题包」中点击 **下载示例主题包 (.dtp)**，即可获得可直接上传体验的 `nordic-emerald-v1.0.0.dtp`。

---

## 一、`.dtp` 主题包封装规范

| 规范项 | 要求 |
| :--- | :--- |
| **文件后缀** | 固定为 `.dtp`（Dovailo Theme Package，全小写） |
| **推荐命名** | `<theme-id>-v<version>.dtp`，例如 `wise-v1.1.0.dtp` |
| **底层容器** | 标准 ZIP 归档（UTF-8 文件名，支持 Stored / Deflate 压缩），只需将标准主题目录打包为 ZIP 并改后缀为 `.dtp` 即可 |
| **目录层级** | `theme.json` 必须位于包根目录，或位于包内唯一顶层文件夹内（上传器会自动剥离单层顶层目录并忽略 `__MACOSX`、`.DS_Store`） |

```text
my-theme-v1.0.0.dtp (ZIP 容器)
├── theme.json          # 必填：主题清单
├── entry.js            # 可选：动态 ES Module 入口（支持相对路径 import 拆分子模块）
├── style.css           # 可选：全局样式表（可在 theme.json 中声明多个）
├── preview.png         # 可选：主题预览图（png/jpg/webp/gif/svg）
└── assets/             # 可选：字体、图标、背景图片等静态资源
```

### 文件限制与安全约束
- 允许的后缀：`.json`, `.js`, `.mjs`, `.css`, `.png`, `.jpg`, `.jpeg`, `.webp`, `.gif`, `.svg`, `.ico`, `.woff`, `.woff2`, `.ttf`, `.otf`
- 单文件上限：`2 MB`；单主题最多 `80` 个文件；最多安装 `20` 套主题
- 总包体上限：KV 存储下 `5 MB`，R2 / S3 存储下 `15 MB`（推荐绑定 R2 或配置 S3）
- 仅具备 `setting:set` 权限的管理员可上传；站长可通过环境变量 `allow_custom_theme = false` 彻底禁用上传

---

## 二、`theme.json` 清单规范

```json
{
  "id": "my-theme",
  "name": "My Custom Theme",
  "version": "1.0.0",
  "specVersion": 1,
  "author": "Your Name",
  "description": "主题简介",
  "preview": "preview.svg",
  "entry": "entry.js",
  "styles": ["style.css"],
  "variables": {
    "light": {
      "--el-color-primary": "#0F766E",
      "--aside-backgound": "#042F2E"
    },
    "dark": {
      "--el-color-primary": "#14B8A6",
      "--aside-backgound": "#081C1B"
    }
  },
  "slots": ["login", "email"],
  "widgets": ["header-extra", "login-extra"]
}
```

| 字段 | 必填 | 说明 |
| :--- | :--- | :--- |
| `id` | 是 | 2–48 位小写字母、数字或连字符（不能为 `default`/`builtin`/`system`/`safe`/`none`）；重复上传同 `id` 会原子更新版本并清理旧文件 |
| `name` | 是 | 主题展示名称 |
| `version` | 是 | 主题版本号 |
| `specVersion` | 是 | 协议版本号，当前固定为 `1` |
| `entry` | 否 | 动态 ESM 入口文件路径（`.js` / `.mjs`） |
| `styles` | 否 | 按顺序注入的 CSS 文件相对路径数组 |
| `preview` | 否 | 后台展示用的预览图相对路径 |
| `variables` | 否 | `light` / `dark` CSS 变量映射（会缓存在 `localStorage` 实现首屏零闪烁注入） |
| `slots` | 否 | 声明会覆盖的视图槽位，供后台卡片展示 |
| `widgets` | 否 | 声明会挂载的挂件槽位，供后台卡片展示 |

---

## 三、动态 ESM 入口（`entry.js`）与宿主 SDK

`entry.js` 以浏览器原生 ES Module 加载，可默认导出一个**定义对象**或**接收 `ctx` 的工厂函数**：

```js
export default function defineTheme(ctx) {
  const { h, defineComponent, computed } = ctx.vue;

  // 自定义视图组件（支持包裹或完全替换内置默认组件 props.fallback）
  const CustomLogin = defineComponent({
    props: ['sdk', 'fallback'],
    setup(props) {
      return () => h('div', { class: 'my-login-shell' }, [
        h(props.fallback) // 可直接复用内置默认视图，也可完全自定义渲染
      ]);
    }
  });

  // 自定义顶栏挂件
  const HeaderBadge = defineComponent({
    setup() {
      const unread = computed(() => ctx.stores.unread?.total || 0);
      return () => h('span', { class: 'my-badge' }, `未读 ${unread.value}`);
    }
  });

  return {
    // 主题启用时执行，可返回一个卸载清理函数
    setup(sdk) {
      document.documentElement.classList.add('my-theme-ready');
      return () => {
        document.documentElement.classList.remove('my-theme-ready');
      };
    },
    views: {
      login: CustomLogin
    },
    widgets: {
      'header-extra': HeaderBadge
    }
  };
}
```

### 宿主 SDK (`ctx`) 可用成员

| 属性 | 说明 |
| :--- | :--- |
| `ctx.sdkVersion` | 当前 SDK 版本号（`1`） |
| `ctx.theme` | 当前主题元信息只读快照（`id`, `name`, `version`, `revision`, `prefix`） |
| `ctx.vue` | 宿主 Vue 3 完整运行时（`h`, `defineComponent`, `ref`, `reactive`, `computed`, `watch`, `onMounted`, `onBeforeUnmount`, `Transition`, `KeepAlive` 等），无需自行打包 Vue |
| `ctx.router` | Vue Router 实例（支持 `push`, `replace`, `currentRoute`） |
| `ctx.i18n` | 国际化工具（`t(key, params)`, `locale`） |
| `ctx.stores` | Pinia 状态仓库：`ui`, `setting`, `user`, `account`, `email`, `unread`, `send`, `draft`, `allEmail` |
| `ctx.api` | 后端接口集合：`email`, `account`, `star`, `login`, `setting`, `my` |
| `ctx.utils` | 工具函数：`cvtR2Url`, `hasPerm`, `applyAccentColor` |
| `ctx.components` | 基础组件：`RouterView`, `RouterLink`, `Icon` (`@iconify/vue`) |
| `ctx.assetUrl(relPath)` | 将主题包内相对路径（如 `assets/bg.webp`）解析为带版本哈希的完整可访问 URL |
| `ctx.actions` | 运行时动作：`enterSafeMode()`, `exitPreview()`, `reloadTheme()` |

---

## 四、可覆盖视图槽位与挂件槽位

### 视图槽位 (`views`)
未在 `views` 中声明的槽位会自动渲染系统内置默认组件；自定义组件都会收到 `props.sdk` 与 `props.fallback`（内置默认组件）。

- `layout`：主应用外壳（访问 `/system-settings` 时受管理员保护机制强制回退默认布局）
- `aside`：左侧导航栏
- `header`：顶部工具栏
- `mobile-subnav`：移动端顶部次级导航条
- `mobile-tabbar`：移动端底部导航栏（Tabbar）
- `login`：登录 / 注册页
- `email`：收件箱
- `content`：邮件详情页
- `star`：星标邮件
- `trash`：回收站
- `send`：已发送
- `draft`：草稿箱
- `404`：404 页面

> 为防止锁死系统，`/system-settings`（系统设置）与 `/settings`（个人设置）不允许被主题覆盖。

### 附加挂件槽位 (`widgets`)
无需重写页面即可在关键区域注入增强组件：
- `app-root`：挂载于全局应用根节点（适合背景动效、悬浮快捷菜单）
- `header-extra`：顶栏右侧头像旁
- `login-extra`：登录页附加区域

---

## 五、防锁死与安全兜底机制

1. **组件级错误熔断（Error Boundary）**：任意主题视图或挂件抛出运行时异常，宿主会自动捕获并立即回退渲染内置默认组件，同时在后台主题管理弹窗中展示报错信息。
2. **本地试看预览**：管理员上传主题后，可先点击「本地试看」（仅当前标签页生效），验证无误后再「设为全站默认」。
3. **安全模式应急入口**：若主题样式异常影响操作，在浏览器访问以下任一地址即可跳过所有自定义主题并直接还原：
   - `https://你的域名/_safe-theme`
   - `https://你的域名/?safe_theme=1`
