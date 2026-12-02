
import sqlite3
from pathlib import Path
from datetime import datetime, timezone


PROJECT_ROOT = Path(__file__).resolve().parents[3]
DATA_DIR = PROJECT_ROOT / "data"
DATABASE_PATH = DATA_DIR / "ctrl_alt_del.db"


def current_time():
    return datetime.now(timezone.utc).isoformat()


def get_connection():
    DATA_DIR.mkdir(parents=True, exist_ok=True)

    connection = sqlite3.connect(DATABASE_PATH)
    connection.row_factory = sqlite3.Row

    return connection


def initialize_database():

    with get_connection() as connection:

        connection.execute("""
            CREATE TABLE IF NOT EXISTS conversations (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                session_id TEXT NOT NULL,
                role TEXT NOT NULL,
                content TEXT NOT NULL,
                created_at TEXT NOT NULL
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS chat_sessions (
                session_id TEXT PRIMARY KEY,
                title TEXT NOT NULL,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)

        connection.execute("""
            CREATE TABLE IF NOT EXISTS tasks (
                id INTEGER PRIMARY KEY AUTOINCREMENT,
                task_type TEXT NOT NULL,
                task_input TEXT NOT NULL,
                status TEXT NOT NULL DEFAULT 'pending',
                result TEXT,
                created_at TEXT NOT NULL,
                updated_at TEXT NOT NULL
            )
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_conversations_session
            ON conversations(session_id)
        """)

        connection.execute("""
            CREATE INDEX IF NOT EXISTS idx_tasks_created
            ON tasks(created_at)
        """)

        connection.execute("""
            INSERT OR IGNORE INTO chat_sessions (
                session_id, title, created_at, updated_at
            )
            SELECT
                session_id,
                COALESCE(
                    (SELECT content
                     FROM conversations c2
                     WHERE c2.session_id = c1.session_id
                       AND c2.role = 'user'
                     ORDER BY c2.id ASC
                     LIMIT 1),
                    'New Chat'
                ),
                MIN(created_at),
                MAX(created_at)
            FROM conversations c1
            GROUP BY session_id
        """)


def save_conversation(session_id: str, role: str, content: str):

    now = current_time()

    with get_connection() as connection:

        connection.execute("""
            INSERT INTO conversations (
                session_id, role, content, created_at
            )
            VALUES (?, ?, ?, ?)
        """, (session_id, role, content, now))

        existing = connection.execute("""
            SELECT session_id
            FROM chat_sessions
            WHERE session_id = ?
        """, (session_id,)).fetchone()

        if existing is None:

            title = content.strip().replace("\n", " ")

            if len(title) > 45:
                title = title[:45].rstrip() + "..."

            if role != "user":
                title = "New Chat"

            connection.execute("""
                INSERT INTO chat_sessions (
                    session_id, title, created_at, updated_at
                )
                VALUES (?, ?, ?, ?)
            """, (session_id, title or "New Chat", now, now))

        else:

            connection.execute("""
                UPDATE chat_sessions
                SET updated_at = ?
                WHERE session_id = ?
            """, (now, session_id))

    return True


def get_chats():

    with get_connection() as connection:

        rows = connection.execute("""
            SELECT
                s.session_id,
                s.title,
                s.created_at,
                s.updated_at,
                COUNT(c.id) AS message_count
            FROM chat_sessions s
            LEFT JOIN conversations c
                ON s.session_id = c.session_id
            GROUP BY s.session_id
            ORDER BY s.updated_at DESC
        """).fetchall()

        return [dict(row) for row in rows]


def get_conversation(session_id: str):

    with get_connection() as connection:

        rows = connection.execute("""
            SELECT id, session_id, role, content, created_at
            FROM conversations
            WHERE session_id = ?
            ORDER BY id ASC
        """, (session_id,)).fetchall()

        return [dict(row) for row in rows]


def rename_chat(session_id: str, new_title: str):

    new_title = new_title.strip()

    if not new_title:
        return False

    new_title = new_title[:100]

    with get_connection() as connection:

        cursor = connection.execute("""
            UPDATE chat_sessions
            SET title = ?, updated_at = ?
            WHERE session_id = ?
        """, (new_title, current_time(), session_id))

        return cursor.rowcount > 0


def delete_chat(session_id: str):

    with get_connection() as connection:

        existing = connection.execute("""
            SELECT session_id
            FROM chat_sessions
            WHERE session_id = ?
        """, (session_id,)).fetchone()

        if existing is None:
            return False

        connection.execute("""
            DELETE FROM conversations
            WHERE session_id = ?
        """, (session_id,))

        connection.execute("""
            DELETE FROM chat_sessions
            WHERE session_id = ?
        """, (session_id,))

        return True


def create_task(task_type: str, task_input: str):

    now = current_time()

    with get_connection() as connection:

        cursor = connection.execute("""
            INSERT INTO tasks (
                task_type, task_input, status,
                created_at, updated_at
            )
            VALUES (?, ?, 'pending', ?, ?)
        """, (task_type, task_input, now, now))

        return cursor.lastrowid


def update_task(task_id: int, status: str, result: str = None):

    now = current_time()

    with get_connection() as connection:

        cursor = connection.execute("""
            UPDATE tasks
            SET status = ?,
                result = ?,
                updated_at = ?
            WHERE id = ?
        """, (status, result, now, task_id))

        return cursor.rowcount > 0


def get_tasks():

    with get_connection() as connection:

        rows = connection.execute("""
            SELECT *
            FROM tasks
            ORDER BY id DESC
        """).fetchall()

        return [dict(row) for row in rows]


initialize_database()
