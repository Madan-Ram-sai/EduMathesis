import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { DayPicker } from "react-day-picker";
import { addDays, format, set, startOfDay } from "date-fns";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import "../../styles/editor.css";

// Date + time picker. `value` / `onChange` use "YYYY-MM-DDTHH:mm" (same as <input type="datetime-local">).
const pad = (n) => String(n).padStart(2, "0");
export const toLocalValue = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const parse = (v) => {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
};

const HOURS = Array.from({ length: 12 }, (_, i) => i + 1);
const MINUTES = Array.from({ length: 60 }, (_, i) => i);
const QUICK_TIMES = [
  { label: "9:00 AM", h: 9, m: 0 },
  { label: "12:00 PM", h: 12, m: 0 },
  { label: "5:00 PM", h: 17, m: 0 },
  { label: "11:59 PM", h: 23, m: 59 },
];

function Chevron({ orientation }) {
  return orientation === "left" ? <ChevronLeft size={18} /> : <ChevronRight size={18} />;
}

export default function DateTimePicker({ id, value, onChange, min, disabled = false }) {
  const date = parse(value);
  const [open, setOpen] = useState(false);
  const [openUp, setOpenUp] = useState(false);
  const [month, setMonth] = useState(date ?? new Date());
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);

  useEffect(() => {
    if (date) setMonth(date);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [value]);

  useEffect(() => {
    if (!open) return undefined;
    const onDown = (e) => {
      if (wrapRef.current && !wrapRef.current.contains(e.target)) setOpen(false);
    };
    const onKey = (e) => {
      if (e.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };
    document.addEventListener("mousedown", onDown);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("mousedown", onDown);
      document.removeEventListener("keydown", onKey);
    };
  }, [open]);

  const toggle = () => {
    if (disabled) return;
    if (!open && triggerRef.current) {
      const r = triggerRef.current.getBoundingClientRect();
      const below = window.innerHeight - r.bottom;
      setOpenUp(below < 480 && r.top > below);
    }
    setOpen((o) => !o);
  };

  // time parts as shown on screen (12-hour clock)
  const h24 = date ? date.getHours() : 23;
  const hour = h24 % 12 || 12;
  const minute = date ? date.getMinutes() : 59;
  const pm = h24 >= 12;

  const emit = (day, h, m) =>
    onChange(toLocalValue(set(day, { hours: h, minutes: m, seconds: 0, milliseconds: 0 })));
  const baseDay = () => date ?? addDays(new Date(), 1);

  const pickDay = (day) => day && emit(day, h24, minute);
  const setTime = ({ h = hour, m = minute, isPm = pm }) => emit(baseDay(), (h % 12) + (isPm ? 12 : 0), m);

  const minDay = startOfDay(min ?? new Date());
  const past = date && date <= new Date();

  return (
    <div className="dtp" ref={wrapRef}>
      <button
        ref={triggerRef}
        id={id}
        type="button"
        className={`dtp-trigger ${open ? "open" : ""}`}
        onClick={toggle}
        disabled={disabled}
        aria-haspopup="dialog"
        aria-expanded={open}
      >
        <span className="dtp-trigger-icon" aria-hidden="true">
          <CalendarDays size={18} />
        </span>
        <span className="dtp-trigger-text">
          {date ? (
            <>
              <b>{format(date, "EEE, d MMM yyyy")}</b>
              <small>{format(date, "h:mm a")}</small>
            </>
          ) : (
            <b className="placeholder">Pick a date & time</b>
          )}
        </span>
        <ChevronDown size={16} className="dtp-caret" aria-hidden="true" />
      </button>

      <AnimatePresence>
        {open && (
          <motion.div
            className={`dtp-pop ${openUp ? "up" : ""}`}
            role="dialog"
            aria-label="Choose due date and time"
            initial={{ opacity: 0, y: openUp ? 8 : -8, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: openUp ? 8 : -8, scale: 0.98 }}
            transition={{ duration: 0.16 }}
          >
            <DayPicker
              mode="single"
              selected={date ?? undefined}
              onSelect={pickDay}
              month={month}
              onMonthChange={setMonth}
              disabled={{ before: minDay }}
              showOutsideDays
              navLayout="around"
              components={{ Chevron }}
            />

            <div className="dtp-time">
              <div className="dtp-time-head">
                <Clock size={15} aria-hidden="true" />
                <span>Time</span>
              </div>
              <div className="dtp-quick">
                {QUICK_TIMES.map((t) => {
                  const on = date && h24 === t.h && minute === t.m;
                  return (
                    <button key={t.label} type="button" className={on ? "on" : ""} onClick={() => setTime({ h: t.h % 12 || 12, m: t.m, isPm: t.h >= 12 })}>
                      {t.label}
                    </button>
                  );
                })}
              </div>
              <div className="dtp-time-row">
                <select aria-label="Hour" value={hour} onChange={(e) => setTime({ h: Number(e.target.value) })}>
                  {HOURS.map((h) => (
                    <option key={h} value={h}>{h}</option>
                  ))}
                </select>
                <span className="dtp-colon">:</span>
                <select aria-label="Minute" value={minute} onChange={(e) => setTime({ m: Number(e.target.value) })}>
                  {MINUTES.map((m) => (
                    <option key={m} value={m}>{pad(m)}</option>
                  ))}
                </select>
                <div className="dtp-ampm" role="group" aria-label="AM or PM">
                  <button type="button" className={!pm ? "on" : ""} onClick={() => setTime({ isPm: false })}>AM</button>
                  <button type="button" className={pm ? "on" : ""} onClick={() => setTime({ isPm: true })}>PM</button>
                </div>
              </div>
            </div>

            <div className="dtp-foot">
              <span className={past ? "warn" : ""}>
                {date ? (past ? "Pick a later time" : `${format(date, "EEE d MMM")} · ${format(date, "h:mm a")}`) : "No date selected"}
              </span>
              <button type="button" className="dtp-done" onClick={() => setOpen(false)}>
                <Check size={15} /> Done
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
