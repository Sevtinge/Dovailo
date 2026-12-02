import { defineAsyncComponent, defineComponent, h } from 'vue';
import ThemeViewSlot from './ThemeViewSlot.vue';

/**
 * Wrap a route view loader with ThemeViewSlot while preserving the component `name`
 * so <keep-alive :include="..."> continues to work seamlessly.
 */
export function createThemedRouteView(slotName, loader, options = {}) {
    const FallbackAsync = defineAsyncComponent(loader);
    const componentName = options.componentName || slotName;
    const protectAdmin = Boolean(options.protectAdmin);

    return defineComponent({
        name: componentName,
        setup(_, { attrs, slots }) {
            return () => h(
                ThemeViewSlot,
                {
                    name: slotName,
                    fallback: FallbackAsync,
                    protectAdmin,
                    ...attrs
                },
                slots
            );
        }
    });
}
