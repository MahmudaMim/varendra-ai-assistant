/** Shared API types — mirror of the Pydantic schemas in api/schemas.py. */

export type ProcessingStatus = "uploaded" | "processing" | "processed" | "failed";
export type JobStatus = "pending" | "running" | "completed" | "failed";
export type Role = "user" | "assistant";
export type AdminRole = "admin" | "super_admin";

export interface HealthResponse {
  status: string;
  app: string;
  version: string;
  environment: string;
  time: string;
}

// ---------- Auth ----------
export interface AdminUser {
  id: number;
  email: string;
  full_name: string;
  role: AdminRole;
  is_active: boolean;
  created_at: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface LoginResponse {
  access_token: string;
  token_type: "bearer";
  expires_in: number;
  user: AdminUser;
}

// ---------- Dashboard ----------
export interface DashboardStats {
  total_documents: number;
  processed_documents: number;
  processing_documents: number;
  failed_documents: number;
  total_chunks: number;
  total_visitor_questions: number;
}

// ---------- Documents ----------
export interface DocumentItem {
  id: number;
  title: string;
  original_filename: string;
  file_type: string;
  file_size: number;
  processing_status: ProcessingStatus;
  chunk_count: number;
  extracted_page_count: number;
  processing_error: string | null;
  created_at: string;
  updated_at: string;
}

export interface DocumentPreview {
  id: number;
  title: string;
  original_filename: string;
  file_type: string;
  extracted_text: string;
  page_count: number;
  chunk_count: number;
  processing_status: ProcessingStatus;
  truncated: boolean;
}

export interface DocumentListResponse {
  items: DocumentItem[];
  total: number;
}

// ---------- Chat ----------
export interface Citation {
  document_id: number;
  document_title: string;
  filename: string;
  page_number: number | null;
  section_heading: string | null;
  excerpt: string;
  score: number;
}

export interface ChatRequest {
  message: string;
  session_id?: string;
  history?: Array<{ role: Role; content: string }>;
}

export interface ChatResponse {
  answer: string;
  session_id: string;
  citations: Citation[];
  language: "en" | "bn";
  used_context: boolean;
}

export interface ChatMessageItem {
  role: Role;
  content: string;
  citations?: Citation[];
  created_at?: string;
}

// ---------- Activity logs ----------
export interface ActivityLogItem {
  id: number;
  session_id: string;
  role: string;
  content: string;
  created_at: string;
}

export interface ActivityLogResponse {
  items: ActivityLogItem[];
  total: number;
}

// ---------- System status (Settings page) ----------
export interface SystemStatus {
  environment: string;
  database: string;
  storage_backend: string;
  vector_backend: string;
  embedding_model: string;
  embedding_configured: boolean;
  llm_model: string;
  llm_configured: boolean;
  top_k: number;
  similarity_threshold: number;
  max_file_size_mb: number;
  auto_create_tables: boolean;
  chat_analytics: boolean;
}
