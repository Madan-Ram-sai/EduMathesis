import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, Check, GraduationCap, Plus, ShieldCheck, X } from "lucide-react";
import { useAuth } from "../../context/AuthContext";
import { useToast } from "../../context/ToastContext";
import { msg } from "../../api/http";
import { reviewTeacherRequest } from "../../api/auth";
import Avatar from "../ui/Avatar";
import AvatarWave from "../ui/AvatarWave";
import { Chip, Empty, HomeMascot, SectionHead, ageOf, firstName, greeting, plural, shortDate, tintOf, useNow } from "./common";

const FLAGS = { "no-teacher": "No teacher", "no-students": "No students", quiet: "Quiet for 2+ weeks" };
const localDay = (day) => new Date(`${day}T12:00:00`);

function Bars({ data, tone, unit }) {
  const max = Math.max(1, ...data.map((d) => d.n));
  const total = data.reduce((s, d) => s + d.n, 0);
  return (
    <figure className="hm-bars" style={{ "--t": `var(--${tone})` }}>
      <figcaption><b>{total}</b> {unit} <small>last 14 days</small></figcaption>
      <div className="cols" role="img" aria-label={`${total} ${unit} in the last 14 days`}>
        {data.map((d, i) => (
          <span
            key={d.day}
            className={i === data.length - 1 ? "now" : ""}
            style={{ "--h": `${d.n ? Math.max(10, (d.n / max) * 100) : 4}%` }}
            title={`${shortDate(localDay(d.day))} · ${d.n}`}
          />
        ))}
      </div>
      <div className="ax"><span>{shortDate(localDay(data[0].day))}</span><span>today</span></div>
    </figure>
  );
}

export default function AdminHome({ data }) {
  const { user } = useAuth();
  const toast = useToast();
  const now = useNow(60000);
  const [requests, setRequests] = useState(data.requests);
  const [pending, setPending] = useState(data.stats.pendingRequests);
  const [reviews, setReviews] = useState(data.recentReviews);
  const [busy, setBusy] = useState("");
  const { stats, communities, trends, latestUsers } = data;

  const decide = async (r, decision) => {
    setBusy(r.id);
    try {
      await reviewTeacherRequest(r.id, decision);
      setRequests((list) => list.filter((x) => x.id !== r.id));
      setPending((n) => Math.max(0, n - 1));
      setReviews((list) => [{ id: r.id, status: decision, reviewedAt: new Date().toISOString(), user: r.user }, ...list].slice(0, 5));
      toast.ok(decision === "approved" ? `${r.user?.name ?? "They"} is now a teacher` : "Request declined");
    } catch (e) {
      toast.err(msg(e));
    } finally {
      setBusy("");
    }
  };

  let mood = "cheer";
  let say = "All quiet on campus. Nothing needs you right now.";
  if (pending > 0) { mood = "worry"; say = `${plural(pending, "teacher request")} waiting for your decision.`; }
  else if (communities.needsAttention > 0) { mood = "happy"; say = `${plural(communities.needsAttention, "community", "communities")} could use a look.`; }

  const strip = [
    { n: stats.students, l: "students", tone: "sky" },
    { n: stats.teachers, l: "teachers", tone: "mint", to: "/teachers" },
    { n: stats.communities, l: "communities", tone: "lilac", to: "/admin" },
    { n: stats.contentThisWeek, l: "posts this week", tone: "sun" },
    { n: stats.newUsers, l: "new sign-ups · 7d", tone: "rose" },
    { n: stats.submissionsThisWeek, l: "hand-ins this week", tone: "coral" },
  ];

  return (
    <div className="home admin">
      <section className="hm-hero">
        <div>
          <p className="hm-eyebrow">{new Date(now).toLocaleDateString(undefined, { weekday: "long", day: "numeric", month: "long" })} · Control tower</p>
          <h1>{greeting(new Date(now))},<br /><em>{firstName(user.name)}.</em></h1>
          <div className="hm-chips">
            <Chip tone={pending ? "coral" : "mint"} badge={pending || <Check size={14} />} to="/admin?section=requests">{pending ? "teacher requests" : "no pending requests"}</Chip>
            <Chip tone={communities.needsAttention ? "sun" : "mint"} badge={communities.needsAttention || <Check size={14} />} to="/admin">{communities.needsAttention ? "communities need a look" : "communities healthy"}</Chip>
            {stats.unverified > 0 && <Chip tone="rose" badge={stats.unverified}>unverified emails</Chip>}
          </div>
        </div>
        <HomeMascot mood={mood} say={say} />
      </section>

      <section className="hm-strip" aria-label="Platform numbers">
        {strip.map((s) => {
          const inner = (
            <>
              <b>{s.n}</b>
              <span>{s.l}</span>
            </>
          );
          return s.to ? (
            <Link key={s.l} to={s.to} className="hm-stat" style={{ "--t": `var(--${s.tone})` }}>{inner}</Link>
          ) : (
            <div key={s.l} className="hm-stat" style={{ "--t": `var(--${s.tone})` }}>{inner}</div>
          );
        })}
      </section>

      <section className="hm-sec hm-duo admin-a">
        <div>
          <SectionHead title="Waiting for your decision" note={pending ? "approve or decline" : "all clear"} to="/admin?section=requests" more="All requests" />
          {requests.length ? (
            <AvatarWave className="hm-badges">
              {requests.map((r, i) => (
                <article key={r.id} className="hm-id" style={{ "--rot": `${i % 2 ? 1.6 : -1.6}deg` }}>
                  <i className="lanyard" />
                  <div className="photo"><Avatar user={r.user} size={64} /></div>
                  <b>{r.user?.name ?? "Unknown user"}</b>
                  <small>@{r.user?.username} · {r.user?.email}</small>
                  <span className="ago">asked {ageOf(r.createdAt, now)} ago</span>
                  <div className="acts">
                    <button type="button" className="hm-btn sm ok" disabled={busy === r.id} onClick={() => decide(r, "approved")}><Check size={15} /> Approve</button>
                    <button type="button" className="hm-btn sm ghost" disabled={busy === r.id} onClick={() => decide(r, "rejected")}><X size={15} /> Decline</button>
                  </div>
                </article>
              ))}
              {pending > requests.length && <Link to="/admin?section=requests" className="hm-more-line">+{pending - requests.length} more waiting →</Link>}
            </AvatarWave>
          ) : (
            <Empty title="No teacher requests waiting" tone="mint">When a student asks to become a teacher, their badge shows up here.</Empty>
          )}
        </div>

        <div>
          <SectionHead title="Campus pulse" note="is it growing?" />
          <div className="hm-pulse">
            <Bars data={trends.signups} tone="rose" unit="sign-ups" />
            <Bars data={trends.posts} tone="sun" unit="posts" />
          </div>
        </div>
      </section>

      <section className="hm-sec hm-duo admin-b">
        <div>
          <SectionHead title="Community health" note={communities.needsAttention ? `${communities.needsAttention} need attention` : "all looking good"} to="/admin" more="Manage" />
          <div className="hm-health">
            {communities.items.map((c) => (
              <Link key={c.id} to={`/admin/communities/${c.id}/members`} className={`hm-hrow ${c.flags.length ? "warn" : ""}`} style={{ "--t": `var(--${tintOf(c.id)})` }}>
                <i className="dot" aria-hidden="true" />
                <span className="nm"><b>{c.name}</b><small>{plural(c.studentCount, "student")} · {plural(c.teacherCount, "teacher")}</small></span>
                <span className="flags">
                  {c.flags.map((f) => <em key={f}>{FLAGS[f]}</em>)}
                  {!c.flags.length && <small>{c.postsThisWeek} posts this week</small>}
                </span>
                <ArrowRight size={16} />
              </Link>
            ))}
            {!communities.items.length && <Empty title="No communities yet" tone="lilac">Create the first one from the admin hub.</Empty>}
          </div>
        </div>

        <div>
          <SectionHead title="New faces" note="latest sign-ups" />
          <AvatarWave as="ul" className="hm-faces">
            {latestUsers.map((u) => (
              <li key={u.id}>
                <Avatar user={u} size={36} />
                <span><b>{u.name}</b><small>{ageOf(u.createdAt, now)} ago{!u.isEmailVerified && " · unverified"}</small></span>
                <span className={`role ${u.role}`}>{u.role}</span>
              </li>
            ))}
          </AvatarWave>
          {reviews.length > 0 && (
            <>
              <SectionHead title="Recent decisions" />
              <ul className="hm-faces decisions">
                {reviews.map((r) => (
                  <li key={r.id}>
                    <span className={`hm-mark ${r.status}`}>{r.status === "approved" ? <Check size={14} strokeWidth={3} /> : <X size={14} strokeWidth={3} />}</span>
                    <span><b>{r.user?.name ?? "Someone"}</b><small>{r.status} · {ageOf(r.reviewedAt, now)} ago</small></span>
                  </li>
                ))}
              </ul>
            </>
          )}
        </div>
      </section>

      <div className="hm-publish admin">
        <span className="lead"><b>Run the place</b><small>the three things you do most</small></span>
        <div className="stickers">
          <Link className="st lilac" to="/admin"><Plus size={20} />New community</Link>
          <Link className="st coral" to="/admin?section=requests"><ShieldCheck size={20} />Requests</Link>
          <Link className="st mint" to="/teachers"><GraduationCap size={20} />Teachers</Link>
        </div>
      </div>
    </div>
  );
}
