import { Toaster } from "sonner";

import { AuthProvider } from "@/contexts/AuthContext";
import { I18nProvider } from "@/contexts/I18nContext";
import { AppRoutes } from "@/routes";

/**
 * Application shell: i18n → auth → router → routes.
 * Toasts render above everything for upload/chat feedback.
 */
export default function App() {
  return (
    <I18nProvider>
      <AuthProvider>
        <AppRoutes />
        <Toaster
          position="top-center"
          richColors
          toastOptions={{ duration: 4000 }}
        />
      </AuthProvider>
    </I18nProvider>
  );
}
