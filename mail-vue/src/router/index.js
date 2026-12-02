import {createRouter, createWebHistory} from 'vue-router'
import NProgress from 'nprogress';
import {useUiStore} from "@/store/ui.js";
import {useSettingStore} from "@/store/setting.js";
import {cvtR2Url} from "@/utils/convert.js";
import {createThemedRouteView} from "@/theme/createThemedRouteView.js";
import {enterSafeMode} from "@/theme/runtime.js";

const ThemedLayout = createThemedRouteView('layout', () => import('@/layout/index.vue'), {
    componentName: 'layout',
    protectAdmin: true
});
const ThemedEmail = createThemedRouteView('email', () => import('@/views/email/index.vue'), {
    componentName: 'email'
});
const ThemedContent = createThemedRouteView('content', () => import('@/views/content/index.vue'), {
    componentName: 'content'
});
const ThemedStar = createThemedRouteView('star', () => import('@/views/star/index.vue'), {
    componentName: 'star'
});
const ThemedTrash = createThemedRouteView('trash', () => import('@/views/trash/index.vue'), {
    componentName: 'trash'
});
const ThemedLogin = createThemedRouteView('login', () => import('@/views/login/index.vue'), {
    componentName: 'login'
});
const ThemedNotFound = createThemedRouteView('404', () => import('@/views/404/index.vue'), {
    componentName: '404'
});

const routes = [
    {
        path: '/_safe-theme',
        name: 'safe-theme',
        beforeEnter: () => {
            enterSafeMode();
            const token = localStorage.getItem('token');
            return token ? '/system-settings' : '/login';
        }
    },
    {
        path: '/',
        name: 'layout',
        redirect: '/inbox',
        component: ThemedLayout,
        children: [
            {
                path: '/inbox',
                name: 'email',
                component: ThemedEmail,
                meta: {
                    title: 'inbox',
                    name: 'email',
                    menu: true
                }
            },
            {
                path: '/:mailbox(inbox|starred|sent|all-mail|trash)/messages',
                name: 'content',
                component: ThemedContent,
                meta: {
                    title: 'message',
                    name: 'content',
                    menu: false
                }
            },
            {
                path: '/settings',
                name: 'setting',
                component: () => import('@/views/setting/index.vue'),
                meta: {
                    title: 'settings',
                    name: 'setting',
                    menu: true
                }
            },
            {
                path: '/starred',
                name: 'star',
                component: ThemedStar,
                meta: {
                    title: 'starred',
                    name: 'star',
                    menu: true
                }
            },
            {
                path: '/trash',
                name: 'trash',
                component: ThemedTrash,
                meta: {
                    title: 'trash',
                    name: 'trash',
                    menu: true
                }
            },
        ]

    },
    {
        path: '/messages',
        redirect: '/inbox/messages'
    },
    {
        path: '/login',
        name: 'login',
        component: ThemedLogin
    },
    {
        path: '/test',
        name: 'test',
        component: () => import('@/views/test/index.vue')
    },
    {
        path: '/:pathMatch(.*)*',
        name: '404',
        component: ThemedNotFound
    }
]


const router = createRouter({
    history: createWebHistory(import.meta.env.BASE_URL),
    routes
})

NProgress.configure({
    showSpinner: false,   // 不显示旋转图标
    trickleSpeed: 50,    // 自动递增速度
    minimum: 0.1          // 最小百分比
});

let timer
let first = true

router.beforeEach((to, from, next) => {

    if (timer) {
        clearTimeout(timer)
    }

    if (!first) {
        timer = setTimeout(() => {
            NProgress.start()
        }, 100)
    }

    if (to.path === '/_safe-theme') {
        return next()
    }

    const token = localStorage.getItem('token')

    if (!token && !to.path.startsWith('/login')) {
        return next({name: 'login'})
    }

    if (!token && to.path.startsWith('/login')) {
        loadBackground(next)
        return
    }

    if (token && to.path.startsWith('/login')) {
        return next(from.path)
    }

    next()

})

function loadBackground(next) {

    const settingStore = useSettingStore();

    if (settingStore.settings.background) {

        const src = cvtR2Url(settingStore.settings.background);

        const img = new Image();
        img.src = src;

        img.onload = () => {
            next()
        };

        img.onerror = () => {
            console.warn("背景图片加载失败:", img.src);
            next()
        };

        setTimeout(() => {
            console.warn("背景加载超时，已放行");
            next()
        }, 3000)

    } else {
        next()
    }

}

router.afterEach((to) => {

    clearTimeout(timer)
    if (first) {
        removeLoading()
    } else {
        NProgress.done();
    }

    const uiStore = useUiStore()
    if (to.meta.menu) {
        if (['content', 'email', 'send'].includes(to.meta.name)) {
            uiStore.accountShow = window.innerWidth > 767;
        } else {
            uiStore.accountShow = false
        }
    }

    if (window.innerWidth < 1025) {
        uiStore.asideShow = false
    }

    first = false
})

function removeLoading() {
    const doc = document.getElementById('loading-first');
    if (!doc) {
        return;
    }

    doc.remove()
}

export default router
