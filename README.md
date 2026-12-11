# 🐛 Squash Bugs

### Multi-Tenant Bug Tracker · Production Crash Monitor · AI Debugging Workspace

**Squash Bugs** is an all-in-one engineering workspace that combines production error monitoring, issue tracking, team collaboration, and AI-powered debugging into a single platform.

<p align="center">
  <a href="https://squash-bugs.vercel.app/"><strong>🚀 Live Demo</strong></a>
  &nbsp; · &nbsp;
  <a href="https://squash-bugs.vercel.app/">1-Click Demo</a>
  &nbsp; · &nbsp;
  <a href="https://squash-bugs-api.onrender.com/api/health">API Health</a>
</p>

---

## ✨ Overview

Engineering teams typically juggle three separate tools to handle a single production bug:

- **Error Monitoring:** Tools like Sentry to capture production crashes.
- **Issue Tracking:** Tools like Linear or Jira to manage assignments and resolution.
- **AI Debugging:** External AI assistants to analyze stack traces and suggest fixes.

Squash Bugs brings all three together into one fast, collaborative workspace.

### Why Squash Bugs?

- 🚀 **Explore Instantly:** Enter a pre-seeded, multi-project demo workspace with sample teammates and automatically captured crashes. No registration required.
- 🏢 **Multi-Tenant Architecture:** Isolated company workspaces with organization-level data separation.
- 🔐 **Role-Based Access Control:** Admin and Member permissions with secure workspace management.
- 📡 **Live Crash Monitoring:** Connect external React and Node.js applications using project-specific SDK keys.
- 🧠 **AI-Powered Debugging:** Automatic bug categorization, duplicate detection, root-cause analysis, and debugging assistance.
- 🔄 **Regression Detection:** Automatically reopen previously resolved bugs when they reappear in production.
- 📱 **Responsive Workspace:** Optimized Kanban experience for both desktop and mobile devices.

---

## 🏗️ System Architecture

Squash Bugs uses a split-CORS, dual-authentication backend architecture, allowing external production applications to submit runtime crashes without exposing private workspace data.

```mermaid
flowchart LR
    subgraph External["Connected External Apps"]
        A["Browser / React App"]
        B["Node.js Service"]
    end

    subgraph API["Express API (Render)"]
        C["POST /api/ingest<br/>Open CORS · x-project-key"]
        D["Private Workspace API<br/>Strict CORS · JWT + RBAC"]
        E["SHA-256 Fingerprinter<br/>Grouping & Regression Check"]
        F["Async AI Worker<br/>Gemini + OpenRouter Fallback"]
    end

    subgraph Storage["Data & Media"]
        G[("MongoDB Atlas")]
        H["Cloudinary CDN"]
    end

    subgraph Web["React + Vite Client (Vercel)"]
        I["Multi-Project Kanban UI"]
    end

    A -->|"Runtime Errors"| C
    B -->|"Backend Exceptions"| C
    C --> E
    E --> G
    E -.->|"Non-blocking"| F
    F -.->|"Auto-tags"| G
    I <-->|"Bearer JWT"| D
    D <--> G
    D --> H
    D --> F
```

---

## ⚙️ Core Engineering Highlights

### 1. Live Crash Capture SDK & Regression Detection

Every project generates a write-only Project API Key (`sb_live_...`) and ready-to-use Browser/React and Node.js integration snippets.

- **Write-Only Key Security:** External applications authenticate exclusively through `POST /api/ingest` using `x-project-key`. Exposed keys cannot read, modify, or delete workspace bugs and can be rotated instantly by an Admin.
- **SHA-256 Crash Fingerprinting:** Incoming crashes are normalized and hashed using `projectId + message + primary stack frame`. Repeated crashes increment an occurrence counter instead of creating duplicate tickets.
- **Automatic Priority Escalation:** Crashes reaching 5 or more occurrences automatically escalate to Critical priority.
- **Regression Detection:** Previously Squashed crashes are automatically reopened when they reoccur in production.
- **Automated Activity Logging:** Reopened issues receive a `REGRESSION` badge and an automated Squash Monitor system comment.

### 2. Multi-Tenant Workspaces & Role-Based Access Control

**Organization Isolation**

Every query involving bugs, projects, and members is scoped server-side to `req.user.organizationId`, derived from the verified JWT rather than trusting client-supplied organization IDs.

**Role-Based Permissions**

| Capability | Admin | Member |
|---|:---:|:---:|
| Manage workspace members | ✅ | ❌ |
| Rotate organization invite code | ✅ | ❌ |
| Generate and rotate project SDK keys | ✅ | ❌ |
| Delete any bug | ✅ | ❌ |
| Assign bugs to any teammate | ✅ | ❌ |
| Join workspace using invite code | — | ✅ |
| Self-assign unassigned issues | ✅ | ✅ |
| Comment and collaborate | ✅ | ✅ |
| Manage workspace settings | ✅ | ❌ |

**Revoked Access Protection**

Removing a member immediately unassigns their tickets and invalidates their workspace access on their next request, returning `403 Forbidden`.

### 3. Resilient AI Triage & Debugging Suite

**Zero-Wait Bug Creation**

`POST /api/bugs` writes the issue to MongoDB and responds immediately (approximately 200–300ms), while AI auto-tagging executes asynchronously in the background.

**Multi-Model AI Fallback**

- Cascading Google Gemini models, including `gemini-flash-latest` and versioned Flash models.
- OpenRouter `openrouter/free` fallback.
- In-memory cooldown tracking for rate-limited models (`429` / `503`) to avoid repeated latency spikes.

**Built-in AI Tools**

| Tool | Functionality |
|---|---|
| 🔍 Duplicate Bug Hunter | Compares draft tickets against existing open bugs and identifies potential duplicates. |
| 📝 TL;DR Summarizer | Condenses lengthy stack traces and bug reports into 1–2 sentences. |
| 🤖 AI Fix Assistant | Analyzes bugs, identifies possible root causes, and suggests fixes. |
| 💬 Save Fix to Comments | Saves AI-generated diagnoses directly to the bug activity feed. |
| ⚡ Prompt Engine | Generates structured debugging prompts and opens ChatGPT, Gemini, or Claude. |

### 4. Multi-Project Kanban & Mobile-First UX

- **Project-Scoped Metrics:** Dynamically calculates Total Bugs, In Progress, Critical Open, and Squash Rate based on the selected project or All Projects view.
- **Adaptive Mobile Kanban:** Replaces the desktop three-column drag-and-drop layout with a single-column segmented switcher (`To Do | In Progress | Squashed`).
- **Touch-Friendly Navigation:** Horizontally scrollable filter pills and tabbed bug-detail sheets (`Details | Ask AI | Prompt`).
- **Optimized Delivery:** React route-level code splitting using `React.lazy`, lazy-loaded Cloudinary screenshots, and an automated API health monitor.

---

## 🔌 Quick SDK Integration

Connect any external application to Squash Bugs using its generated Project API Key.

Add the following snippet to your application's entry file (`main.jsx`, `index.js`, etc.) to capture browser errors and unhandled promise rejections.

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

// Capture uncaught JavaScript errors
window.addEventListener('error', (e) => {
  reportCrash(e.message, e.error?.stack);
});

// Capture unhandled promise rejections
window.addEventListener('unhandledrejection', (e) => {
  reportCrash(
    e.reason?.message || String(e.reason),
    e.reason?.stack
  );
});
```

**How it works:**

1. Generate a Project API Key from your Squash Bugs workspace.
2. Replace `sb_live_YOUR_PROJECT_KEY` with your generated key.
3. Add the integration snippet to your external application.
4. Runtime crashes are automatically sent to the ingestion endpoint.
5. Crashes are fingerprinted, grouped, and displayed in the corresponding project's To Do column.

---

## 📡 API Reference

### Health & Authentication

| Method | Endpoint | Authentication | Description |
|---|---|---|---|
| GET | `/api/health` | Public | Server and MongoDB Atlas health check. |
| POST | `/api/auth/signup` | Public | Create a workspace (Admin) or join using an invite code (Member). |
| POST | `/api/auth/login` | Public | Authenticate user and issue JWT. |
| POST | `/api/auth/demo` | Public | Seed and authenticate into the recruiter demo workspace. |
| POST | `/api/auth/demo/reset` | Demo JWT | Restore demo projects, teammates, and sample bugs. |

### Projects & Organization

| Method | Endpoint | Authentication | Description |
|---|---|---|---|
| GET | `/api/projects` | JWT | List workspace projects and SDK keys. |
| POST | `/api/projects` | JWT | Create a project with a generated `sb_live_` API key. |
| POST | `/api/projects/:id/regenerate-key` | Admin JWT | Rotate a project's write-only SDK key. |
| GET | `/api/org/members` | JWT | List workspace members and roles. |
| POST | `/api/org/regenerate-code` | Admin JWT | Rotate organization invite code. |
| DELETE | `/api/org/members/:memberId` | Admin JWT | Remove a member and unassign their tickets. |

### Bug Management & AI

| Method | Endpoint | Authentication | Description |
|---|---|---|---|
| POST | `/api/ingest` | Project API Key | External crash ingestion with fingerprinting and regression detection. |
| GET / POST | `/api/bugs` | JWT | Fetch workspace bugs or create a bug with background AI tagging. |
| PUT / DELETE | `/api/bugs/:id` | JWT | Update status, assignee, and fields or delete bugs (Admin / Creator). |
| POST | `/api/bugs/:id/comments` | JWT | Add team comments or save AI diagnoses to the activity feed. |
| POST | `/api/bugs/analyze` | JWT | Generate inline AI root-cause diagnosis and suggested fixes. |
| POST | `/api/bugs/check-duplicates` | JWT | Scan open workspace bugs for potential duplicates. |
| POST | `/api/bugs/summarize` | JWT | Generate a concise 1–2 sentence bug summary. |

---

## 🛠️ Tech Stack

| Layer | Technologies |
|---|---|
| Frontend | React, Vite, React Router, Tailwind CSS, Lucide Icons |
| Backend | Node.js, Express.js, JWT, bcryptjs |
| Database | MongoDB Atlas, Mongoose |
| Security | JWT Authentication, RBAC, Crypto (SHA-256), Project API Keys |
| Media Storage | Cloudinary CDN |
| AI Integration | Google Gemini API, OpenRouter Automatic Fallback |
| Deployment | Vercel (Frontend), Render (Backend) |
| Monitoring | Cron Keep-Alive, `/api/health` |

---

## 📁 Project Structure

```text
squash-bugs/
│
├── client/                      # React + Vite frontend
│   ├── src/
│   │   ├── components/          # Reusable UI components
│   │   │   ├── TeamModal
│   │   │   ├── ProjectModal
│   │   │   ├── ConnectProjectModal
│   │   │   ├── DemoVideoModal
│   │   │   ├── ConfirmModal
│   │   │   ├── ToastContainer
│   │   │   └── SquashConfetti
│   │   │
│   │   ├── config/              # API_BASE_URL and auth helpers
│   │   └── pages/               # Application pages
│   │       ├── Welcome
│   │       ├── Login
│   │       ├── Signup
│   │       └── Dashboard
│   │
│   └── vercel.json              # SPA rewrite configuration
│
└── server/                      # Express + MongoDB backend
    ├── config/                  # MongoDB and Cloudinary setup
    ├── controllers/             # Auth, org, project, and bug logic
    ├── middleware/              # JWT and workspace verification
    ├── models/                  # User, Organization, Project, Bug
    ├── routes/                  # Modular REST API routes
    ├── utils/                   # AI service and demo seeder
    └── index.js                 # Backend entry point
```

---

## 💻 Local Development

### Prerequisites

Make sure you have the following installed or configured:

- Node.js v18+
- MongoDB Atlas connection URI
- Cloudinary credentials (for screenshot uploads)
- Google Gemini API key (optional OpenRouter fallback key)

### 1. Clone the Repository

```bash
git clone https://github.com/kcdoescode/squash-bugs.git

cd squash-bugs
```

### 2. Configure & Start the Backend

```bash
cd server

npm install
```

Create a `.env` file inside the `server/` directory:

```env
MONGO_URI=your_mongodb_atlas_uri

JWT_SECRET=your_jwt_secret

GEMINI_API_KEY=your_gemini_api_key

OPENROUTER_API_KEY=your_openrouter_api_key

CLOUDINARY_CLOUD_NAME=your_cloudinary_cloud_name
CLOUDINARY_API_KEY=your_cloudinary_api_key
CLOUDINARY_API_SECRET=your_cloudinary_api_secret

CLIENT_URL=http://localhost:5173
```

Start the backend:

```bash
node index.js
```

### 3. Start the Frontend

Open a second terminal:

```bash
cd client

npm install

npm run dev
```

Open the application:

```text
http://localhost:5173
```

The frontend automatically defaults to `http://localhost:5000` for local backend communication. No separate `client/.env` file is required.

---

## 🚀 Deployment

| Service | Platform |
|---|---|
| Frontend | Vercel |
| Backend | Render |
| Database | MongoDB Atlas |
| Image Storage | Cloudinary |
| Keep-Alive Monitoring | Cron + `/api/health` |

**Live Application:** https://squash-bugs.vercel.app/

---

## 🔐 Security & Design Decisions

Some of the key engineering decisions behind Squash Bugs:

- External crash ingestion is separated from private workspace APIs.
- Project API keys provide write-only access to the ingestion endpoint.
- Private endpoints require JWT authentication and workspace membership verification.
- Organization-level isolation is enforced server-side.
- Admin-only operations are protected through role-based authorization.
- SHA-256 fingerprinting prevents duplicate crash records.
- AI processing runs asynchronously to avoid blocking bug creation.
- Rate-limited AI providers are temporarily skipped using cooldown tracking.

---

## 🎯 Key Takeaways

Squash Bugs demonstrates the implementation of a production-oriented full-stack application involving:

- Multi-tenant SaaS architecture.
- Secure authentication and role-based authorization.
- Public webhook design and API security.
- Real-time production error ingestion.
- SHA-256 fingerprinting and regression detection.
- Asynchronous background processing.
- Multi-provider AI integration and fallback handling.
- REST API development and database design.
- Responsive Kanban interfaces.
- Cloud deployment and health monitoring.

---

<p align="center">
  <strong>Built to make debugging, tracking, and resolving production bugs simpler.</strong>
  <br/>
  <br/>
  ⭐ If you find Squash Bugs interesting, consider giving the repository a star!
</p>
