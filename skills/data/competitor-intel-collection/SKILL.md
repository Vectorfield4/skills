---
name: competitor-intel-collection
description: "Plan, inspect, and run a tenant-scoped competitor-intelligence collection in AI Finance. Triggers: collect competitor intelligence, run a tenant collection, check source health."
---

# Competitor intelligence collection

Run this skill from the AI Finance checkout. Pass the tenant slug explicitly. The tenant profile is optional when the tenant is already seeded. SQLite remains the mutable application store. Do not move SQLite databases or their WAL, SHM, or journal files into Data Service. Raw files belong in the configured Data Service raw root.

## Select the tenant

1. Confirm the project root and requested tenant slug. Use the tenant profile only when onboarding or reseeding from a profile is part of the request.
2. If a profile is needed, validate it before seeding. Do not substitute a different tenant or infer a profile from a company name.
3. Keep collection scoped to the selected tenant. A named tenant such as `cherkizovo` may be used as an example, but never treat it as the default for another request.

## Run the collection

Use the project operator script as the collection entry point:

```powershell
scripts/collect-competitor-intel.ps1 -Tenant <slug> -Mode plan
```

The modes are `plan`, `status`, and `collect`. `plan` is the default and must not write to the database or contact collection sources.

1. Run plan mode. Confirm the tenant, canonical SQLite database, Data Service raw root, optional profile, and planned steps.
2. Run status mode and record current coverage and source health.
3. Run collect mode for the requested tenant. Use the full configured endpoint set unless the request narrows the collection.
4. Review completion counts, source failures, coverage, and source health. Report unsuccessful sources with their recorded reasons.
5. Run event generation only after collection when requested. Sending alerts is a separate action and requires an explicit request.

Each collect run writes a JSON manifest under `data/monitoring/collection-runs/<tenant>/`. Keep it with the database run history. The manifest records command output and whether each step completed.

When onboarding from a profile, pass the profile path with `-Profile <path>` in plan mode first. Use the same profile in the collect invocation when the operator script requires it. Do not edit the profile as part of a collection run.

## Validation

- Confirm plan mode makes no database or network changes.
- Confirm collection uses the requested tenant and writes raw files to the Data Service raw root.
- Confirm source-health output includes failures and their reasons, and keep the collection-run manifest.
- Use the separate `competitor-intel-snapshot-import` skill for historical SQLite snapshot audits and imports.
