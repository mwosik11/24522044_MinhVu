## #01 — Dev proxy targeted a port owned by macOS AirPlay
- **Date:** 2026-12-13
- **(1) Prompt issued:** <your original request for the Exercise 0 setup>
- **(2) Faulty AI output:** `proxy: { '/api': 'http://localhost:5000' }` in vite.config.ts
- **(3) Architectural root cause:** Since macOS Monterey the AirPlay Receiver
  (ControlCenter) listens on *:5000 and answers every request with HTTP 403.
  The AI assumed the conventional Express port was free on every OS.
  Evidence: `lsof -nP -iTCP:5000 -sTCP:LISTEN` → ControlCenter, PID 1139.
- **(4) Verified manual fix:** proxy moved to port 5001, commit `<hash>`;
  feed now reports HTTP 500 (backend not yet running) instead of 403.