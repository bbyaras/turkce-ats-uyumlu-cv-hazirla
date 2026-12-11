---
paths:
  - "src/**"
---
- No analysis rules in the UI; they come from `tools/` via Pyodide. The CV is never sent to a server; the site has no AI.
- After a change: `python tests/run.py` (includes `tsc --noEmit`).
