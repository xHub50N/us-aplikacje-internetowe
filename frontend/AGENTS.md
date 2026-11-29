# Frontend — Antigravity Agent Guidelines

## 1. Project Overview & Role
This subproject is the React Single Page Application (SPA) for the multi-user project and task management system.
It provides a user interface for authentication, project creation, project team member collaboration, and task tracking (priorities, due dates, filters, inline status toggling, and user assignment).

## 2. Tech Stack
- **Library & Framework**: React 19 (`react@^19.3.1`, `react-dom@^19.3.1`)
- **Language**: TypeScript (`typescript@^4.9.5`)
- **Icons**: `lucide-react` (all system emojis replaced with vector Lucide icons)
- **Tooling**: Create React App / `react-scripts@5.0.1`
- **Styling**: Pure Dark Mode CSS (`App.css`, `index.css`), Slate 950/900 palette, modern CSS variables, responsive flexbox/grid layout (inspired by Linear & Jira)
- **Testing**: Jest, `@testing-library/react`, `@testing-library/jest-dom`
- **State Management**: React component state (`useState`, `useEffect`, `useCallback`) and custom API client

## 3. Directory Structure
```
frontend/
├── public/                 # Static assets, HTML template (index.html)
├── src/
│   ├── api.ts              # Central typed API client with silent token refresh
│   ├── App.tsx             # Main container component (manages auth, projects, tasks, modals)
│   ├── App.css             # Main stylesheet (badges, cards, modal, filter pills, responsive grid)
│   ├── index.css           # Global resets and root CSS variables
│   ├── index.tsx           # React DOM root entrypoint
│   ├── setupTests.ts       # Jest DOM testing setup
│   ├── App.test.tsx        # Basic smoke tests
│   └── reportWebVitals.ts  # Performance metrics
├── Dockerfile              # Container definition for frontend (port 3000)
├── tsconfig.json           # Frontend TypeScript configuration
└── package.json            # Dependencies and npm scripts
```

## 4. API Client & Auth Architecture (`src/api.ts`)
- **Base URL**: Configured via `REACT_APP_API_URL` (default: `http://localhost:3001/api`).
- **Token Management**:
  - `token` (JWT access token) and `refreshToken` stored in `localStorage`.
  - `setTokens({ token, refreshToken })` updates or clears tokens.
  - Automatic `Authorization: Bearer <token>` header injection on all authenticated requests.
- **Silent Refresh Interception**:
  - The `request<T>()` function intercepts `401 Unauthorized` responses (except `/auth/*` endpoints).
  - It automatically attempts `POST /auth/refresh` using the stored `refreshToken`.
  - On success, it updates `localStorage` with the new token pair and retries the original request seamlessly.
  - On failure, it clears tokens, redirecting the user back to the login screen.
- **Typed Models Exported**:
  - `User`: `{ id, email, name, createdAt }`
  - `Project`: `{ id, name, description?, createdAt, userId, user?, members?, _count? }`
  - `ProjectMember`: `{ id, role: 'OWNER' | 'MEMBER', userId, user: { id, email, name }, createdAt }`
  - `Task`: `{ id, title, description?, completed, priority: 'LOW' | 'MEDIUM' | 'HIGH', dueDate?, projectId, userId, assignedToId?, assignedTo?, user?, createdAt }`
  - `PaginatedResponse<T>`: `{ items: T[], total: number, page: number, limit: number, totalPages: number }`
  - `TaskQueryParams`: typed filtering options (`projectId`, `completed`, `priority`, `search`, `assignedToId`, `assignedToMe`, `sortBy`, `sortOrder`, `page`, `limit`).

## 5. UI Features & Components (`src/App.tsx`)
- **Authentication**:
  - Tabbed Login & Register cards.
  - Form validation and inline error message presentation.
  - Header displays active user name and "Wyloguj" (Logout) action.
- **Projects Section**:
  - Displays list of user's projects with badges (`Właściciel` vs `Członek`, member count).
  - Add Project form (name, optional description).
  - Edit Project modal (owner only, updates name and description).
  - Manage members modal (`👥` button):
    - Lists all project members with their roles.
    - Owner can invite new members by entering their registered email.
    - Owner can remove members; non-owners can choose "Opuść projekt" (Leave project).
  - Delete project (restricted to owner with custom confirmation dialog).
- **Project Statistics & Progress Bar**:
  - Visual progress bar showing % of completed tasks for current view or selected project.
  - Summary badges: active tasks, completed tasks, priority distribution (`HIGH`, `MEDIUM`, `LOW`), and overdue alerts.
  - Project description banner when an active project is selected.
- **Tasks Section**:
  - **Pagination**:
    - Configurable page size (5, 10, 20, 50 tasks per page).
    - Page navigation buttons (`«`, `‹ Poprzednia`, dynamic page numbers with ellipsis, `Następna ›`, `»`).
    - Summary label showing currently displayed range (e.g. `Wyświetlono 1–10 z 24 zadań`).
    - Automatic page reset to 1 on any filter or search query change.
  - **Filters**:
    - Filter by project dropdown.
    - Filter by completion status (`Wszystkie`, `Do zrobienia`, `Ukończone`).
    - Filter by priority pills (`LOW`, `MEDIUM`, `HIGH`).
    - Search text input (searches title and description).
    - "📌 Przypisane do mnie" quick toggle button (`assignedToMe`).
  - **Create Task Form**:
    - Grid layout: project select, title, priority select, due date picker, and assignee dropdown (dynamically populated with members of the chosen project).
  - **Edit Task Modal (`editingTask`)**:
    - Triggered by `✏️` button on any task item.
    - Full editing of title, description, project, priority, due date (with clear button), assignee, and completion status.
  - **Task Cards**:
    - Checkbox to toggle completion status (`PATCH /api/tasks/:id`).
    - Priority pill with distinct colors (`LOW` green, `MEDIUM` yellow/orange, `HIGH` red).
    - Project badge and task author tag.
    - Inline assignee `<select>` dropdown to change or assign task directly on the card.
    - Due date label with visual `.task-overdue` styling if the date has passed and task is incomplete.
    - Edit button (`✏️`) and Delete button (`✕`, protected by confirmation dialog).
- **Feedback & Notifications**:
  - Floating Toast notification system (auto-dismissing green/red/blue alerts).
  - Custom styled confirmation dialog (`ConfirmModal`) replacing native `window.confirm`.

## 6. Development & Build Commands
- Start dev server: `npm start` (opens `http://localhost:3000`)
- Run tests: `npm test`
- Build for production: `npm run build` (outputs to `build/`)

## 7. Agent Guidelines & Best Practices
- **TypeScript Type Safety**: Ensure all data models and API response mappings conform to interfaces in `src/api.ts`.
- **UI & UX Consistency**:
  - Match the styling rules defined in `src/App.css` (e.g. `.badge`, `.btn`, `.modal-overlay`, `.task-card`).
  - Keep responsive layout intact (mobile friendly flex/grid wraps).
- **Silent Auth Flow**: Avoid manual re-authentication logic inside UI components; rely on `src/api.ts` transparent refresh mechanism.
- Always run `npm run build` from the `frontend/` folder after making changes to verify TypeScript and build health.
