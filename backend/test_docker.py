import asyncio

from backend.app.tools.docker_executor import execute_python


async def main():
    result = await execute_python(
        "print('Hello from Ctrl+Alt+Del!')"
    )

    print(result)


asyncio.run(main())
