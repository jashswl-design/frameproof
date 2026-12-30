---
name: surgical-review
description: Reviews uncommitted git diffs and staged changes to enforce surgical, minimal edits with zero drive-by refactoring, unrelated formatting changes, or speculative abstractions. Use before committing, opening a PR, or finishing an edit.
---

# Surgical Diff Review

Audit the current changes to ensure every modified line traces strictly to the user's request.

## Steps

1. Run `git status` and `git diff` (or `git diff --staged`) to inspect every changed hunk.
2. **Scope check**: Flag any file or line that is unrelated to the user's request (drive-by refactors, reformatting, comment edits, renamed untouched symbols).
3. **Simplicity check**: Check whether any newly added abstraction, helper, config option, or defensive branch is speculative or single-use; simplify if 200 lines can be 50.
4. **Orphan check**: Confirm any imports, variables, or functions made unused by YOUR changes are removed, while pre-existing dead code is left untouched (only noted for the user).
5. **Style match**: Confirm new code matches the surrounding file's naming, indentation, and line endings (e.g., LF for shell scripts and Makefiles).
6. Revert out-of-scope hunks and re-run verification checks before reporting done.
