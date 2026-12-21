import { useState } from "react";
import { AnimatePresence, motion } from "framer-motion";
import { Check, CircleHelp, Clapperboard, Megaphone, MessageSquare, Sparkles } from "lucide-react";
import PostComposer from "./PostComposer";
import VideoComposer from "./VideoComposer";
import "../../styles/studio.css";

// What a person can create. `teacher` modes are hidden for students.
const MODES = [
  {
    key: "general", label: "Post", icon: MessageSquare, color: "mint",
    hint: "Share an update with everyone",
    placeholder: "What's on your mind? Share an update, a resource or a thought…",
    tip: "Tip: use headings and bullet points to keep longer posts easy to read.",
  },
  {
    key: "doubt", label: "Ask a doubt", icon: CircleHelp, color: "lilac",
    hint: "Get help from teachers and classmates",
    placeholder: "What are you stuck on? Describe what you tried and where it went wrong…",
    tip: "Tip: a good doubt says what you tried, what you expected and what happened instead.",
  },
  {
    key: "announcement", label: "Announcement", icon: Megaphone, color: "sun", teacher: true, notify: true,
    hint: "Notify the whole community",
    placeholder: "Write your announcement — exam dates, schedule changes, reminders…",
    tip: "Announcements pin attention: every member gets a notification.",
  },
  {
    key: "video", label: "Lesson video", icon: Clapperboard, color: "sky", teacher: true, notify: true,
    hint: "Upload and publish a lesson",
  },
];

export default function CreateStudio({ community, user, isTeacher, onPublished }) {
  const modes = MODES.filter((m) => !m.teacher || isTeacher);
  const [key, setKey] = useState("general");
  const [postBody, setPostBody] = useState(""); // kept when switching between post types
  const mode = modes.find((m) => m.key === key) ?? modes[0];

  return (
    <section className="cs" style={{ "--cs": `var(--${mode.color})` }}>
      <div className="glass cs-hero">
        <span className="cs-hero-eyebrow">
          <Sparkles size={14} /> Create
        </span>
        <h2>Share something with {community.name}</h2>
        <p>
          {isTeacher
            ? "Post an update, answer a doubt, announce to everyone, or publish a lesson video."
            : "Share an update or ask a doubt. Teachers and classmates will see it in the feed."}
        </p>
      </div>

      <div className="cs-tiles" role="tablist" aria-label="What do you want to create?">
        {modes.map((m) => {
          const on = m.key === mode.key;
          const Icon = m.icon;
          return (
            <button
              key={m.key}
              type="button"
              role="tab"
              aria-selected={on}
              className={`cs-tile ${on ? "on" : ""}`}
              style={{ "--c": `var(--${m.color})` }}
              onClick={() => setKey(m.key)}
            >
              {on && <motion.span layoutId="cs-tile-bg" className="cs-tile-bg" transition={{ type: "spring", stiffness: 420, damping: 34 }} />}
              <span className="cs-tile-icon"><Icon size={21} /></span>
              <span className="cs-tile-text">
                <b>{m.label}</b>
                <small>{m.hint}</small>
              </span>
              {on && <span className="cs-tile-check"><Check size={13} strokeWidth={3} /></span>}
            </button>
          );
        })}
      </div>

      <AnimatePresence mode="wait" initial={false}>
        <motion.div
          key={mode.key === "video" ? "video" : "post"}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          exit={{ opacity: 0, y: -8 }}
          transition={{ duration: 0.2 }}
        >
          {mode.key === "video" ? (
            <VideoComposer community={community} onPublished={onPublished} />
          ) : (
            <PostComposer
              community={community}
              user={user}
              mode={mode}
              body={postBody}
              setBody={setPostBody}
              onPublished={onPublished}
            />
          )}
        </motion.div>
      </AnimatePresence>
    </section>
  );
}
