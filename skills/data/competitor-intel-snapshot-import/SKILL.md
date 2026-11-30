---
name: competitor-intel-snapshot-import
description: "Audit and merge historical SQLite snapshots for a tenant in the Rust competitor-intel capability. Triggers: import intelligence snapshots, consolidate competitor-intel databases, migrate tenant intelligence history."
---

# Competitor intelligence snapshot import

Use this skill when historical SQLite snapshots must be reconciled with a tenant's canonical competitor-intel database. Work from the project checkout that owns `crates/competitor-intel`. Require the tenant slug from the operator. Never infer it from a filename.

SQLite databases remain local and writable by their owning applications. Do not upload database files or SQLite sidecars to Data Service. Raw files belong in the tenant's Data Service raw domain tree. If a verified raw file is already there, do not copy or upload it again.

## Audit

1. Run `scripts/import-intel-snapshots.ps1 -Tenant <slug> -Mode plan` from the project root. Plan mode must be the default and must not change any database or raw file.
2. Review the listed snapshots and confirm each source database contains only the requested tenant. Exclude test databases and snapshots for other tenants.
3. Review document and fact counts, repeated hashes and URLs, and raw verification failures. The importer must check raw file size and SHA-256 against each `raw_objects` row.
4. Stop if any raw object is missing or mismatched, if the canonical database lacks the tenant, or if the report shows unresolved references. Do not merge with manual SQL.

## Apply

1. Create a new backup path for the canonical database. Do not overwrite an existing backup.
2. Run `scripts/import-intel-snapshots.ps1 -Tenant <slug> -Mode apply -Backup <new-backup-path>` from the project root. The importer must verify the backup before writing to the canonical database.
3. Keep every source snapshot unchanged. The importer must deduplicate raw objects by SHA-256, map tenant entities and sources to canonical IDs, preserve document, payload, evidence, and fact relationships, and write source snapshot and row IDs to an import manifest. New historical sources and endpoints must remain inactive until reviewed.
4. If import fails, keep the source snapshots and backup. Do not retry until the failure is understood.

## Verify

- Check `PRAGMA integrity_check` on the canonical database and verify there are no foreign-key violations.
- Confirm that imported documents, payloads, texts, facts, evidence, and entity links resolve to canonical records.
- Confirm imported raw files still match their recorded hashes in the Data Service raw tree.
- Run plan mode again. It should report no new document hashes or raw objects for the same snapshots.
- Preserve the backup and manifest with the migration notes. Do not delete snapshots as part of this process.
