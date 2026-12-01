"""Convenience entrypoint to run backend database seeding from workspace root."""

import subprocess
import sys
from pathlib import Path

backend_dir = Path(__file__).resolve().parents[1] / "backend"
venv_python = backend_dir / ".venv" / "Scripts" / "python.exe"
python_exe = str(venv_python if venv_python.exists() else sys.executable)

cmd = [python_exe, "-m", "scripts.seed", *sys.argv[1:]]
raise SystemExit(subprocess.call(cmd, cwd=str(backend_dir)))
