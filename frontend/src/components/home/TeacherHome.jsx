import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, ArrowUpRight, Check, ClipboardList, Clapperboard, FileText, Megaphone } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { formatNotificationTime, getNotificationDestination, getNotificationDetails } from "../../utils/notifications";
import Avatar from "../ui/Avatar";
import AvatarWave from "../ui/AvatarWave";
import Select from "../ui/Select";
import { Chip, Empty, HomeMascot, SectionHead, ageOf, clock, firstName, greeting, plural, tintOf, useNow } from "./common";

const DAY = 86400000;
const month = (v) => new Date(v).toLocaleDateString(undefined, { month: "short" }).toUpperCase();

/* A stack of papers whose height says how much marking is waiting. */
function Stack({ total, oldestAt, now }) {
  return (
    <div className={`hm-stack ${total ? "" : "done"}`} aria-label={total ? `${total} papers waiting` : "Everything is graded"}>
      <i className="sheet s3" />
      <i className="sheet s2" />
      <div className="sheet top">
        {total ? (
          <>
            <small>TO GRADE</small>
            <b>{total}</b>
            <span>{plural(total, "paper")} waiting</span>
            {oldestAt && <em>oldest: {ageOf(oldestAt, now)} ago</em>}
          </>
        ) : (
          <>
            <span className="ok"><Check size={26} strokeWidth={3} /></span>
            <strong>All graded</strong>
            <span>Nothing is waiting for you.</span>
          </>
        )}
      </div>
    </div>
  );
}

export default function TeacherHome({ data }) {
  const { user } = useAuth();
  const nav = useNavigate();
  const now = useNow(60000);
  const { stats, grading, doubts, communities, deadlines, activity } = data;
  const [publishIn, setPublishIn] = useState(communities[0]?.id ?? "");

  const oldest = grading.queue[0]?.oldestAt;
  const oldestDays = oldest ? Math.floor((now - new Date(oldest)) / DAY) : 0;
  const hour = new Date(now).getHours();

  let mood = "happy";
  let say = `${plural(grading.total, "paper")} and ${plural(doubts.total, "doubt")} — one at a time.`;
  if (!grading.total && !doubts.total) { mood = "cheer"; say = "Desk clear! A good moment to plan something fun."; }
  else if (oldestDays >= 3) { mood = "worry"; say = `The oldest paper has waited ${oldestDays} days. Shall we start?`; }
  else if (!grading.total) { say = `${plural(doubts.total, "student")} waiting for an answer.`; }
  else if (hour >= 23 || hour < 5) { mood = "sleepy"; say = "Marking this late? A short break is allowed."; }

  const sorted = [...communities].sort(
    (a, b) => b.gradingWaiting + b.doubtsWaiting - (a.gradingWaiting + a.doubtsWaiting) || a.name.localeCompare(b.name),
  );

  const go = (to) => (e) => {
    e.preventDefault();
    if (publishIn) nav(to(publishIn));
  };

  return (
    <div className="home teacher">
      <section className="hm-hero">
        <div>
          <p className="hm-eyebrow">{new Date(now).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })} · Teaching desk</p>
          <h1>{greeting(new Date(now))},<br /><em>{firstName(user.name)}.</em></h1>
          <div className="hm-chips">
            <Chip tone={grading.total ? "coral" : "mint"} badge={grading.total || <Check size={14} />}>{grading.total ? "papers to grade" : "all graded"}</Chip>
            <Chip tone={doubts.total ? "lilac" : "mint"} badge={doubts.total || <Check size={14} />}>{doubts.total ? "doubts waiting" : "no open doubts"}</Chip>
            <Chip tone="sky" badge={stats.students}>{stats.students === 1 ? "student" : "students"} in {plural(stats.communities, "community", "communities")}</Chip>
          </div>
        </div>
        <HomeMascot mood={mood} say={say} />
      </section>

      {!communities.length ? (
        <section className="hm-sec">
          <Empty title="You're not in a community yet" tone="sky">
            Ask an admin for a join code, then <Link to="/communities">join your first community</Link>. Your desk fills up as students arrive.
          </Empty>
        </section>
      ) : (
        <>
          <section className="hm-sec">
            <SectionHead title="On your desk" note="start with the oldest" />
            <div className="hm-desk">
              <div className="hm-desk-left">
                <Stack total={grading.total} oldestAt={oldest} now={now} />
                <ul className="hm-queue">
                  {grading.queue.map((q) => (
                    <li key={q.assignmentId} style={{ "--t": `var(--${tintOf(q.communityId)})` }}>
                      <Link to={`/content/${q.assignmentId}`}>
                        <span className="hm-who"><b>{q.title}</b><small>{q.communityName}</small></span>
                        <span className="pill">{q.pending}</span>
                        <em className={now - new Date(q.oldestAt) > 2 * DAY ? "old" : ""}>{ageOf(q.oldestAt, now)}</em>
                        <ArrowRight size={16} />
                      </Link>
                    </li>
                  ))}
                  {!grading.queue.length && (
                    <li className="hm-note-line">New submissions will show up here as students hand them in.</li>
                  )}
                </ul>
              </div>

              <AvatarWave className="hm-doubts">
                <h3>Doubts waiting <span>{doubts.total}</span></h3>
                {doubts.items.map((d) => {
                  const waited = now - new Date(d.createdAt);
                  return (
                    <article key={d.id} className="hm-q" style={{ "--t": `var(--${tintOf(d.communityId)})` }}>
                      <Avatar user={d.author} size={38} />
                      <div className="m">
                        <header>
                          <b>{d.author?.name}</b>
                          <span className={waited > 2 * DAY ? "old" : ""}>waiting {ageOf(d.createdAt, now)} · {d.communityName}</span>
                        </header>
                        <p>{d.body || "Sent a doubt with an attachment."}</p>
                        <Link to={`/content/${d.id}`} className="hm-btn sm">Reply <ArrowUpRight size={14} /></Link>
                      </div>
                    </article>
                  );
                })}
                {doubts.total > doubts.items.length && <p className="hm-more-line">+{doubts.total - doubts.items.length} more in your communities</p>}
                {!doubts.total && <Empty title="No unanswered doubts" tone="lilac">Students' questions land here until a teacher replies.</Empty>}
              </AvatarWave>
            </div>
          </section>

          <section className="hm-sec hm-duo teach">
            <div>
              <SectionHead title="Class pulse" note="who has handed in?" to="/communities" more="All" />
              <div className="hm-rows">
                {sorted.map((c) => {
                  const cur = c.current;
                  const pct = cur && cur.total ? Math.min(100, Math.round((cur.submitted / cur.total) * 100)) : 0;
                  return (
                    <div key={c.id} className="hm-row" style={{ "--t": `var(--${tintOf(c.id)})`, "--p": `${pct}%` }}>
                      <Link className="main" to={`/communities/${c.id}`}>
                        <span className="fill" aria-hidden="true" />
                        <span className="nm"><b>{c.name}</b><small>{plural(c.studentCount, "student")}</small></span>
                        <em>{cur ? `${cur.title}: ${cur.submitted}/${cur.total} in` : "no recent assignment"}</em>
                      </Link>
                      <div className="tags">
                        {c.gradingWaiting > 0 && <Link className="tag coral" to={`/communities/${c.id}?tab=assignments`}>{c.gradingWaiting} to grade</Link>}
                        {c.doubtsWaiting > 0 && <Link className="tag lilac" to={`/communities/${c.id}`}>{plural(c.doubtsWaiting, "doubt")}</Link>}
                        {c.newThisWeek > 0 && <span className="tag">{c.newThisWeek} new</span>}
                      </div>
                    </div>
                  );
                })}
              </div>
            </div>

            <div>
              <SectionHead title="Deadlines" note="next two weeks" />
              <div className="hm-dates">
                {deadlines.map((d) => {
                  const closed = new Date(d.dueDate) < now;
                  const pct = d.total ? Math.min(100, Math.round((d.submitted / d.total) * 100)) : 0;
                  return (
                    <Link key={d.id} to={`/content/${d.id}`} className={`hm-date ${closed ? "closed" : ""}`} style={{ "--t": `var(--${tintOf(d.communityId)})` }}>
                      <span className="cal"><small>{month(d.dueDate)}</small><b>{new Date(d.dueDate).getDate()}</b></span>
                      <span className="t"><b>{d.title}</b><small>{d.communityName} · {closed ? "closed" : clock(d.dueDate)}</small></span>
                      <span className="meter" style={{ "--p": `${pct}%` }} title={`${d.submitted} of ${d.total} handed in`}>
                        <i /><em>{d.submitted}/{d.total}</em>
                      </span>
                    </Link>
                  );
                })}
                {!deadlines.length && <Empty title="No deadlines coming up" tone="sun">Create an assignment and it will appear here.</Empty>}
              </div>

              {activity.length > 0 && (
                <>
                  <SectionHead title="Latest" note="from your classes" to="/notifications" more="Inbox" />
                  <div className="hm-chat">
                    {activity.slice(0, 3).map((n) => {
                      const d = getNotificationDetails(n.type);
                      const Icon = d.icon;
                      const to = getNotificationDestination(n);
                      const inner = (
                        <>
                          <i className="ico"><Icon size={16} /></i>
                          <span className="m">{n.message}<small>{formatNotificationTime(n.updatedAt || n.createdAt)}{!n.isRead && " · new"}</small></span>
                        </>
                      );
                      return to ? (
                        <Link key={n.id} to={to} className="hm-bub" style={{ "--t": `var(--${d.tint})` }}>{inner}</Link>
                      ) : (
                        <div key={n.id} className="hm-bub" style={{ "--t": `var(--${d.tint})` }}>{inner}</div>
                      );
                    })}
                  </div>
                </>
              )}
            </div>
          </section>

          <div className="hm-publish">
            <span className="lead">
              <b>Publish</b>
              <small>{stats.publishedThisWeek ? `${plural(stats.publishedThisWeek, "post")} from you this week` : "nothing posted this week yet"}</small>
            </span>
            <Select
              className="hm-select"
              value={publishIn}
              onChange={setPublishIn}
              aria-label="Community to publish in"
              options={communities.map((c) => ({ value: c.id, label: c.name }))}
            />
            <div className="stickers">
              <a href="#announce" className="st sun" onClick={go((id) => `/communities/${id}?tab=create&mode=announcement`)}><Megaphone size={20} />Announce</a>
              <a href="#video" className="st sky" onClick={go((id) => `/communities/${id}?tab=create&mode=video`)}><Clapperboard size={20} />Video</a>
              <a href="#note" className="st coral" onClick={go((id) => `/communities/${id}?tab=create&mode=note`)}><FileText size={20} />Note</a>
              <a href="#assignment" className="st mint" onClick={go((id) => `/communities/${id}/assignments/new`)}><ClipboardList size={20} />Assignment</a>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
