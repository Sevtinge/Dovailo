import { createZipBlob } from './zip-utils.js';

/**
 * Generate a ready-to-upload Dovailo 3B Starter Theme (.zip) showcasing:
 * - theme.json manifest (specVersion: 1)
 * - light/dark CSS variables (with zero-FOUC preload support)
 * - custom stylesheet (style.css)
 * - dynamic ESM plugin entry (entry.js) using host SDK (vue.h + stores + widgets)
 * - preview.svg thumbnail
 */
export function generateStarterThemeZip() {
    const manifest = {
        id: 'nordic-emerald',
        name: 'Nordic Emerald',
        version: '1.0.0',
        specVersion: 1,
        author: 'Dovailo Team',
        description: '清新北欧翡翠绿示例主题（含 CSS 变量、自定义样式表与动态 ESM 顶栏/登录挂件，可直接上传体验或二次开发）',
        preview: 'preview.svg',
        entry: 'entry.js',
        styles: ['style.css'],
        variables: {
            light: {
                '--el-color-primary': '#0F766E',
                '--el-color-primary-dark-2': '#115E59',
                '--el-color-primary-light-3': '#14B8A6',
                '--el-color-primary-light-5': '#5EEAD4',
                '--el-color-primary-light-7': '#99F6E4',
                '--el-color-primary-light-9': '#F0FDFA',
                '--accent-rgb': '15, 118, 110',
                '--accent-active-text': '#0F766E',
                '--aside-backgound': '#042F2E',
                '--aside-bg-gradient': 'linear-gradient(180deg, #042F2E 0%, #0F3D3E 100%)',
                '--aside-menu-active-background': 'rgba(45, 212, 191, 0.18)',
                '--settings-page-background': '#F3FAF8',
                '--account-panel-background': '#F6FBF9',
                '--choose-account-background': '#E6FAF5',
                '--email-hover-background': '#F0FDFA'
            },
            dark: {
                '--el-color-primary': '#14B8A6',
                '--el-color-primary-dark-2': '#2DD4BF',
                '--el-color-primary-light-3': '#0D9488',
                '--el-color-primary-light-5': '#0F766E',
                '--el-color-primary-light-7': '#115E59',
                '--el-color-primary-light-9': 'rgba(20, 184, 166, 0.14)',
                '--accent-rgb': '20, 184, 166',
                '--accent-active-text': '#2DD4BF',
                '--aside-backgound': '#081C1B',
                '--aside-bg-gradient': 'linear-gradient(180deg, #081C1B 0%, #0D2625 100%)',
                '--aside-menu-active-background': 'rgba(45, 212, 191, 0.15)',
                '--settings-page-background': '#0B1312'
            }
        },
        slots: [],
        widgets: ['header-extra', 'login-extra']
    };

    const styleCss = `/* Nordic Emerald — Dovailo 3B Starter Theme Stylesheet */
html[data-custom-theme="nordic-emerald"] .layout-header {
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
}

html[data-custom-theme="nordic-emerald"] .el-button--primary {
  box-shadow: 0 2px 10px rgba(15, 118, 110, 0.22);
}

.ne-theme-pill {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  margin-right: 10px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  color: #0F766E;
  background: rgba(20, 184, 166, 0.12);
  border: 1px solid rgba(20, 184, 166, 0.26);
  cursor: pointer;
  transition: transform 0.18s ease, background 0.18s ease;
}

.ne-theme-pill:hover {
  transform: translateY(-1px);
  background: rgba(20, 184, 166, 0.2);
}

html.dark .ne-theme-pill {
  color: #5EEAD4;
  background: rgba(20, 184, 166, 0.16);
  border-color: rgba(45, 212, 191, 0.3);
}

.ne-theme-dot {
  width: 7px;
  height: 7px;
  border-radius: 50%;
  background: currentColor;
}

.ne-login-ribbon {
  position: fixed;
  left: 18px;
  bottom: 18px;
  z-index: 30;
  padding: 6px 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 500;
  color: #0F766E;
  background: rgba(240, 253, 250, 0.88);
  border: 1px solid rgba(15, 118, 110, 0.22);
  backdrop-filter: blur(8px);
}

html.dark .ne-login-ribbon {
  color: #5EEAD4;
  background: rgba(8, 28, 27, 0.82);
  border-color: rgba(45, 212, 191, 0.28);
}

@media (max-width: 767px) {
  .ne-theme-pill {
    display: none;
  }
}
`;

    const entryJs = `// Nordic Emerald — Dovailo 3B Dynamic ESM Theme Entry
// Receives the host SDK object (ctx) with Vue 3 runtime, stores, router, api, i18n, and utils.

export default function defineTheme(ctx) {
  const { h, defineComponent, computed } = ctx.vue;

  const HeaderThemePill = defineComponent({
    name: 'NordicEmeraldHeaderPill',
    setup() {
      const unreadTotal = computed(() => Number(ctx.stores.unread?.total || 0));
      const toggleDark = () => {
        const next = !ctx.stores.ui.dark;
        ctx.stores.ui.themeMode = next ? 'dark' : 'light';
        ctx.stores.ui.dark = next;
        document.documentElement.classList.toggle('dark', next);
      };

      return () => h(
        'button',
        {
          type: 'button',
          class: 'ne-theme-pill',
          title: 'Nordic Emerald Theme — 点击切换深浅模式',
          onClick: toggleDark
        },
        [
          h('span', { class: 'ne-theme-dot' }),
          h('span', unreadTotal.value > 0 ? \`Emerald · \${unreadTotal.value}\` : 'Emerald')
        ]
      );
    }
  });

  const LoginRibbon = defineComponent({
    name: 'NordicEmeraldLoginRibbon',
    setup() {
      return () => h('div', { class: 'ne-login-ribbon' }, 'Nordic Emerald · Custom ESM Theme');
    }
  });

  return {
    setup(sdk) {
      document.documentElement.setAttribute('data-ne-theme', sdk.theme.version);
      return () => {
        document.documentElement.removeAttribute('data-ne-theme');
      };
    },
    // You can also override full views here:
    // views: { layout, aside, header, login, email, content, star, trash, send, draft, '404' },
    widgets: {
      'header-extra': HeaderThemePill,
      'login-extra': LoginRibbon
    }
  };
}
`;

    const previewSvg = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 320 180" fill="none">
  <rect width="320" height="180" rx="12" fill="#F3FAF8"/>
  <rect width="78" height="180" fill="url(#side)"/>
  <rect x="14" y="20" width="50" height="10" rx="5" fill="#2DD4BF"/>
  <rect x="14" y="44" width="44" height="7" rx="3.5" fill="rgba(255,255,255,0.28)"/>
  <rect x="14" y="60" width="50" height="22" rx="6" fill="rgba(45,212,191,0.22)"/>
  <rect x="14" y="92" width="38" height="7" rx="3.5" fill="rgba(255,255,255,0.22)"/>
  <rect x="94" y="16" width="210" height="24" rx="8" fill="#FFFFFF" stroke="#CCFBF1"/>
  <rect x="242" y="22" width="52" height="12" rx="6" fill="#CCFBF1"/>
  <rect x="94" y="52" width="210" height="32" rx="8" fill="#FFFFFF" stroke="#CCFBF1"/>
  <rect x="106" y="62" width="110" height="7" rx="3.5" fill="#0F766E"/>
  <rect x="94" y="94" width="210" height="32" rx="8" fill="#FFFFFF" stroke="#E2E8F0"/>
  <rect x="106" y="104" width="140" height="7" rx="3.5" fill="#94A3B8"/>
  <rect x="94" y="136" width="210" height="30" rx="8" fill="#FFFFFF" stroke="#E2E8F0"/>
  <defs>
    <linearGradient id="side" x1="0" y1="0" x2="0" y2="180" gradientUnits="userSpaceOnUse">
      <stop stop-color="#042F2E"/>
      <stop offset="1" stop-color="#0F3D3E"/>
    </linearGradient>
  </defs>
</svg>`;

    return createZipBlob([
        { path: 'theme.json', content: JSON.stringify(manifest, null, 2) },
        { path: 'style.css', content: styleCss },
        { path: 'entry.js', content: entryJs },
        { path: 'preview.svg', content: previewSvg }
    ]);
}
