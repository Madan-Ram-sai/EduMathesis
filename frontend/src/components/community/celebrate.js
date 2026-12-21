import confetti from "canvas-confetti";

// Small confetti burst after publishing (skipped for people who prefer less motion).
export default function celebrate() {
  if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
  confetti({
    particleCount: 90,
    spread: 70,
    startVelocity: 38,
    origin: { y: 0.75 },
    colors: ["#ffd166", "#ff8a68", "#8eddc0", "#8cc5ff", "#c9b6ff", "#ffb3c7"],
  });
}
