import { useEffect, useLayoutEffect, useRef } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";

const VIEWPORT_PADDING = 10;

/**
 * Generic right-click menu in the same glass language as the community menu.
 * `menu` = { x, y, title, actions, triggerEl }
 * Each action = { label, icon: Icon, onSelect, danger?, disabled? } or { divider: true }.
 */
export default function ContextMenu({ menu, onClose }) {
  const menuRef = useRef(null);

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!menu || !el) return;

    const rect = el.getBoundingClientRect();
    const maxLeft = Math.max(VIEWPORT_PADDING, window.innerWidth - rect.width - VIEWPORT_PADDING);
    const maxTop = Math.max(VIEWPORT_PADDING, window.innerHeight - rect.height - VIEWPORT_PADDING);
    const left = Math.min(Math.max(VIEWPORT_PADDING, menu.x), maxLeft);
    const top = Math.min(Math.max(VIEWPORT_PADDING, menu.y), maxTop);

    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }, [menu]);

  useEffect(() => {
    if (!menu) return undefined;

    const firstItem = menuRef.current?.querySelector('[role="menuitem"]:not(:disabled)');
    firstItem?.focus({ preventScroll: true });

    const handlePointerDown = (event) => {
      if (!menuRef.current?.contains(event.target)) onClose();
    };
    const handleDismiss = () => onClose();
    const handleEscape = (event) => {
      if (event.key !== "Escape") return;
      event.preventDefault();
      const trigger = menu.triggerEl;
      onClose();
      trigger?.focus?.({ preventScroll: true });
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleEscape);
    window.addEventListener("scroll", handleDismiss, true);
    window.addEventListener("resize", handleDismiss);
    window.addEventListener("blur", handleDismiss);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleEscape);
      window.removeEventListener("scroll", handleDismiss, true);
      window.removeEventListener("resize", handleDismiss);
      window.removeEventListener("blur", handleDismiss);
    };
  }, [menu, onClose]);

  const handleMenuKeyDown = (event) => {
    if (event.key === "Tab") {
      onClose();
      return;
    }
    if (!["ArrowDown", "ArrowUp", "Home", "End"].includes(event.key)) return;

    const items = [...(menuRef.current?.querySelectorAll('[role="menuitem"]:not(:disabled)') ?? [])];
    if (!items.length) return;

    event.preventDefault();
    const current = items.indexOf(document.activeElement);
    let nextIndex = 0;

    if (event.key === "ArrowDown") {
      nextIndex = current < 0 ? 0 : (current + 1) % items.length;
    } else if (event.key === "ArrowUp") {
      nextIndex = current < 0 ? items.length - 1 : (current - 1 + items.length) % items.length;
    } else if (event.key === "Home") {
      nextIndex = 0;
    } else if (event.key === "End") {
      nextIndex = items.length - 1;
    }

    items[nextIndex].focus({ preventScroll: true });
  };

  const actions = menu?.actions?.filter(Boolean) ?? [];

  return createPortal(
    <AnimatePresence>
      {menu && (
        <motion.div
          ref={menuRef}
          className="community-context-menu media-context-menu"
          role="menu"
          aria-label={menu.ariaLabel || (menu.title ? `Options for ${menu.title}` : "Options")}
          style={{ left: menu.x, top: menu.y }}
          onKeyDown={handleMenuKeyDown}
          onContextMenu={(event) => event.preventDefault()}
          initial={{ opacity: 0, scale: 0.96, y: -4 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          exit={{ opacity: 0, scale: 0.96, y: -4 }}
          transition={{ duration: 0.12, ease: "easeOut" }}
        >
          {menu.title && (
            <div className="community-context-head">
              <b>{menu.title}</b>
            </div>
          )}
          {actions.map((action, index) =>
            action.divider ? (
              <hr key={`divider-${index}`} aria-hidden="true" />
            ) : (
              <button
                key={action.label}
                type="button"
                role="menuitem"
                className={action.danger ? "danger" : undefined}
                disabled={action.disabled}
                onClick={() => {
                  onClose();
                  action.onSelect?.();
                }}
              >
                {action.icon && <action.icon size={15} aria-hidden="true" />}
                {action.label}
              </button>
            ),
          )}
        </motion.div>
      )}
    </AnimatePresence>,
    document.body,
  );
}
