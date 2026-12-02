<template>
  <div
    ref="rootRef"
    class="pull-refresh"
    :class="{ 'is-dark': uiStore.dark, 'is-pulling': isDragging }"
  >
    <div
      class="pull-refresh-indicator"
      :class="{ 'is-animating': !isDragging }"
      :style="indicatorStyle"
      aria-live="polite"
    >
      <div class="ptr-pill" :class="[`state-${state}`]">
        <span class="ptr-icon-wrap">
          <template v-if="state === 'pulling' || state === 'ready'">
            <svg class="ptr-ring" viewBox="0 0 24 24" aria-hidden="true">
              <circle class="ptr-ring-track" cx="12" cy="12" r="9.5" />
              <circle
                class="ptr-ring-arc"
                cx="12"
                cy="12"
                r="9.5"
                :style="{
                  strokeDasharray: `${CIRCUMFERENCE}`,
                  strokeDashoffset: `${arcDashOffset}`
                }"
              />
            </svg>
            <Icon
              class="ptr-arrow"
              :class="{ flipped: state === 'ready' }"
              icon="fluent:arrow-down-16-filled"
              width="11"
              height="11"
            />
          </template>
          <svg
            v-else-if="state === 'refreshing'"
            class="ptr-spin"
            viewBox="0 0 24 24"
            aria-hidden="true"
          >
            <circle class="ptr-ring-track" cx="12" cy="12" r="9.5" />
            <circle class="ptr-spin-arc" cx="12" cy="12" r="9.5" />
          </svg>
          <Icon
            v-else-if="state === 'done'"
            class="ptr-done-icon"
            icon="fluent:checkmark-16-filled"
            width="14"
            height="14"
          />
        </span>
        <span class="ptr-label">{{ statusText }}</span>
      </div>
    </div>

    <div
      class="pull-refresh-content"
      :class="{ 'is-animating': !isDragging, 'is-active': pullDistance > 0 || isSnapping || state !== 'idle' }"
      :style="contentStyle"
    >
      <slot />
    </div>
  </div>
</template>

<script setup>
import { computed, onBeforeUnmount, onDeactivated, onMounted, ref } from 'vue';
import { Icon } from '@iconify/vue';
import { useI18n } from 'vue-i18n';
import { useUiStore } from '@/store/ui.js';

const props = defineProps({
  onRefresh: {
    type: Function,
    required: true
  },
  disabled: {
    type: Boolean,
    default: false
  },
  getScrollTop: {
    type: Function,
    default: null
  }
});

const { t } = useI18n();
const uiStore = useUiStore();

const THRESHOLD = 60;
const HOLD_HEIGHT = 54;
const MAX_PULL = 104;
const DEADZONE = 6;
const MIN_SPIN_MS = 380;
const DONE_HOLD_MS = 280;
const SNAP_MS = 280;
const CIRCUMFERENCE = 2 * Math.PI * 9.5;

const rootRef = ref(null);
const state = ref('idle'); // 'idle' | 'pulling' | 'ready' | 'refreshing' | 'done'
const pullDistance = ref(0);
const isDragging = ref(false);
const isSnapping = ref(false);

let tracking = false;
let mouseTracking = false;
let direction = ''; // '' | 'pull' | 'other'
let startX = 0;
let startY = 0;
let crossedThreshold = false;
let lastTouchTime = 0;
let suppressClickUntil = 0;
let doneTimer = null;
let snapTimer = null;

function isPullRefreshEnabled() {
  if (props.disabled) return false;
  if (typeof window === 'undefined') return false;
  const isNarrow = window.innerWidth <= 767;
  const isCoarse = window.matchMedia?.('(pointer: coarse)')?.matches ?? false;
  const isStandalone =
    (window.matchMedia?.('(display-mode: standalone)')?.matches ?? false) ||
    window.navigator?.standalone === true;
  return isNarrow || isCoarse || isStandalone;
}

function isMousePullEnabled() {
  if (props.disabled) return false;
  if (typeof window === 'undefined') return false;
  return window.innerWidth <= 767;
}

function isInteractiveTarget(target, includeButtons = false) {
  if (!(target instanceof Element)) return false;
  const selector = includeButtons
    ? 'button, a, input, textarea, select, [contenteditable="true"], .el-checkbox, .el-switch, .el-dialog, .el-dropdown-menu, .el-popper'
    : 'input, textarea, select, [contenteditable="true"], .el-dialog, .el-dropdown-menu, .el-popper';
  return Boolean(target.closest(selector));
}

function getScrollableScrollTop(target) {
  if (typeof props.getScrollTop === 'function') {
    const explicit = Number(props.getScrollTop());
    if (Number.isFinite(explicit) && explicit > 1) return explicit;
  }

  const root = rootRef.value;
  if (!root) return 0;

  let node = target instanceof Element ? target : null;
  while (node && node !== root) {
    if (node.scrollTop > 1) {
      return node.scrollTop;
    }
    node = node.parentElement;
  }

  const innerScroller = root.querySelector('.el-scrollbar__wrap, .virtual');
  if (innerScroller && innerScroller.scrollTop > 1) {
    return innerScroller.scrollTop;
  }

  return 0;
}

function clearTimers() {
  if (doneTimer) {
    window.clearTimeout(doneTimer);
    doneTimer = null;
  }
  if (snapTimer) {
    window.clearTimeout(snapTimer);
    snapTimer = null;
  }
}

function collapseToIdle() {
  clearTimers();
  isDragging.value = false;
  isSnapping.value = true;
  pullDistance.value = 0;
  snapTimer = window.setTimeout(() => {
    snapTimer = null;
    isSnapping.value = false;
    state.value = 'idle';
  }, SNAP_MS);
}

function detachMouseWindowListeners() {
  window.removeEventListener('mousemove', onMouseMove);
  window.removeEventListener('mouseup', onMouseUp);
  mouseTracking = false;
}

function resetImmediate() {
  clearTimers();
  detachMouseWindowListeners();
  tracking = false;
  direction = '';
  crossedThreshold = false;
  isDragging.value = false;
  isSnapping.value = false;
  pullDistance.value = 0;
  state.value = 'idle';
}

function applyPullDelta(dy) {
  if (dy <= 0) {
    pullDistance.value = 0;
    state.value = 'pulling';
    return;
  }

  const damped = MAX_PULL * (1 - Math.exp(-dy / 140));
  pullDistance.value = Math.round(damped * 10) / 10;

  if (pullDistance.value >= THRESHOLD) {
    if (!crossedThreshold) {
      crossedThreshold = true;
      if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
        try {
          navigator.vibrate(10);
        } catch {
          // ignore unsupported haptic errors
        }
      }
    }
    state.value = 'ready';
  } else {
    state.value = 'pulling';
  }
}

function onTouchStart(e) {
  lastTouchTime = Date.now();
  if (!isPullRefreshEnabled()) return;
  if (state.value === 'refreshing' || state.value === 'done') return;
  if (!e.touches || e.touches.length !== 1) return;
  if (isInteractiveTarget(e.target)) return;
  if (getScrollableScrollTop(e.target) > 1) return;

  if (snapTimer) {
    window.clearTimeout(snapTimer);
    snapTimer = null;
    isSnapping.value = false;
  }

  const touch = e.touches[0];
  tracking = true;
  direction = '';
  crossedThreshold = false;
  startX = touch.clientX;
  startY = touch.clientY;
}

function onTouchMove(e) {
  if (!tracking) return;
  if (!e.touches || e.touches.length !== 1) {
    tracking = false;
    if (direction === 'pull') collapseToIdle();
    return;
  }

  const touch = e.touches[0];
  const dx = touch.clientX - startX;
  const dy = touch.clientY - startY;

  if (!direction) {
    if (Math.abs(dx) < DEADZONE && Math.abs(dy) < DEADZONE) return;
    if (Math.abs(dx) > Math.abs(dy) || dy <= 0 || getScrollableScrollTop(e.target) > 1) {
      direction = 'other';
      tracking = false;
      return;
    }
    direction = 'pull';
    isDragging.value = true;
    state.value = 'pulling';
  }

  if (direction !== 'pull') return;

  if (dy > 0 && e.cancelable) {
    e.preventDefault();
  }

  applyPullDelta(dy);
}

function onMouseDown(e) {
  if (!isMousePullEnabled()) return;
  if (Date.now() - lastTouchTime < 700) return;
  if (e.button !== 0) return;
  if (state.value === 'refreshing' || state.value === 'done') return;
  if (isInteractiveTarget(e.target, true)) return;
  if (getScrollableScrollTop(e.target) > 1) return;

  if (snapTimer) {
    window.clearTimeout(snapTimer);
    snapTimer = null;
    isSnapping.value = false;
  }

  mouseTracking = true;
  direction = '';
  crossedThreshold = false;
  startX = e.clientX;
  startY = e.clientY;
  window.addEventListener('mousemove', onMouseMove);
  window.addEventListener('mouseup', onMouseUp);
}

function onMouseMove(e) {
  if (!mouseTracking) return;
  const dx = e.clientX - startX;
  const dy = e.clientY - startY;

  if (!direction) {
    if (Math.abs(dx) < DEADZONE + 2 && Math.abs(dy) < DEADZONE + 2) return;
    if (Math.abs(dx) > Math.abs(dy) || dy <= 0 || getScrollableScrollTop(e.target) > 1) {
      direction = 'other';
      detachMouseWindowListeners();
      return;
    }
    direction = 'pull';
    isDragging.value = true;
    state.value = 'pulling';
    window.getSelection?.()?.removeAllRanges?.();
  }

  if (direction !== 'pull') return;

  if (dy > 0 && e.cancelable) {
    e.preventDefault();
  }

  applyPullDelta(dy);
}

function onMouseUp() {
  if (!mouseTracking) return;
  const wasPulling = direction === 'pull';
  detachMouseWindowListeners();
  direction = '';

  if (!wasPulling) return;

  suppressClickUntil = Date.now() + 260;
  if (pullDistance.value >= THRESHOLD) {
    void triggerRefresh();
  } else {
    collapseToIdle();
  }
}

function onClickCapture(e) {
  if (Date.now() < suppressClickUntil) {
    e.preventDefault();
    e.stopPropagation();
  }
}

async function triggerRefresh() {
  state.value = 'refreshing';
  isDragging.value = false;
  isSnapping.value = true;
  pullDistance.value = HOLD_HEIGHT;

  const startTime = Date.now();
  let succeeded = true;
  try {
    await Promise.resolve(props.onRefresh());
  } catch (err) {
    succeeded = false;
    console.error(err);
  }

  if (state.value !== 'refreshing') return;

  const elapsed = Date.now() - startTime;
  if (elapsed < MIN_SPIN_MS) {
    await new Promise(resolve => {
      doneTimer = window.setTimeout(() => {
        doneTimer = null;
        resolve();
      }, MIN_SPIN_MS - elapsed);
    });
  }

  if (state.value !== 'refreshing') return;

  if (succeeded) {
    state.value = 'done';
    doneTimer = window.setTimeout(() => {
      doneTimer = null;
      collapseToIdle();
    }, DONE_HOLD_MS);
  } else {
    collapseToIdle();
  }
}

function onTouchEnd() {
  if (!tracking) return;
  const wasPulling = direction === 'pull';
  tracking = false;
  direction = '';

  if (!wasPulling) return;

  if (pullDistance.value >= THRESHOLD) {
    void triggerRefresh();
  } else {
    collapseToIdle();
  }
}

function onTouchCancel() {
  if (!tracking) return;
  const wasPulling = direction === 'pull';
  tracking = false;
  direction = '';
  if (wasPulling) {
    collapseToIdle();
  }
}

const progress = computed(() => Math.min(1, Math.max(0, pullDistance.value / THRESHOLD)));
const arcDashOffset = computed(() => CIRCUMFERENCE * (1 - progress.value));

const statusText = computed(() => {
  switch (state.value) {
    case 'ready':
      return t('releaseToRefresh');
    case 'refreshing':
      return t('refreshing');
    case 'done':
      return t('refreshed');
    default:
      return t('pullToRefresh');
  }
});

const indicatorStyle = computed(() => {
  const dist = pullDistance.value;
  if (dist <= 0 && state.value === 'idle' && !isSnapping.value) {
    return {
      opacity: 0,
      transform: `translate3d(0, -${HOLD_HEIGHT}px, 0) scale(0.88)`
    };
  }

  const y =
    Math.min(dist, HOLD_HEIGHT) -
    HOLD_HEIGHT +
    Math.max(0, (dist - HOLD_HEIGHT) * 0.45);
  const opacity = state.value === 'refreshing' || state.value === 'done'
    ? 1
    : Math.min(1, Math.max(0, (dist - 8) / (THRESHOLD * 0.65)));
  const scale = state.value === 'refreshing' || state.value === 'done'
    ? 1
    : 0.88 + 0.12 * progress.value;

  return {
    opacity,
    transform: `translate3d(0, ${y}px, 0) scale(${scale})`
  };
});

const contentStyle = computed(() => {
  if (pullDistance.value <= 0 && !isSnapping.value && state.value === 'idle') {
    return {};
  }
  return {
    transform: `translate3d(0, ${pullDistance.value}px, 0)`
  };
});

onMounted(() => {
  const el = rootRef.value;
  if (!el) return;
  el.addEventListener('touchstart', onTouchStart, { passive: true });
  el.addEventListener('touchmove', onTouchMove, { passive: false });
  el.addEventListener('touchend', onTouchEnd, { passive: true });
  el.addEventListener('touchcancel', onTouchCancel, { passive: true });
  el.addEventListener('mousedown', onMouseDown);
  el.addEventListener('click', onClickCapture, { capture: true });
});

onDeactivated(() => {
  resetImmediate();
});

onBeforeUnmount(() => {
  resetImmediate();
  const el = rootRef.value;
  if (!el) return;
  el.removeEventListener('touchstart', onTouchStart);
  el.removeEventListener('touchmove', onTouchMove);
  el.removeEventListener('touchend', onTouchEnd);
  el.removeEventListener('touchcancel', onTouchCancel);
  el.removeEventListener('mousedown', onMouseDown);
  el.removeEventListener('click', onClickCapture, { capture: true });
});
</script>

<style scoped lang="scss">
.pull-refresh {
  position: relative;
  width: 100%;
  height: 100%;
  overflow: hidden;

  &.is-pulling {
    user-select: none;
    -webkit-user-select: none;
  }
}

.pull-refresh-indicator {
  position: absolute;
  top: 0;
  left: 0;
  right: 0;
  height: 54px;
  display: flex;
  align-items: center;
  justify-content: center;
  pointer-events: none;
  z-index: 4;
  will-change: transform, opacity;

  &.is-animating {
    transition:
      transform 280ms cubic-bezier(0.22, 1, 0.36, 1),
      opacity 220ms ease;
  }
}

.ptr-pill {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  height: 34px;
  padding: 0 13px 0 9px;
  border-radius: 999px;
  background: rgba(255, 255, 255, 0.92);
  border: 1px solid rgba(15, 23, 42, 0.08);
  box-shadow:
    0 4px 14px rgba(15, 23, 42, 0.08),
    inset 0 1px 0 rgba(255, 255, 255, 0.75);
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  color: var(--regular-text-color);
  font-size: 12.5px;
  font-weight: 500;
  line-height: 1;
  white-space: nowrap;
  transition: border-color 180ms ease, color 180ms ease;

  &.state-ready,
  &.state-refreshing,
  &.state-done {
    border-color: rgba(var(--accent-rgb), 0.34);
    color: var(--accent-active-text);
  }
}

.pull-refresh.is-dark .ptr-pill {
  background: rgba(34, 34, 38, 0.9);
  border-color: rgba(255, 255, 255, 0.1);
  box-shadow:
    0 6px 18px rgba(0, 0, 0, 0.38),
    inset 0 1px 0 rgba(255, 255, 255, 0.08);
  color: var(--regular-text-color);

  &.state-ready,
  &.state-refreshing,
  &.state-done {
    border-color: rgba(var(--accent-rgb), 0.42);
    color: var(--accent-active-text);
  }
}

.ptr-icon-wrap {
  position: relative;
  width: 20px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  flex-shrink: 0;
}

.ptr-ring,
.ptr-spin {
  width: 20px;
  height: 20px;
  display: block;
}

.ptr-ring {
  transform: rotate(-90deg);
}

.ptr-ring-track {
  fill: none;
  stroke: rgba(var(--accent-rgb), 0.18);
  stroke-width: 2.2;
}

.ptr-ring-arc {
  fill: none;
  stroke: var(--el-color-primary);
  stroke-width: 2.2;
  stroke-linecap: round;
}

.ptr-arrow {
  position: absolute;
  color: var(--el-color-primary);
  transition: transform 200ms cubic-bezier(0.22, 1, 0.36, 1);

  &.flipped {
    transform: rotate(180deg);
  }
}

.ptr-spin {
  animation: ptr-rotate 0.85s linear infinite;
}

.ptr-spin-arc {
  fill: none;
  stroke: var(--el-color-primary);
  stroke-width: 2.3;
  stroke-linecap: round;
  stroke-dasharray: 40 60;
}

.ptr-done-icon {
  color: var(--el-color-primary);
  animation: ptr-pop 220ms cubic-bezier(0.22, 1, 0.36, 1);
}

.ptr-label {
  letter-spacing: 0.01em;
}

.pull-refresh-content {
  width: 100%;
  height: 100%;

  &.is-active {
    will-change: transform;
  }

  &.is-animating {
    transition: transform 280ms cubic-bezier(0.22, 1, 0.36, 1);
  }
}

@keyframes ptr-rotate {
  from {
    transform: rotate(0deg);
  }
  to {
    transform: rotate(360deg);
  }
}

@keyframes ptr-pop {
  0% {
    transform: scale(0.5);
    opacity: 0;
  }
  100% {
    transform: scale(1);
    opacity: 1;
  }
}
</style>
