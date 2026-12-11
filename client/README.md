Squash Bugs

A multi-tenant, multi-project bug tracker, live production crash monitor, and AI debugging workspace built with the MERN stack.

Live App: https://squash-bugs.vercel.app/ 

Quick Preview: Click Try Live Demo on the home page to explore a pre-populated workspace in 1 click (no signup required).

Demo Video: Coming soon

Key Features

1. Multi-Tenant Workspaces & Role-Based Access

Create or Join Workspaces: Founders create an isolated organization and receive a unique invite code; teammates join via invite code.

Role-Based Permissions (RBAC): Admins can regenerate invite codes, manage team members, and assign bugs to anyone; Members can self-assign unassigned bugs and collaborate via comments.

2. Multi-Project Kanban Board (Desktop + Mobile-First)

Project Tabs: Organize bugs across separate projects (e.g., Web Storefront, Mobile App, Payments API) with live project-scoped metrics.

Bento Stats Strip: Real-time counts for Total Bugs, In Progress, Critical Open, and Squash Rate %.

Responsive Experience: Full 3-column drag-and-drop Kanban board on desktop and a clean segmented column switcher (To Do | In Progress | Squashed) on mobile screens.

Screenshots & Search: Cloudinary screenshot uploads, instant search (title, description, or ID), tag/priority filters, and "Assigned to Me" toggle.

3. Real-World Live Crash Capture SDK (POST /api/ingest)

Project API Keys (x-project-key): Every project generates a write-only API key and ready-to-paste Browser JS/React and Node.js snippets.

Split CORS Architecture: Public crash-ingestion webhook accepts errors from any connected external website while private dashboard routes enforce strict CORS and JWT authentication.

Smart Crash Grouping & Auto Regression Detection:

Incoming crashes are fingerprinted (SHA-256) so repeated errors increment an ×N hit counter instead of flooding the board.

Automatically escalates recurring crashes to Critical at 5+ hits.

If a previously Squashed crash returns in production, Squash Bugs automatically re-opens it to To Do, adds a REGRESSION badge, and posts an automated Squash Monitor alert comment.

4. AI Triage & Debugging Suite

Instant Creation + Background Auto-Tagging: New bugs save immediately while AI tags them asynchronously in the background.

Duplicate Bug Hunter: Scans open workspace bugs before submission to catch duplicates early.

TL;DR Bug Summarizer: Condenses long bug descriptions into a crisp 1–2 sentence summary.

In-App AI Fix & Prompt Engine: Diagnoses bugs directly inside the workspace (with 1-click Save Fix to Comments) or copies a structured prompt straight into ChatGPT, Gemini, or Claude.

Resilient Multi-Model Fallback: Automatically cascades across Gemini models and OpenRouter with cooldown tracking to handle free-tier rate limits smoothly.

Tech Stack

Frontend: React, Vite, Tailwind CSS, Lucide Icons

Backend: Node.js, Express.js, JWT, bcryptjs

Database & Media: MongoDB Atlas (Mongoose), Cloudinary

AI: Google Gemini API + OpenRouter fallback

Deployment & Uptime: Vercel (Frontend), Render (Backend), automated /api/health keep-alive ping

Local Setup

1. Clone the repository

git clone <your-repo-url>
cd "squash bugs"


2. Start the Backend (server/)

cd server
npm install


Create a server/.env file with:

MONGO_URI=your_mongodb_connection_string
JWT_SECRET=your_jwt_secret
GEMINI_API_KEY=your_gemini_api_key
OPENROUTER_API_KEY=your_openrouter_api_key
CLOUDINARY_CLOUD_NAME=your_cloudinary_name
CLOUDINARY_API_KEY=your_cloudinary_key
CLOUDINARY_API_SECRET=your_cloudinary_secret
CLIENT_URL=http://localhost:5173


Run the server:

node index.js


3. Start the Frontend (client/)

cd client
npm install
npm run dev


Open http://localhost:5173 in your browser.