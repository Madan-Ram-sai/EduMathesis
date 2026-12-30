import { useRef } from "react";

const WAVE_TARGETS = ".avatar, .mascot";

/**
 * Pointer-driven avatar wave: avatars and mascots inside this wrapper lift, grow and tilt
 * as the pointer glides past them. Purely additive - children keep their own layout/styles.
 */
export default function AvatarWave({
  as: Tag = "div",
  className = "",
  children,
  onPointerMove,
  onPointerLeave,
  ...rest
}) {
  const rootRef = useRef(null);

  const updateWave = (event) => {
    const root = rootRef.current;
    if (!root) return;
    root.querySelectorAll(WAVE_TARGETS).forEach((el) => {
      const rect = el.getBoundingClientRect();
      if (!rect.width) return;
      const cx = rect.left + rect.width / 2;
      const cy = rect.top + rect.height / 2;
      const radius = Math.max(64, rect.width * 1.55);
      const dx = event.clientX - cx;
      const dy = (event.clientY - cy) / 1.6;
      const influence = Math.exp(-(dx * dx + dy * dy) / (2 * radius * radius));
      el.style.setProperty("--wave", influence.toFixed(3));
    });
  };

  const handleMove = (event) => {
    updateWave(event);
    onPointerMove?.(event);
  };

  const handleLeave = (event) => {
    rootRef.current
      ?.querySelectorAll(WAVE_TARGETS)
      .forEach((el) => el.style.setProperty("--wave", "0"));
    onPointerLeave?.(event);
  };

  return (
    <Tag
      ref={rootRef}
      className={`avatar-wave ${className}`.trim()}
      onPointerMove={handleMove}
      onPointerLeave={handleLeave}
      {...rest}
    >
      {children}
    </Tag>
  );
}
