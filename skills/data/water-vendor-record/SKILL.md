---
name: water-vendor-record
description: "Writes verified water suppliers to a project's vendor catalog. Accepts only candidates that passed the official-source and completeness checks. Triggers: add water supplier, write verified vendor record, record accepted water vendor."
---

# Water vendor record

Write accepted water delivery companies and bottled-water producers to the project's live `vendors/` catalog. A YAML file appears on the next site build. This skill does not search for candidates or make the quality decision.

## Input

Receive the project root and a verification result from `water-vendor-verify`. The result must include `candidate_id`, `status: accepted`, a complete `proposed_vendor`, and source evidence for its required facts. Reject incomplete or unverified handoffs. `water-vendor-collect` may pass every accepted result without asking for a separate company-by-company selection.

## Steps

1. Read `vendors/README.md`, the verification result, all referenced `geo/<region>/` records, and existing YAML files in `vendors/`.
2. Confirm the result identifies a water delivery company or bottled-water producer and has `status: accepted`.
3. Confirm the official source evidence supports the identity, public contact, physical address, and every coverage entry. A directory, marketplace, review, or map listing cannot support these facts.
4. Validate each coverage entry against `geo/`:
   - `region` must be an existing region slug;
   - `level: region` names whole-region coverage;
   - `level: district` requires an existing `district` slug in that region;
   - `level: city` requires `city.slug` and `city.name`, both supported by an official source.
   A company may have coverage entries for multiple regions.
5. Compare the company with existing records by INN, legal name, brand, and official domain. If it already exists, leave its file untouched and report the matching slug. If the identity match is ambiguous, stop and report it.
6. Validate `proposed_vendor` against the current project contract. Use a unique lowercase Latin slug that matches the filename. Store the published street address in `address`; only set exact coordinates when they can be derived confidently from that address. Do not put an inferred map point in the record.
7. Write `vendors/<slug>.yaml` from `proposed_vendor` only if no matching vendor exists and every required fact has official evidence. Preserve unknown optional facts as absent or `null`.
   If a price is present, require `price.checked_at` to be the verification date supported by the cited official price source. Omit a price that is missing a check date.
8. Run the project's vendor validation (`npm test`) after the write. If it fails, correct the new record, not the loader's rules.

## Idempotence

- Reprocessing an accepted candidate must not create a second file or alter an existing record.
- Do not refresh `verified_at`, prices, contacts, or other values merely because a run was repeated. A new explicit verification result is required to update facts.
- If an existing record matches but lacks a newly required field, report it for migration. Do not silently replace or modify the legacy record.
- Do not schedule follow-up runs or periodic checks.

## Output

Return one JSON object with `candidate_id`, `status` (`written`, `already_exists`, or `blocked`), `vendor_slug` when known, `file` when written, `source_urls`, `coverage`, and `reason` when blocked. State whether validation passed. The orchestrator uses this result in its run report.
