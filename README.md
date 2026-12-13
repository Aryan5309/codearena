# CodeArena

CodeArena is a multi-subject coding practice platform built for college students. Unlike platforms focused solely on Data Structures and Algorithms, CodeArena is designed to support practice across multiple technical subjects — including DSA, Java, C, C++, Python, HTML, CSS, JavaScript, DBMS, Operating Systems, and Computer Networks.

> **Current Status:** Day 1 Foundation Setup (Backend health API, MySQL environment configuration, responsive React landing/dashboard UI, and project documentation).

---

## Project Purpose

Many students learn programming and computer science concepts across several languages and core subjects, often using mobile devices. CodeArena aims to provide a single, mobile-friendly practice environment where students can select a subject, solve structured problems at Easy/Medium/Hard difficulty levels, test code against automated cases, earn XP, and track progress.

---

## Technology Stack

### Backend
- **Java 21**
- **Spring Boot 3.5.x** (Maven with Maven Wrapper)
- **Spring Web** (REST APIs)
- **Spring Data JPA** (Database ORM layer)
- **MySQL Driver** (`mysql-connector-j`)
- **Spring Validation** (Input validation)

### Frontend
- **React 19** + **Vite**
- **JavaScript**
- **Tailwind CSS** (`@tailwindcss/vite`)
- **React Router** (`react-router-dom`)
- **Axios** (HTTP client)
- **Lucide React** (Icons)

### Database & Tooling
- **MySQL** (`codearena_db`)
- **Git & GitHub**
- **Postman**

---

## Day 1 Completed Features

- **Project structure** organized into `backend/`, `frontend/`, `docs/`, `README.md`, and `.gitignore`.
- **Spring Boot 3.x backend** (`com.codearena`) configured with Java 21, Spring Web, Spring Data JPA, MySQL Connector/J, and Spring Validation.
- **Health Check REST API** at `GET /api/health` returning:
  ```json
  {
    "status": "UP",
    "message": "CodeArena backend is running"
  }
  ```
- **Environment-based MySQL configuration** using environment variables (`DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USERNAME`, `DB_PASSWORD`) without hardcoded secrets.
- **CORS configuration** allowing requests from the local React development server (`http://localhost:5173`).
- **Mobile-first React + Vite + Tailwind CSS frontend** featuring:
  - Responsive navigation bar (mobile menu + desktop links)
  - Platform introduction
  - Interactive subject selection preview using static Day 1 demonstration data (clearly separated from database records)
  - Live backend connection status panel calling `http://localhost:8080/api/health` via Axios with loading, connected, and error states.

---

## Project Folder Structure

```text
codearena/
├── backend/
│   ├── .mvn/wrapper/
│   ├── src/
│   │   ├── main/
│   │   │   ├── java/com/codearena/
│   │   │   │   ├── CodearenaBackendApplication.java
│   │   │   │   ├── config/CorsConfig.java
│   │   │   │   ├── controller/HealthController.java
│   │   │   │   └── dto/HealthResponse.java
│   │   │   └── resources/application.properties
│   │   └── test/java/com/codearena/
│   │       ├── CodearenaBackendApplicationTests.java
│   │       └── controller/HealthControllerTest.java
│   ├── mvnw
│   ├── mvnw.cmd
│   └── pom.xml
├── frontend/
│   ├── src/
│   │   ├── components/
│   │   │   ├── BackendStatusPanel.jsx
│   │   │   ├── Navbar.jsx
│   │   │   └── SubjectExplorer.jsx
│   │   ├── data/
│   │   │   └── demoSubjects.js
│   │   ├── pages/
│   │   │   ├── HomePage.jsx
│   │   │   └── RoadmapPage.jsx
│   │   ├── services/
│   │   │   └── api.js
│   │   ├── App.jsx
│   │   ├── index.css
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
├── docs/
│   └── PROJECT_OVERVIEW.md
├── .gitignore
└── README.md
```

---

## Prerequisites

- **Java Development Kit (JDK) 21**
- **Node.js (v18+ / v20+)** and **npm**
- **MySQL 8.x** (for local database connection)

---

## MySQL Database Setup

1. Install and start your local MySQL server on port `3306`.
2. Open MySQL client (or MySQL Workbench) and create the database:
   ```sql
   CREATE DATABASE IF NOT EXISTS codearena_db;
   ```
3. (Optional) Create a dedicated MySQL user for local development, or use your local MySQL user credentials via environment variables.

---

## Required Environment Variables

Set these environment variables in your terminal before running the backend (never commit passwords to Git):

| Variable | Description | Default Value |
| :--- | :--- | :--- |
| `DB_HOST` | MySQL host address | `localhost` |
| `DB_PORT` | MySQL port | `3306` |
| `DB_NAME` | MySQL database name | `codearena_db` |
| `DB_USERNAME` | MySQL username | `root` |
| `DB_PASSWORD` | MySQL password | *(empty)* |
| `SERVER_PORT` | Backend HTTP port | `8080` |
| `CORS_ALLOWED_ORIGINS` | Allowed frontend origin(s) | `http://localhost:5173` |

### Optional Frontend Environment Variable

| Variable | Description | Default Value |
| :--- | :--- | :--- |
| `VITE_API_BASE_URL` | Backend base URL used by Axios | `http://localhost:8080` |

---

## Installation & Running the Application

### 1. Run the Backend (Spring Boot)

In PowerShell (Windows):

```powershell
cd backend
$env:DB_HOST="localhost"
$env:DB_PORT="3306"
$env:DB_NAME="codearena_db"
$env:DB_USERNAME="root"
$env:DB_PASSWORD="your_mysql_password"
.\mvnw.cmd spring-boot:run
```

On macOS/Linux:

```bash
cd backend
export DB_HOST=localhost
export DB_PORT=3306
export DB_NAME=codearena_db
export DB_USERNAME=root
export DB_PASSWORD=your_mysql_password
./mvnw spring-boot:run
```

The backend API will run at `http://localhost:8080`. Test it at `http://localhost:8080/api/health`.

### 2. Run the Frontend (React + Vite)

In a second terminal:

```bash
cd frontend
npm install
npm run dev
```

*(On Windows PowerShell if `npm.ps1` is restricted by execution policy, use `npm.cmd install` and `npm.cmd run dev`.)*

The frontend will run at `http://localhost:5173`.
