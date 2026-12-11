# 🐛 Squash Bugs

### A Multi-Tenant Bug Tracker, Production Crash Monitor & AI Debugging Workspace

One workspace to capture production crashes, manage engineering issues, collaborate with teammates, and debug faster with AI.

<p align="center">
  <a href="https://squash-bugs.vercel.app/"><strong>Live Workspace ↗</strong></a>
  &nbsp; · &nbsp;
  <a href="https://squash-bugs.vercel.app/">1-Click Recruiter Demo ↗</a>
  &nbsp; · &nbsp;
  <a href="https://squash-bugs-api.onrender.com/api/health">API Health ↗</a>
</p>

---

## Contents

- [Overview](#-overview)
- [System Architecture](#-system-architecture)
- [Crash Deduplication & Regression Lifecycle](#-crash-deduplication--regression-lifecycle)
- [Data Model & Multi-Tenant Schema](#-data-model--multi-tenant-schema)
- [Core Engineering Highlights](#-core-engineering-highlights)
- [SDK Integration](#-sdk-integration)
- [API Reference](#-api-reference)
- [Security & Architectural Decisions](#-security--architectural-decisions)
- [Tech Stack](#-tech-stack)
- [Project Structure](#-project-structure)
- [Local Development](#-local-development)
- [Deployment & Keep-Alive Infrastructure](#-deployment--keep-alive-infrastructure)

---

## ✳ Overview

Engineering teams typically split a single production bug across three disconnected tools:

| Tool | Purpose |
|---|---|
| Error Monitoring (Sentry, Bugsnag) | Capture uncaught runtime exceptions. |
| Issue Tracking (Linear, Jira) | Assign ownership, filter priorities, and track resolution across projects. |
| External AI Chats | Analyze stack traces, identify duplicates, and diagnose root causes. |

**Squash Bugs unifies all three into a single, multi-tenant engineering workspace.**

### What makes it different?

- **Zero-friction evaluation:** Click `Try Live Demo` on the landing page to enter an idempotent, pre-seeded workspace (RetroStudio Demo) with 3 projects, 3 teammates, and manual and auto-captured production crashes. No registration required. Includes 1-click Reset Demo support.
- **Production-style architecture:** Implements strict organization-level tenant isolation, role-based access control (RBAC), write-only SDK ingestion keys, SHA-256 crash fingerprinting, automated regression re-opening, and non-blocking AI triage with multi-model fallback.

---

## ◈ System Architecture

Squash Bugs uses a split-CORS, dual-authentication Express backend. External production applications can stream runtime errors into a project's board without gaining read or write access to private workspace data.

```mermaid
flowchart LR
    subgraph External["Connected External Apps"]
        A["Browser / React App"]
        B["Node.js Service"]
    end

    subgraph API["Express API (Render)"]
        C["POST /api/ingest<br/>Open CORS · x-project-key"]
        D["Private Workspace API<br/>Strict CORS · Bearer JWT + RBAC"]
        E["SHA-256 Fingerprinter<br/>Grouping · Escalation · Regression"]
        F["Async AI Worker<br/>Gemini + OpenRouter Fallback"]
        H1["GET /api/health<br/>MongoDB Ping Keep-Alive"]
    end

    subgraph Storage["Persistence & Media"]
        G[("MongoDB Atlas")]
        H["Cloudinary CDN<br/>Auto Quality & Format"]
    end

    subgraph Web["React + Vite Client (Vercel)"]
        I["Multi-Project Kanban Workspace<br/>Route-Split + Mobile-First UI"]
    end

    subgraph Monitor["Uptime Scheduler"]
        M["Cron Ping (10 min)"]
    end

    A -->|"Uncaught Error / Rejection"| C
    B -->|"Backend Exception"| C
    C --> E
    E --> G
    E -.->|"Fire-and-forget"| F
    F -.->|"Syncs AI tags"| G
    I <-->|"JWT Auth"| D
    D <--> G
    D --> H
    D --> F
    M -->|"Keep warm"| H1
    H1 --> G
```

---

## ◈ Crash Deduplication & Regression Lifecycle

Rather than flooding a team's Kanban board with duplicate tickets when a broken production deployment affects hundreds of users, `POST /api/ingest` runs a deterministic fingerprinting and state-transition pipeline for every incoming event.

```mermaid
flowchart TD
    A["Incoming Crash Event<br/>POST /api/ingest + x-project-key"] --> B{"Valid Project API Key?"}

    B -- "No" --> B1["401 Unauthorized"]
    B -- "Yes" --> C["Normalize title + primary stack frame<br/>Compute SHA-256 fingerprint"]

    C --> D{"Matching fingerprint<br/>in Project?"}

    D -- "No · First Occurrence" --> E["Create Bug in To Do<br/>source: Auto-Captured · occurrences: 1"]
    E --> F["Respond 201 Immediately<br/>Run Background Gemini AI Tagging"]

    D -- "Yes · Repeat Crash" --> G["Increment occurrences (+1)<br/>Update lastSeenAt & pageUrl"]

    G --> H{"occurrences >= 5?"}

    H -- "Yes" --> H1["Auto-escalate priority<br/>to Critical"]
    H -- "No" --> I
    H1 --> I{"Existing status<br/>=== Squashed?"}

    I -- "Yes · Regression" --> J["Re-open to To Do<br/>isRegression: true<br/>Post Squash Monitor System Comment"]
    I -- "No" --> K["Keep Current Column<br/>Return grouped: true (200 OK)"]

    J --> L["Return grouped: true,<br/>reopened: true (200 OK)"]
```

**Key behavior:**

- First occurrence creates a new bug.
- Repeated occurrences update the existing bug instead of creating duplicates.
- Five or more occurrences trigger automatic Critical priority.
- A previously Squashed bug is automatically reopened when it crashes again.
- Regression events generate an automated activity-feed comment.

---

## ◈ Data Model & Multi-Tenant Schema

All operational data is partitioned by `organizationId`.

Embedded comments support both human teammates (`createdBy`) and automated system monitors (`authorName: "Squash Monitor"` with `createdBy: null`).

```mermaid
erDiagram
    ORGANIZATION ||--o{ USER : contains
    ORGANIZATION ||--o{ PROJECT : owns
    ORGANIZATION ||--o{ BUG : scopes
    PROJECT ||--o{ BUG : categorizes
    USER ||--o{ BUG : "creates / assigned to"

    ORGANIZATION {
        ObjectId _id PK
        string name
        string inviteCode UK
        ObjectId admin FK
        date createdAt
    }

    USER {
        ObjectId _id PK
        string name
        string email UK
        string password "bcrypt hash"
        ObjectId organizationId FK
        string role "Admin | Member"
    }

    PROJECT {
        ObjectId _id PK
        string name
        string key "e.g. WEB, MOB, PAY"
        string liveUrl
        string repoUrl
        string apiKey UK "sb_live_..."
        ObjectId organizationId FK
        ObjectId createdBy FK
    }

    BUG {
        ObjectId _id PK
        string title
        string description
        string status "To Do | In Progress | Squashed"
        string priority "Low | Medium | High | Critical"
        string source "Manual | Auto-Captured"
        string pageUrl
        string imageUrl "Cloudinary URL"
        string[] tags
        string fingerprint "SHA-256 indexed"
        number occurrences
        date lastSeenAt
        boolean isRegression
        object[] comments "text, createdBy?, authorName"
        ObjectId projectId FK
        ObjectId organizationId FK
        ObjectId createdBy FK
        ObjectId assignedTo FK
    }
```

---

## ⚙ Core Engineering Highlights

### 01. Live Crash Capture SDK & Regression Detection

Every project provisions a unique write-only Project API Key (`sb_live_...`) along with ready-to-paste Browser/React and Node.js snippets inside the **Connect App / SDK** modal.

**Write-Only Key Isolation**

External applications authenticate exclusively against `POST /api/ingest` using the `x-project-key` header.

A leaked key cannot read, modify, or delete bugs. Admins can rotate it instantly through:

`POST /api/projects/:id/regenerate-key`

**SHA-256 Crash Fingerprinting**

Incoming errors are normalized by trimming whitespace, lowercasing, and collapsing volatile hexadecimal/numeric tokens.

The fingerprint is generated using:

`projectId + message + first stack frame`

Repeated crashes update the existing card's `×N` hit counter and `lastSeenAt` timestamp instead of creating duplicate tickets.

**Automatic Priority Escalation**

When an auto-captured crash reaches 5 or more occurrences, its priority is automatically promoted to `Critical`.

**Automated Regression Re-Opener**

If a previously Squashed bug crashes again in production:

- The issue moves back to `To Do`.
- A `REGRESSION` badge is attached.
- An automated Squash Monitor system comment is added to the activity feed.
- Re-squashing the bug clears `isRegression` cleanly.

**Built-In Live Webhook Simulator**

The SDK modal includes two simulator actions:

| Simulator | Behavior |
|---|---|
| Simulate Repeat Crash | Sends a deterministic payload to verify grouping, 5× escalation, and regression re-opening. |
| Simulate Random Crash | Sends a randomly generated crash event. |

Both execute real `POST /api/ingest` requests using only `x-project-key`, without requiring a JWT.

### 02. Multi-Tenant Workspaces & RBAC

**Server-Side Tenant Isolation**

Every database query across bugs, projects, and members derives `organizationId` exclusively from the verified JWT user record:

`req.user.organizationId`

Client-supplied organization IDs are never trusted.

**Revoked Access Enforcement**

Removing a team member:

1. Immediately sets their `organizationId` to `null`.
2. Unassigns all of their workspace tickets.
3. Invalidates their active workspace access.

Both `authMiddleware` and login reject unassigned users with `403 Forbidden`, allowing the frontend to clear stale sessions immediately.

**Null-Safe System Ownership**

Auto-captured bugs use `createdBy: null`.

System regression alerts use `authorName: "Squash Monitor"`.

These cases are safely handled across deletion checks and activity timelines.

**Role Permission Matrix**

| Capability | Admin | Member |
|---|:---:|:---:|
| Create & join workspace via invite code | Create | Join |
| View workspace members & roles | Yes | Yes |
| Rotate workspace invite code | Yes | — |
| Remove teammates & unassign their bugs | Yes | — |
| Create projects & view SDK snippets | Yes | Yes |
| Rotate project `sb_live_` SDK keys | Yes | — |
| Delete projects (preserves bug history) | Yes | — |
| Assign or reassign bugs to any teammate | Yes | — |
| Self-assign unassigned bugs / unassign self | Yes | Yes |
| Edit own bugs, comment, use AI suite | Yes | Yes |
| Delete workspace bugs | Any | Own only |

### 03. Resilient AI Triage & Debugging Pipeline

**Zero-Wait Bug Creation**

`POST /api/bugs` writes directly to MongoDB and responds in approximately 200–300ms.

Optional Cloudinary screenshot uploads are optimized using:

- `quality: 'auto'`
- `fetch_format: 'auto'`

AI auto-tagging executes asynchronously through a fire-and-forget background task. The dashboard displays a subtle `AI tagging...` indicator and silently syncs generated tags onto the card.

**Multi-Model Fallback with Smart Cooldowns**

The AI service cascades across:

- `gemini-flash-latest`
- Versioned Gemini Flash/Lite models.
- Optional `GEMINI_MODELS` environment override.
- OpenRouter `openrouter/free` fallback.

An in-memory cooldown map tracks failing models:

| Error | Cooldown |
|---|---:|
| 429 / 503 congestion | 5 minutes |
| 404 model deprecation | 60 minutes |

Subsequent requests bypass unavailable models immediately.

A safety guard bypasses cooldowns if all configured models are temporarily marked unavailable, preventing the service from locking itself out.

**AI Toolset**

| AI Tool | Endpoint / Implementation | Behavior |
|---|---|---|
| Background Auto-Tagger | Async inside `POST /api/bugs` & `POST /api/ingest` | Analyzes title and stack trace, then attaches normalized category tags without blocking responses. |
| Duplicate Bug Hunter | `POST /api/bugs/check-duplicates` | Scans up to 30 open workspace bugs before submission, returning similarity level, reason, and a direct View Bug jump link. |
| TL;DR Summarizer | `POST /api/bugs/summarize` | Condenses lengthy stack traces or multi-paragraph reports into a crisp 1–2 sentence summary card. |
| In-App AI Fix | `POST /api/bugs/analyze` | Generates inline root-cause analysis and remediation steps, with 1-click Save Fix to Comments. |
| Smart Prompt Engine | Client-side structured builder | Compiles bug metadata and descriptions into an engineering prompt with 1-click auto-copy and launch into ChatGPT, Gemini, or Claude. |

### 04. Multi-Project Kanban, UX & Performance Engineering

**Project-Scoped Bento Metrics**

Switching between All Projects and individual project tabs dynamically recalculates:

- Total Bugs
- In Progress
- Critical Open
- Squash Rate %

**Search, Filter & Sort Toolbar**

- Full-text search across title, description, and Bug ID.
- Assigned to Me toggle.
- Tag and Priority filters.
- Sorting by Newest, Oldest, or Highest Priority.

Priority order:

`Critical > High > Medium > Low`

**Mobile-First Ergonomics**

| Desktop | Mobile (`< lg`) |
|---|---|
| Three-column HTML5 drag-and-drop Kanban board. | Single-column segmented status switcher. |
| Optimistic UI updates with automatic rollback on failure. | One-tap status advancement buttons. |
| Standard board navigation. | Horizontally scrollable filter pills. |
| Desktop bug-detail interface. | Tabbed bug sheets: Details, Ask AI, Prompt. |

**Custom Micro-Interactions**

- Styled `ToastContainer` notifications replace browser alerts.
- `ConfirmModal` dialogs support Escape and backdrop dismissal.
- Custom empty-column states.
- Zero-dependency HTML5 Canvas `SquashConfetti` celebration when a bug is squashed.

**Fast Production Delivery**

- Route-level code splitting using `React.lazy`.
- Eagerly loaded Welcome page.
- Lazy-loaded Dashboard, Login, and Signup.
- Screenshot rendering with `loading="lazy"` and `decoding="async"`.
- Inline SVG brand favicon.
- `client/vercel.json` SPA rewrite configuration.

---

## 🔌 SDK Integration

Connect any external frontend or backend application to a project in under a minute using its generated `sb_live_` key.

### Option A: Browser / React

Add this snippet to `main.jsx` or `index.js`.

```javascript
const reportCrash = (title, stack = '') => {
  fetch('https://squash-bugs-api.onrender.com/api/ingest', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-project-key': 'sb_live_YOUR_PROJECT_KEY'
    },
    body: JSON.stringify({
      title,
      stack,
      pageUrl: window.location.href,
      priority: 'High'
    })
  });
};

window.addEventListener('error', (event) => {
  reportCrash(event.message, event.error?.stack);
});

window.addEventListener('unhandledrejection', (event) => {
  reportCrash(
    event.reason?.message || String(event.reason),
    event.reason?.stack
  );
});
```

### Option B: Node.js / Express Backend

```javascript
const reportBackendCrash = async (err, route = '') => {
  try {
    await fetch('https://squash-bugs-api.onrender.com/api/ingest', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-project-key': 'sb_live_YOUR_PROJECT_KEY'
      },
      body: JSON.stringify({
        title: err.message || 'Unhandled Server Error',
        stack: err.stack || String(err),
        pageUrl: route,
        priority: 'Critical'
      })
    });
  } catch (_) {
    // Prevent telemetry failures from crashing the host service
  }
};

process.on('uncaughtException', (err) =>
  reportBackendCrash(err, 'uncaughtException')
);

process.on('unhandledRejection', (reason) =>
  reportBackendCrash(reason, 'unhandledRejection')
);
```

### Testing Without an External App

You can verify the entire crash lifecycle directly inside Squash Bugs.

1. Open any project tab.
2. Click **Connect App / SDK**.
3. Select **Simulate Repeat Crash**.
4. Click once to ingest a fresh Auto-Captured bug into `To Do`.
5. Click again to see SHA-256 grouping increment the badge to `×2` without creating a duplicate.
6. Continue until `×5` to watch priority automatically escalate to `Critical`.
7. Move the bug to `Squashed`.
8. Click **Simulate Repeat Crash** again.

The bug automatically reopens in `To Do` with a `REGRESSION` badge and a Squash Monitor system comment.

---

## 📡 API Reference

### Health & Authentication

| Method | Endpoint | Authentication | Description |
|---|---|---|---|
| `GET` | `/api/health` | Public (Open CORS) | Verifies server uptime and executes a MongoDB Atlas `admin().ping()` check. |
| `POST` | `/api/auth/signup` | Public | Creates a workspace (Admin) or joins an existing one via invite code (Member). |
| `POST` | `/api/auth/login` | Public | Authenticates credentials, verifies active workspace membership, and issues a JWT. |
| `POST` | `/api/auth/demo` | Public | Idempotently seeds and signs into the RetroStudio Demo workspace. |
| `POST` | `/api/auth/demo/reset` | Demo JWT | Resets demo projects, teammates, and sample bugs (restricted to demo account). |

### Projects & Organization

| Method | Endpoint | Authentication | Description |
|---|---|---|---|
| `GET` | `/api/projects` | Bearer JWT | Lists projects and SDK keys scoped to `req.user.organizationId`. |
| `POST` | `/api/projects` | Bearer JWT | Creates a project with a short key, optional URLs, and a unique `sb_live_` API key. |
| `POST` | `/api/projects/:id/regenerate-key` | Admin JWT | Rotates a project's write-only SDK key. |
| `DELETE` | `/api/projects/:id` | Admin JWT | Deletes a project while preserving existing bugs (`projectId: null`). |
| `GET` | `/api/org/members` | Bearer JWT | Lists workspace members sorted by role and name (never returns password hashes). |
| `POST` | `/api/org/regenerate-code` | Admin JWT | Generates a new 8-character uppercase workspace invite code. |
| `DELETE` | `/api/org/members/:memberId` | Admin JWT | Removes a member from the organization and unassigns their tickets. |

### Bug Management, Ingestion & AI

| Method | Endpoint | Authentication | Description |
|---|---|---|---|
| `POST` | `/api/ingest` | `x-project-key` (Open CORS) | Public crash capture webhook with SHA-256 grouping, auto-escalation, and regression re-opener. |
| `GET` | `/api/bugs` | Bearer JWT | Fetches workspace bugs populated with project, creator, assignee, and comments. |
| `POST` | `/api/bugs` | Bearer JWT | Creates a bug immediately (~200–300ms), uploads optional screenshot, and triggers asynchronous AI tagging. |
| `PUT` | `/api/bugs/:id` | Bearer JWT | Updates status, priority, project, fields, or assignee (enforces Admin vs Member assignment rules). |
| `DELETE` | `/api/bugs/:id` | Bearer JWT | Deletes a bug (restricted to Admins or original bug creator). |
| `POST` | `/api/bugs/:id/comments` | Bearer JWT | Adds a teammate comment or persists an AI diagnosis into the activity feed. |
| `POST` | `/api/bugs/analyze` | Bearer JWT | Generates inline AI root-cause analysis and suggested code fix. |
| `POST` | `/api/bugs/check-duplicates` | Bearer JWT | Compares a draft bug against open workspace bugs and returns semantic matches. |
| `POST` | `/api/bugs/summarize` | Bearer JWT | Generates a 1–2 sentence TL;DR summary of a bug report. |

---

## 🔐 Security & Architectural Decisions

| Decision | Implementation |
|---|---|
| Split CORS Boundary | `/api/ingest` and `/api/health` are mounted before strict CORS middleware, allowing external production applications and uptime monitors to work seamlessly. Private workspace routes (`/api/auth`, `/api/org`, `/api/projects`, `/api/bugs`) enforce an explicit origin allowlist (`CLIENT_URL` + localhost development). |
| Write-Only Telemetry Keys | Separating `x-project-key` from user JWTs follows the principle of least privilege. Browser bundles can safely embed a project key without exposing workspace read/write capabilities. |
| Server-Derived Tenant Scoping | `req.user.organizationId` is fetched from MongoDB inside `authMiddleware` on every request, preventing cross-tenant tampering and instantly revoking tokens for removed members. |
| Non-Blocking AI Execution | Decoupling AI auto-tagging from the HTTP response lifecycle eliminates 3–8 second form hangs and guarantees bug creation succeeds even if upstream AI providers are rate-limited. |
| Resilient Database & Free-Tier Stability | Mongoose connects with explicit server/socket timeouts and reconnect logging, paired with a scheduled `/api/health` database ping to prevent MongoDB Atlas 60-day inactivity pauses and Render cold starts. |

---

## 🧰 Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, React Router, Tailwind CSS, Lucide Icons |
| Backend | Node.js, Express.js, JSON Web Tokens (JWT), bcryptjs, Node crypto (SHA-256) |
| Database | MongoDB Atlas, Mongoose |
| Media CDN | Cloudinary (`quality: auto`, `fetch_format: auto`) |
| AI Layer | Google Gemini API with automatic OpenRouter (`openrouter/free`) fallback & cooldowns |
| Hosting & Ops | Vercel (Frontend), Render (Backend), Cron-Job.org (`/api/health` keep-alive) |

---

## 📁 Project Structure

```text
squash-bugs/
├── client/                              # React + Vite frontend
│   ├── src/
│   │   ├── components/
│   │   │   ├── ConfirmModal.jsx         # Styled confirmation dialog
│   │   │   ├── ConnectProjectModal.jsx  # API key, Browser/Node SDK snippets & live crash simulator
│   │   │   ├── DemoVideoModal.jsx       # Embeddable YouTube/Loom walkthrough modal
│   │   │   ├── ProjectModal.jsx         # Project creation dialog
│   │   │   ├── SquashConfetti.jsx       # Zero-dependency Canvas confetti burst
│   │   │   ├── TeamModal.jsx            # Member directory, invite code rotation & removal
│   │   │   └── ToastContainer.jsx       # Floating notification stack
│   │   ├── config/
│   │   │   └── api.js                   # Environment-aware API_BASE_URL, auth headers & video embed helper
│   │   ├── pages/
│   │   │   ├── Welcome.jsx              # Landing screen with 1-click Live Demo & Video modal
│   │   │   ├── Login.jsx                # Authentication + 1-click demo entry
│   │   │   ├── Signup.jsx                # Create Workspace (Admin) / Join via Invite Code (Member)
│   │   │   └── Dashboard.jsx            # Multi-project Kanban, Bento stats, filters & AI modal
│   │   ├── App.jsx                      # Route-level React.lazy code splitting
│   │   └── index.css                    # Warm alabaster & charcoal ink tokens + utilities
│   ├── index.html                       # Inter font, Open Graph meta tags & inline SVG favicon
│   └── vercel.json                      # SPA fallback rewrite rules
│
└── server/                              # Express + MongoDB backend
    ├── config/
    │   ├── cloudinary.js                # Cloudinary client setup
    │   └── db.js                        # Resilient MongoDB Atlas connection & lifecycle hooks
    ├── controllers/
    │   ├── authController.js            # Signup, login, 1-click demo & demo reset
    │   ├── bugController.js             # CRUD, role-based assignment, comments & AI routes
    │   ├── orgController.js             # Member directory, invite code rotation & revocation
    │   └── projectController.js         # Project CRUD, key rotation & /api/ingest fingerprinting
    ├── middleware/
    │   └── authMiddleware.js            # JWT verification & active workspace guard
    ├── models/
    │   ├── Bug.js                       # Bugs, comments, fingerprinting & regression fields
    │   ├── Organization.js              # Tenant workspaces & invite codes
    │   ├── Project.js                   # Projects & write-only sb_live_ API keys
    │   └── User.js                      # Users, bcrypt passwords & RBAC roles
    ├── routes/
    │   ├── authRoutes.js
    │   ├── bugRoutes.js
    │   ├── orgRoutes.js
    │   └── projectRoutes.js
    ├── utils/
    │   ├── aiService.js                 # Gemini + OpenRouter fallback engine with cooldowns
    │   └── demoSeeder.js                # Idempotent multi-project recruiter demo seeder
    └── index.js                         # Split-CORS Express entrypoint & /api/health endpoint
```

---

## 💻 Local Development

### Prerequisites

- Node.js v18+
- MongoDB Atlas cluster (ensure your IP or `0.0.0.0/0` is allowed under Network Access).
- Cloudinary account (for bug screenshot uploads).
- Google Gemini API Key (plus an optional OpenRouter API Key for automatic fallback).

### 01. Clone the Repository

```bash
git clone https://github.com/kcdoescode/squash-bugs.git

cd squash-bugs
```

### 02. Configure & Start the Backend

```bash
cd server

npm install
```

Create `server/.env`:

```env
MONGO_URI=your_mongodb_atlas_connection_uri
JWT_SECRET=your_jwt_signing_secret

GEMINI_API_KEY=your_google_ai_studio_key
OPENROUTER_API_KEY=your_optional_openrouter_fallback_key

CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

CLIENT_URL=http://localhost:5173
```

**Optional overrides**

- Set `GEMINI_MODELS` (comma-separated) in `server/.env` to customize the Gemini fallback chain.
- Set `VITE_DEMO_VIDEO_URL` in Vercel to embed a YouTube/Loom walkthrough inside the Watch Demo Video modal.

Start the Express server:

```bash
node index.js
```

### 03. Start the Frontend

Open a second terminal:

```bash
cd client

npm install

npm run dev
```

Open:

```text
http://localhost:5173
```

The client automatically defaults to `http://localhost:5000` locally, so no `client/.env` file is required for local development.

---

## ☁ Deployment & Keep-Alive Infrastructure

| Component | Platform | Configuration |
|---|---|---|
| Frontend | Vercel | Root Directory: `client` · Env: `VITE_API_URL=https://squash-bugs-api.onrender.com` · SPA rewrites via `vercel.json` |
| Backend | Render | Root Directory: `server` · Build: `npm install` · Start: `node index.js` · Env: `CLIENT_URL=https://squash-bugs.vercel.app` |
| Database | MongoDB Atlas | Free-tier cluster with resilient Mongoose timeouts |
| Media CDN | Cloudinary | Dedicated `squash_bugs` folder with automatic quality/format compression |
| Uptime Monitor | Cron-Job.org | Automated 10-minute GET ping to `/api/health`, executing a real MongoDB ping to keep both Render and Atlas active |

---

<p align="center">
  <strong>Built by Khushi Chauhan</strong>
  <br/><br/>
  <a href="https://squash-bugs.vercel.app/"><strong>Launch Squash Bugs ↗</strong></a>
  <br/><br/>
  <sub>Capture. Track. Debug. Squash.</sub>
</p>
