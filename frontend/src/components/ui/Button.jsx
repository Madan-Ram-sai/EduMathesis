import { useEffect, useRef, useState, isValidElement } from "react";
import { motion } from "framer-motion";

const iconNameOf = (icon) => {
  if (!isValidElement(icon)) return "";
  const type = icon.type;
  return typeof type === "string" ? type : type?.displayName || type?.name || "";
};

/**
 * variant: "primary" (accent) | "ghost" | "glass" | "danger". Accent colour comes from the page.
 * Arrow icons automatically get the arrow-hover fill sweep + swapping arrow + lingering dot.
 * Pass `arrow` explicitly to opt any other button in or out.
 */
export default function Button({
  variant = "primary",
  loading,
  icon,
  children,
  className = "",
  arrow,
  ...p
}) {
  const { onPointerEnter, onPointerLeave, disabled, ...rest } = p;
  const [dot, setDot] = useState(false);
  const dotTimer = useRef(null);

  const iconName = iconNameOf(icon);
  const arrowFx = arrow ?? /^Arrow(Left|Right)$/.test(iconName);
  const arrowLeft = /Left$/i.test(iconName);
  const isDisabled = loading || disabled;

  useEffect(() => () => clearTimeout(dotTimer.current), []);

  const enter = (event) => {
    clearTimeout(dotTimer.current);
    setDot(false);
    onPointerEnter?.(event);
  };

  const leave = (event) => {
    if (arrowFx && !isDisabled) {
      setDot(true);
      clearTimeout(dotTimer.current);
      dotTimer.current = setTimeout(() => setDot(false), 660);
    }
    onPointerLeave?.(event);
  };

  const arrowClass = arrowFx ? ` btn-arrow${arrowLeft ? " btn-arrow-left" : ""}` : "";

  return (
    <motion.button
      whileTap={isDisabled ? undefined : { scale: 0.98 }}
      className={`btn ${variant}${arrowClass} ${className}`.trim()}
      onPointerEnter={enter}
      onPointerLeave={leave}
      {...rest}
      disabled={isDisabled}
    >
      {arrowFx && <span className="btn-arrow-sweep" aria-hidden="true" />}
      {arrowFx && dot && <span className="btn-arrow-dot" aria-hidden="true" />}
      {loading && <span className="spin" aria-hidden="true" />}
      {children}
      {!loading && icon && (arrowFx ? (
        <span className="btn-arrow-ico" aria-hidden="true">
          <span className="btn-arrow-a">{icon}</span>
          <span className="btn-arrow-b">{icon}</span>
        </span>
      ) : icon)}
    </motion.button>
  );
}
