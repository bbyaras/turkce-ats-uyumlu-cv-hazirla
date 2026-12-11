---
paths:
  - "tools/**"
---
- Analysis rules live only here; the site runs these files via Pyodide (`src/engine/pythonBridge.ts`). A change here changes the site.
- After a change: `python tests/run.py`.
