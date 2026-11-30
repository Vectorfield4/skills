---
name: water-vendor-verify
description: "Verifies water supplier identity, address, contacts, and coverage using company-controlled sources. Triggers: verify water vendor, validate supplier candidate, check vendor evidence."
---

# Water vendor verification

Verify one triaged candidate against official company sources. This step is read-only. It returns an accepted candidate with a proposed record or a rejected candidate with field-level reasons.

## Input

Receive the project root and one candidate from `water-vendor-triage`, including its stable ID, discovery evidence, possible duplicate, and requested areas. Read `vendors/README.md`, the vendor types, existing `vendors/`, and relevant files under `geo/` before preparing a record.

## Verification

1. Confirm the company identity and supplier kind on its own website or official social profile. Search results and aggregators may help locate a source, but they cannot support accepted facts.
2. Confirm a published physical address for an office, warehouse, or production site. Do not substitute a city center, approximate pin, or address from a directory.
3. Confirm at least one public contact on a company-controlled source. A published phone or an official contact channel qualifies. Preserve the source URL for each fact.
4. Confirm every coverage claim on an official source. Regions must exist under the project's `geo/`. Districts must exist inside the named region. City coverage must include the published city name and a stable lowercase Latin slug, scoped to its region.
5. Represent coverage only at the level the company states. Use `{ region, level: "region" }` for a whole region, `{ region, level: "district", district }` for a named district, or `{ region, level: "city", city: { slug, name } }` for a named city. A vendor may cover several regions and use different levels in each. Do not expand a regional claim into an invented list of cities.
6. Check `vendors/` for the same company. Matching INN or legal identity is a duplicate. If identity remains uncertain, reject with `possible_duplicate` and identify the matching record. Do not create a second record.
7. Verify every proposed optional fact, including phone numbers, site, socials, formats, prices, protocols, and coordinates. Omit facts without direct supporting evidence. Set exact coordinates only from a published address that geocodes confidently.
8. Include a price only when an official source publishes it and record `price.checked_at` as the date verified. Omit unknown or stale prices; the project hides prices after 90 days without a fresh check.

## Output

Return one JSON object with `candidate_id`, `status`, `verified_fields`, `rejected_fields`, `proposed_vendor`, and `reason`.

`status` is `accepted` only when identity, a published physical address, at least one published contact, and geo-backed coverage are all verified. `verified_fields` maps each accepted field to its value and supporting official URL. Include the official physical address in the proposed record. `rejected_fields` lists missing or conflicting fields with reasons. `proposed_vendor.coverage` uses the region-scoped shape above. Set `proposed_vendor` to `null` when status is `rejected`.

## Rules

- Do not write or modify files.
- Do not infer values from snippets or third-party listings.
- Do not silently resolve conflicting official sources. Reject the disputed field and explain the conflict.
- Do not lower the address or contact requirement to make a candidate pass.
- This is a one-time verification for the requested collection run. Do not schedule rechecks.
