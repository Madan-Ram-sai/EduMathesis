import { Navigate, Route, Routes } from "react-router-dom";
import { GuestOnly, RequireAuth, RequireRole } from "./routes/guards";
import AuthLayout from "./components/auth/AuthLayout";
import AppShell from "./components/app/AppShell";
import Login from "./pages/Login";
import Register from "./pages/Register";
import VerifyEmail from "./pages/VerifyEmail";
import ForgotPassword from "./pages/ForgotPassword";
import ResetPassword from "./pages/ResetPassword";
import OAuthCallback from "./pages/OAuthCallback";
import Home from "./pages/Home";
import Profile from "./pages/Profile";
import ChangePassword from "./pages/ChangePassword";
import Teachers from "./pages/Teachers";
import BecomeTeacher from "./pages/BecomeTeacher";
import ChooseTeacher from "./pages/ChooseTeacher";
import Communities from "./pages/Communities";
import CommunityDetail from "./pages/CommunityDetail";
import CreateAssignment from "./pages/CreateAssignment";
import ContentDetail from "./pages/ContentDetail";
import AdminHub from "./pages/AdminHub";
import Notifications from "./pages/Notifications";
import Chats from "./pages/Chats";

export default function App() {
  return (
    <Routes>
      {/* public / auth pages */}
      <Route element={<AuthLayout />}>
        <Route element={<GuestOnly />}>
          <Route path="/login" element={<Login />} />
          <Route path="/register" element={<Register />} />
          <Route path="/forgot-password" element={<ForgotPassword />} />
        </Route>
        <Route path="/verify-email" element={<VerifyEmail />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        <Route path="/oauth/callback/:provider" element={<OAuthCallback />} />
      </Route>

      {/* signed-in app */}
      <Route element={<RequireAuth />}>
        <Route element={<RequireRole roles={["teacher", "admin"]} />}>
          <Route path="/communities/:id/assignments/new" element={<CreateAssignment />} />
        </Route>
        <Route element={<AppShell />}>
          <Route path="/" element={<Home />} />
          <Route path="/profile" element={<Profile />} />
          <Route path="/notifications" element={<Notifications />} />
          <Route path="/chats" element={<Chats />} />
          <Route path="/messages" element={<Navigate to="/chats" replace />} />
          <Route path="/teachers" element={<Teachers />} />
          <Route path="/change-password" element={<ChangePassword />} />
          <Route path="/become-teacher" element={<BecomeTeacher />} />
          <Route path="/choose-teacher" element={<ChooseTeacher />} />
          <Route path="/communities" element={<Communities />} />
          <Route path="/communities/:id" element={<CommunityDetail />} />
          <Route path="/content/:id" element={<ContentDetail />} />
          <Route element={<RequireRole roles={["admin"]} />}>
            <Route path="/admin" element={<AdminHub />} />
            <Route path="/admin/communities/:communityId/members" element={<AdminHub />} />
            <Route path="/admin/teacher-requests" element={<Navigate to="/admin?section=requests" replace />} />
          </Route>
        </Route>
      </Route>

      <Route path="*" element={<Navigate to="/" replace />} />
    </Routes>
  );
}
