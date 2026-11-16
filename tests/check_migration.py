"""Verify the Alembic initial migration creates all expected tables."""
import sqlite3
import subprocess
import sys
from pathlib import Path

root = Path(__file__).resolve().parents[1]
db = root / "_migration_check.db"
if db.exists():
    db.unlink()

env_url = f"sqlite:///{db.as_posix()}"
result = subprocess.run(
    [sys.executable, "-m", "alembic", "upgrade", "head"],
    cwd=root,
    env={**__import__("os").environ, "DATABASE_URL": env_url},
    capture_output=True,
    text=True,
)
print(result.stdout, result.stderr)
assert result.returncode == 0, "alembic upgrade failed"

con = sqlite3.connect(db)
tables = sorted(r[0] for r in con.execute("select name from sqlite_master where type='table'"))
print("tables:", tables)

expected = {"admins", "documents", "processing_jobs", "chat_sessions", "chat_messages", "alembic_version"}
missing = expected - set(tables)
assert not missing, f"missing tables: {missing}"
print("MIGRATION CHECK OK")

con.close()
try:
    db.unlink()
except PermissionError:  # Windows file lock; harmless leftover
    pass
