
import httpx

OLLAMA_URL = "http://localhost:11434/api/chat"
MODEL_NAME = "qwen2.5-coder:7b"


async def generate_response(prompt: str) -> str:
    """
    Send a prompt to the local Ollama model
    and return its response.
    """

    payload = {
        "model": MODEL_NAME,
        "messages": [
            {
                "role": "user",
                "content": prompt
            }
        ],
        "stream": False
    }

    try:
        async with httpx.AsyncClient(timeout=180.0) as client:
            response = await client.post(
                OLLAMA_URL,
                json=payload
            )

            response.raise_for_status()

            result = response.json()

            return result["message"]["content"]

    except httpx.ConnectError:
        return "Error: Ollama is not running."

    except httpx.HTTPStatusError as error:
        return f"Ollama API error: {error.response.status_code}"

    except httpx.RequestError as error:
        return f"Connection error: {str(error)}"

