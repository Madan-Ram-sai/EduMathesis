import { useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { DayPicker } from "react-day-picker";
import { addDays, format, set, startOfDay } from "date-fns";
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, Clock } from "lucide-react";
import "../../styles/editor.css";

// Date + time picker. `value` / `onChange` use "YYYY-MM-DDTHH:mm" (same as <input type="datetime-local">).
const pad = (n) => String(n).padStart(2, "0");
const toLocalValue = (d) =>
  `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
const parse = (v) => {
  const d = v ? new Date(v) : null;
  return d && !Number.isNaN(d.getTime()) ? d : null;
};

const QUICK_TIMES = [
  { label: "9:00 AM", h: 9, m: 0 },
  { label: "12:00 PM", h: 12, m: 0 },
  { label: "5:00 PM", h: 17, m: 0 },
  { label: "11:59 PM", h: 23, m: 59 },
];

function Chevron({ orientation }) {
  return orientation === "left" ? <ChevronLeft size={18} /> : <ChevronRight size={18} />;
}

const formatTimeInput = (date) => {
  const h24 = date ? date.getHours() : 23;
  const h12 = h24 % 12 || 12;
  const minute = date ? date.getMinutes() : 59;
  return `${h12}:${pad(minute)} ${h24 >= 12 ? "PM" : "AM"}`;
};

const parseTimeInput = (raw, defaultPm) => {
  const match = raw.trim().match(/^(\d{1,2})(?:\s*[:.]\s*(\d{1,2}))?\s*(AM|PM)?$/i);
  if (!match) return null;

  const h = Number(match[1]);
  const m = match[2] === undefined ? 0 : Number(match[2]);
  if (h < 1 || h > 12 || m < 0 || m > 59) return null;

  const meridiem = match[3]?.toUpperCase();
  return {
    h,
    m,
    isPm: meridiem ? meridiem === "PM" : defaultPm,
  };
};

export default function DateTimePicker({ id, value, onChange, min, disabled = false }) {
  const date = parse(value);
  const [open, setOpen] = useState(false);
  const [showTimeOnly, setShowTimeOnly] = useState(false);
  const [month, setMonth] = useState(date ?? new Date());
  const [timeDraft, setTimeDraft] = useState(() => formatTimeInput(date));
  const [timeError, setTimeError] = useState("");
  const timeInputFocusedRef = useRef(false);
  const wrapRef = useRef(null);
  const triggerRef = useRef(null);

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
    if (!open) {
      setMonth(date ?? new Date());
      setTimeDraft(formatTimeInput(date));
      setTimeError("");
    }
    setOpen((o) => !o);
    setShowTimeOnly(false);
  };

  // time parts as shown on screen (12-hour clock) - default to 11:59 PM
  const h24 = date ? date.getHours() : 23;
  const hour = h24 % 12 || 12;
  const minute = date ? date.getMinutes() : 59;
  const pm = h24 >= 12;

  const emit = (day, h, m) =>
    onChange(toLocalValue(set(day, { hours: h, minutes: m, seconds: 0, milliseconds: 0 })));
  const baseDay = () => date ?? addDays(new Date(), 1);

  const pickDay = (day) => {
    if (!day) return;
    // Set date with default 11:59 PM and move to time selection
    emit(day, 23, 59);
    setShowTimeOnly(true);
  };
  const setTime = ({ h = hour, m = minute, isPm = pm }) => emit(baseDay(), (h % 12) + (isPm ? 12 : 0), m);

  const applyTimeDraft = () => {
    const parsed = parseTimeInput(timeDraft, pm);
    if (!parsed) {
      setTimeError("Enter a valid time like 4:30 PM");
      return false;
    }

    setTimeError("");
    setTime(parsed);
    const selectedDate = set(baseDay(), {
      hours: (parsed.h % 12) + (parsed.isPm ? 12 : 0),
      minutes: parsed.m,
      seconds: 0,
      milliseconds: 0,
    });
    setTimeDraft(formatTimeInput(selectedDate));
    return selectedDate;
  };

  const handleTimeChange = (event) => {
    const next = event.target.value;
    setTimeDraft(next);
    setTimeError("");

    const parsed = parseTimeInput(next, pm);
    if (parsed) setTime(parsed);
  };

  const handleDone = () => {
    const selectedDate = applyTimeDraft();
    if (!selectedDate) return;
    if (selectedDate <= new Date()) {
      setTimeError("Choose a future time");
      return;
    }
    setOpen(false);
    setShowTimeOnly(false);
  };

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
            className={`dtp-pop ${showTimeOnly ? "time-only" : ""}`}
            role="dialog"
            aria-label="Choose due date and time"
            initial={{ opacity: 0, x: 8, scale: 0.98 }}
            animate={{ opacity: 1, x: 0, scale: 1 }}
            exit={{ opacity: 0, x: 8, scale: 0.98 }}
            transition={{ duration: 0.16 }}
          >
            {!showTimeOnly && (
              <DayPicker
                mode="single"
                selected={date ?? undefined}
                onSelect={pickDay}
                month={month}
                onMonthChange={setMonth}
                disabled={{ before: startOfDay(min ?? new Date()) }}
                showOutsideDays
                navLayout="around"
                components={{ Chevron }}
              />
            )}

            {showTimeOnly && (
              <div className="dtp-time">
                <div className="dtp-time-head">
                  <Clock size={15} aria-hidden="true" />
                  <span>Select Time</span>
                </div>
                <div className="dtp-quick">
                  {QUICK_TIMES.map((t) => {
                    const on = date && h24 === t.h && minute === t.m;
                    return (
                      <button
                        key={t.label}
                        type="button"
                        className={on ? "on" : ""}
                        onClick={() => {
                          setTime({ h: t.h % 12 || 12, m: t.m, isPm: t.h >= 12 });
                          setTimeDraft(formatTimeInput(new Date(set(baseDay(), {
                            hours: t.h,
                            minutes: t.m,
                            seconds: 0,
                            milliseconds: 0,
                          }))));
                        }}
                      >
                        {t.label}
                      </button>
                    );
                  })}
                </div>
                <div className="dtp-time-row">
                  <input
                    type="text"
                    aria-label="Time"
                    aria-invalid={Boolean(timeError)}
                    aria-describedby={timeError ? "dtp-time-error" : undefined}
                    autoComplete="off"
                    spellCheck="false"
                    value={timeDraft}
                    placeholder="4:30 PM"
                    onFocus={() => {
                      timeInputFocusedRef.current = true;
                    }}
                    onBlur={() => {
                      timeInputFocusedRef.current = false;
                      applyTimeDraft();
                    }}
                    onChange={handleTimeChange}
                    onKeyDown={(event) => {
                      if (event.key === "Enter") {
                        event.preventDefault();
                        applyTimeDraft();
                      }
                    }}
                    className="dtp-input"
                  />
                  <div className="dtp-ampm" role="group" aria-label="AM or PM">
                    <button
                      type="button"
                      className={!pm ? "on" : ""}
                      onClick={() => {
                        setTime({ isPm: false });
                        setTimeDraft(formatTimeInput(new Date(set(baseDay(), {
                          hours: (hour % 12),
                          minutes: minute,
                          seconds: 0,
                          milliseconds: 0,
                        }))));
                      }}
                    >
                      AM
                    </button>
                    <button
                      type="button"
                      className={pm ? "on" : ""}
                      onClick={() => {
                        setTime({ isPm: true });
                        setTimeDraft(formatTimeInput(new Date(set(baseDay(), {
                          hours: (hour % 12) + 12,
                          minutes: minute,
                          seconds: 0,
                          milliseconds: 0,
                        }))));
                      }}
                    >
                      PM
                    </button>
                  </div>
                </div>
                {timeError && (
                  <span id="dtp-time-error" className="dtp-time-error">
                    {timeError}
                  </span>
                )}
              </div>
            )}

            <div className="dtp-foot">
              <span className={past ? "warn" : ""}>
                {date ? (past ? "Pick a later time" : `${format(date, "EEE d MMM")} · ${format(date, "h:mm a")}`) : "No date selected"}
              </span>
              <button type="button" className="dtp-done" onClick={handleDone}>
                <Check size={15} /> Done
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
