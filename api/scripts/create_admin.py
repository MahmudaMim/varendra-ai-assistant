"""Create or update the initial admin account (no public registration).

Usage:
    python api/scripts/create_admin.py --email admin@vu.edu.bd --password "STRONG_PASSWORD"
    python api/scripts/create_admin.py --email admin@vu.edu.bd --password "..." --role super_admin
"""

from __future__ import annotations

import argparse
import sys
from pathlib import Path

# Make backend modules importable when run from the repo root.
sys.path.insert(0, str(Path(__file__).resolve().parents[1]))

from sqlalchemy import select  # noqa: E402

from config import settings  # noqa: E402
from database import SessionLocal, init_db  # noqa: E402
from models import Admin, AdminRole  # noqa: E402
from security import hash_password  # noqa: E402


def main() -> int:
    parser = argparse.ArgumentParser(description="Create or update an admin account")
    parser.add_argument("--email", required=True, help="Login email address")
    parser.add_argument("--password", required=True, help="Plain password (min 10 chars)")
    parser.add_argument("--name", default="", help="Full name")
    parser.add_argument(
        "--role",
        default="super_admin",
        choices=["admin", "super_admin"],
        help="super_admin may delete documents; admin may upload/manage",
    )
    args = parser.parse_args()

    if len(args.password) < 10:
        print("ERROR: password must be at least 10 characters long", file=sys.stderr)
        return 1

    init_db()
    db = SessionLocal()
    try:
        email = args.email.lower().strip()
        existing = db.execute(select(Admin).where(Admin.email == email)).scalar_one_or_none()

        if existing:
            existing.password_hash = hash_password(args.password)
            existing.is_active = True
            existing.role = AdminRole(args.role)
            if args.name:
                existing.full_name = args.name
            db.commit()
            print(f"Updated existing admin: {email} (role={args.role})")
        else:
            admin = Admin(
                email=email,
                password_hash=hash_password(args.password),
                full_name=args.name,
                role=AdminRole(args.role),
                is_active=True,
            )
            db.add(admin)
            db.commit()
            print(f"Created admin: {email} (role={args.role})")

        print(f"Environment: {settings.environment}")
        return 0
    finally:
        db.close()


if __name__ == "__main__":
    raise SystemExit(main())
