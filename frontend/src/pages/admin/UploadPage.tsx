import { FileUp, FileText, RefreshCw, UploadCloud } from "lucide-react";
import { useCallback, useEffect, useRef, useState, type DragEvent } from "react";
import { Link } from "react-router-dom";
import { toast } from "sonner";

import { StatusBadge } from "@/components/admin/StatusBadge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { dashboardApi, documentsApi, getErrorMessage } from "@/services/api";
import type { DocumentItem, SystemStatus } from "@/types";

const ALLOWED = [".pdf", ".docx", ".txt", ".md"];

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

export function UploadPage() {
  const [status, setStatus] = useState<SystemStatus | null>(null);
  const [file, setFile] = useState<File | null>(null);
  const [title, setTitle] = useState("");
  const [progress, setProgress] = useState(0);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [recent, setRecent] = useState<DocumentItem[]>([]);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    dashboardApi
      .systemStatus()
      .then(setStatus)
      .catch(() => setStatus(null));
    void refreshRecent();
  }, []);

  const refreshRecent = async () => {
    try {
      const res = await documentsApi.list();
      setRecent(res.items.slice(0, 8));
    } catch {
      /* list is decorative here */
    }
  };

  const validate = useCallback(
    (candidate: File): string | null => {
      const lower = candidate.name.toLowerCase();
      if (!ALLOWED.some((ext) => lower.endsWith(ext))) {
        return "Only PDF, DOCX, TXT and Markdown files are allowed.";
      }
      const maxMb = status?.max_file_size_mb ?? 20;
      if (candidate.size > maxMb * 1024 * 1024) {
        return `File exceeds the ${maxMb} MB limit.`;
      }
      return null;
    },
    [status],
  );

  const pick = (candidate: File | null | undefined) => {
    if (!candidate) return;
    const error = validate(candidate);
    if (error) {
      toast.error(error);
      return;
    }
    setFile(candidate);
    if (!title) setTitle(candidate.name.replace(/\.[^.]+$/, ""));
  };

  const onDrop = (event: DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setDragOver(false);
    pick(event.dataTransfer.files?.[0]);
  };

  const upload = async () => {
    if (!file) return;
    setUploading(true);
    setProgress(0);
    try {
      const created = await documentsApi.upload(file, title, setProgress);
      if (created.processing_status === "processed") {
        toast.success(
          `“${created.title}” processed — ${created.chunk_count} chunks indexed.`,
        );
      } else if (created.processing_status === "failed") {
        toast.error(created.processing_error ?? "Processing failed");
      } else {
        toast.info(`Uploaded — status: ${created.processing_status}`);
      }
      setFile(null);
      setTitle("");
      if (inputRef.current) inputRef.current.value = "";
      await refreshRecent();
    } catch (err) {
      toast.error(getErrorMessage(err));
    } finally {
      setUploading(false);
      setProgress(0);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-charcoal-900">Upload Documents</h1>
        <p className="text-sm text-charcoal-700/70">
          PDF, DOCX, TXT and Markdown · max {status?.max_file_size_mb ?? 20} MB ·
          extracted, chunked and embedded automatically.
        </p>
      </div>

      <div className="grid gap-6 lg:grid-cols-2">
        {/* Upload card */}
        <Card>
          <CardHeader>
            <CardTitle>New document</CardTitle>
            <CardDescription>
              The file is stored in Supabase Storage, then processed into vector
              embeddings for semantic search.
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setDragOver(true);
              }}
              onDragLeave={() => setDragOver(false)}
              onDrop={onDrop}
              onClick={() => inputRef.current?.click()}
              role="button"
              tabIndex={0}
              onKeyDown={(e) => e.key === "Enter" && inputRef.current?.click()}
              className={`flex cursor-pointer flex-col items-center justify-center gap-2 rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-colors ${
                dragOver
                  ? "border-forest-600 bg-forest-700/5"
                  : "border-mist-300 bg-mist-50 hover:border-forest-600/60"
              }`}
            >
              <span className="flex h-12 w-12 items-center justify-center rounded-full bg-forest-700/10 text-forest-700">
                <UploadCloud className="h-6 w-6" />
              </span>
              {file ? (
                <>
                  <p className="flex items-center gap-2 text-sm font-medium text-charcoal-900">
                    <FileText className="h-4 w-4 text-forest-700" />
                    {file.name}
                  </p>
                  <p className="text-xs text-charcoal-700/70">{formatBytes(file.size)}</p>
                </>
              ) : (
                <>
                  <p className="text-sm font-medium text-charcoal-900">
                    Drag & drop a file here, or click to browse
                  </p>
                  <p className="text-xs text-charcoal-700/60">
                    {ALLOWED.join(" · ")}
                  </p>
                </>
              )}
              <input
                ref={inputRef}
                type="file"
                className="hidden"
                accept={ALLOWED.join(",")}
                onChange={(e) => pick(e.target.files?.[0])}
              />
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="title">Document title</Label>
              <Input
                id="title"
                placeholder="e.g. Undergraduate Admission Circular 2026"
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                disabled={uploading}
              />
            </div>

            {uploading && (
              <div>
                <div className="h-2 w-full overflow-hidden rounded-full bg-mist-200">
                  <div
                    className="h-full rounded-full bg-forest-700 transition-all"
                    style={{ width: `${Math.max(progress, 8)}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-charcoal-700/70">
                  {progress < 100
                    ? `Uploading… ${progress}%`
                    : "Processing: extracting → chunking → embedding…"}
                </p>
              </div>
            )}

            <Button className="w-full" onClick={() => void upload()} loading={uploading} disabled={!file}>
              <FileUp className="h-4 w-4" />
              Upload & process
            </Button>
          </CardContent>
        </Card>

        {/* Recent uploads */}
        <Card>
          <CardHeader className="flex-row items-center justify-between space-y-0">
            <div>
              <CardTitle>Recent uploads</CardTitle>
              <CardDescription>Processing results appear here</CardDescription>
            </div>
            <Button variant="ghost" size="sm" onClick={() => void refreshRecent()}>
              <RefreshCw className="h-4 w-4" />
            </Button>
          </CardHeader>
          <CardContent>
            {recent.length === 0 ? (
              <p className="py-8 text-center text-sm text-charcoal-700/60">
                Nothing uploaded yet.
              </p>
            ) : (
              <ul className="divide-y divide-mist-200">
                {recent.map((doc) => (
                  <li key={doc.id} className="flex items-center justify-between gap-3 py-3">
                    <div className="min-w-0">
                      <p className="truncate text-sm font-medium text-charcoal-900">{doc.title}</p>
                      <p className="truncate text-xs text-charcoal-700/60">
                        {doc.original_filename} · {formatBytes(doc.file_size)}
                        {doc.chunk_count > 0 && ` · ${doc.chunk_count} chunks`}
                      </p>
                      {doc.processing_status === "failed" && doc.processing_error && (
                        <p className="truncate text-xs text-red-600" title={doc.processing_error}>
                          {doc.processing_error}
                        </p>
                      )}
                    </div>
                    <StatusBadge
                      status={doc.processing_status}
                      title={doc.processing_error ?? undefined}
                    />
                  </li>
                ))}
              </ul>
            )}
            <Link
              to="/admin/documents"
              className="mt-4 inline-block text-sm font-medium text-forest-700 hover:underline"
            >
              Manage knowledge base →
            </Link>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
