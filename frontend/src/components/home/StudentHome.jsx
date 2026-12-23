import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Check, Play, Plus } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useNotifications } from "../../context/useNotifications";
import { formatNotificationTime, getNotificationDestination, getNotificationDetails } from "../../utils/notifications";
import Select from "../ui/Select";
import {
  Chip, Empty, HomeMascot, SectionHead, clock, countdown, dayName, firstName, greeting, plural, sameDay,
  shortDate, startOfDay, tintOf, useNow,
} from "./common";

const HOUR = 3600000;
const TILTS = [-3.5, 2.5, -1.5, 3];
const DROPS = [18, 46, 10, 40];

/* The big ticket for the most urgent assignment, with a live countdown. */
function UpNext({ a }) {
  const now = useNow(1000);
  const ms = new Date(a.dueDate) - now;
  const c = countdown(ms);
  const left = Math.min(1, Math.max(0, ms / (72 * HOUR)));
  const ring = 163.4;
  return (
    <Link to={`/content/${a.id}`} className={`hm-up ${c.late ? "late" : ""}`} aria-label={`Open ${a.title}`}>
      <div className="hm-up-body">
        <span className="hm-up-lab">{c.late ? "OVERDUE" : "UP NEXT"} · {a.communityName}</span>
        <h3>{a.title}</h3>
        <span className="hm-up-sub">{a.teacher?.name ? `Assigned by ${a.teacher.name}` : "Assignment"}</span>
        <div className="hm-up-time">
          <b>{c.late ? `−${c.big}` : c.big}</b>
          <svg width="60" height="60" viewBox="0 0 64 64" aria-hidden="true">
            <circle cx="32" cy="32" r="26" fill="none" stroke="rgba(34,48,77,.2)" strokeWidth="8" />
            <circle
              cx="32" cy="32" r="26" fill="none" stroke="#22304d" strokeWidth="8" strokeLinecap="round"
              strokeDasharray={ring} strokeDashoffset={ring * (1 - left)} transform="rotate(-90 32 32)"
            />
          </svg>
        </div>
        <small>{c.late ? "PAST THE DEADLINE" : `${c.unit} LEFT`}</small>
      </div>
      <div className="hm-up-perf" />
      <div className="hm-up-stub">
        <div>
          <small>{c.late ? "WAS DUE" : "DUE"} {sameDay(a.dueDate, now) ? "TODAY" : shortDate(a.dueDate).toUpperCase()}</small>
          <strong>{clock(a.dueDate)}</strong>
        </div>
        <span className="hm-btn dark">{c.late ? "Submit late" : "Submit now"} <ArrowRight size={16} /></span>
      </div>
    </Link>
  );
}

function Week({ days, ticketsOn, later, now }) {
  return (
    <div className="hm-river" role="list" aria-label="Your week">
      {days.map((d, i) => {
        const list = ticketsOn(d, i);
        const t = list[0];
        const up = i % 2 === 1;
        const ticket = t && (
          <Link
            to={`/content/${t.id}`}
            className={`hm-tk ${new Date(t.dueDate) < now ? "late" : ""}`}
            style={{ "--t": `var(--${tintOf(t.communityId)})`, "--r": `${up ? -2.5 : 2.5}deg` }}
          >
            <small>{t.communityName}</small>
            <b>{t.title}</b>
            <span>{new Date(t.dueDate) < now ? "overdue" : clock(t.dueDate)}</span>
            {list.length > 1 && <em>+{list.length - 1} more</em>}
          </Link>
        );
        return (
          <div key={+d} className={`hm-day ${i === 0 ? "today" : ""} ${t ? "has" : "idle"}`} role="listitem">
            <div className="slot up">{up && ticket}</div>
            <div className="node">
              <span className="dot">{d.getDate()}</span>
              <span className="lbl">{i === 0 ? "TODAY" : dayName(d)}</span>
            </div>
            <div className="slot down">{!up && ticket}</div>
          </div>
        );
      })}
      {later > 0 && <span className="hm-later">+{later} more later this month</span>}
    </div>
  );
}

function Polaroid({ item, i }) {
  const tint = tintOf(item.communityId);
  return (
    <Link
      to={`/content/${item.id}`}
      className="hm-pol"
      style={{ "--rot": `${TILTS[i % 4]}deg`, "--drop": `${DROPS[i % 4]}px`, "--t": `var(--${tint})` }}
    >
      <i className="tape" />
      <div className="img">
        {item.thumbnailUrl ? <img src={item.thumbnailUrl} alt="" loading="lazy" /> : <span className="ph" aria-hidden="true" />}
        <span className="play"><Play size={20} fill="currentColor" /></span>
      </div>
      <b className="cap">{item.title}</b>
      <span className="meta"><i />{item.communityName} · {firstName(item.author?.name)} · {formatNotificationTime(item.createdAt, { compact: true })}</span>
    </Link>
  );
}

function Orbs({ communities, unread }) {
  if (!communities.length) {
    return (
      <Link to="/communities" className="hm-orb add big">
        <span>Join your first community<small>with a code from your teacher</small></span>
      </Link>
    );
  }
  return (
    <div className="hm-orbs">
      {communities.map((c, i) => {
        const size = 116 + Math.min(c.newThisWeek, 12) * 9;
        return (
          <Link
            key={c.id}
            to={`/communities/${c.id}`}
            className="hm-orb"
            style={{ "--t": `var(--${tintOf(c.id)})`, "--s": `${size}px`, "--y": `${i % 2 ? 22 : -6}px` }}
          >
            <span>
              {c.name}
              <small>{c.newThisWeek ? `${c.newThisWeek} new this week` : "quiet"}</small>
            </span>
            {unread[c.id] > 0 && <i className="bd" aria-label={`${unread[c.id]} unread`}>{unread[c.id] > 99 ? "99+" : unread[c.id]}</i>}
          </Link>
        );
      })}
      <Link to="/communities" className="hm-orb add" aria-label="Join a community">
        <span><Plus size={18} /> join<small>with code</small></span>
      </Link>
    </div>
  );
}

export default function StudentHome({ data }) {
  const { user } = useAuth();
  const { communityUnreadCounts } = useNotifications();
  const nav = useNavigate();
  const now = useNow(60000);
  const [askIn, setAskIn] = useState(data.communities[0]?.id ?? "");

  const pending = data.assignments;
  const today = startOfDay(now);
  const days = Array.from({ length: 7 }, (_, i) => {
    const d = new Date(today);
    d.setDate(d.getDate() + i);
    return d;
  });
  const weekEnd = new Date(today);
  weekEnd.setDate(weekEnd.getDate() + 7);
  const ticketsOn = (d, i) =>
    pending.filter((a) => {
      const due = new Date(a.dueDate);
      return i === 0 ? due < new Date(+d + 86400000) : sameDay(due, d);
    });
  const later = pending.filter((a) => new Date(a.dueDate) >= weekEnd).length;
  const dueThisWeek = pending.length - later;
  const upNext = pending[0];

  const latestGrade = data.graded[0];
  const gradeIsNew = latestGrade && now - new Date(latestGrade.gradedAt) < 7 * 86400000;

  const msLeft = upNext ? new Date(upNext.dueDate) - now : null;
  const hour = new Date(now).getHours();
  let mood = "happy";
  let say = "Ready when you are — what shall we learn today?";
  if (!upNext) { mood = "cheer"; say = "Nothing due. You're all caught up — nice work!"; }
  if (upNext && msLeft < 0) { mood = "worry"; say = `${upNext.title} is overdue. Submit it — late beats never!`; }
  else if (upNext && msLeft < 6 * HOUR) { mood = "worry"; say = `${upNext.title} is due in ${plural(Math.max(1, Math.round(msLeft / HOUR)), "hour")} — you've got this!`; }
  else if (gradeIsNew) { mood = "cheer"; say = `A new grade from ${firstName(latestGrade.gradedBy?.name)}. Nice job!`; }
  else if (hour >= 23 || hour < 5) { mood = "sleepy"; say = "It's getting late. Finish up and rest, okay?"; }

  const videos = data.fresh.filter((f) => f.type === "video").slice(0, 4);
  const notes = data.fresh.filter((f) => f.type === "note").slice(0, 2);
  const news = data.announcements.slice(0, 2);

  const ask = (e) => {
    e.preventDefault();
    if (askIn) nav(`/communities/${askIn}?tab=create`);
  };

  return (
    <div className="home student">
      <section className="hm-hero">
        <div>
          <p className="hm-eyebrow">{new Date(now).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })}</p>
          <h1>{greeting(new Date(now))},<br /><em>{firstName(user.name)}.</em></h1>
          <div className="hm-chips">
            {dueThisWeek > 0 && <Chip tone="coral" badge={dueThisWeek}>due this week</Chip>}
            {gradeIsNew && <Chip tone="mint" badge={latestGrade.grade || "✓"} to={`/content/${latestGrade.id}`}>new grade from {firstName(latestGrade.gradedBy?.name)}</Chip>}
            {data.unreadCount > 0 && <Chip tone="sky" badge={data.unreadCount} to="/notifications">unread updates</Chip>}
            {!dueThisWeek && !gradeIsNew && !data.unreadCount && <Chip tone="mint" badge={<Check size={14} />}>You're all caught up</Chip>}
          </div>
        </div>
        <HomeMascot mood={mood} say={say} />
      </section>

      <section className="hm-sec">
        <SectionHead title="This week" note={pending.length ? "don't miss these →" : "a clear week"} />
        <div className="hm-top">
          {upNext ? (
            <UpNext a={upNext} />
          ) : (
            <Empty title="Nothing due" tone="mint">Your teachers haven't set any deadlines in the next month. Watch a video, or revise a note.</Empty>
          )}
          <Week days={days} ticketsOn={ticketsOn} later={later} now={now} />
        </div>
      </section>

      <section className="hm-sec">
        <SectionHead title="Fresh from your teachers" note="new this week" />
        {videos.length || notes.length || news.length ? (
          <div className="hm-shelf">
            {videos.map((v, i) => <Polaroid key={v.id} item={v} i={i} />)}
            {(notes.length > 0 || news.length > 0) && (
              <div className="hm-stickies">
                {news.map((n, i) => (
                  <Link key={n.id} to={`/content/${n.id}`} className="hm-post yellow" style={{ "--rot": `${i ? -2 : 3}deg` }}>
                    <small>📌 Announcement</small>
                    {n.body}
                    <em>{n.author?.name} · {n.communityName}</em>
                  </Link>
                ))}
                {notes.map((n, i) => (
                  <Link key={n.id} to={`/content/${n.id}`} className="hm-post lilac" style={{ "--rot": `${i ? 2 : -2.5}deg` }}>
                    <small>New note</small>
                    {n.title}
                    <em>{n.communityName}</em>
                  </Link>
                ))}
              </div>
            )}
          </div>
        ) : (
          <Empty title="No new lessons yet" tone="sky">When a teacher posts a video, note or announcement it will pin up here.</Empty>
        )}
      </section>

      <section className="hm-sec hm-duo">
        <div>
          <SectionHead title="Your communities" to="/communities" more="All" />
          <Orbs communities={data.communities} unread={communityUnreadCounts} />
        </div>
        <div>
          <SectionHead title="Catch up" note="what you missed" to="/notifications" more="Inbox" />
          {latestGrade && (
            <Link to={`/content/${latestGrade.id}`} className="hm-paper">
              <i className="clip" />
              <span className="hm-stamp" data-long={String(latestGrade.grade).length > 3}><b>{latestGrade.grade || "✓"}</b><small>GRADED</small></span>
              <strong>{latestGrade.title}</strong>
              <small>{latestGrade.communityName} · {latestGrade.gradedBy?.name}</small>
              <p>{latestGrade.feedback ? `“${latestGrade.feedback}”` : "No written feedback this time."}</p>
            </Link>
          )}
          <div className="hm-chat">
            {data.activity.slice(0, 4).map((n) => {
              const d = getNotificationDetails(n.type);
              const Icon = d.icon;
              const to = getNotificationDestination(n);
              const bubble = (
                <>
                  <i className="ico"><Icon size={16} /></i>
                  <span className="m">
                    {n.message}
                    <small>{formatNotificationTime(n.updatedAt || n.createdAt)}{!n.isRead && " · new"}</small>
                  </span>
                </>
              );
              return to ? (
                <Link key={n.id} to={to} className="hm-bub" style={{ "--t": `var(--${d.tint})` }}>{bubble}</Link>
              ) : (
                <div key={n.id} className="hm-bub" style={{ "--t": `var(--${d.tint})` }}>{bubble}</div>
              );
            })}
            {!data.activity.length && !latestGrade && <Empty title="Nothing to catch up on" tone="lilac">New assignments, grades and replies will show here.</Empty>}
          </div>
        </div>
      </section>

      {data.communities.length > 0 && (
        <form className="hm-ask" onSubmit={ask}>
          <span>
            Stuck on something? Ask your teachers a doubt…
            {data.openDoubts > 0 && <small>{plural(data.openDoubts, "doubt")} still waiting for a reply</small>}
          </span>
          <Select
            className="hm-select"
            value={askIn}
            onChange={setAskIn}
            aria-label="Community for your doubt"
            options={data.communities.map((c) => ({ value: c.id, label: c.name }))}
          />
          <button type="submit" className="hm-btn dark">Ask <ArrowUpRight size={16} /></button>
        </form>
      )}
    </div>
  );
}
