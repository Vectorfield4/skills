---
name: water-vendor-triage
description: "Deduplicates water supplier candidates against each other and a project's vendor catalog. Triggers: triage water vendors, deduplicate supplier candidates, review vendor shortlist."
---

# Water vendor triage

Normalize and deduplicate candidates from `water-vendor-search`. This step is read-only. It does not decide whether a company meets the publication requirements and does not write vendor records.

## Input

Receive the project root, the discovery JSON, and optionally exclusions supplied by the user. Discovery candidates must include `discovery_scope`, name, kind, official URL leads, and evidence gathered during discovery. Preserve the original candidate data. `discovery_scope` is requested search context, not evidence of supplier coverage.

## Steps

1. Read the existing `vendors/` records when the project is available.
2. Normalize candidate URLs by removing tracking parameters and fragments, lowercasing the host, and treating common `www` prefixes as equivalent. Keep the original URL as evidence.
3. Compare candidates with each other and existing records by INN, legal name, brand name, website host, and official social profile. Treat matching INN as a duplicate. Treat matching name or host as a possible duplicate when identity is not conclusive.
4. Do not merge companies solely because they share a brand word or operate in the same region. Preserve uncertain matches as `possible_duplicate` for verification.
5. Keep one representative candidate per confirmed company. Attach all discovery evidence and the union of its `discovery_scope` values as requested areas; never infer coverage from the scope.
6. Put unrelated or out-of-scope leads in `rejected` with a short reason. Do not reject a lead merely because its address, contacts, or coverage still need verification.

## Output

Return one JSON object with `area`, `shortlist`, `duplicates`, `rejected`, and `notes`.

Each shortlist item has a stable `candidate_id`, `name`, `kind`, `areas`, `official_url_leads`, `evidence`, `possible_duplicate`, and `source_candidate_ids`. Use a stable ID derived from a normalized official URL host and name. Do not use result rank or array position as an ID.

Each duplicate item names the candidate IDs and matching existing vendor slug, if any, plus the evidence for the match. A possible match is not a confirmed duplicate.

## Rules

- Do not search for more companies in this step. Send gaps back to `water-vendor-search`.
- Do not infer legal identity, coverage, addresses, contacts, or coordinates.
- Do not turn directory or map listings into official source evidence.
- Do not edit files or vendor records.
- Re-running with the same inputs and catalog must preserve IDs and classifications.
