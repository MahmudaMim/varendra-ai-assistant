import {
  Eye,
  FileText,
  RefreshCw,
  RotateCcw,
  Search,
  Trash2,
  Upload,
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { EmptyState } from "@/components/admin/EmptyState";
import { StatusBadge } from "@/components/admin/StatusBadge";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import {
  Table,
  TableBody,
  TableCell,
  TableHead,
  TableHeader,
  TableRow,
} from "@/components/ui/table";
import { Tabs, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { useAuth } from "@/contexts/AuthContext";
import { documentsApi, getErrorMessage } from "@/services/api";
import type { DocumentItem, DocumentPreview, ProcessingStatus } from "@/types";

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function formatDate(iso: string): string {
  return new Date(iso).toLocaleString(undefined, {
    dateStyle: "medium",
    timeStyle: "short",
  });
}

type Filter = "all" | ProcessingStatus;

export function KnowledgeBasePage() {
  const { user } = useAuth();
  const canDelete = user?.role === "super_admin";

  const [docs, setDocs] = useState<DocumentItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [filter, setFilter] = useState<Filter>("all");
  const [query, setQuery] = useState("");

  const [preview, setPreview] = useState<DocumentPreview | null>(null);
  const [previewBusy, setPreviewBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<DocumentItem | null>(null);
  const [busyId, setBusyId] = useState<number | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await documentsApi.list();
      setDocs(res.items);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    return docs.filter((doc) => {
      const matchesFilter = filter === "all" || doc.processing_status === filter;
      const matchesQuery =
        !q ||
        doc.title.toLowerCase().includes(q) ||
        doc.original_filename.toLowerCase().includes(q);
      return matchesFilter && matchesQuery;
    });
  }, [docs, filter, query]);

  const openPreview = async (doc: DocumentItem) => {
    setPreviewBusy(true);
    try {
      setPreview(await documentsApi.preview(doc.id));
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setPreviewBusy(false);
    }
  };

  const reprocess = async (doc: DocumentItem) => {
    setBusyId(doc.id);
    try {
      const updated = await documentsApi.reprocess(doc.id);
      setDocs((prev) => prev.map((d) => (d.id === updated.id ? updated : d)));
      toast.success(
        updated.processing_status === "processed"
          ? `“${updated.title}” re-indexed (${updated.chunk_count} chunks)`
          : `Reprocessing finished with status: ${updated.processing_status}`,
      );
      if (updated.processing_status === "failed") {
        toast.error(updated.processing_error ?? "Processing failed");
      }
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  const remove = async () => {
    if (!confirmDelete) return;
    setBusyId(confirmDelete.id);
    try {
      await documentsApi.remove(confirmDelete.id);
      setDocs((prev) => prev.filter((d) => d.id !== confirmDelete.id));
      toast.success(`“${confirmDelete.title}” deleted (file + vectors removed)`);
      setConfirmDelete(null);
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-charcoal-900">Knowledge Base</h1>
          <p className="text-sm text-charcoal-700/70">
            {docs.length} document{docs.length === 1 ? "" : "s"} indexed
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" size="sm" onClick={() => void load()} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
            Refresh
          </Button>
          <Link to="/admin/upload">
            <Button size="sm">
              <Upload className="h-4 w-4" />
              Upload
            </Button>
          </Link>
        </div>
      </div>

      <div className="flex flex-wrap items-center gap-3">
        <Tabs value={filter} onValueChange={(v) => setFilter(v as Filter)}>
          <TabsList>
            <TabsTrigger value="all">All</TabsTrigger>
            <TabsTrigger value="processed">Processed</TabsTrigger>
            <TabsTrigger value="processing">Processing</TabsTrigger>
            <TabsTrigger value="failed">Failed</TabsTrigger>
          </TabsList>
        </Tabs>

        <div className="relative ml-auto w-full max-w-xs">
          <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-charcoal-700/50" />
          <Input
            className="pl-9"
            placeholder="Search title or filename…"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
          />
        </div>
      </div>

      {error && (
        <p className="rounded-lg border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
          {error}
        </p>
      )}

      {loading ? (
        <div className="space-y-2">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="h-14 animate-pulse rounded-xl bg-white" />
          ))}
        </div>
      ) : filtered.length === 0 ? (
        <EmptyState
          icon={FileText}
          title={docs.length === 0 ? "No documents yet" : "No matching documents"}
          description={
            docs.length === 0
              ? "Upload PDF, DOCX, TXT or Markdown files to build the university knowledge base."
              : "Try a different filter or search term."
          }
          action={
            docs.length === 0 ? (
              <Link to="/admin/upload">
                <Button size="sm">Upload a document</Button>
              </Link>
            ) : undefined
          }
        />
      ) : (
        <div className="overflow-hidden rounded-2xl border border-mist-200 bg-white shadow-sm">
          <Table>
            <TableHeader>
              <TableRow>
                <TableHead>Document</TableHead>
                <TableHead>Status</TableHead>
                <TableHead>Chunks</TableHead>
                <TableHead>Pages</TableHead>
                <TableHead>Uploaded</TableHead>
                <TableHead className="text-right">Actions</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.map((doc) => (
                <TableRow key={doc.id}>
                  <TableCell>
                    <div className="flex items-center gap-3">
                      <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg bg-forest-700/10 text-forest-700">
                        <FileText className="h-4 w-4" />
                      </span>
                      <div className="min-w-0">
                        <p className="truncate font-medium text-charcoal-900" title={doc.title}>
                          {doc.title}
                        </p>
                        <p className="truncate text-xs text-charcoal-700/60">
                          {doc.original_filename} · {formatBytes(doc.file_size)}
                        </p>
                      </div>
                    </div>
                  </TableCell>
                  <TableCell>
                    <StatusBadge
                      status={doc.processing_status}
                      title={doc.processing_error ?? undefined}
                    />
                    {doc.processing_status === "failed" && doc.processing_error && (
                      <p className="mt-1 max-w-[220px] truncate text-xs text-red-600" title={doc.processing_error}>
                        {doc.processing_error}
                      </p>
                    )}
                  </TableCell>
                  <TableCell>{doc.chunk_count}</TableCell>
                  <TableCell>{doc.extracted_page_count}</TableCell>
                  <TableCell className="whitespace-nowrap text-xs text-charcoal-700/70">
                    {formatDate(doc.created_at)}
                  </TableCell>
                  <TableCell>
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Preview extracted text"
                        onClick={() => void openPreview(doc)}
                        disabled={previewBusy}
                      >
                        <Eye className="h-4 w-4" />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        title="Reprocess (re-extract & re-embed)"
                        onClick={() => void reprocess(doc)}
                        disabled={busyId === doc.id}
                      >
                        <RotateCcw className={`h-4 w-4 ${busyId === doc.id ? "animate-spin" : ""}`} />
                      </Button>
                      <Button
                        variant="ghost"
                        size="icon"
                        title={
                          canDelete
                            ? "Delete document and its vectors"
                            : "Only super admins can delete"
                        }
                        onClick={() => setConfirmDelete(doc)}
                        disabled={!canDelete || busyId === doc.id}
                        className="text-red-600 hover:bg-red-50 hover:text-red-700"
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </div>
      )}

      {/* Preview dialog */}
      <Dialog open={preview !== null || previewBusy} onOpenChange={(o) => !o && setPreview(null)}>
        <DialogContent className="max-h-[80vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>{preview?.title ?? "Loading preview…"}</DialogTitle>
            <DialogDescription>
              {preview
                ? `${preview.original_filename} · ${preview.page_count} page(s) · ${preview.chunk_count} chunk(s)`
                : "Extracting text from storage…"}
            </DialogDescription>
          </DialogHeader>
          {preview && (
            <>
              <div className="flex gap-2">
                <Badge variant="outline">{preview.file_type.toUpperCase()}</Badge>
                <StatusBadge status={preview.processing_status} />
                {preview.truncated && <Badge variant="warning">Truncated preview</Badge>}
              </div>
              <pre className="max-h-[50vh] overflow-auto whitespace-pre-wrap rounded-xl bg-mist-50 p-4 text-xs leading-relaxed text-charcoal-800">
                {preview.extracted_text}
              </pre>
            </>
          )}
        </DialogContent>
      </Dialog>

      {/* Delete confirmation */}
      <Dialog open={confirmDelete !== null} onOpenChange={(o) => !o && setConfirmDelete(null)}>
        <DialogContent>
          <DialogHeader>
            <DialogTitle>Delete document?</DialogTitle>
            <DialogDescription>
              This permanently removes “{confirmDelete?.title}”, its stored file and all of
              its vector embeddings. This action cannot be undone.
            </DialogDescription>
          </DialogHeader>
          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => setConfirmDelete(null)}>
              Cancel
            </Button>
            <Button
              variant="destructive"
              loading={busyId === confirmDelete?.id}
              onClick={() => void remove()}
            >
              <Trash2 className="h-4 w-4" />
              Delete permanently
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  );
}
