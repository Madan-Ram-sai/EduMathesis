/* eslint-disable react-refresh/only-export-components */
import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import Mascot from "../mascot/Mascot";
import AvatarWave from "../ui/AvatarWave";
import { useTeacher } from "../../context/TeacherContext";
import "../../styles/home.css";

/* ---------- small helpers ---------- */
export const TINTS = ["sky", "lilac", "mint", "rose", "sun", "coral"];

// The same community always gets the same colour, everywhere on the page.
export const tintOf = (id = "") => {
  const hash = [...String(id)].reduce((v, ch) => (v * 31 + ch.charCodeAt(0)) >>> 0, 7);
  return TINTS[hash % TINTS.length];
};

const TITLE = /^(mr|mrs|ms|miss|mx|dr|prof|sir)\.?$/i;
// "Mr. Rao" stays "Mr. Rao" (a bare "Mr." is meaningless); "Sam Carter" becomes "Sam".
export const firstName = (name = "") => {
  const [a, b] = name.trim().split(/\s+/);
  if (!a) return "there";
  return TITLE.test(a) && b ? `${a} ${b}` : a;
};

export const greeting = (date = new Date()) => {
  const h = date.getHours();
  return h < 5 ? "Burning the midnight oil" : h < 12 ? "Good morning" : h < 17 ? "Good afternoon" : "Good evening";
};

export const plural = (n, one, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export const startOfDay = (d) => {
  const x = new Date(d);
  x.setHours(0, 0, 0, 0);
  return x;
};

export const sameDay = (a, b) => startOfDay(a).getTime() === startOfDay(b).getTime();

export const dayName = (d) => d.toLocaleDateString(undefined, { weekday: "short" }).toUpperCase();

/** "3d", "5h", "12m" for how long ago something happened. */
export const ageOf = (value, now = Date.now()) => {
  const ms = Math.max(0, now - new Date(value).getTime());
  const d = Math.floor(ms / 86400000);
  if (d >= 1) return `${d}d`;
  const h = Math.floor(ms / 3600000);
  if (h >= 1) return `${h}h`;
  return `${Math.max(1, Math.floor(ms / 60000))}m`;
};

export const shortDate = (value) =>
  new Date(value).toLocaleDateString(undefined, { month: "short", day: "numeric" });

export const clock = (value) =>
  new Date(value).toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });

/** Re-renders on an interval so countdowns stay live. */
export function useNow(every = 1000) {
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), every);
    return () => clearInterval(id);
  }, [every]);
  return now;
}

/** Splits a duration into the parts the countdown displays. */
export function countdown(ms) {
  const abs = Math.abs(ms);
  const d = Math.floor(abs / 86400000);
  const h = Math.floor((abs % 86400000) / 3600000);
  const m = Math.floor((abs % 3600000) / 60000);
  const s = Math.floor((abs % 60000) / 1000);
  const pad = (n) => String(n).padStart(2, "0");
  return {
    late: ms < 0,
    big: d >= 2 ? `${d}d ${h}h` : `${pad(d * 24 + h)}:${pad(m)}:${pad(s)}`,
    unit: d >= 2 ? "DAYS · HOURS" : "HRS · MIN · SEC",
  };
}

/* ---------- shared pieces ---------- */
export function SectionHead({ title, note, to, more }) {
  return (
    <div className="hm-sh">
      <h2>{title}</h2>
      {note && <span className="hm-note">{note}</span>}
      {to && (
        <Link className="hm-more" to={to}>
          {more} <ArrowRight size={15} />
        </Link>
      )}
    </div>
  );
}

export function Chip({ tone = "sky", badge, to, children }) {
  const body = (
    <>
      <s style={{ background: `var(--${tone})` }}>{badge}</s>
      {children}
    </>
  );
  return to ? (
    <Link className="hm-chip" to={to}>{body}</Link>
  ) : (
    <div className="hm-chip">{body}</div>
  );
}

/**
 * The user's chosen mascot with a mood. The mood only adds small decorations and a line of speech;
 * `cheer` sparkles, `sleepy` snoozes and `worry` sweats.
 */
export function HomeMascot({ mood = "happy", say }) {
  const { teacher } = useTeacher();
  return (
    <AvatarWave className={`hm-mascot ${mood}`}>
      <div className="hm-halo" aria-hidden="true" />
      <div className="hm-mascot-art"><Mascot id={teacher} /></div>
      {say && <p className="hm-say" role="status">{say}</p>}
      {mood === "cheer" && (
        <>
          <i className="hm-spark a" aria-hidden="true">✦</i>
          <i className="hm-spark b" aria-hidden="true">✦</i>
          <i className="hm-spark c" aria-hidden="true">✦</i>
        </>
      )}
      {mood === "sleepy" && <span className="hm-zzz" aria-hidden="true">z<small>z</small><b>z</b></span>}
      {mood === "worry" && <span className="hm-sweat" aria-hidden="true" />}
    </AvatarWave>
  );
}

export function HomeSkeleton() {
  return (
    <div className="home" aria-busy="true" aria-label="Loading your home page">
      <div className="hm-hero">
        <div>
          <div className="hm-skel" style={{ width: 220, height: 16 }} />
          <div className="hm-skel" style={{ width: "min(560px, 90%)", height: 96, marginTop: 18 }} />
          <div className="hm-skel" style={{ width: "min(420px, 80%)", height: 42, marginTop: 24 }} />
        </div>
        <div className="hm-skel" style={{ width: 250, height: 250, borderRadius: "50%", justifySelf: "center" }} />
      </div>
      <div className="hm-skel" style={{ height: 300, marginTop: 56, borderRadius: 30 }} />
      <div className="hm-skel" style={{ height: 260, marginTop: 40, borderRadius: 30 }} />
    </div>
  );
}

export function Empty({ title, children, tone = "mint" }) {
  return (
    <div className="hm-empty" style={{ "--t": `var(--${tone})` }}>
      <b>{title}</b>
      {children && <p>{children}</p>}
    </div>
  );
}
