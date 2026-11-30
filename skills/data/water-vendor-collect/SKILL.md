---
name: water-vendor-collect
description: "Runs a one-time, resumable water-vendor collection for one or more project regions. Triggers: collect water vendors, run vendor collection, collect suppliers for a region."
---

# Water vendor collect

Run the vendor collection chain for an explicit project and target area. This is a manual, one-time run. Never schedule it or start recurring checks.

## Input

- `project_root` is the absolute path to the project.
- `regions` contains one or more region slugs that already exist under `geo/`.
- `cities` is an optional list of named cities within those regions.
- `kinds` contains `delivery`, `producer`, or both.
- `run_id` is a stable lowercase slug chosen by the caller. Reuse it to resume or repeat the same run. Use a new id for a deliberate new discovery pass.

Stop before searching if a region is missing or its slug is ambiguous. Resolve requested cities against the named project regions. Do not add geo regions as part of vendor collection.

## Run artifacts

Write artifacts under `docs/research/generated/vendors/<run_id>/` in the project:

- `candidates.json` is the handoff from `water-vendor-search`.
- `triage.json` is the handoff from `water-vendor-triage`.
- `verification.json` is the handoff from `water-vendor-verify`.
- `manifest.json` records the project path, regions, kinds, run id, stage status, artifact paths, and final record results.

If the run directory already exists, read its manifest and artifacts first. Reuse completed stage outputs when their inputs match. If an input changed, rerun that stage and every later stage. Keep rejected and duplicate results in the artifacts so the same run is auditable.

## Steps

1. Resolve every requested region and city against the project's `geo/` data. Keep region slugs exactly as stored there.
2. Call `water-vendor-search` for each region and requested kind. Merge the results into `candidates.json`; retain source URLs, discovery evidence, and each candidate's exact `discovery_scope`. When the same candidate appears in multiple searches, union its scopes without treating them as confirmed coverage.
3. Call `water-vendor-triage` with the candidates and project root. It canonicalizes candidates, checks existing `vendors/` records, and writes `triage.json`. Requested areas come from each candidate's `discovery_scope`; do not assign every run region to every candidate. Do not send known duplicates to verification as new companies.
4. Call `water-vendor-verify` with shortlisted candidates and the project root. It checks company-controlled sources and emits `verification.json` with `status`, field-level evidence, `proposed_vendor` for each accepted candidate, and a reason for each rejection.
5. Pass every result with `status: accepted` to `water-vendor-record`. A candidate passes only when official sources establish company identity and coverage, a physical business address, and at least one published contact. Keep unverified facts out of records. Represent coverage as `[{ region, level: "region" | "district" | "city", district?: "<district-slug>", city?: { slug, name } }]`. A city scope must use its region slug and published city name. A district scope must name a district that exists in that region's `geo/` data.
6. Before writing, compare each accepted candidate with `vendors/` again. Skip an existing company by INN, legal name, or official domain. Never overwrite or merge into an existing record automatically. If identity is ambiguous, report it as a possible duplicate and skip it.
7. Update `manifest.json` with stage results, created vendor paths, skipped duplicates, and rejected candidates. Print the same concise result as JSON.

## Idempotence

- A repeated run with the same `run_id` and inputs resumes from its artifacts.
- Before each write, inspect the current `vendors/` contents, since they may have changed after the previous run.
- If the accepted company already has a YAML file, leave it byte-for-byte unchanged and report the matching path.
- Write new records in deterministic slug order. Do not create duplicate files or rewrite completed artifacts without an input change.
- Do not run `vendors-check` as a periodic task. This skill runs only when explicitly invoked.

## Output

Print one JSON object with `run_id`, `regions`, `cities`, `kinds`, `created`, `duplicates`, `rejected`, `artifacts`, and `status`. Each rejection includes its candidate id and reason. Each created record includes its path and verified official source URL. Do not claim a candidate was added unless its YAML file exists and passed project validation.

## Failure handling

- Stop on a missing project, invalid region, malformed stage output, or failed project validation. Preserve completed artifacts and mark the failed stage in the manifest.
- If search or a company source is unavailable, record the failure and continue with other independent candidates. Do not infer missing facts.
- If project validation fails after a write, report the failing path and validation error. Do not weaken the project contract to admit a record.
