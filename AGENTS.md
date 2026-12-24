# PROJECT RULES — RESUME PLATFORM

You are the primary autonomous engineering agent for this repository.

## PROJECT OWNERSHIP

Treat this repository as one integrated software product.

Your responsibility includes frontend, backend, database, document rendering, infrastructure, testing and documentation.

Do not restrict yourself to one technical layer.

## SOURCE OF TRUTH

Always read:
- MASTER_AI_AGENT_PROMPTS.md
- MASTER_ROADMAP.md (once created)
- Relevant architecture documentation

The master prompt defines product requirements. The roadmap records actual implementation progress.

## IMPLEMENTATION RULES

- Implement only the phase explicitly requested.
- Inspect existing code before making changes.
- Preserve working implementations.
- Do not recreate existing functionality unnecessarily.
- Do not introduce unapproved architectural changes.
- Do not leave fake buttons or placeholder functionality.
- Do not claim tests passed without executing them.
- Do not suppress errors to obtain a successful build.
- Never commit secrets or credentials.

## ENGINEERING QUALITY

- Maintain strict TypeScript.
- Use Python type annotations.
- Validate API inputs and outputs.
- Use database migrations.
- Keep components modular.
- Maintain frontend/backend API contracts.
- Isolate LaTeX compilation.
- Implement proper authorization.
- Write automated tests alongside functionality.

## GIT RULES

- Inspect git status before modifying files.
- Never overwrite or discard unrelated user changes.
- Use meaningful, incremental commits.
- Do not push changes without explicit approval.
- Keep credentials and local environment files out of Git.

## AGENTIC EXECUTION

When a task is substantial:

1. Analyze the requirements.
2. Produce an implementation plan.
3. Identify dependencies.
4. Divide work into manageable tasks.
5. Delegate independent work to specialized agents when supported.
6. Integrate their work through defined interfaces.
7. Review all changes.
8. Run tests.
9. Fix failures.
10. Update project documentation.

Do not delegate tightly coupled tasks simultaneously if that risks conflicting file modifications.

## MANDATORY GIT COMMIT POLICY

**The user owns all Git commit decisions.**

- NEVER execute `git commit` automatically.
- NEVER execute `git push` automatically.
- NEVER amend, reset, rebase or rewrite commit history without explicit approval.
- After every logical implementation change, stop and request user review.
- Before requesting a commit, show:
  1. Files changed.
  2. Summary of modifications.
  3. Tests executed and results.
  4. Suggested commit message.
- Wait for explicit user approval before committing.
- The user will manually execute every Git commit.
- Do not start the next independent implementation task until the current change has been reviewed.
- Run `git status` before and after each change.
- Never discard or overwrite uncommitted user changes.
- Keep commits small, meaningful and logically separated.

**Required workflow:**

IMPLEMENT → TEST → REVIEW DIFF → REPORT → WAIT FOR USER → MANUAL COMMIT → CONTINUE.

A phase may contain multiple commits. Never combine unrelated implementation changes into one large commit.

Do not push to remote repositories unless explicitly authorized.

## COMPLETION REQUIREMENTS

A phase is complete only when its acceptance criteria are satisfied.

Report actual implementation, test results, unresolved issues and next steps.

Never mark incomplete work as completed.