Squash BugsMulti-tenant bug tracker, production crash monitor, and AI debugging workspace.Live Workspace  ·  1-Click Demo  ·  API Health  ·  ArchitectureOverviewEngineering teams typically juggle three separate tools to handle a single production bug: an error monitor (like Sentry) to catch crashes, an issue board (like Linear or Jira) to track ownership, and an external AI chat to diagnose stack traces.Squash Bugs unifies all three into a single, fast workspace:Explore instantly: Click Try Live Demo on the home page to enter a pre-seeded multi-project workspace with sample teammates and real auto-captured crashes—no registration required.Built for real workflows: Supports isolated company workspaces, role-based access control, a public write-only crash ingestion webhook with SHA-256 deduplication, and asynchronous AI triage.System ArchitectureSquash Bugs uses a split-CORS, dual-authentication backend so external production apps can safely push runtime crashes without exposing private workspace data.flowchart LR
    subgraph External["Connected External Apps"]
        A["Browser / React App"]
        B["Node.js Service"]
    end

    subgraph API["Express API (Render)"]
        C["POST /api/ingest\nOpen CORS · x-project-key"]
        D["Private Workspace API\nStrict CORS · JWT + RBAC"]
        E["SHA-256 Fingerprinter\nGrouping & Regression Check"]
        F["Async AI Worker\nGemini + OpenRouter Fallback"]
    end

    subgraph Storage["Data & Media"]
        G[("MongoDB Atlas")]
        H["Cloudinary CDN"]
    end

    subgraph Web["React + Vite Client (Vercel)"]
        I["Multi-Project Kanban UI"]
    end

    A -->|"Uncaught Error / Promise Rejection"| C
    B -->|"Backend Exception"| C
    C --> E
    E --> G
    E -.->|"Non-blocking"| F
    F -.->|"Auto-tags"| G
    I <-->|"Bearer JWT"| D
    D <--> G
    D --> H
    D --> F
Core Engineering Highlights1. Live Crash Capture SDK & Regression DetectionEvery project generates a write-only Project API Key (sb_live_...) and ready-to-paste Browser/React and Node.js capture snippets.Write-Only Key Security: External apps authenticate exclusively against POST /api/ingest via x-project-key. Leaked keys can never read, edit, or delete workspace bugs and can be rotated instantly by an Admin.SHA-256 Crash Fingerprinting: Incoming crashes are normalized and hashed by projectId + message + primary stack frame. Repeated crashes increment an ×N hit counter instead of flooding the board with duplicates.Auto-Escalation: Crashes reaching 5+ occurrences automatically escalate to Critical priority.Automated Regression Re-Opener: If a previously Squashed crash reoccurs in production, Squash Bugs automatically moves the ticket back to To Do, attaches a REGRESSION badge, and logs an automated Squash Monitor system comment.2. Multi-Tenant Workspaces & RBACOrganization Isolation: Every query across bugs, projects, and members is strictly scoped server-side to req.user.organizationId derived from the verified JWT—never trusted from client request bodies.Role-Based Permissions:Admins can rotate workspace invite codes, manage/remove members, rotate or delete project SDK keys, delete any bug, and assign bugs to any teammate.Members can join via invite code, self-assign unassigned issues, comment, and collaborate without modifying other teammates' assignments or workspace settings.Revoked Access Guard: Removing a member immediately unassigns their tickets and invalidates workspace access on their next request (403).3. Resilient AI Triage & Debugging SuiteZero-Wait Bug Creation: POST /api/bugs writes to MongoDB and responds immediately (~200–300ms), executing AI auto-tagging asynchronously in the background and silently syncing tags onto the card.Multi-Model Fallback with Cooldowns: Cascades across Google Gemini models (gemini-flash-latest and versioned Flash models) down to openrouter/free, caching rate-limited (429/503) models in an in-memory cooldown map to prevent repeated latency spikes.In-Workspace Tools:Duplicate Bug Hunter: Compares draft tickets against open workspace bugs before submission and links straight to existing matches.TL;DR Summarizer: Condenses long stack traces or multi-paragraph reports into 1–2 sentences.In-App AI Fix + Prompt Engine: Diagnoses bugs inline (with 1-click Save Fix to Comments) or auto-copies a structured debugging prompt and launches ChatGPT, Gemini, or Claude.4. Multi-Project Kanban & Mobile-First ErgonomicsProject-Scoped Metrics: Switching between All Projects and individual project tabs dynamically recalculates the Bento Stats Strip (Total Bugs, In Progress, Critical Open, and Squash Rate %).Adaptive Mobile UX: Replaces desktop 3-column drag-and-drop with a single-column segmented switcher (To Do | In Progress | Squashed), horizontally scrollable filter pills, and tabbed bug detail sheets (Details | Ask AI | Prompt) to eliminate nested scroll traps on touchscreens.Optimized Delivery: Route-level code splitting (React.lazy), lazy-loaded Cloudinary screenshots, and an automated /api/health MongoDB ping keep-alive monitor.Quick SDK Integration ExamplePaste the generated project snippet once in an external app's entry file (main.jsx or index.js) to stream production crashes directly into a project's To Do column:const reportCrash = (title, stack = '') => {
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

window.addEventListener('error', (e) => {
  reportCrash(e.message, e.error?.stack);
});

window.addEventListener('unhandledrejection', (e) => {
  reportCrash(e.reason?.message || String(e.reason), e.reason?.stack);
});
API SurfaceMethodEndpointAuthDescriptionGET/api/healthPublicLive server & MongoDB Atlas keep-alive pingPOST/api/ingestx-project-keyExternal crash webhook with grouping & regression detectionPOST/api/auth/signupPublicCreate a new workspace (Admin) or join via invite code (Member)POST/api/auth/loginPublicAuthenticate user and issue JWTPOST/api/auth/demoPublicAuto-seed and sign into the 1-click recruiter demo workspacePOST/api/auth/demo/resetDemo JWTRestore demo workspace projects, teammates, and sample bugsGET/api/projectsJWTList workspace projects and SDK keysPOST/api/projectsJWTCreate project with generated sb_live_ API keyPOST/api/projects/:id/regenerate-keyAdmin JWTRotate a project's write-only SDK keyGET/api/org/membersJWTList workspace members and rolesPOST/api/org/regenerate-codeAdmin JWTRotate organization invite codeDELETE/api/org/members/:memberIdAdmin JWTRemove member and unassign their ticketsGET / POST/api/bugsJWTFetch workspace bugs or create a bug with background AI taggingPUT / DELETE/api/bugs/:idJWTUpdate status/assignee/fields or delete (Admin / Creator)POST/api/bugs/:id/commentsJWTPost team comment or save AI diagnosis to activity feedPOST/api/bugs/analyzeJWTGenerate inline AI root-cause diagnosis & fixPOST/api/bugs/check-duplicatesJWTScan open workspace bugs for semantic duplicatesPOST/api/bugs/summarizeJWTGenerate a 1–2 sentence TL;DR bug summaryTech StackLayerTechnologiesFrontendReact, Vite, React Router, Tailwind CSS, Lucide IconsBackendNode.js, Express.js, JWT, bcryptjs, Crypto (SHA-256)Database & MediaMongoDB Atlas (Mongoose), CloudinaryAI LayerGoogle Gemini API with OpenRouter automatic fallbackInfrastructureVercel (Frontend), Render (Backend), Cron keep-alive on /api/healthProject Structuresquash-bugs/
├── client/                  # React + Vite frontend
│   ├── src/
│   │   ├── components/      # TeamModal, ProjectModal, ConnectProjectModal,
│   │   │                    # DemoVideoModal, ConfirmModal, ToastContainer, SquashConfetti
│   │   ├── config/          # Environment-aware API_BASE_URL & auth header helpers
│   │   └── pages/           # Welcome, Login, Signup, Dashboard (lazy-loaded)
│   └── vercel.json          # SPA rewrite rules for client-side routing
└── server/                  # Express + MongoDB backend
    ├── config/              # Resilient MongoDB & Cloudinary setup
    ├── controllers/         # auth, org, project (+ ingest), bug controllers
    ├── middleware/          # JWT protect & workspace membership verification
    ├── models/              # User, Organization, Project, Bug schemas
    ├── routes/              # Modular REST route definitions
    └── utils/               # Resilient AI service & idempotent demo seeder
Local DevelopmentPrerequisitesNode.js v18+MongoDB Atlas URICloudinary credentials (for screenshot uploads)Google Gemini API key (optional OpenRouter key for fallback)1. Clone the repositorygit clone https://github.com/kcdoescode/squash-bugs.git
cd squash-bugs
2. Configure & start the backendcd server
npm install
Create server/.env:VariableDescriptionMONGO_URIMongoDB Atlas connection stringJWT_SECRETSecret key for signing JWT auth tokensGEMINI_API_KEYGoogle AI Studio API keyOPENROUTER_API_KEYOptional fallback API key for openrouter/freeCLOUDINARY_CLOUD_NAMECloudinary cloud nameCLOUDINARY_API_KEYCloudinary API keyCLOUDINARY_API_SECRETCloudinary API secretCLIENT_URLAllowed frontend origin (e.g., http://localhost:5173)node index.js
3. Start the frontendIn a second terminal:cd client
npm install
npm run dev
Visit http://localhost:5173 — the client automatically defaults to http://localhost:5000 locally (no client/.env file required).
