import { motion } from "framer-motion";
import { Check } from "lucide-react";
import { useLocation, useNavigate } from "react-router-dom";
import { CHARACTERS, IDS } from "../components/mascot/characters";
import Mascot from "../components/mascot/Mascot";
import Button from "../components/ui/Button";
import GlassCard from "../components/ui/GlassCard";
import { useTeacher } from "../context/TeacherContext";
import { useToast } from "../context/ToastContext";

export default function ChooseTeacher() {
  const { teacher, setTeacher } = useTeacher();
  const toast = useToast();
  const location = useLocation();
  const navigate = useNavigate();

  const choose = (id) => {
    const saved = setTeacher(id);
    if (saved) {
      toast.ok(`${CHARACTERS[id].name} is selected.`);
    } else {
      toast.err("Selected for this session, but could not save your choice on this device.");
    }
  };

  return (
    <section className="teacher-page">
      <header className="teacher-page-head">
        <div>
          <h1>Choose your teacher</h1>
          <p>Pick a character for future lessons and learning features.</p>
        </div>
        <span className="teacher-current">Selected: <b>{CHARACTERS[teacher].name}</b></span>
      </header>

      <div className="teacher-grid" role="group" aria-label="Teacher characters">
        {IDS.map((id, index) => {
          const character = CHARACTERS[id];
          const selected = teacher === id;

          return (
            <motion.div
              key={id}
              initial={{ opacity: 0, y: 16 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.04, type: "spring", stiffness: 200, damping: 22 }}
            >
              <GlassCard
                as="button"
                type="button"
                className={`teacher-choice ${selected ? "selected" : ""}`}
                aria-pressed={selected}
                onClick={() => choose(id)}
              >
                {selected && <span className="teacher-choice-check" aria-label="Selected"><Check size={16} /></span>}
                <span className="teacher-figure">
                  <Mascot id={id} />
                </span>
                <strong>{character.name}</strong>
                <small>{character.tag}</small>
              </GlassCard>
            </motion.div>
          );
        })}
      </div>

      <footer className="teacher-page-footer">
        <Button variant="ghost" onClick={() => navigate(location.state?.from || "/")}>Back</Button>
        <small>Your choice is saved on this device and can be changed any time.</small>
      </footer>
    </section>
  );
}
