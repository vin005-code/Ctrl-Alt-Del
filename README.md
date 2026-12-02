Ctrl-Alt-Del

Ctrl-Alt-Del is an AI-driven workflow and agent automation platform that connects an interactive React web interface with a Python backend, intelligent agents, custom tools, and n8n automation pipelines to execute multi-step tasks and manage workflows from one place.

Note: Customize the specific domain or use case above (e.g., system recovery, task automation, incident triage, or AI assistant workflows) to match your exact goal.

What This Project Does

Orchestrates AI Agents & Multi-Step Workflows: Uses dedicated agent (backend/app/agents/) and workflow (backend/app/workflows/) modules to break down user requests, coordinate decision-making, and run multi-step processes automatically.

Executes Modular Tools & Services: Equips agents and workflows with reusable actions (backend/app/tools/) and core business logic (backend/app/services/) exposed through a structured REST API (backend/app/api/).

Automates External Pipelines with n8n: Integrates pre-built workflow definitions (n8n/workflows/) to trigger and automate background tasks or third-party integrations alongside the core backend.

Provides a Real-Time Web Dashboard: Delivers a responsive React + Vite frontend (frontend/src/App.jsx) where users can trigger workflows, interact with agents, and monitor outputs.

Persists Data Locally: Stores application records, state, and history in a lightweight SQLite database (data/ctrl_alt_del.db).

How Everything Connects

User Interface (frontend/): Users interact with the React web app, which sends requests to the backend API.

API & Core Logic (backend/app/api/, services/, models/): The backend receives and validates incoming requests, applies business logic, and reads/writes data to data/ctrl_alt_del.db.

Agents, Workflows & Tools (backend/app/agents/, workflows/, tools/): For complex tasks, the backend delegates execution to agents and workflows that invoke specialized tools to complete actions.

External Automation (n8n/workflows/): Automated workflows in n8n handle event-driven pipelines and external service integrations.

Project Structure

Ctrl-Alt-Del/
├── frontend/               # React + Vite web application (App.jsx, main.jsx)
├── backend/
│   ├── app/
│   │   ├── agents/         # AI/task agent orchestration
│   │   ├── workflows/      # Multi-step execution pipelines
│   │   ├── tools/          # Actionable functions used by agents/workflows
│   │   ├── services/       # Core business logic and database operations
│   │   ├── api/            # HTTP endpoints and route handlers
│   │   ├── models/         # Data schemas and validation models
│   │   ├── core/           # App configuration and shared utilities
│   │   └── main.py         # Backend entry point
│   ├── tests/              # Automated backend tests
│   └── test_docker.py      # Docker verification script
├── n8n/workflows/          # Exported n8n automation workflows
├── data/ctrl_alt_del.db    # Local SQLite database
├── docker/                 # Container build configurations
└── docker-compose.yml      # Multi-service container setup


Quick Start

Run with Docker

docker compose up --build


Run Locally

Backend:

source .venv/bin/activate
cd backend
python -m app.main


Frontend:

cd frontend
npm install
npm run dev


n8n (Optional): Start n8n locally and import the workflows from n8n/workflows/.
