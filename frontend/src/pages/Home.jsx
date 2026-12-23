import { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { getDashboard } from "../api/dashboard";
import { msg } from "../api/http";
import { HomeSkeleton } from "../components/home/common";
import StudentHome from "../components/home/StudentHome";
import TeacherHome from "../components/home/TeacherHome";
import AdminHome from "../components/home/AdminHome";
import Button from "../components/ui/Button";
import Alert from "../components/ui/Alert";

export default function Home() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [error, setError] = useState("");

  const [tick, setTick] = useState(0);

  useEffect(() => {
    let alive = true;
    const load = () =>
      getDashboard()
        .then((d) => { if (alive) { setData(d); setError(""); } })
        .catch((e) => { if (alive) setError(msg(e)); });
    load();
    // Fresh numbers when the person comes back to this tab.
    const onVisible = () => document.visibilityState === "visible" && load();
    document.addEventListener("visibilitychange", onVisible);
    return () => {
      alive = false;
      document.removeEventListener("visibilitychange", onVisible);
    };
  }, [tick]);

  if (!data) {
    return error ? (
      <div className="home">
        <Alert kind="err">{error}</Alert>
        <Button onClick={() => setTick((n) => n + 1)} style={{ marginTop: 16 }}>Try again</Button>
      </div>
    ) : (
      <HomeSkeleton />
    );
  }

  // A role change (for example an approved teacher request) can briefly outpace the cached payload.
  if (data.role !== user.role) return <HomeSkeleton />;
  if (data.role === "admin") return <AdminHome key={data.role} data={data} />;
  if (data.role === "teacher") return <TeacherHome key={data.role} data={data} />;
  return <StudentHome key={data.role} data={data} />;
}
