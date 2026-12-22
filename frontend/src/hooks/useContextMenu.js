import { useCallback, useState } from "react";

// Shared state for a custom right-click menu.
// openMenu(event, { title, actions }) captures the pointer position and the
// element that triggered it (so Escape can return focus there).
export function useContextMenu() {
  const [menu, setMenu] = useState(null);

  const openMenu = useCallback((event, config) => {
    if (!event) return;
    event.preventDefault();
    event.stopPropagation();
    setMenu({
      x: event.clientX ?? 0,
      y: event.clientY ?? 0,
      triggerEl: event.currentTarget ?? null,
      ...config,
    });
  }, []);

  const closeMenu = useCallback(() => setMenu(null), []);

  return { menu, openMenu, closeMenu };
}
