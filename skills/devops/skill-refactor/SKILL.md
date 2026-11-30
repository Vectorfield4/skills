---
name: skill-refactor
description: "Audits and refactors the centralized skills/agent repository: fixes broken and shared references, normalizes frontmatter, and parameterizes project-specific paths. Use when references, paths, or skill metadata are inconsistent."
---

# Skill Refactor

Refactor the centralized skills and agent repository for maximum ROI with minimal risk. Resolve the repository root with `git rev-parse --show-toplevel`; operate only when it contains `skills/`, `agent/`, and `lib/`.

## ROI order

1. Quick wins: fix broken cross-skill references, normalize frontmatter, add `name` to agents.
2. Medium impact: parameterize project-specific paths in high-traffic skills.
3. Final polish: remove clear AI filler only from files that need a content change, then validate.

## Inputs

- Central repo root: the result of `git rev-parse --show-toplevel`.
- Domain map: `skills/<domain>/<skill>/SKILL.md`
- Agent map: `agent/<domain>/<agent>.md`

## Step 1: Inventory

1. List all `SKILL.md` under `skills/`.
2. List all `.md` under `agent/`.
3. Verify each `SKILL.md` starts with valid YAML frontmatter containing `name` (kebab-case) and `description`.
4. Record missing or duplicate names.

## Step 2: Fix cross-skill references

Resolve every referenced file from the directory of the file containing the
reference. Update broken links and use shared references when the same protocol
or contract is needed by multiple skills:

- Resolve each reference relative to the directory containing its `SKILL.md` and confirm that the target exists.
- For sibling skills in one domain, use `../<sibling-skill>/...`; across domains, use `../../<domain>/<skill>/...`.
- Keep skill-specific material under that skill's `references/` directory.
- Put genuinely shared protocols and contracts under
  `skills/<domain>/references/<topic>.md`; do not add a `SKILL.md` there unless
  it represents a callable process.
- From `skills/<domain>/<skill>/SKILL.md`, reach a shared reference with
  `../../<domain>/references/<topic>.md`. From a nested file such as
  `skills/<domain>/<skill>/references/workflow.md`, use
  `../../../<domain>/references/<topic>.md`.
- Check relative paths from the actual source file and ensure the target exists.
- Keep the existing `../write-article/references/jev.md` references in `write-service` and `write-solution`.

Rule: references are relative to the source skill directory; do not introduce host-specific absolute paths.

## Step 3: Parameterize project-specific paths

In high-traffic skills, replace hardcoded project assumptions with placeholders:

- `/workspace/<project>` stays as placeholder; never replace with a real project.
- `src/entities/...`: keep as an example only, clearly marked as the content-project layout.
- `lib/jev`, `lib/prose`: this repository's shared engine; a skill imports it
  through the `#lib/*` alias (`#lib/jev/findings.mjs`). Do not copy it into a skill,
  climb into it with `../../../../lib/`, or reintroduce a package name.
- Bare `@scope/*` specifiers are legacy from the extraction: rewrite them to
  `#lib/*` on sight.
- Another project's capability paths: keep as examples, marked as that project's
  layout.

Priority files:

- `devops/orchestrate-task/SKILL.md`
- `devops/execute-task/SKILL.md`
- `devops/execute-review/SKILL.md`
- `devops/execute-qa-task/SKILL.md`
- `devops/project-discover/SKILL.md`
- `devops/project-init/SKILL.md`

## Step 4: Normalize agent metadata

For every `.md` under `agent/`, validate YAML frontmatter and a unique kebab-case
`name`. Add only missing names, derived from the filename; prefix the domain if
needed to avoid a duplicate. Do not keep a static list of files that were
already fixed.

## Step 5: Review prose

Use the `unslop` skill only on files already identified for a content edit:

1. Remove specific filler or repeated phrasing that makes the instruction harder to follow.
2. Preserve behavior, triggers, metadata, code blocks, and paths.
3. Do not rewrite the repository in bulk for stylistic consistency alone.

## Step 6: Validate

1. All `SKILL.md` have valid frontmatter with unique kebab-case `name`.
2. All agent `.md` have `name`.
3. All relative cross-skill references resolve under `skills/`.
4. No accidental edits to project repositories.
5. `git status` shows only intended changes in the resolved central skills repository.

## Safety

- Edit only files under the resolved central skills repository.
- Do not follow symlinks back into project repositories.
- Do not remove skill content, only normalize references and prose.
- Preserve triggers and code blocks.

## Output

Return a short report: files changed, references fixed, names added, and remaining project-specific assumptions.
