# CodeArena — Project Overview & Architecture

## 1. Project Architecture

CodeArena follows a **decoupled client-server architecture** consisting of three main layers:

1. **Frontend Client (React + Vite + Tailwind CSS)** — Runs in the student's mobile or desktop browser and communicates with the backend exclusively via JSON over HTTP REST APIs.
2. **Backend API Server (Java 21 + Spring Boot 3.x)** — Exposes RESTful endpoints, validates requests, enforces authentication and business rules (XP calculation, submission handling, filtering), and persists data through Spring Data JPA.
3. **Relational Database (MySQL — `codearena_db`)** — Stores users, subjects, problems, test cases, submissions, and XP progress.

```text
[ Mobile / Desktop Browser ]
     React + Axios
           |
           |  HTTP / JSON (REST API + CORS)
           v
[ Spring Boot Backend (:8080) ]
     Controllers -> Services -> Repositories (JPA)
           |
           |  JDBC
           v
[ MySQL Database (:3306 / codearena_db) ]
```

---

## 2. Layer Responsibilities

### Frontend Responsibilities (`frontend/`)
- Render a responsive, mobile-first user interface usable on smartphones (360px+) and desktops.
- Handle client-side routing between pages with React Router.
- Fetch and submit data to the Spring Boot backend using Axios.
- Display clear loading, success, and error states based on real API responses.
- Keep demonstration/UI config cleanly separated from server-backed domain state.

### Backend Responsibilities (`backend/`)
- Expose versioned/structured `/api/**` REST endpoints.
- Validate incoming payloads using Spring Validation annotations.
- Configure CORS so authorized frontend origins can call the API safely.
- Orchestrate domain logic in service classes (authentication, problem filtering, submission evaluation, XP awarding, leaderboard ranking).
- Manage database access via Spring Data JPA repositories without leaking persistence entities directly when DTOs are appropriate.

### Database Responsibilities (`codearena_db`)
- Persist normalized, relational data with clear foreign-key relationships.
- Ensure data integrity (unique emails/usernames, valid subject references, submission history).
- Support adding new subjects as data rows rather than requiring schema changes or application rebuilds.

---

## 3. How Subjects and Problems Will Eventually Relate

CodeArena is designed so new technical subjects can be added dynamically without rebuilding the application:

- A **`subjects`** table will store each subject (`id`, `slug`, `name`, `category`, `description`, `is_active`).
- A **`problems`** table will reference `subjects` via a **many-to-one foreign key** (`subject_id -> subjects.id`).
- Each problem will store its `difficulty` (`EASY`, `MEDIUM`, `HARD`), problem statement, constraints, sample input/output, and `xp_reward`.
- Adding a new subject (such as *Cloud Computing* or *SQL*) simply means inserting a new `Subject` record and associating `Problem` records with its `subject_id` — the same API endpoints (`/api/subjects`, `/api/subjects/{slug}/problems?difficulty=...`) and frontend views automatically work for every subject.

---

## 4. Planned Development Phases (10-Day Roadmap)

| Phase | Focus |
| :--- | :--- |
| **Day 1 (Completed)** | Repository structure, Spring Boot 3.x + Java 21 backend, `/api/health`, MySQL env config, CORS, React + Vite + Tailwind mobile-first dashboard, documentation. |
| **Days 2–3** | Subject & Problem domain model (`Subject`, `Problem`, `TestCase`), JPA repositories, seed data, and public problem browsing + difficulty filtering APIs and UI. |
| **Days 4–5** | Student registration & login, password hashing, JWT authentication, and protected routes. |
| **Days 6–7** | Online code editor interface, solution submission pipeline, code execution / test case verification, and verdict feedback. |
| **Days 8–9** | XP rewards (preventing duplicate XP farming), student progress profile, and subject/global leaderboard. |
| **Day 10** | End-to-end testing across mobile and desktop viewports, bug fixes, documentation polish, and final deployment/demo prep. |
