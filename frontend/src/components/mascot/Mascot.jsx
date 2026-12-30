import { useEffect, useRef, useState } from "react";
import {
  AnimatePresence,
  motion,
  useAnimationControls,
  useMotionValue,
  useSpring,
  useTransform,
} from "framer-motion";
import { CHARACTERS } from "./characters";

const spring = { stiffness: 180, damping: 20 };

function useLook(ref) {
  const x = useMotionValue(0);
  const y = useMotionValue(0);
  const sx = useSpring(x, spring);
  const sy = useSpring(y, spring);

  useEffect(() => {
    const onMove = (event) => {
      const rect = ref.current?.getBoundingClientRect();
      if (!rect) return;
      const dx = event.clientX - (rect.left + rect.width / 2);
      const dy = event.clientY - (rect.top + rect.height * 0.4);
      const distance = Math.hypot(dx, dy) || 1;
      const scale = Math.min(1, distance / 240);
      x.set((dx / distance) * scale);
      y.set((dy / distance) * scale);
    };

    window.addEventListener("pointermove", onMove, { passive: true });
    return () => window.removeEventListener("pointermove", onMove);
  }, [ref, x, y]);

  return { x: sx, y: sy };
}

export default function Mascot({ id = "pi", className = "" }) {
  const ref = useRef(null);
  const look = useLook(ref);
  const controls = useAnimationControls();
  const [sayingHi, setSayingHi] = useState(false);
  const character = CHARACTERS[id] || CHARACTERS.pi;
  const rotation = useTransform(look.x, (value) => value * 3);
  const shift = useTransform(look.x, (value) => value * 5);

  const greet = () => {
    controls.start({
      y: [0, -26, 0, -8, 0],
      scaleY: [1, 1.05, 0.95, 1.02, 1],
      transition: { duration: 0.7 },
    });
    setSayingHi(true);
    setTimeout(() => setSayingHi(false), 1400);
  };

  return (
    <motion.div
      ref={ref}
      className={`mascot ${className}`}
      style={{ rotate: rotation, x: shift, transformOrigin: "50% 100%" }}
      onTap={greet}
    >
      <motion.div animate={{ y: [0, -5, 0] }} transition={{ duration: 3.6, repeat: Infinity, ease: "easeInOut" }}>
        <motion.div animate={controls}>
          <div className="mascot-wave">
            <svg viewBox="-50 10 260 240" role="img" aria-label={`${character.name}, your teacher`}>
              <character.Art look={look} shy={false} />
            </svg>
          </div>
        </motion.div>
      </motion.div>
      <AnimatePresence>
        {sayingHi && (
          <motion.span
            className="mascot-say"
            initial={{ opacity: 0, scale: 0.6, y: 8 }}
            animate={{ opacity: 1, scale: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.8 }}
          >
            Hi!
          </motion.span>
        )}
      </AnimatePresence>
    </motion.div>
  );
}
