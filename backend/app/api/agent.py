
import uuid

from fastapi import APIRouter
from pydantic import BaseModel

from backend.app.services.ollama_service import generate_response

from backend.app.services.database_service import (
    save_conversation,
    get_conversation,
    get_chats,
    rename_chat,
    delete_chat,
    create_task,
    update_task,
    get_tasks
)

from backend.app.agents.domain_guard import is_coding_related
from backend.app.tools.docker_executor import execute_python

from backend.app.tools.project_analyzer import (
    analyze_project,
    analyze_project_with_ai
)

from backend.app.services.workflow_service import trigger_project_analysis


router = APIRouter(
    prefix="/api/agent",
    tags=["Agent"]
)


# -----------------------------------------
# REQUEST MODELS
# -----------------------------------------

class AgentRequest(BaseModel):
    prompt: str
    project_path: str = "Ctrl-Alt-Del"
    session_id: str | None = None


class ExecuteRequest(BaseModel):
    code: str


class WorkflowRequest(BaseModel):
    workflow: str
    project_path: str


class AnalyzeProjectRequest(BaseModel):
    project_path: str


class RenameChatRequest(BaseModel):
    title: str


# -----------------------------------------
# PROJECT ANALYSIS DETECTION
# -----------------------------------------

def wants_project_analysis(prompt: str) -> bool:

    prompt = prompt.lower()

    keywords = [
        "analyze my project",
        "analyse my project",
        "analyze the project",
        "analyse the project",
        "project analysis",
        "analyze this project",
        "analyse this project"
    ]

    return any(keyword in prompt for keyword in keywords)


# -----------------------------------------
# AI CHAT
# -----------------------------------------

@router.post("/ask")
async def ask_agent(request: AgentRequest):

    session_id = request.session_id or str(uuid.uuid4())
    prompt = request.prompt

    save_conversation(session_id, "user", prompt)

    if not is_coding_related(prompt):

        answer = (
            "Sorry, Ctrl+Alt+Del only handles "
            "coding and technology-related questions."
        )

        save_conversation(session_id, "assistant", answer)

        return {
            "session_id": session_id,
            "prompt": prompt,
            "response": answer
        }

    if wants_project_analysis(prompt):

        task_id = create_task(
            "project-analysis",
            request.project_path
        )

        result = await trigger_project_analysis(
            request.project_path
        )

        task_status = (
            "completed"
            if result.get("success")
            else "failed"
        )

        update_task(task_id, task_status, str(result))

        answer = result.get(
            "ai_analysis",
            result.get("message", str(result))
        )

        save_conversation(session_id, "assistant", answer)

        return {
            "session_id": session_id,
            "prompt": prompt,
            "action": "project-analysis",
            "task_id": task_id,
            "result": result
        }

    answer = await generate_response(prompt)

    save_conversation(session_id, "assistant", answer)

    return {
        "session_id": session_id,
        "prompt": prompt,
        "action": "ollama",
        "response": answer
    }


# -----------------------------------------
# CODE EXECUTION
# -----------------------------------------

@router.post("/execute")
async def execute_code(request: ExecuteRequest):

    task_id = create_task("code-execution", request.code)

    result = await execute_python(request.code)

    update_task(
        task_id,
        "completed" if result.get("success") else "failed",
        str(result)
    )

    return {
        "task_id": task_id,
        **result
    }


# -----------------------------------------
# N8N WORKFLOW
# -----------------------------------------

@router.post("/workflow")
async def run_workflow(request: WorkflowRequest):

    if request.workflow != "project-analysis":

        return {
            "status": "error",
            "message": "Workflow not allowed."
        }

    task_id = create_task(
        request.workflow,
        request.project_path
    )

    result = await trigger_project_analysis(
        request.project_path
    )

    update_task(
        task_id,
        "completed" if result.get("success") else "failed",
        str(result)
    )

    return {
        "task_id": task_id,
        **result
    }


# -----------------------------------------
# PROJECT ANALYSIS
# -----------------------------------------

@router.post("/analyze-project")
async def analyze_project_endpoint(
    request: AnalyzeProjectRequest
):
    return await analyze_project(request.project_path)


@router.post("/analyze-project-ai")
async def analyze_project_ai_endpoint(
    request: AnalyzeProjectRequest
):
    return await analyze_project_with_ai(request.project_path)


# -----------------------------------------
# ALL SAVED CHATS
# -----------------------------------------

@router.get("/chats")
async def list_chats():

    return {
        "chats": get_chats()
    }


# -----------------------------------------
# RENAME A CHAT
# -----------------------------------------

@router.put("/chats/{session_id}")
async def rename_chat_endpoint(
    session_id: str,
    request: RenameChatRequest
):

    success = rename_chat(
        session_id,
        request.title
    )

    if not success:
        return {
            "status": "error",
            "message": "Chat not found or title is empty."
        }

    return {
        "status": "success",
        "message": "Chat renamed successfully."
    }


# -----------------------------------------
# DELETE A CHAT
# -----------------------------------------

@router.delete("/chats/{session_id}")
async def delete_chat_endpoint(session_id: str):

    success = delete_chat(session_id)

    if not success:
        return {
            "status": "error",
            "message": "Chat not found."
        }

    return {
        "status": "success",
        "message": "Chat deleted successfully."
    }


# -----------------------------------------
# MESSAGES OF ONE CHAT
# -----------------------------------------

@router.get("/history/{session_id}")
async def conversation_history(session_id: str):

    return {
        "session_id": session_id,
        "messages": get_conversation(session_id)
    }


# -----------------------------------------
# AGENT TASK HISTORY
# -----------------------------------------

@router.get("/tasks")
async def task_history():

    return {
        "tasks": get_tasks()
    }
