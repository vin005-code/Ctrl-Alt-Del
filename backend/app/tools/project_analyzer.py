
import os
from pathlib import Path

from backend.app.services.ollama_service import generate_response


ALLOWED_ROOT = Path.home() / "Downloads"

IGNORED_DIRS = {
    ".git", ".venv", "venv", "node_modules",
    "__pycache__", ".next", "dist", "build",
    ".idea", ".vscode"
}

ALLOWED_EXTENSIONS = {
    ".py", ".js", ".jsx", ".ts", ".tsx",
    ".java", ".cpp", ".c", ".h", ".html",
    ".css", ".json", ".md", ".sql"
}

MAX_FILES = 100
MAX_FILE_SIZE = 50_000
MAX_TOTAL_CONTENT = 60_000


async def analyze_project(project_path: str) -> dict:

    requested = Path(project_path).expanduser()

    if not requested.is_absolute():
        requested = ALLOWED_ROOT / requested

    root = requested.resolve()

    try:
        root.relative_to(ALLOWED_ROOT.resolve())
    except ValueError:
        return {
            "success": False,
            "error": "Project path is not allowed."
        }

    if not root.is_dir():
        return {
            "success": False,
            "error": "Project directory not found."
        }

    files = []
    languages = set()
    source_contents = []
    total_content = 0

    for current, dirs, filenames in os.walk(root):

        dirs[:] = [
            directory for directory in dirs
            if directory not in IGNORED_DIRS
        ]

        for filename in filenames:

            path = Path(current) / filename

            relative_path = str(path.relative_to(root))
            files.append(relative_path)

            extension = path.suffix.lower()

            if extension not in ALLOWED_EXTENSIONS:
                continue

            # Never inspect environment files or likely secrets.
            if filename.lower() in {
                ".env", ".env.local", ".env.production",
                "secrets.json", "credentials.json"
            }:
                continue

            try:
                if path.is_symlink() or not path.is_file():
                    continue

                if path.stat().st_size > MAX_FILE_SIZE:
                    continue

                content = path.read_text(
                    encoding="utf-8",
                    errors="replace"
                )

                remaining = MAX_TOTAL_CONTENT - total_content

                if remaining <= 0:
                    break

                content = content[:remaining]

                source_contents.append(
                    f"\n\n--- FILE: {relative_path} ---\n{content}"
                )

                total_content += len(content)
                languages.add(extension)

            except (OSError, UnicodeError):
                continue

            if len(files) >= MAX_FILES:
                break

        if len(files) >= MAX_FILES or total_content >= MAX_TOTAL_CONTENT:
            break

    return {
        "success": True,
        "project": root.name,
        "total_files": len(files),
        "languages": sorted(languages),
        "files": files,
        "source_contents": source_contents
    }


async def analyze_project_with_ai(project_path: str) -> dict:

    result = await analyze_project(project_path)

    if not result["success"]:
        return result

    source = "\n".join(result["source_contents"])

    if not source.strip():
        return {
            **result,
            "ai_analysis": "No readable source files were found."
        }

    prompt = f"""
You are the software engineering analysis engine
of Ctrl+Alt+Del, a local AI coding agent.

Analyze the actual source code provided below.

PROJECT: {result['project']}
TOTAL FILES FOUND: {result['total_files']}
LANGUAGES: {result['languages']}

SOURCE CODE:
{source}

Provide a practical report with these sections:

1. Project Overview
2. Technologies Used
3. File and Module Responsibilities
4. How Important Components Connect
5. Potential Bugs and Code Issues
6. Missing or Incomplete Features
7. Security Concerns
8. Recommended Improvements

IMPORTANT:
- Base your analysis on the actual code provided.
- Do not claim to inspect files whose contents are not provided.
- Do not invent functions, APIs, or features.
- Clearly distinguish confirmed issues from suggestions.
- Keep the report clear and useful.
"""

    report = await generate_response(prompt)

    return {
        "success": True,
        "project": result["project"],
        "total_files": result["total_files"],
        "languages": result["languages"],
        "files": result["files"],
        "ai_analysis": report
    }
