import { MessageCircle, RefreshCw, ScrollText, User } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";

import { EmptyState } from "@/components/admin/EmptyState";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { dashboardApi, getErrorMessage } from "@/services/api";
import type { ActivityLogItem } from "@/types";

function formatWhen(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

type RoleFilter = "all" | "user" | "assistant";

export function ActivityLogsPage() {
  const [items, setItems] = useState<ActivityLogItem[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [roleFilter, setRoleFilter] = useState<RoleFilter>("all");

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await dashboardApi.chatLogs(200);
      setItems(res.items);
      setTotal(res.total);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(
    () => items.filter((item) => roleFilter === "all" || item.role === roleFilter),
    [items, roleFilter],
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-charcoal-900">Activity Logs</h1>
          <p className="text-sm text-charcoal-700/70">
            {total} message{total === 1 ? "" : "s"} recorded from visitor conversations.
          </p>
        </div>
        <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
          <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          Refresh
        </Button>
      </div>

      <div className="flex items-center gap-3">
        <Tabs value={roleFilter} onValueChange={(v) => setRoleFilter(v as RoleFilter)}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="user">Questions</TabsTrigger>
            <TabsTrigger value="assistant">Answers</TabsTrigger>
          </TabsList>
        </Tabs>
      </div>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3, 4].map((i) => (
            <div key={i} className="h-12 animate-pulse rounded-xl bg-white" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={ScrollText}
          title="No activity yet"
          description="Visitor questions will appear here once the public chat is used (chat analytics must be enabled)."
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-mist-200 bg-white shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>When</TableHead>
                <TableHead>Type</TableHead>
                <TableHead>Session</TableHead>
                <TableHead>Content</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((item) => (
                <TableRow key={item.id}>
                  <TableCell className="whitespace-nowrap text-xs text-charcoal-700/70">
                    {formatWhen(item.created_at)}
                  </TableCell>
                  <TableCell>
                    {item.role === "user" ? (
                      <Badge variant="gold">
                        <User className="mr-1 h-3 w-3" />
                        Question
                      </Badge>
                    ) : (
                      <Badge variant="success">
                        <MessageCircle className="mr-1 h-3 w-3" />
                        Answer
                      </Badge>
                    )}
                  </TableCell>
                  <TableCell className="font-mono text-xs text-charcoal-700/70">
                    {item.session_id.slice(0, 8)}…
                  </TableCell>
                  <TableCell>
                    <span className="line-clamp-2 max-w-xl text-sm" title={item.content}>
                      {item.content}
                    </span>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}
    </div>
  );
}
