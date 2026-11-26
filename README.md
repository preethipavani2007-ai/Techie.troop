# TECHIETROOP
### Your campus. Your ideas. Your connections.

TECHIETROOP is a full-stack student networking and collaboration platform built for B.Tech students at **Chanakya University**. Students can create authentic profiles, discover classmates, send and manage connection requests, visualize their campus network, share technical posts and projects, find collaborators, and receive activity notifications—backed by genuine Python Data Structures and Algorithms (DSA) and persistent SQLite storage.

---

## 1. Architecture Overview

```text
TECHIETROOP/
├── src/                               # React + TypeScript + Tailwind CSS (Sky Blue & White UI)
│   ├── api/client.ts                  # Typed REST client (credentials + bearer session header)
│   ├── components/
│   │   ├── BrandLogo.tsx
│   │   ├── ConfirmDialog.tsx
│   │   ├── ConnectionUniverse.tsx     # Interactive SVG graph of 1st/2nd/3rd-degree campus connections
│   │   ├── PostCard.tsx               # Posts, likes, nested comments & replies
│   │   ├── StreakCard.tsx             # Daily learning streak, challenge/log, IST reminder & Web Push
│   │   └── TopNav.tsx                 # Exact 6-section navigation: Home, My Network, Explore Students,
│   │                                  # Projects & Ideas, Notifications, My Profile
│   ├── pages/
│   │   ├── LandingPage.tsx            # Public overview & Chanakya University welcome
│   │   ├── AuthModal.tsx              # Login & Registration forms
│   │   ├── ProfileSetupPage.tsx       # First-time onboarding (bio, skills, interests, privacy, project)
│   │   ├── HomePage.tsx               # MaxHeap-ranked campus feed, StreakCard, composer & suggestions
│   │   ├── MyNetworkPage.tsx          # Accepted connections, requests, Undo Stack & Connection Universe
│   │   ├── ExploreStudentsPage.tsx    # Prefix Trie search, collaborator matchmaker & People You May Know
│   │   ├── ProjectsIdeasPage.tsx      # Projects Showcase, Find Teammates & Technical Ideas/Circles
│   │   ├── NotificationsPage.tsx      # Queue-backed notifications & Activity Timeline
│   │   ├── CareerAIPage.tsx           # Career AI: ATS Resume Maker, Job Analysis, Skill Gaps & Roadmap
│   │   └── ProfilePage.tsx            # Student profile, shortest path, mutuals, email privacy & edit form
│   └── App.tsx
│
├── backend/                           # Python + Flask REST API + Standalone DSA Engine
│   ├── app.py                         # Flask entrypoint (port 5001) + JSON error handlers
│   ├── web.py / flask_compat.py       # Flask loader with stdlib HTTP compatibility fallback
│   ├── engine.py                      # Thread-safe DSA Engine hydrated from SQLite at startup
│   ├── authentication/auth.py         # PBKDF2-HMAC-SHA256 password hashing & SQLite session tokens
│   ├── database/
│   │   ├── db.py                      # SQLite schema, foreign keys, WAL mode, indexes, TECHIETROOP_DB_PATH
│   │   └── init_db.py                 # Safe non-destructive database initializer & integrity checker
│   ├── core/                          # Standalone Python DSA Implementations
│   │   ├── graph.py                   # StudentNetworkGraph (Adjacency Lists + Directed Pending Edges)
│   │   ├── bfs.py                     # BFS shortest paths, 1st/2nd/3rd degrees & network insights
│   │   ├── connections.py             # Connection lifecycle + LIFO Undo Stack
│   │   ├── recommendations.py         # Jaccard similarity + Inverted-Index HashMap Matchmaker
│   │   ├── trie.py                    # Prefix Trie for live name/username search
│   │   ├── heap.py                    # Binary MaxHeap for feed ordering & trending Idea Radar
│   │   ├── queue.py                   # Linked-node FIFO Queue for BFS, notifications & timeline
│   │   ├── stack.py                   # LIFO Stack for Undo actions & Navigation history
│   │   └── hash_table.py              # Separate-chaining HashMap for O(1) user & skill lookups
│   ├── modules/                       # Domain services (profiles, search, posts, streaks, career_ai, pdf_writer, doc_parser, gemini_client)
│   └── routes/                        # Flask Blueprints (auth, network, social, streak, career)
│
├── public/sw.js                       # Service Worker for Daily Learning Streak Web Push notifications
├── tests/
│   └── verify_app.py                  # Automated DSA + end-to-end persistence & API verification suite
├── server.ts                          # Express gateway (port 3000) spawning Flask & serving React/Vite
├── requirements.txt
├── package.json
└── .env.example
```

---

## 2. Running Locally in VS Code (Windows, macOS & Linux)

### Prerequisites
- **Node.js** `20.19+` or `22.12+` (required by Vite 8 for `npm run dev` / `npm run build`; **Node.js `22.18+`** is required to run `npm start` directly with `node server.ts`, tested with **Node v22.23.2**) and `npm`
- **Python** `3.10+` (tested with **Python 3.11.2**) and `pip`

### Step-by-Step Setup
1. Open the extracted `TECHIETROOP` folder in **VS Code**.
2. Create your local `.env` file from `.env.example`:
   - **Windows PowerShell:** `Copy-Item .env.example .env`
   - **Windows CMD:** `copy .env.example .env`
   - **macOS / Linux:** `cp .env.example .env`
3. Install frontend & gateway dependencies:
   ```bash
   npm install
   ```
4. Create a Python virtual environment and install backend dependencies:
   - **Windows PowerShell:**
     ```powershell
     python -m venv .venv
     .venv\Scripts\Activate.ps1
     pip install -r requirements.txt
     ```
   - **macOS / Linux:**
     ```bash
     python3 -m venv .venv
     source .venv/bin/activate
     pip install -r requirements.txt
     ```
   *(Optional: If Python is installed at a custom location, set `PYTHON_EXECUTABLE` in `.env`. By default, `server.ts` automatically checks `.venv` / `venv`, then uses `python` / `py -3` on Windows and `python3` / `python` on macOS/Linux.)*
5. Initialize the SQLite database safely (creates tables and indexes without deleting existing students):
   ```bash
   python -m backend.database.init_db
   ```
   *(On macOS/Linux without an activated virtualenv, use `python3 -m backend.database.init_db`.)*
6. Start the full-stack application (starts both Express/Vite on port `3000` and the Python Flask backend on port `5001`):
   ```bash
   npm run dev
   ```
7. Open **http://localhost:3000** in your browser.

### Production Build & Start
```bash
npm run build
```
- **Windows PowerShell:** `$env:NODE_ENV="production"; npm start`
- **Windows CMD:** `set NODE_ENV=production && npm start`
- **macOS / Linux:** `NODE_ENV=production npm start`

---

## 3. Environment Variables & Database Persistence

### Mandatory vs Optional Variables
TECHIETROOP has safe built-in defaults for all core runtime variables, so **no `.env` keys are mandatory just to run locally in VS Code**:

- **Core Runtime (Optional — Automatic Defaults)**:
  - `PORT` (default `3000`): Express/Vite gateway port.
  - `FLASK_PORT` (default `5001`): Internal Python REST backend port.
  - `TECHIETROOP_DB_PATH` (default `backend/database/techietroop.db`): Path to the persistent SQLite database file. Both `server.ts` and `backend/database/db.py` load `.env` automatically and create the parent directory if needed.
  - `PYTHON_EXECUTABLE`: Optional interpreter override when not using `.venv` or default system `python`/`python3`.
- **Optional Feature Keys**:
  - `GEMINI_API_KEY`: Enables Gemini AI in Career AI (Resume Maker, JD Parsing, Skill Gaps, Roadmaps). Without it, Career AI continues working honestly in deterministic verified mode.
  - `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `VAPID_SUBJECT`: Enable browser-level Web Push via `pywebpush`; otherwise daily 7:00 PM `Asia/Kolkata` streak reminders deliver reliably in-app.
  - `TECHIETROOP_DIRECTORY_SECRET`: Protects bulk directory import (`/api/auth/directory/import`).

### Persistence & Cloud Container Note
- **No Silent `/tmp` Fallback**: If `TECHIETROOP_DB_PATH` points to an unwritable directory or invalid file, startup raises a clear `RuntimeError` instead of discarding data in `/tmp`.
- **Integrity Guarantees**: `PRAGMA foreign_keys = ON`, `PRAGMA journal_mode = WAL`, `PRAGMA busy_timeout = 5000`, and transactional commits ensure student accounts, connections, posts, comments, likes, notifications, sessions, and Daily Python Challenge completions survive logouts, browser refreshes, and full server restarts.
- **Cloud Deployment / AI Studio Preview Note**: Hosted preview containers such as Google AI Studio / Cloud Run use an **ephemeral container filesystem** unless a persistent volume is attached. In local VS Code (`npm run dev`), `backend/database/techietroop.db` persists permanently on your machine's disk. For cloud hosting (Cloud Run / Render / Railway), attach a **persistent disk** and set `TECHIETROOP_DB_PATH` to a path inside that mounted disk (e.g., `/var/data/techietroop.db`).

---

## 4. Testing & Verification

### Automated Verification Suite (`tests/verify_app.py`)
Run the self-contained test suite from the project root (no running server required; all database tests run against an isolated temporary SQLite database and never modify real student data):
```bash
python -m unittest tests/verify_app.py -v
```
*(Use `python3` on macOS/Linux if `python` is not aliased.)*

`tests/verify_app.py` verifies:
- **Core Python DSA (`TestCoreDSA`)**: `StudentNetworkGraph`, BFS shortest paths & Connection Universe degrees, `ConnectionManager` guards & Undo `Stack`, `HashMap`, `StudentTrie`, `MaxHeap`, `Queue`, `Stack`, and collaborator/peer recommendations.
- **Authentication Security & DB Isolation (`TestAuthSecurityAndDatabase`)**: PBKDF2-HMAC-SHA256 salted password hashing and verification (including leading/trailing whitespace & case sensitivity), SQLite session creation/lookup/deletion, `TECHIETROOP_DB_PATH` isolation with foreign-key enforcement, and `email_visibility` privacy serialization.
- **End-to-End Backend API & Restart Persistence (`TestEndToEndBackendAndRestartPersistence`)**: spawns a real `backend.app` HTTP server against a temporary SQLite database and tests registration, case-insensitive username/email login, duplicate username/email rejection (`409`), login/logout/session validation, empty-DB diagnostic error reporting, profile updates and email privacy, sending/accepting/rejecting connection requests, mutual connections, Connection Universe, Prefix Trie student search, posts/likes/comments/nested replies, notifications and read state, followed by shutting down and restarting the Python backend subprocess to verify persistence.
- **Daily Python Challenge Game & Learning Streaks (`TestDailyLearningStreaks`)**: tests that new daily challenges start unsolved (never auto-solved), stay consistent across page reloads on the same `Asia/Kolkata` day, enforce `Basic -> Intermediate -> Advanced` progression, reject wrong MCQ/output/find-error/fill-code/coding/debugging submissions cleanly (0 points, 0 streak credit), isolate unsafe code imports in the AST/subprocess sandbox, award points & streak credit once upon backend-verified solution, block bypassing challenges via `/api/streaks/complete`, enforce `Asia/Kolkata` 7:00 PM reminders (1/day, dedup across restarts, skipped when solved), consecutive-day increments, 1-credit/day cap, and missed-day resets preserving longest streak.
- **Career AI, Resume Maker & Roadmap (`TestCareerAIAndResumeMaker`)**: tests DOCX/PDF/TXT validation & extraction, document confirmation workflow, strict anti-fabrication guardrails, deterministic fallback when `GEMINI_API_KEY` is missing, manual resume edits, real `%PDF-1.4` download, JD comparison & 4-category skill gap analysis, adding recommended projects to profile, and SQLite roadmap persistence across restarts.

### Frontend Typecheck & Production Build
```bash
npm run lint
npm run build
```

### Manual Browser Verification Checklist
1. Register two student accounts in the browser, log out, and log back in.
2. Stop `npm run dev` (`Ctrl+C`), restart it, and refresh the browser—registered accounts and sessions persist.
3. Update skills, projects, and Email Visibility (`connections` / `campus` / `private`) in **My Profile** and confirm persistence across reload.
4. Search in **Explore Students**, send/accept/reject connection requests, and verify **My Network -> Connection Universe**.
5. Publish a post, like it, add a comment/reply, check **Notifications**, mark as read, and verify persistence after restarting.

---

## 5. Academic Viva Guide — Data Structures & Algorithms in TECHIETROOP

All core DSA logic lives in `backend/core/` and runs in Python—never replaced by SQL shortcuts or external graph libraries:

| Data Structure / Algorithm | File | Where It Powers TECHIETROOP | Key Complexity |
| :--- | :--- | :--- | :--- |
| **Graph (Adjacency Lists)** | `backend/core/graph.py` | Undirected `HashMap<int, set[int]>` for accepted connections; directed adjacency sets (`outgoing_requests`, `incoming_requests`) for pending requests; O(min(deg(u), deg(v))) mutual connections. | `O(1)` edge check, `O(deg(v))` neighbor lookup |
| **Breadth-First Search (BFS)** | `backend/core/bfs.py` | Computes 1st, 2nd, and 3rd-degree campus connections, shortest introduction paths between students, and Connection Universe layers using our custom FIFO `Queue`. | `O(V + E)` traversal |
| **Custom HashMap (Separate Chaining)** | `backend/core/hash_table.py` | Indexes users by `id` and `username` (`engine.users_by_id`, `engine.users_by_username`) and powers the inverted skill/interest index in `CollabInvertedIndex`. | `O(1)` average lookup/insert |
| **Prefix Trie** | `backend/core/trie.py` | Indexes student names and usernames in lowercase character nodes for instant prefix autocomplete in **Explore Students**. | `O(L + K)` where `L` = prefix length, `K` = matched characters |
| **Binary Max-Heap** | `backend/core/heap.py` | Merges and orders **Home** feed posts newest-first and ranks **Trending Ideas** by engagement + recency priority score. | `O(log N)` push/pop, `O(k log N)` top-k |
| **FIFO Linked Queue** | `backend/core/queue.py` | Drives BFS frontier expansion, per-user notification streams, and chronological activity timelines. | `O(1)` enqueue & dequeue |
| **LIFO Stack** | `backend/core/stack.py` | Powers **Undo** for connection removals / withdrawn requests (`connections.py`), post deletion recovery (`posts.py`), and back-navigation history. | `O(1)` push & pop |
| **Jaccard Similarity + Inverted Index** | `backend/core/recommendations.py` | Ranks **People You May Know** and collaborator matches using mutual connections, shared skills/interests, and BFS graph proximity. | `O(S + C)` candidate scoring |
