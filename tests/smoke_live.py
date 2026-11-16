"""Live API smoke test — run against a locally running backend (port 8000).

Usage: python tests/smoke_live.py [base_url]

Covers: health, admin provisioning, login, me, logout, dashboard stats,
document upload (validation + processing state machine), preview, chat.
Parts that require cloud keys (embedding/Qdrant/Gemini) report SKIPPED/FAILED
gracefully so the suite is still meaningful without credentials.
"""

from __future__ import annotations

import io
import sys
import uuid
from pathlib import Path

import httpx

BASE = sys.argv[1] if len(sys.argv) > 1 else "http://127.0.0.1:8000"
EMAIL = f"smoke-{uuid.uuid4().hex[:8]}@vu.edu.bd"
PASSWORD = "SmokeTest!2026"

passed: list[str] = []
failed: list[str] = []


def check(name: str, ok: bool, detail: str = "") -> None:
    (passed if ok else failed).append(name)
    print(f"  {'PASS' if ok else 'FAIL'}  {name}{f' — {detail}' if detail else ''}")


def make_pdf(text: str) -> bytes:
    import fitz

    doc = fitz.open()
    page = doc.new_page()
    page.insert_text((72, 72), text, fontsize=11)
    data = doc.tobytes()
    doc.close()
    return data


def main() -> int:
    client = httpx.Client(base_url=BASE, timeout=90)

    print("\n[1] Health")
    r = client.get("/api/health")
    check("GET /api/health -> 200", r.status_code == 200 and r.json()["status"] == "ok", r.text[:80])

    print("\n[2] Admin provisioning")
    proc = __import__("subprocess").run(
        [
            sys.executable,
            str(Path(__file__).resolve().parents[1] / "api" / "scripts" / "create_admin.py"),
            "--email",
            EMAIL,
            "--password",
            PASSWORD,
            "--name",
            "Smoke Admin",
        ],
        capture_output=True,
        text=True,
    )
    check("create_admin.py exits 0", proc.returncode == 0, (proc.stdout + proc.stderr).strip()[:200])

    print("\n[3] Auth")
    r = client.post("/api/auth/login", json={"email": EMAIL, "password": "wrong-password"})
    check("wrong password -> 401", r.status_code == 401, str(r.status_code))

    r = client.post("/api/auth/login", json={"email": EMAIL, "password": PASSWORD})
    check("login -> 200 + token", r.status_code == 200 and "access_token" in r.json(), r.text[:120])
    check("http-only cookie set", "vu_admin_token" in client.cookies)
    token = r.json().get("access_token", "")

    r = client.get("/api/auth/me")
    check("me via cookie -> 200", r.status_code == 200 and r.json()["email"] == EMAIL, r.text[:120])

    anon = httpx.Client(base_url=BASE, timeout=30)
    r = anon.get("/api/auth/me")
    check("me without auth -> 401", r.status_code == 401, str(r.status_code))
    r = anon.get("/api/admin/dashboard/stats")
    check("stats without auth -> 401", r.status_code == 401, str(r.status_code))

    bearer = httpx.Client(base_url=BASE, timeout=30, headers={"Authorization": f"Bearer {token}"})
    if token:
        r = bearer.get("/api/auth/me")
        check("me via bearer token -> 200", r.status_code == 200, str(r.status_code))
    else:
        check("me via bearer token -> 200", False, "no token from login")

    print("\n[4] Dashboard stats")
    r = client.get("/api/admin/dashboard/stats")
    ok = r.status_code == 200 and set(r.json()) >= {
        "total_documents",
        "processed_documents",
        "processing_documents",
        "failed_documents",
        "total_chunks",
        "total_visitor_questions",
    }
    check("stats shape", ok, r.text[:160])

    print("\n[5] Document upload validation")
    r = client.post(
        "/api/admin/documents/upload",
        files={"file": ("evil.exe", b"MZ binary", "application/octet-stream")},
        data={"title": ""},
    )
    check("exe rejected -> 415", r.status_code == 415, str(r.status_code))

    r = client.post(
        "/api/admin/documents/upload",
        files={"file": ("empty.pdf", b"", "application/pdf")},
        data={"title": ""},
    )
    check("empty file rejected", r.status_code in (400, 415, 422), str(r.status_code))

    print("\n[6] Document upload + processing state machine")
    pdf = make_pdf(
        "Varendra University Admission Requirements\n\n"
        "Undergraduate applicants must have a minimum GPA of 2.5 in SSC and HSC. "
        "The application window opens on 1 May and closes on 30 June each year. "
        "Tuition fees vary by department and are published on the university website."
    )
    r = client.post(
        "/api/admin/documents/upload",
        files={"file": ("admission.pdf", pdf, "application/pdf")},
        data={"title": "Admission Requirements 2026"},
    )
    if r.status_code == 201:
        doc = r.json()
        check("upload -> 201", True)
        check(
            "status is processed or failed (no cloud keys => failed)",
            doc["processing_status"] in ("processed", "failed"),
            f"{doc['processing_status']}: {doc.get('processing_error')}",
        )
        doc_id = doc["id"]
        if doc["processing_status"] == "failed":
            check(
                "failure reason recorded",
                bool(doc.get("processing_error")),
                (doc.get("processing_error") or "")[:120],
            )
    else:
        check("upload -> 201", False, f"{r.status_code}: {r.text[:200]}")
        doc_id = None

    r = client.get("/api/admin/documents")
    check("list documents -> 200", r.status_code == 200 and r.json()["total"] >= 1, r.text[:120])

    if doc_id:
        r = client.get(f"/api/admin/documents/{doc_id}/preview")
        check("preview -> 200 with extracted text", r.status_code == 200 and len(r.json()["extracted_text"]) > 50, r.text[:120])

        r = client.post(f"/api/admin/documents/{doc_id}/reprocess")
        check("reprocess -> 200", r.status_code == 200, str(r.status_code))

        r = client.delete(f"/api/admin/documents/{doc_id}")
        check("delete as super_admin -> 204", r.status_code == 204, str(r.status_code))
        r = client.get(f"/api/admin/documents/{doc_id}")
        check("document gone -> 404", r.status_code == 404, str(r.status_code))

    print("\n[7] Chat (RAG)")
    r = client.post("/api/chat", json={"message": ""})
    check("empty message -> 422", r.status_code == 422, str(r.status_code))

    r = client.post("/api/chat", json={"message": "What are the admission requirements?"})
    if r.status_code == 200:
        body = r.json()
        check("chat 200 with answer", bool(body["answer"]), body["answer"][:80])
        check("chat reports language", body.get("language") in ("en", "bn"), body.get("language", ""))
    else:
        # Without embedding/Qdrant/Gemini keys a controlled 503/502 is correct.
        check(
            "chat fails gracefully without cloud keys (502/503)",
            r.status_code in (502, 503),
            f"{r.status_code}: {r.text[:160]}",
        )

    print("\n[8] Logout")
    r = client.post("/api/auth/logout")
    check("logout -> 204", r.status_code == 204, str(r.status_code))
    r = client.get("/api/auth/me")
    check("me after logout -> 401", r.status_code == 401, str(r.status_code))

    print(f"\n===== RESULT: {len(passed)} passed, {len(failed)} failed =====")
    if failed:
        print("Failed checks:")
        for name in failed:
            print(f"  - {name}")
    return 1 if failed else 0


if __name__ == "__main__":
    raise SystemExit(main())
