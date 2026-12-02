<template>
  <button
    type="button"
    class="sender-avatar"
    :class="{ 'is-checked': checked, 'is-disabled': disabled }"
    role="checkbox"
    :aria-checked="checked"
    @click.stop="handleToggle"
  >
    <span class="avatar-flipper">
      <span class="avatar-face avatar-front" :style="initialStyle">
        <span class="avatar-initial">{{ initial }}</span>
        <span
          v-if="showLogoImg"
          class="avatar-brand-wrap"
          :class="{ 'is-loaded': imgLoaded }"
          :style="brandWrapStyle"
        >
          <img
            :src="brandUrl"
            :style="brandImgStyle"
            alt=""
            crossorigin="anonymous"
            loading="lazy"
            decoding="async"
            referrerpolicy="no-referrer"
            @load="onImgLoad"
            @error="onImgError"
          />
        </span>
      </span>
      <span class="avatar-face avatar-back">
        <Icon icon="fluent:checkmark-20-filled" width="20" height="20" />
      </span>
    </span>
  </button>
</template>

<script setup>
import { computed, ref, watch } from 'vue';
import { Icon } from '@iconify/vue';
import { useUiStore } from '@/store/ui.js';
import {
  getAvatarPalette,
  getBrandAvatarUrl,
  getBrandDomain,
  getSenderInitial,
  isAvatarDomainLoaded,
  markAvatarDomainFailed,
  markAvatarDomainLoaded
} from '@/utils/sender-avatar.js';
import { analyzeAvatarShape, getCachedAvatarFrame } from '@/utils/avatar-shape.js';

const props = defineProps({
  name: {
    type: String,
    default: ''
  },
  email: {
    type: String,
    default: ''
  },
  checked: {
    type: Boolean,
    default: false
  },
  disabled: {
    type: Boolean,
    default: false
  }
});

const emit = defineEmits(['toggle']);
const uiStore = useUiStore();

const domain = computed(() => getBrandDomain(props.email));
const brandUrl = computed(() => getBrandAvatarUrl(props.email));
const initial = computed(() => getSenderInitial(props.name, props.email));

const imgFailed = ref(false);
const imgLoaded = ref(isAvatarDomainLoaded(domain.value));
const avatarFrame = ref(getCachedAvatarFrame(domain.value));

watch(() => props.email, () => {
  imgFailed.value = false;
  imgLoaded.value = isAvatarDomainLoaded(domain.value);
  avatarFrame.value = getCachedAvatarFrame(domain.value);
});

const showLogoImg = computed(() => Boolean(brandUrl.value && !imgFailed.value));

const initialStyle = computed(() => {
  const palette = getAvatarPalette(props.email, props.name);
  return uiStore.dark
    ? { backgroundColor: palette.darkBg, color: palette.darkText }
    : { backgroundColor: palette.lightBg, color: palette.lightText };
});

const brandWrapStyle = computed(() => {
  const frame = avatarFrame.value;
  if (!frame) return {};
  return {
    backgroundColor: frame.bg,
    padding: frame.padding
  };
});

const brandImgStyle = computed(() => {
  const frame = avatarFrame.value;
  if (!frame) return {};
  return {
    objectFit: frame.fit,
    transform: frame.scale !== 1 ? `scale(${frame.scale})` : 'none'
  };
});

function onImgLoad(event) {
  const img = event?.target;
  if (img && domain.value) {
    avatarFrame.value = analyzeAvatarShape(img, domain.value);
  }
  imgLoaded.value = true;
  markAvatarDomainLoaded(domain.value);
}

function onImgError() {
  imgFailed.value = true;
  imgLoaded.value = false;
  avatarFrame.value = null;
  markAvatarDomainFailed(domain.value);
}

function handleToggle() {
  if (props.disabled && !props.checked) return;
  emit('toggle');
}
</script>

<style scoped lang="scss">
.sender-avatar {
  position: relative;
  width: 40px;
  height: 40px;
  padding: 0;
  border: 0;
  background: transparent;
  cursor: pointer;
  flex-shrink: 0;
  perspective: 300px;
  user-select: none;
  -webkit-tap-highlight-color: transparent;

  &.is-disabled:not(.is-checked) {
    opacity: 0.55;
    cursor: not-allowed;
  }

  &:active .avatar-flipper {
    scale: 0.92;
  }
}

.avatar-flipper {
  position: relative;
  display: block;
  width: 100%;
  height: 100%;
  transform-style: preserve-3d;
  transition: transform 280ms cubic-bezier(0.32, 1.24, 0.48, 1), scale 120ms ease;
}

.sender-avatar.is-checked .avatar-flipper {
  transform: rotateY(180deg);
}

.avatar-face {
  position: absolute;
  inset: 0;
  border-radius: 50%;
  display: flex;
  align-items: center;
  justify-content: center;
  backface-visibility: hidden;
  -webkit-backface-visibility: hidden;
  overflow: hidden;
}

.avatar-front {
  font-size: 16px;
  font-weight: 700;
  letter-spacing: -0.02em;
  border: 1px solid rgba(148, 163, 184, 0.16);
}

.avatar-initial {
  line-height: 1;
}

.avatar-brand-wrap {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 5px;
  background: #ffffff;
  border-radius: 50%;
  overflow: hidden;
  opacity: 0;
  transition: opacity 180ms ease;

  &.is-loaded {
    opacity: 1;
  }

  img {
    width: 100%;
    height: 100%;
    object-fit: contain;
    display: block;
    transform-origin: center;
  }
}

.avatar-back {
  transform: rotateY(180deg);
  background: var(--dovailo-badge-grad);
  color: #ffffff;
  box-shadow: 0 4px 12px rgba(var(--accent-rgb), 0.35);
}
</style>
