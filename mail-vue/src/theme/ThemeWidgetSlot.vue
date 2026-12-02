<template>
  <component
    v-if="widgetComp"
    :is="widgetComp"
    :key="renderKey"
    v-bind="widgetCompBindings"
  />
</template>

<script setup>
import { computed, onErrorCaptured, ref, useAttrs, watch } from 'vue';
import { themeRuntime, reportSlotError } from './runtime.js';

defineOptions({
  inheritAttrs: false
});

const attrs = useAttrs();

const props = defineProps({
  name: {
    type: String,
    required: true
  }
});

const crashed = ref(false);

watch(
  () => [themeRuntime.revisionKey, themeRuntime.activeTheme?.id, props.name],
  () => {
    crashed.value = false;
  }
);

const widgetComp = computed(() => {
  if (themeRuntime.safeMode || crashed.value) return null;
  if (themeRuntime.slotErrors?.[`widget:${props.name}`]) return null;
  return themeRuntime.widgets?.[props.name] || null;
});

function declaresProp(comp, key) {
  const declared = comp?.props;
  if (!declared) return false;
  if (Array.isArray(declared)) return declared.includes(key);
  return Object.prototype.hasOwnProperty.call(declared, key);
}

const widgetCompBindings = computed(() => {
  const comp = widgetComp.value;
  const bindings = { ...attrs };
  if (comp && declaresProp(comp, 'sdk')) {
    bindings.sdk = themeRuntime.sdk;
  }
  return bindings;
});

const renderKey = computed(() => {
  const id = themeRuntime.activeTheme?.id || 'builtin';
  const rev = themeRuntime.activeTheme?.revision || '0';
  return `widget:${props.name}:${id}:${rev}:${themeRuntime.revisionKey}`;
});

onErrorCaptured((err) => {
  if (widgetComp.value) {
    crashed.value = true;
    reportSlotError(`widget:${props.name}`, err);
    return false;
  }
  return true;
});
</script>
