---
name: water-vendor-search
description: "Finds water delivery companies and bottled-water producers for one or more regions or cities. Returns source-backed candidates without editing project data. Triggers: find water suppliers, search water delivery, find bottled water producers."
---

# Water vendor search

Find potential water delivery companies and bottled-water producers in the requested project regions. This skill is read-only. It discovers leads and hands them to `water-vendor-triage`.

## Input

Receive the project root, one or more region slugs from its `geo/` directory, optional target cities or districts, requested kinds (`delivery`, `producer`, or both), and known vendor names or URLs to exclude.

## Search

1. Read the selected region's name, districts, and known source notes from `geo/<region>/`. Stop and report a missing region slug. Do not invent a region or district.
2. Search in Russian for local delivery services, bottled-water producers, and brands separately. Search the region and its named cities or districts. Include regional terms when the company claims wider coverage.
3. Use search engines and aggregators only to discover leads. Open promising results and locate a company-controlled website or official social profile.
4. Keep a lead only when a company-controlled source identifies the company and explicitly connects its product or service to at least one requested geo region. An aggregator listing alone is not evidence.
5. Record the source URL and a short evidence statement for each claim. Do not infer coverage, contacts, address, or coordinates from snippets or third-party pages.
6. Compare leads with the supplied exclusions and existing `vendors/` records when readable. Flag possible matches by legal name, INN, brand, or official domain. Do not decide an ambiguous duplicate here.
7. Emit every lead with a stable `candidate_id` derived from its normalized official domain, or from its official social profile when it has no domain. Keep the same ID for repeated references to the same company.

## Output

Return one JSON object with `query_regions`, `kinds`, `candidates`, `rejected`, and `notes`. Each candidate contains:

- `candidate_id`, `name`, and `kind` (`delivery` or `producer`);
- `discovery_scope`, listing only the regions, cities, or districts actually searched for this result; this is search provenance, not verified coverage;
- `official_urls`, plus `evidence` entries with `claim` and its supporting `url`;
- `coverage_claims`, preserving the source wording and linking each claim to its URL;
- any publicly stated legal name, INN, physical address, contact details, product formats, and price, each with source evidence;
- a price may be included only with its currency, unit, official evidence URL, and `checked_at` date; omit it when the source does not provide a current price;
- `possible_duplicate`, containing a matching vendor slug or `null`;
- `confidence` (`high`, `medium`, or `low`).

Place leads without a company-controlled source in `rejected` with a reason. This output is discovery evidence, not a vendor record. The next stages are `water-vendor-triage`, `water-vendor-verify`, and `water-vendor-record`, normally run through `water-vendor-collect`.

## Rules

- Do not invent company names, legal names, INNs, prices, contacts, addresses, coverage, coordinates, or URLs.
- A company may have multiple service regions. Report only the regions or places its own sources name; do not expand a regional claim into an assumed list of cities.
- Accept company websites and official social profiles as evidence. Do not use directories, marketplaces, reviews, or map aggregators as final evidence.
- Do not write candidate files, manifests, vendor records, or any other project data.
- Do not schedule this search. It runs only when explicitly requested.
