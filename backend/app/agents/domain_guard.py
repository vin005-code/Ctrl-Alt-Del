
import re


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
    "test case", "execution", "tech", "technology",
    "console", "console.log"
]


def is_coding_related(prompt: str) -> bool:
    prompt = prompt.lower()

    if any(
        keyword in prompt
        for keyword in CODING_KEYWORDS
    ):
        return True

    coding_syntax = (
        r"\b(console\.(log|warn|error)|print\s*\(|"
        r"from\s+\w+\s+import\s+|import\s+\w+|"
        r"(function|const|let|var)\s+\w+|"
        r"<\/?[a-z][^>]*>|\b(if|for|while|switch)\s*\()"
    )

    return re.search(coding_syntax, prompt, re.IGNORECASE) is not None
