import { ref, onMounted, onUnmounted } from 'vue';

export function usePopover() {
  const isOpen = ref(false);
  const rootRef = ref<HTMLElement | null>(null);
  const inputRef = ref<HTMLInputElement | null>(null);

  function open() {
    isOpen.value = true;
  }

  function close() {
    isOpen.value = false;
    inputRef.value?.focus();
  }

  function onDocPointerDown(event: PointerEvent) {
    if (isOpen.value && rootRef.value && !rootRef.value.contains(event.target as Node)) {
      close();
    }
  }

  // Defer one frame: view changes unmount the focused button, sending focus to body
  // momentarily. After rAF, check where focus actually settled.
  function onFocusOut(event: FocusEvent) {
    const related = event.relatedTarget as Node | null;
    if (related && rootRef.value?.contains(related)) return;
    requestAnimationFrame(() => {
      const active = document.activeElement;
      // body/null focus is transient — happens when the focused element is removed from
      // the DOM during a view transition. onDocPointerDown already handles click-outside.
      if (!active || active === document.body || active === document.documentElement) return;
      if (isOpen.value && rootRef.value && !rootRef.value.contains(active)) {
        close();
      }
    });
  }

  onMounted(() => document.addEventListener('pointerdown', onDocPointerDown));
  onUnmounted(() => document.removeEventListener('pointerdown', onDocPointerDown));

  return { isOpen, rootRef, inputRef, open, close, onFocusOut };
}
