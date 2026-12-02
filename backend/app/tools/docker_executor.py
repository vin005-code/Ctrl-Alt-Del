
import asyncio
import tempfile
import uuid
from pathlib import Path


DOCKER_IMAGE = "python:3.12-alpine"
TIMEOUT_SECONDS = 15
CLEANUP_TIMEOUT_SECONDS = 5
MAX_CODE_SIZE = 50_000


async def execute_python(code: str) -> dict:
    if not code.strip():
        return {
            "success": False,
            "output": "",
            "error": "Code cannot be empty."
        }

    if len(code.encode("utf-8")) > MAX_CODE_SIZE:
        return {
            "success": False,
            "output": "",
            "error": "Code exceeds the 50 KB limit."
        }

    container_name = f"ctrl-alt-del-{uuid.uuid4().hex[:12]}"

    with tempfile.TemporaryDirectory() as temp_dir:
        code_file = Path(temp_dir) / "main.py"
        code_file.write_text(code, encoding="utf-8")

        command = [
            "docker", "run",
            "--name", container_name,
            "--network", "none",
            "--memory", "128m",
            "--cpus", "0.5",
            "--pids-limit", "64",
            "--read-only",
            "--tmpfs", "/tmp:rw,noexec,nosuid,size=16m",
            "--user", "1000:1000",
            "--security-opt", "no-new-privileges",
            "--cap-drop", "ALL",
            "--mount",
            f"type=bind,source={temp_dir},target=/code,readonly",
            "--workdir", "/code",
            "-e", "PYTHONDONTWRITEBYTECODE=1",
            DOCKER_IMAGE,
            "python", "/code/main.py"
        ]

        process = None

        try:
            process = await asyncio.create_subprocess_exec(
                *command,
                stdout=asyncio.subprocess.PIPE,
                stderr=asyncio.subprocess.PIPE
            )

            stdout, stderr = await asyncio.wait_for(
                process.communicate(),
                timeout=TIMEOUT_SECONDS
            )

            return {
                "success": process.returncode == 0,
                "output": stdout.decode("utf-8", errors="replace")[:10000],
                "error": stderr.decode("utf-8", errors="replace")[:10000]
            }

        except asyncio.TimeoutError:
            return {
                "success": False,
                "output": "",
                "error": f"Execution timed out after {TIMEOUT_SECONDS} seconds."
            }

        except FileNotFoundError:
            return {
                "success": False,
                "output": "",
                "error": "Docker CLI was not found."
            }

        except Exception as error:
            return {
                "success": False,
                "output": "",
                "error": str(error)
            }

        finally:
            if process and process.returncode is None:
                process.kill()
                await process.wait()

            # Remove the container, including after a timeout.
            cleanup = await asyncio.create_subprocess_exec(
                "docker", "rm", "-f", container_name,
                stdout=asyncio.subprocess.DEVNULL,
                stderr=asyncio.subprocess.DEVNULL
            )
            try:
                await asyncio.wait_for(
                    cleanup.wait(),
                    timeout=CLEANUP_TIMEOUT_SECONDS
                )
            except asyncio.TimeoutError:
                cleanup.kill()
                await cleanup.wait()
