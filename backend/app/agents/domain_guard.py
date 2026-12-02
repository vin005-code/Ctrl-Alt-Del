
CODING_KEYWORDS = [
    "python", "javascript", "typescript", "java",
    "c++", "html", "css", "react", "node",
    "code", "coding", "programming", "function",
    "algorithm", "debug", "bug", "api",
    "database", "sql", "git", "docker",
    "terminal", "software", "website", "app",
    "developer", "leetcode", "data structure",
    "machine learning", "ollama", "n8n",
    "fastapi", "program", "error",
    "project", "analyze", "analyse",
    "repository", "source code", "print",
    "execute", "run", "output", "compiler",
    "test case", "execution"
]


def is_coding_related(prompt: str) -> bool:
    prompt = prompt.lower()

    return any(
        keyword in prompt
        for keyword in CODING_KEYWORDS
    )
