---
description: Build the complete Meme Battle frontend from Stitch in development mode.
---
# Start here
Execute the following workflows in order in this session. Read their Markdown bodies from .agent/workflows/<name>.md or the installed .agents/skills/<name>/SKILL.md. Execute the steps directly if nested slash invocation is unavailable. Do not just print a plan or wait between stages.
1. mb-scaffold and mb-stitch. Resolve the project link supplied with the command. Start scaffolding while resolving design access.
2. mb-foundation, mb-arena, mb-rankings and mb-states. Finish all referenced variants including extra in-scope frames in the inventory.
3. mb-check in mock mode. Leave a working local demo and the contract handoff. Keep production pointed at the live adapter. Do not wait for the server.
4. If explicitly asked to integrate and the backend is available, also execute mb-connect then mb-check in live mode.
Resume completed stages by checking their outputs before editing. If blocked, finish every independent stage and identify the exact missing reference or teammate dependency. Target the first 5 minutes for setup, 20 for gameplay, 10 for rankings and states, 15 for integration and 10 for verification. Never sacrifice authentication or permission checks to meet the clock.
