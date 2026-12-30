---
name: think-before-coding
description: Audits a coding request before any file is edited to surface hidden assumptions, ambiguities, tradeoffs, and simpler alternatives. Use before implementing new features, architectural changes, or underspecified requests.
---

# Think Before Coding

Run this pre-implementation check before editing any file or running destructive commands.

## Checklist

1. **Inspect relevant code first**: Read only the files needed to understand the existing behavior and conventions.
2. **List explicit assumptions**: Write down every assumption you are making about inputs, edge cases, data formats, and scope.
3. **Surface ambiguities**: If two or more valid interpretations exist, present them briefly with tradeoffs instead of silently choosing one.
4. **Challenge complexity**: Ask whether a smaller, simpler solution satisfies the user's goal with fewer files or zero new dependencies. Push back constructively if so.
5. **Confirm before coding**: If anything critical is unclear or has multiple interpretations, stop and ask the user concise clarifying questions before writing code.
