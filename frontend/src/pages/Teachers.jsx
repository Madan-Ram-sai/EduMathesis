import { useEffect, useState } from "react";
import { GraduationCap, Search, Users } from "lucide-react";
import { demoteTeacher, searchTeachers } from "../api/auth";
import { msg } from "../api/http";
import { useAuth } from "../context/AuthContext";
import { useToast } from "../context/ToastContext";
import GlassCard from "../components/ui/GlassCard";
import Avatar from "../components/ui/Avatar";
import AvatarWave from "../components/ui/AvatarWave";
import SkeletonCard from "../components/ui/Skeleton";
import { Field } from "../components/ui/Field";
import Button from "../components/ui/Button";
import Alert from "../components/ui/Alert";
import ConfirmDialog from "../components/ui/ConfirmDialog";

export default function Teachers({ adminMode = false }) {
  const { user } = useAuth();
  const toast = useToast();
  const [q, setQ] = useState("");
  const [list, setList] = useState(null);
  const [listQuery, setListQuery] = useState(null);
  const [err, setErr] = useState("");
  const [working, setWorking] = useState(null);
  const [confirmTeacher, setConfirmTeacher] = useState(null);

  // debounced search; ignore stale responses
  useEffect(() => {
    let stale = false;
    const t = setTimeout(() => {
      searchTeachers(q.trim())
        .then((d) => !stale && (setList(d), setListQuery(q), setErr("")))
        .catch((x) => !stale && (setErr(msg(x)), setList([]), setListQuery(q)));
    }, 300);
    return () => {
      stale = true;
      clearTimeout(t);
    };
  }, [q]);

  const currentList = listQuery === q ? list : null;

  const confirmDemote = async () => {
    if (!confirmTeacher || working) return;
    const teacher = confirmTeacher;
    setWorking(teacher.id);
    try {
      await demoteTeacher(teacher.id);
      setList((current) => current?.filter((item) => item.id !== teacher.id) ?? current);
      setConfirmTeacher(null);
      toast.ok(`${teacher.name} is now a student`);
    } catch (error) {
      setConfirmTeacher(null);
      toast.err(msg(error));
    } finally {
      setWorking(null);
    }
  };

  return (
    <>
      <GlassCard className="panel" style={{ marginBottom: 22 }}>
        <h1>{adminMode ? <>Manage <span className="hl">teacher roles</span></> : <>Find a <span className="hl">teacher</span></>}</h1>
        <p className="sub">{adminMode ? "Search teachers and change a teacher's role to student." : "Search by name, username or email."}</p>
        <div className="search">
          <Field label="Search" icon={Search} value={q} onChange={(e) => setQ(e.target.value)} placeholder="e.g. Prof. Rao" autoFocus />
        </div>
      </GlassCard>

      {err && <Alert>{err}</Alert>}

      {currentList === null ? (
        <div className="grid">{[0, 1, 2].map((i) => <SkeletonCard key={i} variant="person" />)}</div>
      ) : currentList.length === 0 ? (
        <GlassCard className="empty">
          <Users size={36} />
          <h3>No teachers found</h3>
          <p>{q ? "Try a different name or username." : "Teachers will appear here once admins approve them."}</p>
        </GlassCard>
      ) : (
        <AvatarWave className="grid">
          {currentList.map((t, index) => (
            <GlassCard
              key={t.id}
              className="person reveal-card"
              style={{ "--reveal-delay": `${Math.min(index, 8) * 80}ms` }}
            >
              <Avatar user={t} size={54} className="reveal-media" />
              <div className="who reveal-copy">
                <b>{t.name} <span className={`role ${t.role}`}>{t.role}</span></b>
                {t.username && <small>@{t.username}</small>}
                {t.bio && <p>{t.bio}</p>}
              </div>
              {user.role === "admin" && t.role === "teacher" && (
                <Button
                  type="button"
                  className="sm"
                  variant="ghost"
                  loading={working === t.id}
                  disabled={!!working}
                  onClick={() => setConfirmTeacher(t)}
                  icon={<GraduationCap size={16} />}
                >
                  Set as student
                </Button>
              )}
            </GlassCard>
          ))}
        </AvatarWave>
      )}

      <ConfirmDialog
        open={!!confirmTeacher}
        title={`Change ${confirmTeacher?.name || "teacher"}'s role?`}
        confirmLabel="Yes, set as student"
        busyLabel="Updating…"
        busy={!!working}
        onCancel={() => !working && setConfirmTeacher(null)}
        onConfirm={confirmDemote}
      >
        <p>
          Change <strong>{confirmTeacher?.name}</strong>&apos;s role to student? Their teacher
          permissions will be removed.
        </p>
      </ConfirmDialog>
    </>
  );
}
