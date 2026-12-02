<template>
  <nav v-if="items.length > 1" class="mobile-subnav" :class="{ 'is-dark': uiStore.dark }" aria-label="Section navigation">
    <div ref="trackRef" class="subnav-track">
      <button
        v-for="item in items"
        :key="item.name"
        :ref="el => setItemRef(item.name, el)"
        type="button"
        class="subnav-pill"
        :class="{ active: activeName === item.name }"
        @click="go(item.name)"
      >
        <Icon :icon="item.icon" width="15" height="15" />
        <span>{{ $t(item.labelKey) }}</span>
      </button>
    </div>
  </nav>
</template>

<script setup>
import { computed, nextTick, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Icon } from '@iconify/vue';
import { useUiStore } from '@/store/ui.js';
import { useUserStore } from '@/store/user.js';
import { hasPerm } from '@/perm/perm.js';
import { getPermittedManageItems, MANAGE_ROUTE_NAMES } from '@/utils/mobile-nav.js';

const route = useRoute();
const router = useRouter();
const uiStore = useUiStore();
const userStore = useUserStore();

const trackRef = ref(null);
const itemRefs = new Map();

const activeName = computed(() => route.meta?.name || '');

const items = computed(() => {
  // Re-evaluate reactively when user permissions update
  void userStore.user?.permKeys?.length;

  if (MANAGE_ROUTE_NAMES.has(activeName.value)) {
    return getPermittedManageItems();
  }

  if ((activeName.value === 'send' || activeName.value === 'draft') && hasPerm('email:send')) {
    return [
      { name: 'send', labelKey: 'sent', icon: 'cil:send' },
      { name: 'draft', labelKey: 'drafts', icon: 'ep:document' }
    ];
  }

  return [];
});

function setItemRef(name, el) {
  if (el) {
    itemRefs.set(name, el);
  } else {
    itemRefs.delete(name);
  }
}

function scrollActiveIntoView() {
  const activeEl = itemRefs.get(activeName.value);
  if (activeEl && typeof activeEl.scrollIntoView === 'function') {
    activeEl.scrollIntoView({ inline: 'center', block: 'nearest', behavior: 'smooth' });
  }
}

watch(activeName, () => {
  nextTick(scrollActiveIntoView);
});

function go(name) {
  if (name !== 'send') {
    uiStore.accountShow = false;
  }
  if (route.name !== name) {
    router.push({ name }).catch(() => {});
  }
}
</script>

<style scoped lang="scss">
.mobile-subnav {
  display: none;
}

@media (max-width: 767px) {
  .mobile-subnav {
    display: block;
    flex-shrink: 0;
    background: var(--el-bg-color);
    border-bottom: 1px solid var(--light-border-color);
    padding: 0;
    z-index: 30;
  }

  .subnav-track {
    display: flex;
    align-items: center;
    gap: 8px;
    overflow-x: auto;
    overflow-y: hidden;
    padding: 8px 14px;
    -webkit-overflow-scrolling: touch;
    scrollbar-width: none;

    &::-webkit-scrollbar {
      display: none;
    }
  }

  .subnav-pill {
    display: inline-flex;
    align-items: center;
    gap: 6px;
    height: 32px;
    padding: 0 12px;
    border-radius: 999px;
    flex-shrink: 0;
    font-size: 13px;
    font-weight: 500;
    line-height: 1;
    white-space: nowrap;
    cursor: pointer;
    color: var(--regular-text-color);
    background: var(--base-fill);
    border: 0;
    transition: background-color 180ms ease, color 180ms ease, transform 120ms ease;
    -webkit-tap-highlight-color: transparent;

    &:active {
      transform: scale(0.95);
    }

    &.active {
      color: #ffffff;
      font-weight: 600;
      background: var(--el-color-primary);
      box-shadow: none;
    }
  }

  .mobile-subnav.is-dark .subnav-pill:not(.active) {
    background: rgba(255, 255, 255, 0.06);
    box-shadow: inset 0 0 0 1px rgba(255, 255, 255, 0.07);
    color: rgba(235, 238, 245, 0.78);
  }
}
</style>
