<template>
  <component
    v-if="activeCustomComp"
    :is="activeCustomComp"
    :key="renderKey"
    v-bind="customCompBindings"
  >
    <template v-for="(_, slotName) in $slots" #[slotName]="slotProps">
      <slot :name="slotName" v-bind="slotProps || {}"/>
    </template>
  </component>
  <component
    v-else-if="fallback"
    :is="fallback"
    v-bind="$attrs"
  >
    <template v-for="(_, slotName) in $slots" #[slotName]="slotProps">
      <slot :name="slotName" v-bind="slotProps || {}"/>
    </template>
  </component>
</template>

<script setup>
import { computed, onErrorCaptured, ref, useAttrs, watch } from 'vue';
import { useRoute } from 'vue-router';
import { themeRuntime, reportSlotError } from './runtime.js';

defineOptions({
  inheritAttrs: false
});

const attrs = useAttrs();

const props = defineProps({
  name: {
    type: String,
    required: true
  },
  fallback: {
    type: [Object, Function],
    required: false,
    default: null
  },
  protectAdmin: {
    type: Boolean,
    default: false
  }
});

const route = useRoute();
const crashed = ref(false);

watch(
  () => [themeRuntime.revisionKey, themeRuntime.activeTheme?.id, props.name],
  () => {
    crashed.value = false;
  }
);

const isProtectedRoute = computed(() => {
  if (!props.protectAdmin) return false;
  const routeName = route?.name;
  const path = route?.path || '';
  return routeName === 'sys-setting' || path.startsWith('/system-settings');
});

const activeCustomComp = computed(() => {
  if (themeRuntime.safeMode || crashed.value || isProtectedRoute.value) {
    return null;
  }
  if (themeRuntime.slotErrors?.[props.name]) {
    return null;
  }
  return themeRuntime.views?.[props.name] || null;
});

function declaresProp(comp, key) {
  const declared = comp?.props;
  if (!declared) return false;
  if (Array.isArray(declared)) return declared.includes(key);
  return Object.prototype.hasOwnProperty.call(declared, key);
}

const customCompBindings = computed(() => {
  const comp = activeCustomComp.value;
  const bindings = { ...attrs };
  if (comp && declaresProp(comp, 'sdk')) {
    bindings.sdk = themeRuntime.sdk;
  }
  if (comp && declaresProp(comp, 'fallback')) {
    bindings.fallback = props.fallback;
  }
  return bindings;
});

const renderKey = computed(() => {
  const id = themeRuntime.activeTheme?.id || 'builtin';
  const rev = themeRuntime.activeTheme?.revision || '0';
  return `${props.name}:${id}:${rev}:${themeRuntime.revisionKey}`;
});

onErrorCaptured((err) => {
  if (activeCustomComp.value) {
    crashed.value = true;
    reportSlotError(props.name, err);
    return false;
  }
  return true;
});
</script>
