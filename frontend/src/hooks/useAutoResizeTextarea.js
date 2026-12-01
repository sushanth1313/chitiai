import { useEffect } from 'react';

export function useAutoResizeTextarea(textareaRef, value, maxHeight = 180) {
  useEffect(() => {
    const el = textareaRef.current;
    if (!el) return;
    el.style.height = 'auto';
    el.style.height = `${Math.min(el.scrollHeight, maxHeight)}px`;
  }, [textareaRef, value, maxHeight]);
}
