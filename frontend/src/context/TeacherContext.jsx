/* eslint-disable react-refresh/only-export-components */
import { createContext, useCallback, useContext, useMemo, useState } from "react";
import { CHARACTERS } from "../components/mascot/characters";

const STORAGE_KEY = "edu:mascot";
const Context = createContext(null);

function readTeacher() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    return Object.hasOwn(CHARACTERS, saved) ? saved : "pi";
  } catch (error) {
    console.error("Could not read the saved teacher preference.", error);
    return "pi";
  }
}

export const useTeacher = () => useContext(Context);

export function TeacherProvider({ children }) {
  const [teacher, setTeacherState] = useState(readTeacher);

  const setTeacher = useCallback((id) => {
    if (!Object.hasOwn(CHARACTERS, id)) {
      throw new TypeError(`Unknown teacher: ${id}`);
    }

    setTeacherState(id);
    try {
      localStorage.setItem(STORAGE_KEY, id);
      return true;
    } catch (error) {
      console.error("Could not save the teacher preference.", error);
      return false;
    }
  }, []);

  const value = useMemo(() => ({ teacher, setTeacher }), [teacher, setTeacher]);
  return <Context.Provider value={value}>{children}</Context.Provider>;
}
