# Test Data Handoff Template

`handoff-template.csv` is the agreed format for handing new test data (SKUs, products)
to the framework team. Fill one row per product, keep the header row exactly as-is, and
delete the `EXAMPLE-SKU-001` row before sending a real file.

This template defines the **format only**. Formal agreement with a data supplier and the
first real handoff are tracked separately and are not covered by this file.

Supply non-secret values only. Credentials, customer data, and anything personally
identifiable must never appear in a handoff file — see `scripts/pii-patterns.js` for the
patterns the framework scans for.

## Columns

| Column | Required | Description | Valid values |
|---|---|---|---|
| `sku` | Yes | The product identifier as it appears in the source system. | Free text, no spaces. Must be unique within the file. |
| `product_name` | Yes | Human-readable product name, used to make scenarios and review diffs readable. | Free text. Quote the field if it contains a comma. |
| `environment_availability` | Yes | Which environment tiers the SKU actually resolves in. | One or more of `prod-public`, `dev`, `qa`, `stage` — comma-separated inside double quotes. These are the keys of `ENVIRONMENTS` in `fixtures/test-data/environments.js`; no other value is accepted. Note the public tier is `prod-public`, not `prod`. |
| `division` | Yes | The Solventum division that owns the product. | Exactly one `displayName` from `fixtures/test-data/divisions.js`: `Medical`, `Oral Care`, `Health Information & Technology`, `Purification & Filtration`, `Patients & Consumers`. |
| `source_system` | Yes | The system of record the value was taken from. | Typically `Akeneo` (PIM) or `Algolia` (search index) — the two systems `fixtures/test-data/skus.js` sources SKUs from. Name any other system explicitly. |
| `supplied_by` | Yes | Who to contact about this row when it goes stale. | A name or team. Do not include email addresses, phone numbers, or other contact details. |
| `date_added_last_verified` | Yes | When the row was added, or last confirmed still correct. | ISO 8601 date, `YYYY-MM-DD`. |

## Notes for suppliers

- One row per SKU. Do not merge multiple SKUs into a single row.
- If a SKU is available in some tiers but not others, list only the tiers where it
  genuinely resolves — an over-broad `environment_availability` causes false test
  failures in the tiers where the SKU does not exist.
- Re-send the whole file rather than a delta, and update
  `date_added_last_verified` on every row you re-confirm.

## Notes for the framework team

Values from an accepted handoff are transcribed into the matching registry in
`fixtures/test-data/` (for SKUs, that is `skus.js`) — the CSV is the handoff medium, not
a runtime data source. Nothing in the framework reads this file at test time.
