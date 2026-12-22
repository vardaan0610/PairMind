# PairMind — Collaborative Coding Platform
Live Demo-"https://pair-mind.vercel.app/:

**A Real-Time Multi-User Collaborative Coding Environment with Role-Based Access Control, Live Presence Tracking, In-Browser Execution, and GitHub Integration**

> **Final Year B.E. Computer Science & Engineering Capstone Project**  
> Developed by a group of four students:  
> - **Vardaan Arora** (Project Lead & Real-Time Synchronization)  
> - **Soumya Sinha** (Frontend Architecture & Monaco Editor Integration)  
> - **Shreya Kumari** (Backend Architecture, Database & Security/RBAC)  
> - **Syed Saif** (WebRTC Media, Code Runner Engine & AI Integration)  

---

## 1. Project Overview

PairMind is a full-stack collaborative software development environment designed to provide programming teams with an integrated, synchronized coding experience. Multiple developers can work together on identical project files simultaneously, observing each other's live cursor positions and line numbers, testing and executing programs across multiple programming languages, communicating via WebRTC audio/video and text chat, getting code explanations from an AI assistant, and committing projects directly to GitHub.

Unlike overly complex enterprise SaaS tools, PairMind is engineered with a clean, understandable, and robust architecture suited for student collaboration and academic evaluation.

---

## 2. Key Features

- **Real-Time Code Synchronization**: Built on Socket.IO with instantaneous multi-client file editing and debounce-backed SQLite persistence.
- **Live Cursor & Line Tracking**: Real-time broadcast of cursor coordinates, active line numbers, selection highlights, and distinct colored nametag flags (`[Name] — [File] — Line [X]`).
- **Granular Role-Based Access Control (RBAC)**:
  - Dedicated **Manage Participants** panel for project owners.
  - Three distinct roles: **Owner**, **Editor**, and **Viewer**.
  - 11 individual customizable permission toggles (`read_files`, `write_files`, `create_files`, `rename_files`, `delete_files`, `run_code`, `use_ai`, `send_messages`, `join_calls`, `push_to_github`, `manage_participants`).
  - Strict server-side verification across all REST endpoints and Socket.IO events.
  - Instant live transition: Demoting an Editor to a Viewer immediately switches Monaco Editor to read-only mode (`readOnly: true`) without requiring a browser refresh.
- **Multi-Language Support & Execution Engine (12+ Languages)**:
  - Run Python (`.py`), JavaScript (`.js`), TypeScript (`.ts`), C (`.c`), C++ (`.cpp`), Java (`.java`), and SQL (`.sql`) directly within the workspace.
  - Native in-memory SQLite query execution engine for SQL scripts with ASCII table output.
  - Interactive **Live Web Preview** sandbox for HTML5 and CSS3 projects with real-time DOM/style rendering.
  - Syntax verification and formatting for JSON and Markdown documents.
  - Subprocess execution with isolated temporary directories and a 7-second execution timeout to prevent infinite loops.
- **Customizable Room Participant Capacity**:
  - Configurable room capacity (2 to 50 active members) chosen at project creation with quick presets (`Pair (2)`, `Team (4)`, `Standard (10)`).
  - Strict server-side limit enforcement across REST join endpoints (`/api/rooms/join`) and Socket.IO presence events.
  - Dynamic capacity adjustment by project owners in the Manage Participants panel.
- **Gemini AI Coding Assistant (Official Google GenAI SDK)**:
  - **AI Code Debugger**: Detects syntax and runtime errors, explains root causes, highlights problematic lines, suggests fixes, and outputs corrected code.
  - **AI Code Improvement**: Analyzes code for readability, performance bottlenecks, unnecessary complexity, and algorithmic efficiency with time/space complexity comparison before vs after.
  - **AI Code Explainer**: Provides pedagogical walkthroughs across **Beginner**, **Detailed**, and **Line-by-Line** modes, with interactive follow-up question support.
  - **Monaco Editor Integration & Undo Support**: "Apply Fix" applies code changes directly to Monaco Editor with full undo (`Ctrl+Z`) support and real-time Socket.IO synchronization.
  - **Collaborative Conflict Protection**: Verifies whether code has changed in real time before applying edits.
  - **Granular RBAC Protection**: Enforced on the backend; Viewers are prevented from applying code modifications.
  - **Rate Limiting & Security**: Thread-safe sliding-window rate limiting (20 req/min) and strict input validation. API keys are strictly kept on the backend and never exposed.
  - **Offline/Unconfigured Graceful Handling**: Clean instructions displayed if `GEMINI_API_KEY` is not yet configured.
- **WebRTC Peer-to-Peer Voice & Video Calls**:
  - Integrated browser audio/video mesh using `RTCPeerConnection` with Socket.IO signaling.
  - Local microphone mute/unmute, camera toggle, and multi-participant video feeds.
- **Direct GitHub REST API Integration**:
  - 5-step workflow: Token Verification &rarr; Select or Create Repository &rarr; Review Project Files &rarr; Confirm Commit &rarr; Push & View on GitHub.
  - Files are pushed atomically using the GitHub Git Database REST API.
- **Project Management Module (Kanban & Milestones)**:
  - Drag-and-drop Kanban board with 4 columns: **To Do**, **In Progress**, **In Review**, and **Done** using native HTML5 drag-and-drop.
  - Multi-criteria filtering by priority (High, Medium, Low), assignee, milestone, and real-time text search.
  - Task details modal with interactive checklist/subtasks progress bar, task comments discussion, related project files attachment, and chronological activity history.
  - Milestone roadmaps with task-derived progress percentage (automatically computed from linked completed tasks).
  - Project activity feed logging all key actions across tasks, milestones, documents, and code files.
  - Role-based permissions: `view_tasks`, `create_tasks`, `update_tasks`, `manage_milestones`.
- **Team Analytics Module (Real SQLite Aggregations)**:
  - Real SQLite calculations without fake or hardcoded numbers and with zero mandatory external AI dependency.
  - Comprehensive metric cards: total tasks, completed %, in-progress, in-review, overdue tasks, active milestones, participants, and chat message volume.
  - Interactive SVG charts: Task status donut chart, priority breakdown bar chart, and day-by-day completion & activity trend line chart.
  - Project timeline displaying milestone deadlines and upcoming task targets.
  - Flexible date range filters: `7d` (Past 7 Days), `30d` (Past 30 Days), `90d` (Past 90 Days), and `all` (All Time).
  - Descriptive, non-competitive team contributor summaries highlighting each member's role, completed work, and chat discussions.
  - Role-based permission: `view_analytics`.
- **Documentation Generator Module (Markdown & AI-Assisted)**:
  - Comprehensive Markdown workspace with three viewing modes: **Edit Only**, **Preview Only**, and **Live Split View**.
  - Ready-to-use professional templates: README.md, System Architecture, API Reference, Installation & Setup Guide, Module Specifications, Design Document, and User Manual.
  - AI-assisted documentation generation: analyzes selected project source files and produces rich, tailored Markdown loaded directly into the editor for review and editing before saving.
  - Offline template scaffold fallback with clear informational banner if AI service is unreachable, without leaking internal model names.
  - Direct integration with project file tree: **Save to Workspace Files** writes documents directly into `ProjectFile` table so they appear in Monaco file explorer and can be committed to GitHub.
  - One-click `.md` export/download.
  - Role-based permissions: `view_documents`, `edit_documents`, `generate_documents`.
- **Plugin and Extension System (`/plugins`)**:
  - Marketplace and library with category filters (Development Tools, Productivity, Code Quality, Project Management, Documentation).
  - Client-sandboxed architecture with explicit permission review prompts before installation (`read_files`, `write_files`, `view_tasks`, `send_messages`).
  - Enable/disable toggles and custom configuration schema with one-click restore-to-defaults.
  - 5 interactive functional plugins:
    - **Code Formatter & Beautifier**: standardizes indentation and styling for Python, JS, HTML, CSS, JSON, and SQL.
    - **Markdown Live Preview**: scratchpad with GFM alerts callouts, table snippets, word/reading-time counter, and live rendered HTML preview.
    - **Pomodoro Focus Timer**: interval timer with work/break modes, streak counter, and synthesized Web Audio chime.
    - **Project Release Checklist**: interactive software QA checklist with dynamic progress bar and custom requirement items.
    - **JSON Formatter & Validator**: beautify, minify, syntax validation, and key inspection.
- **Application Settings System (`/settings`)**:
  - Centralized preferences hub across 10 distinct categories: Appearance, Account, Editor, Workspace, Notifications, Privacy & Security, AI, GitHub, Accessibility, and Data & Storage.
  - Live Theme Engine: instantaneous switching between Light, Dark, and System modes with accent color palettes (`indigo`, `blue`, `emerald`, `purple`, `amber`, `rose`).
  - Real-Time Monaco Binding: editor font size, font family, tab size, minimap, line numbers, cursor style, word wrapping, and bracket colorization reflect instantaneously without page reload.
  - Configuration portability: export settings as structured JSON, import configuration files with schema validation, or reset to factory defaults.
- **User Profile & Own Works Module (`/profile`)**:
  - Dedicated developer dashboard displaying avatar selector (8 gradient presets), account details, and aggregate metrics.
  - Unified view of all owned projects and collaborative projects with role badges (`OWNER`, `EDITOR`, `VIEWER`), file counts, and direct workspace links.
  - Global task dashboard: shows all tasks assigned to the user across projects with priority, due date, checklist completion ratio, and Kanban link.
  - Authored documentation catalog and personal chronological activity timeline.
- **Student-Friendly UI**:
  - VS Code-inspired dark workspace theme for code editing.
  - Clean, light dashboard with project statistics, quick demonstration login presets, and module navigation shortcuts for every project.


---

## 3. Technology Stack

| Layer | Technology | Purpose |
|---|---|---|
| **Frontend** | React 19 + Vite | High-performance Single Page Application (SPA) |
| **Styling** | Tailwind CSS v3 | Clean, modern typography and dark VS Code aesthetic |
| **Code Editor** | Monaco Editor (`@monaco-editor/react`) | Industry-standard code editor with multi-tab & cursor decorations |
| **Real-Time Client** | Socket.IO Client | Low-latency bi-directional event transport |
| **Icons** | Lucide React | Lightweight vector iconography |
| **Backend** | Python 3.14 + Flask | Lightweight, robust RESTful API service |
| **Real-Time Server**| Flask-SocketIO + Simple-WebSocket | Threaded WebSocket and polling engine |
| **Database** | SQLite + Flask-SQLAlchemy | Primary zero-configuration relational database |
| **Authentication** | PyJWT + Werkzeug | JWT Bearer authentication & secure password hashing |
| **Media** | Native WebRTC (`RTCPeerConnection`) | Peer-to-peer audio and video streaming |
| **External APIs** | GitHub REST API v3 | Remote repository creation and Git tree commits |

---

## 4. System Architecture

```mermaid
graph TD
    subgraph Client ["Client Browser (React + Vite)"]
        UI["Workspace UI & Header"]
        Monaco["Monaco Editor (Remote Cursors)"]
        TerminalUI["Terminal & Output Panel"]
        ChatUI["Team Chat & AI Assistant"]
        WebRTC["WebRTC Audio/Video"]
        SocketC["Socket.IO Client"]
    end

    subgraph Backend ["PairMind Server (Flask & Flask-SocketIO)"]
        REST["REST API Blueprints (/api)"]
        SocketS["Socket.IO Server"]
        RBAC["Permission Enforcement Engine"]
        Runner["Subprocess Code Runner"]
        AIService["AI Assistant Service"]
        GHService["GitHub REST API Client"]
    end

    subgraph Storage ["Persistent Storage & Remote"]
        DB[("SQLite Database (pairmind.db)")]
        DiskFiles["Local Filesystem (project_files/)"]
        GitHub["GitHub REST API"]
        LocalAI["Ollama / Local AI Service"]
    end

    UI --> REST
    TerminalUI --> REST
    SocketC <--> SocketS
    WebRTC <--> SocketS
    REST --> RBAC
    SocketS --> RBAC
    RBAC --> DB
    RBAC --> DiskFiles
    REST --> Runner
    REST --> AIService
    REST --> GHService
    GHService --> GitHub
    AIService --> LocalAI
```

---

## 5. Database Design (Entity-Relationship Diagram)

```mermaid
erDiagram
    USER ||--o{ PROJECT : owns
    USER ||--o{ ROOM_MEMBER : participates
    USER ||--o| GITHUB_CONNECTION : links
    PROJECT ||--o{ COLLABORATION_ROOM : contains
    PROJECT ||--o{ PROJECT_FILE : stores
    COLLABORATION_ROOM ||--o{ ROOM_MEMBER : has
    COLLABORATION_ROOM ||--o{ CHAT_MESSAGE : logs
    ROOM_MEMBER ||--o{ PERMISSION : configures

    USER {
        int id PK
        string name
        string email UK
        string password_hash
        datetime created_at
    }

    PROJECT {
        int id PK
        string name
        text description
        int owner_id FK
        string language
        datetime created_at
        datetime updated_at
    }

    COLLABORATION_ROOM {
        int id PK
        string room_code UK
        int project_id FK
        int created_by FK
        datetime created_at
    }

    ROOM_MEMBER {
        int id PK
        int room_id FK
        int user_id FK
        string role
        datetime joined_at
    }

    PERMISSION {
        int id PK
        int room_member_id FK
        string permission_name
        boolean allowed
    }

    PROJECT_FILE {
        int id PK
        int project_id FK
        string file_path
        text content
        datetime updated_at
    }

    CHAT_MESSAGE {
        int id PK
        int room_id FK
        int user_id FK
        text message
        datetime created_at
    }

    GITHUB_CONNECTION {
        int id PK
        int user_id FK
        string github_username
        string securely_managed_token
        datetime created_at
    }
```

---

## 6. Real-Time Collaboration & Cursor Tracking Sequence

```mermaid
sequenceDiagram
    autonumber
    participant Alice as Alice (Editor)
    participant Socket as Socket.IO Server
    participant Bob as Bob (Viewer / Teammate)
    participant DB as SQLite DB

    Alice->>Socket: join_collaboration_room (room_code, active_file)
    Socket-->>Alice: room_joined_success + presence_sync
    Socket-->>Bob: user_joined (Alice) + presence_sync

    Alice->>Socket: cursor_move (file: main.py, line: 24, col: 12)
    Socket-->>Bob: remote_cursor_update (Alice, line: 24, col: 12)
    Note over Bob: Monaco renders colored cursor decoration & label

    Alice->>Socket: code_change (file: main.py, content)
    Socket->>Socket: Check RBAC: check_room_permission('write_files')
    alt Permission Granted
        Socket-->>Bob: code_update (file: main.py, content)
        Socket->>DB: Debounced update to ProjectFile
    else Permission Denied
        Socket-->>Alice: permission_denied ('write_files')
    end
```

---

## 7. Access-Control System & Real-Time Permission Workflow

```mermaid
sequenceDiagram
    autonumber
    participant Owner as Project Owner
    participant Server as Flask & Socket.IO Server
    participant Member as Team Member (Editor)

    Owner->>Server: PUT /api/rooms/{code}/participants/{id}/role (role: "VIEWER")
    Server->>Server: Validate Owner Authority & Update SQLite Permissions
    Server-->>Owner: 200 OK (role updated)
    Server-)Member: Socket Event: permissions_updated (role: "VIEWER", write_files: false)
    Note over Member: Monaco instantly sets readOnly: true
    Note over Member: UI displays: "You have read-only access to this project."
    
    Member->>Server: Attempt POST /api/projects/{id}/files/content
    Server-->>Member: 403 Forbidden ("You have read-only access to this project.")
```

---

## 8. GitHub Push 5-Step Workflow

```mermaid
sequenceDiagram
    autonumber
    participant User as Workspace User
    participant Server as PairMind Backend
    participant GH as GitHub REST API

    User->>Server: 1. Verify GitHub Connection / Supply Token
    Server->>GH: GET /user (verify credentials)
    GH-->>Server: User Profile & Repositories

    User->>Server: 2. Select Existing Repo OR Create New Repo
    Server->>GH: POST /user/repos (if new repo requested)
    GH-->>Server: Repository Created

    User->>Server: 3. Review Project Files & Enter Commit Message
    User->>Server: 4. Confirm Push Action
    Server->>Server: Verify Backend Permission ('push_to_github')
    Server->>GH: POST /repos/{owner}/{repo}/git/trees (Create Git Tree)
    Server->>GH: POST /repos/{owner}/{repo}/git/commits (Create Commit)
    Server->>GH: PATCH /repos/{owner}/{repo}/git/refs/heads/{branch} (Update Ref)
    GH-->>Server: 200 OK with new commit SHA
    Server-->>User: 5. Display Success with Direct Link to Repository
```

---

## 9. Project Directory Structure

```
C:\PairMind/
├── backend/
│   ├── app.py                     # Flask entrypoint & Socket.IO engine
│   ├── config.py                  # Environment & app configuration
│   ├── database.py                # SQLAlchemy DB initialization
│   ├── models.py                  # 8 SQLite relational models
│   ├── auth.py                    # JWT authentication & Werkzeug hashing
│   ├── permissions.py             # Role-based access control engine
│   ├── routes.py                  # All REST API endpoints (Auth, Projects, Files, GitHub)
│   ├── socket_events.py           # Real-time synchronization, cursors & signaling
│   ├── code_runner.py             # Subprocess multi-language execution engine
│   ├── ai_service.py              # AI assistant abstraction layer
│   ├── github_service.py          # GitHub REST API client (Git Trees)
│   ├── test_app.py                # Comprehensive backend unit test suite
│   └── requirements.txt           # Python backend dependencies
│
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── Navbar.jsx         # Top navigation header
│   │   │   ├── GitHubIcon.jsx     # Reusable SVG vector GitHub icon
│   │   │   └── workspace/
│   │   │       ├── WorkspaceHeader.jsx          # Top IDE toolbar & badges
│   │   │       ├── FileExplorer.jsx             # File tree with create/rename/delete
│   │   │       ├── EditorArea.jsx               # Monaco Editor with remote cursors & read-only lock
│   │   │       ├── TerminalPanel.jsx            # Output console & multi-language runner
│   │   │       ├── ManageParticipantsModal.jsx  # Owner access-control modal (11 toggles)
│   │   │       ├── ActiveParticipantsTable.jsx  # Real-time presence table
│   │   │       ├── ChatPanel.jsx                # Real-time room chat
│   │   │       ├── AIAssistantPanel.jsx         # AI code analysis & explanation
│   │   │       ├── VoiceVideoPanel.jsx          # WebRTC audio/video calling
│   │   │       └── GitHubPushModal.jsx          # 5-step GitHub push modal
│   │   ├── pages/
│   │   │   ├── LandingPage.jsx                  # Capstone project presentation & credits
│   │   │   ├── LoginPage.jsx                    # Sign-in with quick demo credentials
│   │   │   ├── RegisterPage.jsx                 # Student registration
│   │   │   ├── DashboardPage.jsx                # Project grid & room join modals
│   │   │   ├── WorkspacePage.jsx                # Master collaborative IDE page
│   │   │   └── ProfileSettingsPage.jsx          # User profile & GitHub token setup
│   │   ├── services/
│   │   │   ├── api.js                           # REST API client with JWT interceptor
│   │   │   └── socket.js                        # Socket.IO connection manager
│   │   ├── App.jsx                              # Route definitions & ProtectedRoute
│   │   ├── index.css                            # Tailwind CSS + Monaco cursor styles
│   │   └── main.jsx                             # React DOM entrypoint
│   ├── index.html                               # HTML container & typography fonts
│   ├── tailwind.config.js                       # Tailwind configuration & custom colors
│   ├── vite.config.js                           # Vite build configuration
│   └── package.json                             # Frontend dependencies & scripts
│
├── project_files/                 # Server-side physical file storage
├── .env.example                   # Example environment variable template
├── .gitignore                     # Git exclusion rules
└── README.md                      # Comprehensive project documentation
```

---

## 10. Installation and Setup Instructions

### Prerequisites
- **Node.js**: Version 18+ (tested on v20.20.2)
- **Python**: Version 3.10+ (tested on Python 3.14.4)
- **Compilers** (Optional for local code execution):
  - Python (`python`)
  - Node.js (`node`)
  - C++ Compiler (`g++` or `gcc`)
  - Java Compiler & Runtime (`javac`, `java`)

### Step 1: Clone or Navigate to Project
```powershell
cd C:\PairMind
```

### Step 2: Backend Setup
```powershell
cd C:\PairMind\backend

# Install Python dependencies (including official google-genai SDK)
python -m pip install -r requirements.txt

# (Optional) Configure Gemini API Key in .env
# Copy example configuration:
Copy-Item .env.example .env
# Set your Gemini API key in .env:
# GEMINI_API_KEY=your_gemini_api_key
# GEMINI_MODEL=gemini-3.8-flash

# Run comprehensive test suites (all 36 unit and integration tests)
python -m unittest discover -s . -p "test_*.py"

# Start the Flask + Socket.IO backend server (runs on http://localhost:5000)
python app.py
```

### Step 3: Frontend Setup
Open a second terminal window:
```powershell
cd C:\PairMind\frontend

# Install dependencies (already installed if cloned)
npm install

# Start the Vite development server (runs on http://localhost:5173)
npm run dev
```

Open your browser to: **`http://localhost:5173`**

---

## 11. Demonstration Walkthrough

PairMind is designed for an impressive, seamless live project demonstration:

1. **Sign In with Demo Accounts**:
   - Go to `http://localhost:5173/login`.
   - Click **Vardaan Arora** under *Project Demonstration Quick Login* to authenticate as the Project Owner.
2. **Create a Collaborative Project**:
   - On the Dashboard, click **Create New Project**.
   - Enter name (e.g. `Algorithms Showcase`), choose language (e.g. `Python`), and click **Create & Open**.
3. **Open Workspace & Copy Room Code**:
   - The workspace loads with Monaco Editor and template files (`main.py`, `README.md`).
   - In the top header, click the **Room: [CODE]** badge to copy the unique room invitation code.
4. **Join from a Second Browser Window (Collaborator)**:
   - Open an Incognito window or second browser (Chrome, Edge, Firefox).
   - Go to `http://localhost:5173/login` and click **Soumya Sinha** to log in as a collaborator.
   - Click **Join Collaboration Room**, paste the Room Code, and enter the workspace.
5. **Demonstrate Real-Time Synchronization & Live Cursors**:
   - Position both browser windows side-by-side.
   - Type code in Window 1 &rarr; it instantly reflects in Window 2.
   - Move the cursor in Window 1 &rarr; Window 2 displays a colored cursor line and nametag flag: `Vardaan — main.py — Line X`.
   - Check the **Active Participants** table in the right sidebar &rarr; live activity updates to `Editing` or `Viewing`.
6. **Demonstrate Role-Based Access Control (RBAC)**:
   - In Window 1 (Owner), click **Manage Participants**.
   - Select **Soumya Sinha** from the list.
   - Change her role from `EDITOR` to `VIEWER` and click **Save Permissions**.
   - Look at Window 2 (Soumya):
     - An instant banner appears: *"You have read-only access to this project."*
     - The Monaco Editor immediately becomes non-editable (`readOnly: true`).
     - The *Run Code* and *Create File* buttons become locked.
     - Any direct API attempt to modify files returns `403 Forbidden`.
7. **Execute Programs**:
   - In Window 1 (Owner), click **Run Code** in the bottom terminal panel.
   - The program compiles and executes in an isolated subprocess; stdout and execution time are displayed.
8. **Test AI Assistant**:
   - Click the **AI** tab in the right sidebar.
   - Click **Explain Code** or **Find Bugs** &rarr; educational explanations are generated.
9. **Push to GitHub**:
   - In the top header, click **Push to GitHub**.
   - Enter your Personal Access Token, choose or create a repository, review files, and confirm push.
   - Click the resulting link to view the newly committed files directly on GitHub.
10. **Test Agile Kanban & Milestone Management**:
    - Click **Tasks** in the header or navigate to `/projects/:id/management`.
    - Create, drag, and drop tasks between *To Do*, *In Progress*, *In Review*, and *Done*.
    - Link milestones and observe task-derived progress calculations.
11. **View Real SQLite Team Analytics**:
    - Click **Analytics** in the header or navigate to `/projects/:id/analytics`.
    - Explore SVG donut charts, priority distribution bars, and 30-day velocity trends.
12. **Generate Technical Documentation**:
    - Click **Docs** in the header or navigate to `/projects/:id/docs`.
    - Select documentation templates, run AI generation, and click **Save to Workspace Files** to add it to Monaco file tree.
13. **Explore the Plugin & Extension System**:
    - Click **Plugins** in the top navbar or navigate to `/plugins`.
    - Browse available extensions with category filters (Development Tools, Productivity, QA, Documentation).
    - Review permission requests before installing plugins.
    - Click **Launch** on:
      - *Code Formatter*: format Python, JavaScript, HTML, CSS, JSON, or SQL.
      - *Markdown Live Preview*: interactive scratchpad with GFM alert callouts and word count.
      - *Pomodoro Timer*: interval productivity timer with audio chime.
      - *Release Checklist*: software deployment readiness checklist.
      - *JSON Formatter*: beautify, minify, and validate JSON payloads.
14. **Customize Application Settings Hub**:
    - Click **Settings** in the top navbar or navigate to `/settings`.
    - Explore 10 distinct categories: Appearance, Account, Editor, Workspace, Notifications, Privacy, AI, GitHub, Accessibility, and Data & Storage.
    - Switch themes between Light, Dark, and System and select custom accent colors; observe instant UI and Monaco editor theme adaptation.
    - Export settings as JSON, import configurations, or restore defaults.
15. **Inspect Developer Profile & Own Works**:
    - Click your avatar in the navbar or navigate to `/profile`.
    - Switch color avatar presets and update display name.
    - View all owned repositories, joined collaborative projects with role tags, assigned tasks across all projects, authored technical documentation, and personal activity history.

---

## 12. Suggested Team Roles & Responsibilities

For an academic group of four students:

| Team Member | Academic Role | Responsibilities |
|---|---|---|
| **Vardaan Arora** | Team Lead & Real-Time Sync | Socket.IO architecture, room management, live presence synchronization, debounce-saving algorithms, project presentation. |
| **Soumya Sinha** | Frontend & Monaco Specialist | React SPA layout, Monaco Editor integration, remote cursor decorations (`deltaDecorations`), syntax highlighting, responsive CSS. |
| **Shreya Kumari** | Backend & Security Engineer | Flask REST API routes, SQLite SQLAlchemy relational schema, JWT authentication, backend RBAC enforcement engine. |
| **Syed Saif** | Media & Integrations Engineer | WebRTC peer-to-peer audio/video calling, subprocess multi-language code runner, AI service abstraction, GitHub REST API tree commits. |

---

## 13. Known Limitations & Future Enhancements

### Known Limitations
- **Subprocess Code Execution Sandbox**: The execution engine uses local subprocess execution with strict timeouts (7s). In a commercial enterprise environment, an isolated Docker container or gVisor sandbox should be utilized.
- **WebRTC Mesh Scaling**: The peer-to-peer mesh topology works well for small project teams (2–6 developers). For large enterprise rooms (20+ callers), a Selective Forwarding Unit (SFU) like Mediasoup or LiveKit would be required.

### Future Enhancements
- CRDT/OT Conflict-Free Editing (e.g., Yjs or Automerge) for seamless offline editing and multi-way branch merges.
- Dockerized remote code execution containers with network sandboxing and resource quotas.
- Project export as downloadable `.zip` archives.
