import { useEffect, useLayoutEffect, useRef } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Bell, BellOff, DoorOpen } from "lucide-react";

const VIEWPORT_PADDING = 10;

export default function CommunityContextMenu({
  menuState,
  confirmCommunity,
  mutedCommunityIds,
  mutingCommunityId,
  leaving,
  onCloseMenu,
  onToggleMute,
  onRequestLeave,
  onCancelLeave,
  onConfirmLeave,
}) {
  const menuRef = useRef(null);
  const dialogRef = useRef(null);

  useLayoutEffect(() => {
    const el = menuRef.current;
    if (!menuState || !el) return;

    const rect = el.getBoundingClientRect();
    const maxLeft = Math.max(VIEWPORT_PADDING, window.innerWidth - rect.width - VIEWPORT_PADDING);
    const maxTop = Math.max(VIEWPORT_PADDING, window.innerHeight - rect.height - VIEWPORT_PADDING);
    const left = Math.min(Math.max(VIEWPORT_PADDING, menuState.x), maxLeft);
    const top = Math.min(Math.max(VIEWPORT_PADDING, menuState.y), maxTop);

    el.style.left = `${left}px`;
    el.style.top = `${top}px`;
  }, [menuState]);

  useEffect(() => {
    if (!menuState) return undefined;

    const firstItem = menuRef.current?.querySelector('[role="menuitem"]:not(:disabled)');
    firstItem?.focus({ preventScroll: true });

    const handlePointerDown = (event) => {
      if (!menuRef.current?.contains(event.target)) {
        onCloseMenu();
      }
    };
    const handleDismiss = () => onCloseMenu();
    const handleEscape = (event) => {
      if (event.key === "Escape") {
        event.preventDefault();
        const trigger = menuState.triggerEl;
        onCloseMenu();
        trigger?.focus?.({ preventScroll: true });
      }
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
  }, [menuState, onCloseMenu]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (confirmCommunity && !dialog.open) dialog.showModal();
    if (!confirmCommunity && dialog.open) dialog.close();
  }, [confirmCommunity]);

  const handleMenuKeyDown = (event) => {
    if (event.key === "Tab") {
      onCloseMenu();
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

  const targetCommunity = menuState?.community ?? null;
  const isMuted = targetCommunity ? mutedCommunityIds.has(targetCommunity.id) : false;
  const isMuting = targetCommunity ? mutingCommunityId === targetCommunity.id : false;
  const canLeave = menuState?.canLeave ?? true;

  return (
    <>
      <AnimatePresence>
        {menuState && targetCommunity && (
          <motion.div
            ref={menuRef}
            className="community-context-menu glass"
            role="menu"
            aria-label={`Actions for ${targetCommunity.name}`}
            style={{ left: menuState.x, top: menuState.y }}
            onKeyDown={handleMenuKeyDown}
            initial={{ opacity: 0, scale: 0.96, y: -4 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96, y: -4 }}
            transition={{ duration: 0.12, ease: "easeOut" }}
          >
            <div className="community-context-head">
              <b>{targetCommunity.name}</b>
            </div>
            <button
              type="button"
              role="menuitem"
              disabled={isMuting}
              onClick={() => {
                onCloseMenu();
                onToggleMute(targetCommunity);
              }}
            >
              {isMuted ? <Bell size={15} aria-hidden="true" /> : <BellOff size={15} aria-hidden="true" />}
              {isMuting
                ? "Saving…"
                : isMuted
                  ? "Unmute notifications"
                  : "Mute notifications"}
            </button>
            {canLeave && (
              <>
                <hr aria-hidden="true" />
                <button
                  type="button"
                  role="menuitem"
                  className="danger"
                  onClick={() => onRequestLeave(targetCommunity)}
                >
                  <DoorOpen size={15} aria-hidden="true" />
                  Leave community
                </button>
              </>
            )}
          </motion.div>
        )}
      </AnimatePresence>

      <dialog
        ref={dialogRef}
        className="community-leave-dialog"
        aria-labelledby="leave-community-title"
        onCancel={(event) => {
          event.preventDefault();
          onCancelLeave();
        }}
      >
        <h1 id="leave-community-title">Leave {confirmCommunity?.name}?</h1>
        <p>
          Are you sure you want to leave <strong>{confirmCommunity?.name}</strong>? You will need an
          invite code to rejoin.
        </p>
        <div className="community-leave-actions">
          <button
            type="button"
            className="community-leave-cancel"
            autoFocus
            onClick={onCancelLeave}
            disabled={leaving}
          >
            Cancel
          </button>
          <button
            type="button"
            className="community-leave-confirm"
            onClick={onConfirmLeave}
            disabled={leaving}
          >
            {leaving ? "Leaving…" : "Yes, leave"}
          </button>
        </div>
      </dialog>
    </>
  );
}
