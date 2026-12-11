"""Single test entry point: Python unit tests in tools/ + TypeScript type check."""
import subprocess, sys, shutil
from pathlib import Path

root = Path(__file__).resolve().parent.parent
steps = [[sys.executable, "-m", "unittest", "discover", "-s", "tools"]]
npx = shutil.which("npx")
if npx:
    steps.append([npx, "tsc", "--noEmit"])
else:
    print("SKIP: npx not found, tsc type check not run")
for cmd in steps:
    print(">>", " ".join(cmd[1:] if cmd[0] == sys.executable else cmd), flush=True)
    if subprocess.run(cmd, cwd=root).returncode != 0:
        print("TESTS FAILED")
        sys.exit(1)
print("TESTS OK")
