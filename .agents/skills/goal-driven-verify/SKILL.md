---
name: goal-driven-verify
description: Transforms imperative coding requests into declarative, verifiable success criteria and executes a step-by-step build-and-verify loop until all checks pass. Use for bug fixes, validations, refactors, and multi-step engineering tasks.
---

# Goal-Driven Execution & Verification

Turn imperative instructions into concrete, testable success criteria before implementing.

## Workflow

1. **Reframe the task into verifiable goals**:
   - "Add validation" -> write tests for invalid and boundary inputs, then make them pass.
   - "Fix the bug" -> write a minimal test or command reproducing the failure first, then fix and re-run until green.
   - "Refactor X" -> run the existing test/build suite before editing, apply the refactor, and prove the suite stays green.
2. **State a concise verification plan**:
   - `1. [Step] -> verify: [exact command, test, or HTTP/CLI check]`
   - `2. [Step] -> verify: [exact command, test, or HTTP/CLI check]`
3. **Execute and loop until verified**: Run each verification check after completing its step. If a check fails, inspect the exact error, apply the minimal fix, and re-run until green.
4. **Report verified evidence**: Summarize only the checks actually executed and their observed outcomes.
