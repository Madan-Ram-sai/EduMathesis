import { useCallback, useEffect, useId, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { AnimatePresence, motion } from "framer-motion";
import { Check, ChevronDown } from "lucide-react";

const GAP = 8;
const EDGE = 10;

/**
 * Custom dropdown used everywhere instead of a native <select>.
 * Options: [{ value, label, disabled?, muted? }]
 * The popup is portalled to <body> so glass cards with overflow/backdrop filters never clip it.
 */
export default function Select({
  id,
  value,
  onChange,
  options = [],
  placeholder = "Choose an option",
  disabled = false,
  className = "",
  ...rest
}) {
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(0);
  const [pos, setPos] = useState(null);
  const triggerRef = useRef(null);
  const menuRef = useRef(null);
  const listId = useId();

  const currentValue = value == null ? "" : String(value);
  const selectedIndex = options.findIndex((opt) => String(opt.value ?? "") === currentValue);
  const selected = selectedIndex >= 0 ? options[selectedIndex] : null;
  const menuOpen = open && !disabled && options.length > 0;

  const place = useCallback(() => {
    const trigger = triggerRef.current;
    if (!trigger) return;

    const rect = trigger.getBoundingClientRect();
    const menu = menuRef.current;
    const estimated = menu?.offsetHeight || Math.min(options.length, 8) * 42 + 16;
    const spaceBelow = window.innerHeight - rect.bottom - EDGE;
    const spaceAbove = rect.top - EDGE;
    const openUp = spaceBelow < Math.min(estimated, 240) && spaceAbove > spaceBelow;
    const width = Math.min(Math.max(rect.width, 180), window.innerWidth - EDGE * 2);
    const left = Math.min(Math.max(EDGE, rect.left), window.innerWidth - width - EDGE);
    const maxHeight = Math.max(110, Math.min(340, (openUp ? spaceAbove : spaceBelow) - GAP));

    const computed = window.getComputedStyle(trigger);
    const accent = computed.getPropertyValue("--a").trim() || "var(--sun)";
    const accent2 = computed.getPropertyValue("--a2").trim() || "var(--coral)";

    const next = {
      left,
      width,
      maxHeight,
      "--a": accent,
      "--a2": accent2,
    };
    if (openUp) next.bottom = window.innerHeight - rect.top + GAP;
    else next.top = rect.bottom + GAP;

    setPos(next);
  }, [options.length]);

  const openMenu = () => {
    if (disabled || !options.length) return;
    setActive(selectedIndex >= 0 ? selectedIndex : 0);
    setPos(null);
    setOpen(true);
  };

  const close = (refocus = true) => {
    setOpen(false);
    if (refocus) triggerRef.current?.focus({ preventScroll: true });
  };

  const choose = (index) => {
    const opt = options[index];
    if (!opt || opt.disabled) return;
    if (String(opt.value ?? "") !== currentValue) onChange?.(opt.value);
    close();
  };

  useLayoutEffect(() => {
    if (!menuOpen) return;
    place();
  }, [menuOpen, place, options.length]);

  useEffect(() => {
    if (!menuOpen) return undefined;

    const onPointerDown = (event) => {
      if (triggerRef.current?.contains(event.target) || menuRef.current?.contains(event.target)) return;
      close(false);
    };
    const onResize = () => place();
    const onScroll = (event) => {
      if (menuRef.current?.contains(event.target)) return;
      place();
    };
    const onDismiss = () => close(false);

    document.addEventListener("pointerdown", onPointerDown);
    window.addEventListener("resize", onResize);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("blur", onDismiss);
    return () => {
      document.removeEventListener("pointerdown", onPointerDown);
      window.removeEventListener("resize", onResize);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("blur", onDismiss);
    };
  }, [menuOpen, place]);

  useEffect(() => {
    if (!menuOpen || !menuRef.current) return;
    const node = menuRef.current.querySelector(`[data-index="${active}"]`);
    node?.scrollIntoView({ block: "nearest" });
  }, [menuOpen, active]);

  const onKeyDown = (event) => {
    if (disabled) return;
    const { key } = event;

    if (key === "ArrowDown" || key === "ArrowUp") {
      event.preventDefault();
      if (!open) {
        openMenu();
        return;
      }
      if (!options.length) return;
      const step = key === "ArrowDown" ? 1 : -1;
      setActive((index) => (index + step + options.length) % options.length);
      return;
    }
    if (key === "Home" || key === "End") {
      if (!open) return;
      event.preventDefault();
      setActive(key === "Home" ? 0 : options.length - 1);
      return;
    }
    if (key === "Enter" || key === " ") {
      event.preventDefault();
      if (open) choose(active);
      else openMenu();
      return;
    }
    if (key === "Escape" && open) {
      event.preventDefault();
      close();
      return;
    }
    if (key === "Tab" && open) close(false);
  };

  const label = selected?.label ?? placeholder;
  const muted = !selected || selected.muted;

  return (
    <div className={`ui-select ${menuOpen ? "open" : ""} ${className}`.trim()}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className="ui-select-trigger"
        aria-haspopup="listbox"
        aria-expanded={menuOpen}
        aria-controls={menuOpen ? listId : undefined}
        aria-activedescendant={menuOpen ? `${listId}-opt-${active}` : undefined}
        disabled={disabled}
        onClick={() => (menuOpen ? close() : openMenu())}
        onKeyDown={onKeyDown}
        {...rest}
      >
        <span className={`ui-select-value ${muted ? "muted" : ""}`}>{label}</span>
        <ChevronDown className="ui-select-chevron" size={16} aria-hidden="true" />
      </button>

      {createPortal(
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              ref={menuRef}
              id={listId}
              role="listbox"
              className="ui-select-menu"
              style={pos ?? { position: "fixed", left: 0, top: 0, visibility: "hidden" }}
              initial={{ opacity: 0, y: -6, scale: 0.97 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -4, scale: 0.98 }}
              transition={{ duration: 0.14, ease: "easeOut" }}
              onMouseDown={(event) => event.preventDefault()}
            >
              {options.map((opt, index) => {
                const optionValue = String(opt.value ?? "");
                const isSelected = optionValue === currentValue;
                const isActive = index === active;
                return (
                  <button
                    key={`${optionValue}-${index}`}
                    id={`${listId}-opt-${index}`}
                    data-index={index}
                    type="button"
                    role="option"
                    aria-selected={isSelected}
                    disabled={opt.disabled}
                    tabIndex={-1}
                    className={`ui-select-option ${isSelected ? "selected" : ""} ${isActive ? "active" : ""} ${opt.muted ? "muted" : ""}`.trim()}
                    onPointerEnter={() => setActive(index)}
                    onClick={() => choose(index)}
                  >
                    <span>{opt.label}</span>
                    {isSelected && <Check size={15} strokeWidth={2.7} aria-hidden="true" />}
                  </button>
                );
              })}
            </motion.div>
          )}
        </AnimatePresence>,
        document.body,
      )}
    </div>
  );
}
