import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { GraduationCap, Send } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { getMyTeacherRequest, me, requestTeacher } from "../api/auth";
import { msg } from "../api/http";
import GlassCard from "../components/ui/GlassCard";
import Bubble from "../components/ui/Bubble";
import StatusOrb from "../components/ui/StatusOrb";
import Button from "../components/ui/Button";
import Alert from "../components/ui/Alert";

const steps = [
  "You send a request (one click).",
  "An admin reviews it.",
  "Once approved, your account becomes a teacher account.",
];

export default function BecomeTeacher() {
  const { user, setUser } = useAuth();
  const [busy, setBusy] = useState(false);
  const [loading, setLoading] = useState(true);
  const [request, setRequest] = useState(null);
  const [err, setErr] = useState("");

  useEffect(() => {
    let active = true;
    Promise.all([getMyTeacherRequest(), me()])
      .then(([latestRequest, currentUser]) => {
        if (active) {
          setRequest(latestRequest);
          setUser(currentUser);
        }
      })
      .catch((x) => active && setErr(msg(x)))
      .finally(() => active && setLoading(false));
    return () => {
      active = false;
    };
  }, [setUser]);

  const send = async () => {
    setBusy(true);
    setErr("");
    try {
      setRequest(await requestTeacher());
    } catch (x) {
      setErr(msg(x)); // e.g. "You already have a pending teacher role request."
    } finally {
      setBusy(false);
    }
  };

  if (user.role !== "student")
    return (
      <GlassCard className="panel narrow">
        <div className="center">
          <StatusOrb kind="ok" />
          <h1>You're already a {user.role}</h1>
          <p>Nothing to request. You have teacher access.</p>
          <Link to="/" className="soft">Back home</Link>
        </div>
      </GlassCard>
    );

  if (loading)
    return (
      <GlassCard className="panel narrow">
        <div className="center">
          <StatusOrb kind="loading" />
          <h1>Checking request</h1>
          <p>Loading your latest teacher request.</p>
        </div>
      </GlassCard>
    );

  if (request?.status === "pending")
    return (
      <GlassCard className="panel narrow">
        <div className="center">
          <StatusOrb kind="sent" />
          <h1>Request under review</h1>
          <p>Your request was sent on {new Date(request.createdAt).toLocaleDateString()}. An admin will review it.</p>
          <Link to="/" className="soft">Back home</Link>
        </div>
      </GlassCard>
    );

  if (user.role === "teacher" || user.role === "admin")
    return (
      <GlassCard className="panel narrow">
        <div className="center">
          <StatusOrb kind="ok" />
          <h1>You're already a {user.role}</h1>
          <p>Your teacher access is active. You can now join or create learning spaces with your community.</p>
          <Link to="/communities" className="soft">Explore communities</Link>
        </div>
      </GlassCard>
    );

  return (
    <GlassCard className="panel narrow">
      <Bubble icon={GraduationCap} />
      <h1>Become a <span className="hl">teacher</span></h1>
      <p className="sub">Teachers can invite learners into communities, share lesson videos and post announcements.</p>
      <ol className="how">
        {steps.map((t) => <li key={t}>{t}</li>)}
      </ol>
      <div className="form">
        {err && <Alert>{err}</Alert>}
        {request?.status === "rejected" && <Alert>Your previous request was declined. You can submit a new request if your circumstances have changed.</Alert>}
        <Button loading={busy} onClick={send} icon={<Send size={18} />}>Send request</Button>
      </div>
    </GlassCard>
  );
}
