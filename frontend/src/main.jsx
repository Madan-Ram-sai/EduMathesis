import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { BrowserRouter } from "react-router-dom";
import { MotionConfig } from "framer-motion";
import App from "./App";
import { AuthProvider } from "./context/AuthContext";
import { ThemeProvider } from "./context/ThemeContext";
import { ToastProvider } from "./context/ToastContext";
import { TeacherProvider } from "./context/TeacherContext";
import { NotificationsProvider } from "./context/NotificationsContext";
import "./styles/index.css";
import "./styles/ui.css";
import "./styles/auth.css";
import "./styles/scene.css";
import "./styles/app.css";
import "./styles/notifications.css";

createRoot(document.getElementById("root")).render(
  <StrictMode>
    <BrowserRouter>
      <MotionConfig reducedMotion="user">
        <ThemeProvider>
          <ToastProvider>
            <TeacherProvider>
              <AuthProvider>
                <NotificationsProvider>
                  <App />
                </NotificationsProvider>
              </AuthProvider>
            </TeacherProvider>
          </ToastProvider>
        </ThemeProvider>
      </MotionConfig>
    </BrowserRouter>
  </StrictMode>
);
