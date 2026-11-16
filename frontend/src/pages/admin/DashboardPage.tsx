import {
  AlertTriangle,
  CheckCircle2,
  FileText,
  Library,
  MessageCircleQuestion,
  RefreshCw,
  Layers,
  Loader2,
} from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";

import { StatusBadge } from "@/components/admin/StatusBadge";
import { StatsCard } from "@/components/admin/StatsCard";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { getErrorMessage, dashboardApi, documentsApi } from "@/services/api";
import type { DashboardStats, DocumentItem } from "@/types";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function DashboardPage() {
  const [stats, setStats] = useState<DashboardStats | null>(null);
  const [recent, setRecent] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [statsRes, docsRes] = await Promise.all([
        dashboardApi.stats(),
        documentsApi.list(),
      ]);
      setStats(statsRes);
      setRecent(docsRes.items.slice(0, 6));
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-charcoal-900">Dashboard</h1>
          <p className="text-sm text-charcoal-700/70">
            Knowledge base health and activity at a glance.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-3">
        <StatsCard
          label="Total documents"
          value={stats?.total_documents ?? 0}
          icon={Library}
          loading={loading}
        />
        <StatsCard
          label="Successfully processed"
          value={stats?.processed_documents ?? 0}
          icon={CheckCircle2}
          accent="green"
          loading={loading}
        />
        <StatsCard
          label="Processing"
          value={stats?.processing_documents ?? 0}
          icon={Loader2}
          accent="gold"
          loading={loading}
        />
        <StatsCard
          label="Failed"
          value={stats?.failed_documents ?? 0}
          icon={AlertTriangle}
          accent="red"
          loading={loading}
        />
        <StatsCard
          label="Indexed chunks"
          value={stats?.total_chunks ?? 0}
          icon={Layers}
          accent="blue"
          loading={loading}
        />
        <StatsCard
          label="Visitor questions"
          value={stats?.total_visitor_questions ?? 0}
          icon={MessageCircleQuestion}
          accent="gray"
          loading={loading}
        />
      </div>

      <Card>
        <CardHeader className="flex-row items-center justify-between space-y-0">
          <div>
            <CardTitle>Recent documents</CardTitle>
            <CardDescription>Latest uploads and their processing state</CardDescription>
          </div>
          <Link to="/admin/documents" className="text-sm font-medium text-forest-700 hover:underline">
            View all →
          </Link>
        </CardHeader>
        <CardContent>
          {loading ? (
            <div className="space-y-2">
              {[0, 1, 2].map((i) => (
                <div key={i} className="h-10 animate-pulse rounded-lg bg-mist-100" />
              ))}
            </div>
          ) : recent.length === 0 ? (
            <div className="flex flex-col items-center gap-2 py-8 text-center">
              <FileText className="h-8 w-8 text-charcoal-700/40" />
              <p className="text-sm text-charcoal-700/70">No documents yet.</p>
              <Link to="/admin/upload">
                <Button size="sm">Upload your first document</Button>
              </Link>
            </div>
          ) : (
            <Table>
              <TableHeader>
                <TableRow>
                  <TableHead>Title</TableHead>
                  <TableHead>Type</TableHead>
                  <TableHead>Size</TableHead>
                  <TableHead>Status</TableHead>
                  <TableHead>Chunks</TableHead>
                </TableRow>
              </TableHeader>
              <TableBody>
                {recent.map((doc) => (
                  <TableRow key={doc.id}>
                    <TableCell className="font-medium">
                      <span className="block max-w-[240px] truncate" title={doc.title}>
                        {doc.title}
                      </span>
                    </TableCell>
                    <TableCell className="uppercase">{doc.file_type}</TableCell>
                    <TableCell>{formatBytes(doc.file_size)}</TableCell>
                    <TableCell>
                      <StatusBadge status={doc.processing_status} title={doc.processing_error ?? undefined} />
                    </TableCell>
                    <TableCell>{doc.chunk_count}</TableCell>
                  </TableRow>
                ))}
              </TableBody>
            </Table>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
