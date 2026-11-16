import {
  AlertCircle,
  BadgeCheck,
  Bot,
  Database,
  KeyRound,
  Layers,
  RefreshCw,
  Server,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { toast } from "sonner";

import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useAuth } from "@/contexts/AuthContext";
import { authApi, dashboardApi, getErrorMessage } from "@/services/api";
import type { SystemStatus } from "@/types";

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex items-center justify-between gap-4 py-2.5 text-sm">
      <span className="text-charcoal-700/70">{label}</span>
      <span className="text-right font-medium text-charcoal-900">{value}</span>
    </div>
  );
}

function OkBadge({ ok, okLabel = "Connected", badLabel = "Not configured" }: { ok: boolean; okLabel?: string; badLabel?: string }) {
  return ok ? (
    <Badge variant="success">{okLabel}</Badge>
  ) : (
    <Badge variant="warning">{badLabel}</Badge>
  );
}

export function SettingsPage() {
  const { user, refresh } = useAuth();
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      setStatus(await dashboardApi.systemStatus());
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const verifySession = async () => {
    try {
      await authApi.me();
      await refresh();
      toast.success("Session verified — you are signed in.");
    } catch (err) {
      toast.error(getErrorMessage(err));
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-charcoal-900">Settings</h1>
          <p className="text-sm text-charcoal-700/70">
            System configuration and connection status (secrets are never shown).
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Button variant="ghost" size="sm" onClick={() => void verifySession()}>
            <BadgeCheck className="h-4 w-4" />
            Verify session
          </Button>
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Account */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <KeyRound className="h-4 w-4 text-forest-700" />
              Administrator account
            </CardTitle>
            <CardDescription>Your current session and role</CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-mist-200">
            <Row label="Email" value={user?.email ?? "—"} />
            <Row label="Full name" value={user?.full_name || "—"} />
            <Row
              label="Role"
              value={
                <Badge variant={user?.role === "super_admin" ? "gold" : "secondary"}>
                  {user?.role?.replace("_", " ") ?? "—"}
                </Badge>
              }
            />
            <Row
              label="Account created"
              value={
                user?.created_at
                  ? new Date(user.created_at).toLocaleDateString()
                  : "—"
              }
            />
            <p className="pt-3 text-xs text-charcoal-700/60">
              Passwords are hashed with Argon2id. To rotate credentials, run{" "}
              <code className="rounded bg-mist-100 px-1">create_admin.py</code> — there is
              no self-service password reset by design.
            </p>
          </CardContent>
        </Card>

        {/* Connections */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Server className="h-4 w-4 text-forest-700" />
              Service connections
            </CardTitle>
            <CardDescription>Cloud services backing the assistant</CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-mist-200">
            {loading ? (
              <div className="space-y-3 py-2">
                <Skeleton className="h-5 w-full" />
                <Skeleton className="h-5 w-full" />
                <Skeleton className="h-5 w-full" />
              </div>
            ) : status ? (
              <>
                <Row label="Environment" value={<Badge variant="outline">{status.environment}</Badge>} />
                <Row
                  label="PostgreSQL"
                  value={<OkBadge ok={status.database === "ok"} okLabel="Connected" badLabel="Error" />}
                />
                <Row
                  label="File storage"
                  value={
                    <span className="flex items-center gap-2">
                      <span className="text-xs text-charcoal-700/60">{status.storage_backend}</span>
                      <OkBadge ok={status.storage_backend === "supabase"} okLabel="Supabase" badLabel="Local dev" />
                    </span>
                  }
                />
                <Row
                  label="Vector database"
                  value={
                    <span className="flex items-center gap-2">
                      <span className="text-xs text-charcoal-700/60">{status.vector_backend}</span>
                      <OkBadge
                        ok={status.vector_backend === "qdrant-cloud"}
                        okLabel="Qdrant Cloud"
                        badLabel={status.vector_backend === "local-dev" ? "Local dev" : "Unavailable"}
                      />
                    </span>
                  }
                />
                <Row
                  label="Embeddings"
                  value={
                    <span className="flex items-center gap-2">
                      <span className="text-xs text-charcoal-700/60">{status.embedding_model}</span>
                      <OkBadge ok={status.embedding_configured} />
                    </span>
                  }
                />
                <Row
                  label="Answer generation"
                  value={
                    <span className="flex items-center gap-2">
                      <span className="text-xs text-charcoal-700/60">{status.llm_model}</span>
                      <OkBadge ok={status.llm_configured} />
                    </span>
                  }
                />
              </>
            ) : (
              <p className="py-4 text-sm text-charcoal-700/60">Status unavailable.</p>
            )}
          </CardContent>
        </Card>

        {/* Retrieval config */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Layers className="h-4 w-4 text-forest-700" />
              Retrieval configuration
            </CardTitle>
            <CardDescription>Values read from server environment variables</CardDescription>
          </CardHeader>
          <CardContent className="divide-y divide-mist-200">
            {loading ? (
              <Skeleton className="h-5 w-full" />
            ) : status ? (
              <>
                <Row label="Top-K results" value={status.top_k} />
                <Row label="Similarity threshold" value={status.similarity_threshold} />
                <Row label="Max upload size" value={`${status.max_file_size_mb} MB`} />
                <Row
                  label="Chat analytics"
                  value={<OkBadge ok={status.chat_analytics} okLabel="Enabled" badLabel="Disabled" />}
                />
                <Row
                  label="Auto-create tables"
                  value={<OkBadge ok={status.auto_create_tables} okLabel="On" badLabel="Alembic only" />}
                />
              </>
            ) : (
              <p className="py-4 text-sm text-charcoal-700/60">Status unavailable.</p>
            )}
          </CardContent>
        </Card>

        {/* Security notes */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <Database className="h-4 w-4 text-forest-700" />
              Security posture
            </CardTitle>
            <CardDescription>How this deployment protects data</CardDescription>
          </CardHeader>
          <CardContent>
            <ul className="space-y-2.5 text-sm text-charcoal-700/80">
              <li className="flex gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-gold-500" />
                JWT sessions are stored in an HTTP-only cookie and expire after the
                configured lifetime.
              </li>
              <li className="flex gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-gold-500" />
                Admin accounts are created only through the secure setup script — no public
                registration endpoint exists.
              </li>
              <li className="flex gap-2">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-gold-500" />
                API keys (Gemini, Qdrant, Supabase) stay server-side and are never sent to
                the browser.
              </li>
              <li className="flex gap-2">
                <Bot className="mt-0.5 h-4 w-4 shrink-0 text-gold-500" />
                Login and chat endpoints are rate-limited per IP; uploads are validated by
                extension, MIME and size.
              </li>
            </ul>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
