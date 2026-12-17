import { forwardRef, useEffect, useRef, useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronRight, Download, FileText, Hash, Send, Users } from "lucide-react";
import GlassCard from "../ui/GlassCard";
import Face from "./Face";
import { people, ROOM } from "./people";

const SPAN = 392; // length of the arc the paper plane flies along
const ARC = `M0 44 Q${SPAN / 2} -16 ${SPAN} 44`;
const ARC_BACK = `M${SPAN} 44 Q${SPAN / 2} -16 0 44`;
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

/**
 * Plays the chats one after the other, forever: typing -> paper plane flies -> message lands -> reaction pops.
 * Supports both 2-person and multi-person group chats, plus manual quick-skipping.
 */
function useChatLoop(scripts, onToast) {
  const [chatIndex, setChatIndex] = useState(0);
  const [s, set] = useState({ index: 0, script: scripts[0], msgs: [], typing: null, flight: null });
  const toastRef = useRef(onToast);

  useEffect(() => {
    toastRef.current = onToast;
  }, [onToast]);

  useEffect(() => {
    let dead = false;
    let n = 0;
    const up = (p) => set((v) => ({ ...v, ...p }));
    (async () => {
      for (let i = chatIndex; !dead; i = (i + 1) % scripts.length) {
        const script = scripts[i];
        up({ index: i, script, msgs: [], typing: null, flight: null });
        await wait(240);
        for (const m of script.msgs) {
          if (dead) return;
          up({ typing: m.who });
          await wait(620);
          if (dead) return;
          const id = ++n;
          up({ typing: null, flight: { id, from: m.who } });
          await wait(480);
          if (dead) return;
          set((v) => ({ ...v, msgs: [...v.msgs, { ...m, id }] }));
          if (m.toast) {
            toastRef.current?.({ key: `t${id}`, bell: true, ...m.toast });
            setTimeout(() => !dead && toastRef.current?.(null), 3200);
          }
          await wait(340);
          if (dead) return;
          set((v) => ({ ...v, msgs: v.msgs.map((x) => (x.id === id ? { ...x, done: true } : x)) }));
          await wait(680);
        }
        await wait(850);
      }
    })();
    return () => {
      dead = true;
    };
  }, [chatIndex, scripts]);

  const nextChat = () => {
    toastRef.current?.(null);
    setChatIndex((s.index + 1) % scripts.length);
  };

  return { ...s, nextChat };
}

const Bubble = forwardRef(function Bubble({ m, left }, ref) {
  const p = people[m.who];
  return (
    <motion.li
      ref={ref}
      layout
      className={`bub ${left ? "l" : "r"}`}
      initial={{ opacity: 0, y: 12, x: left ? -16 : 16, scale: 0.92 }}
      animate={{ opacity: 1, y: 0, x: 0, scale: 1 }}
      exit={{ opacity: 0, scale: 0.92 }}
      transition={{ type: "spring", stiffness: 380, damping: 26 }}
    >
      <Face seed={p.seed} name={p.name} bg={p.bg} color={p.color} size={30} />
      <div className="b-body" style={{ "--c": p.color }}>
        <small>
          {p.name}
          {p.role === "teacher" && <em>Teacher</em>}
        </small>
        <p>{m.text}</p>
        {m.file && (
          <motion.span className="file" initial={{ opacity: 0, y: 6 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 0.2 }}>
            <FileText size={14} />
            {m.file}
            <Download size={14} />
          </motion.span>
        )}
        <AnimatePresence>
          {m.done && m.react && (
            <motion.span
              className="react"
              initial={{ scale: 0, rotate: -30 }}
              animate={{ scale: 1, rotate: 0 }}
              transition={{ type: "spring", stiffness: 500, damping: 14 }}
            >
              {m.react}
            </motion.span>
          )}
        </AnimatePresence>
      </div>
    </motion.li>
  );
});

function Plane({ flight, dir }) {
  return (
    <motion.span
      key={flight.id}
      className="plane"
      initial={{ x: dir > 0 ? 0 : SPAN, y: 0, opacity: 0 }}
      animate={{ x: dir > 0 ? [0, SPAN / 2, SPAN] : [SPAN, SPAN / 2, 0], y: [0, -30, 0], opacity: [0, 1, 1, 0] }}
      transition={{ duration: 0.7, ease: "easeInOut", opacity: { duration: 0.7, times: [0, 0.1, 0.85, 1] } }}
    >
      <span style={{ display: "block", transform: `scaleX(${dir})` }}>
        <motion.span
          style={{ display: "block" }}
          initial={{ rotate: -30 }}
          animate={{ rotate: [-30, 0, 30] }}
          transition={{ duration: 0.7, ease: "easeInOut" }}
        >
          <Send size={20} fill="var(--sun)" />
        </motion.span>
      </span>
    </motion.span>
  );
}

export default function ChatCard({ scripts, onToast }) {
  const { index, script, msgs, typing, flight, nextChat } = useChatLoop(scripts, onToast);
  const cast = script.cast;
  const room = script.room || ROOM;
  const online = script.online ?? 12;
  const isGroup = script.isGroup || cast.length > 2;
  const leftId = cast[0];
  const leftPerson = people[leftId];
  const rightIds = cast.slice(1);
  const rightPerson = people[rightIds[0]];
  const last = msgs[msgs.length - 1];
  const isLeftSender = (who) => cast.indexOf(who) % 2 === 0;
  const rcv = last && (isLeftSender(last.who) ? rightIds[0] : leftId);
  const dir = flight && isLeftSender(flight.from) ? 1 : -1;

  return (
    <GlassCard className="chat">
      <header className="chat-h">
        <span className="room">
          <Hash size={15} /> {room}
          {isGroup && (
            <span className="room-group">
              <Users size={12} /> Group · {cast.length}
            </span>
          )}
        </span>
        <div className="chat-h-right">
          <span className="online"><i className="live-dot" /> {online} online</span>
          <button
            type="button"
            className="chat-next"
            onClick={nextChat}
            aria-label={`Next chat (${index + 1} of ${scripts.length})`}
            title="Switch to next chat"
          >
            {index + 1}/{scripts.length} <ChevronRight size={14} />
          </button>
        </div>
      </header>

      <div className="strip">
        <div className="who left">
          <div className="who-av">
            <Face seed={leftPerson.seed} name={leftPerson.name} bg={leftPerson.bg} color={leftPerson.color} size={48} />
            {rcv === leftId && (
              <motion.span
                key={last.id}
                className="pulse"
                initial={{ scale: 0.8, opacity: 0.9 }}
                animate={{ scale: 1.8, opacity: 0 }}
                transition={{ duration: 0.7 }}
              />
            )}
          </div>
          <small>{leftPerson.name}</small>
        </div>

        <div className="who right">
          <div className={`who-av ${rightIds.length > 1 ? "group-stack" : ""}`}>
            {rightIds.slice(0, 2).map((rid) => {
              const rp = people[rid];
              return <Face key={rid} seed={rp.seed} name={rp.name} bg={rp.bg} color={rp.color} size={rightIds.length > 1 ? 36 : 48} />;
            })}
            {rcv && rcv !== leftId && (
              <motion.span
                key={last.id}
                className="pulse"
                initial={{ scale: 0.8, opacity: 0.9 }}
                animate={{ scale: 1.8, opacity: 0 }}
                transition={{ duration: 0.7 }}
              />
            )}
          </div>
          <small>{rightIds.length > 1 ? `${rightPerson.name} +${rightIds.length - 1}` : rightPerson.name}</small>
        </div>

        <svg className="arc" viewBox={`0 0 ${SPAN} 60`} width={SPAN} height="60" aria-hidden="true">
          <path d={ARC} fill="none" stroke="var(--ink-3)" strokeWidth="2" strokeDasharray="2 7" strokeLinecap="round" />
          {flight && (
            <motion.path
              key={`d${flight.id}`}
              d={dir > 0 ? ARC : ARC_BACK}
              fill="none"
              stroke="var(--coral)"
              strokeWidth="3"
              strokeLinecap="round"
              initial={{ pathLength: 0, opacity: 1 }}
              animate={{ pathLength: 1, opacity: [1, 1, 0] }}
              transition={{ pathLength: { duration: 0.65 }, opacity: { duration: 0.95, times: [0, 0.7, 1] } }}
            />
          )}
        </svg>
        {flight && <Plane flight={flight} dir={dir} />}
      </div>

      <ul className="msgs">
        <AnimatePresence initial={false} mode="popLayout">
          {msgs.slice(-4).map((m) => (
            <Bubble key={m.id} m={m} left={isLeftSender(m.who)} />
          ))}
        </AnimatePresence>
      </ul>

      <div className="typing-row">
        <AnimatePresence>
          {typing && (
            <motion.div
              key={typing}
              className={`typing ${isLeftSender(typing) ? "l" : "r"}`}
              initial={{ opacity: 0, y: 6 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
            >
              <Face seed={people[typing].seed} name={people[typing].name} bg={people[typing].bg} color={people[typing].color} size={22} />
              <span className="dots"><i /><i /><i /></span>
              <small>{people[typing].name} is typing…</small>
            </motion.div>
          )}
        </AnimatePresence>
      </div>

      <footer className="composer">
        <span>Message #{room}</span>
        <motion.span key={flight?.id} className="send" animate={flight ? { scale: [1, 1.3, 1], rotate: [0, -12, 0] } : {}}>
          <Send size={16} />
        </motion.span>
      </footer>
    </GlassCard>
  );
}
