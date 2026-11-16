import { Navigate, Route, Routes } from "react-router-dom";

import { AdminLayout } from "@/layouts/AdminLayout";
import { ActivityLogsPage } from "@/pages/admin/ActivityLogsPage";
import { ChatPreviewPage } from "@/pages/admin/ChatPreviewPage";
import { DashboardPage } from "@/pages/admin/DashboardPage";
import { KnowledgeBasePage } from "@/pages/admin/KnowledgeBasePage";
import { LoginPage } from "@/pages/admin/LoginPage";
import { SettingsPage } from "@/pages/admin/SettingsPage";
import { UploadPage } from "@/pages/admin/UploadPage";
import { ChatPage } from "@/pages/ChatPage";
import { NotFoundPage } from "@/pages/NotFoundPage";
import { ProtectedRoute } from "@/routes/ProtectedRoute";

export function AppRoutes() {
  return (
    <Routes>
      {/* Public */}
      <Route path="/" element={<ChatPage />} />
      <Route path="/chat" element={<ChatPage />} />
      <Route path="/admin/login" element={<LoginPage />} />

      {/* Protected admin */}
      <Route element={<ProtectedRoute />}>
        <Route path="/admin" element={<AdminLayout />}>
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<DashboardPage />} />
          <Route path="documents" element={<KnowledgeBasePage />} />
          <Route path="upload" element={<UploadPage />} />
          <Route path="chat-preview" element={<ChatPreviewPage />} />
          <Route path="logs" element={<ActivityLogsPage />} />
          <Route path="settings" element={<SettingsPage />} />
        </Route>
      </Route>

      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  );
}
