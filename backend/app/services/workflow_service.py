
import os

import httpx
from dotenv import load_dotenv

load_dotenv()

N8N_WEBHOOK_URL = os.getenv(
    "N8N_WEBHOOK_URL",
    "http://127.0.0.1:5678/webhook/project-analysis"
)


async def trigger_project_analysis(project_path: str) -> dict:
    payload = {
        "project_path": project_path
    }

    try:
        async with httpx.AsyncClient(
            timeout=120.0,
            trust_env=False
        ) as client:

            response = await client.post(
                N8N_WEBHOOK_URL,
                json=payload
            )

            response.raise_for_status()

            return response.json()

    except httpx.RequestError as error:
        return {
            "status": "error",
            "message": f"{type(error).__name__}: {repr(error)}"
        }

    except httpx.HTTPStatusError as error:
        return {
            "status": "error",
            "message": f"n8n returned HTTP {error.response.status_code}",
            "details": error.response.text[:1000]
        }

    except ValueError as error:
        return {
            "status": "error",
            "message": f"Invalid response from n8n: {str(error)}"
        }
