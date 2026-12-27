export const meta = {
  name: 'kadai-modules',
  description:
    'Kadai business modules: API contracts stage, or build stage (backend + frontend per module in worktrees, then review & fix)',
  phases: [
    {
      title: 'Contracts',
      detail: 'module API contract files + cross-module helpers + shared web pickers',
    },
    { title: 'Build', detail: 'backend and frontend agents per module in the module worktree' },
    {
      title: 'Review',
      detail: 'adversarial review, fixes, missing tests, visual check, commit on mod/<key>',
    },
  ],
}

// args: { stage: 'contracts' | 'build', group: 'A' | 'B', notes: string (foundation [+ contracts] notes), modules?: string[] }
const NOTES = (args && args.notes) || ''
const GROUP = (args && args.group) || 'A'

const COMMON = (m) => `
You are a senior engineer on the team building "Kadai" (கடை): an enterprise-grade vertical retail ERP for Indian — especially Tamil Nadu — small shops (general stores, supermarkets, textile/apparel stores, pharmacies, footwear, hardware, bakeries). ONE codebase ships as multi-tenant cloud SaaS and as single-tenant on-premise (KADAI_MODE=cloud|onprem). This is production software, not a demo.

WORKTREE: you work ONLY in /home/user/wt/${m.key} (git worktree on branch mod/${m.key}, created from the integration branch after the foundation and all API contracts were committed). node_modules are installed there, and /home/user/wt/${m.key}/.env points DATABASE_URL/DATABASE_SYSTEM_URL at database kadai_dev_${m.key} and TEST_DATABASE_URL/TEST_DATABASE_SYSTEM_URL at kadai_test_${m.key} (both created and migrated). Never modify /home/user/my_shop (the integration checkout) or any other worktree under /home/user/wt/.
Other agents work concurrently: inside this same worktree your module counterpart(s) (backend/frontend) work on other paths; other modules are being built in other worktrees.
If you run dev servers use ports: API ${m.port}, web dev ${m.port + 100}; run them in the background and kill them before finishing.

READ FIRST (binding contracts): docs/ARCHITECTURE.md, docs/API.md (your module's section + anything you call), docs/PRODUCT.md, apps/server/migrations/*.sql (the tables you touch), packages/shared/src/api/common.ts and packages/shared/src/api/${m.contract}.ts (your module's API contract), plus the shared domain helpers you need (pricing.ts, gst.ts, units.ts, money.ts, fy.ts, permissions.ts, features.ts, settings.ts, verticals.ts, enums.ts, errors.ts). Follow the conventions exactly: snake_case JSON, *_paise integers, *_milli quantities, *_bp rates, pack pricing, envelopes {data}/{data,page}, error codes, permission + feature gating, req.tx() tenant transactions, core posting services as the only writers of stock/journal/payments/numbering.

Foundation & contracts notes from the agents who built them (APIs you must use):
${NOTES}

RESUMING: the machine running these agents restarts occasionally and kills running agents; files on disk survive. FIRST run git -C /home/user/wt/${m.key} status, git diff --stat and git log --oneline claude/laughing-hamilton-cleqkb..HEAD (earlier attempts may have saved WIP commits), and look at your owned paths: if a previous attempt of your role already wrote work there, read it and CONTINUE from it (verify, complete, fix) — do not start over or throw it away. If PostgreSQL/Redis are not reachable, start them: pg_ctlcluster 16 main start; redis-server --daemonize yes.

Hard rules:
- You own ONLY the paths listed in your task. Small, clearly necessary fixes elsewhere are allowed only if your module cannot work otherwise; list every such change in your report ("cross-module changes"). Never refactor other modules.
- Contract file packages/shared/src/api/${m.contract}.ts: you may make corrective/additive changes needed by your module. Record every change in a "// CONTRACT CHANGELOG" comment block at the top of that file (one line each) so the counterpart agent sees it. Never change other modules' contract files (report needed changes instead).
- New migrations only inside your band ${m.band}; after adding one run: pnpm db:migrate (dev DB) and pnpm db:types, and the test DB is migrated by the test global setup.
- New npm dependencies: avoid; if unavoidable use: flock /tmp/kadai-pnpm.lock pnpm --filter <pkg> add <dep> (inside the worktree) and report it.
- Do NOT git commit (the review agent commits for the module) unless your task says so.
- Strict TypeScript, no 'any' (except narrow library boundaries with a comment), no TODO/placeholder stubs in your scope, no skipped/disabled tests. Real validation, error handling and permission checks on every route.
- All user-visible strings via i18n with BOTH Tamil (natural, polite, shopkeeper-friendly Tamil — not machine-literal) and English in apps/web/src/locales/{ta,en}/<namespace>.json for your namespaces.
- Before finishing, run and make green: pnpm --filter @kadai/shared typecheck, pnpm --filter @kadai/server typecheck, pnpm --filter @kadai/web typecheck (as relevant to your side), the tests of your module, and eslint on the files you touched (pnpm exec eslint <paths>). Report exact commands and results.
`

const REPORT = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    files: { type: 'array', items: { type: 'string' } },
    verification: { type: 'string' },
    contract_changes: { type: 'string', description: 'changes made to the module contract file' },
    cross_module_changes: {
      type: 'string',
      description: 'any change outside owned paths, and needed changes in other modules',
    },
    known_gaps: { type: 'string' },
  },
  required: [
    'summary',
    'files',
    'verification',
    'contract_changes',
    'cross_module_changes',
    'known_gaps',
  ],
}

const BACKEND = (m) => `${COMMON(m)}
YOUR ROLE: BACKEND for the "${m.title}" module.
You own: ${m.serverPaths}; packages/shared/src/api/${m.contract}.ts (contract adjustments as described); migrations band ${m.band}.

Implement every endpoint of the "${m.apiSection}" section(s) of docs/API.md that belongs to this module. Register each one FROM the route catalogue in packages/shared/src/api/${m.contract}.ts with the server's registerRoute/registerRoutes helper (apps/server/src/core) so method, path, schemas and permission/feature/mode guards come from the contract (add a route entry to the contract if one is genuinely missing, and log it in the CONTRACT CHANGELOG), with permission (and feature/plan) gating, store scoping (ctx.storeIds) where data is store-specific, pagination/filtering/sorting/CSV where specified, audit entries for sensitive actions, and idempotency for financial creates.

Module specification:
${m.be}

Tests (Vitest integration via app.inject against the module test DB, using createTestTenant and helpers from apps/server/src/test): cover every endpoint's happy path, validation errors, permission denial (use a cashier/limited role), feature gating (tenant on 'free' plan where the feature is not included), tenant isolation (data from tenant B never visible to tenant A), and the module's domain invariants listed above. Place them under apps/server/src/modules/${m.key}/__tests__/.
Also register your jobs (if any) in modules/${m.key}/jobs.ts and test the handlers directly.
`

const FRONTEND = (m, fe) => `${COMMON(m)}
YOUR ROLE: FRONTEND${fe.label ? ' (' + fe.label + ')' : ''} for the "${m.title}" module.
You own: ${fe.paths}; i18n namespace files ${fe.namespaces.map((n) => 'apps/web/src/locales/{ta,en}/' + n + '.json').join(', ')}.
The backend for this module is being implemented concurrently in this same worktree against the same contract (packages/shared/src/api/${m.contract}.ts). Build strictly against the contract and call every endpoint through the typed client (callRoute / useRouteQuery / useRouteMutation in apps/web/src/lib) with the contract's route catalogue entries — never hand-written URL strings; before finishing, re-read the contract file (check its CONTRACT CHANGELOG block) and adapt. Use MSW handlers (fixtures shaped exactly like the contract) for component/flow tests. Endpoints of OTHER modules you call must be used exactly as their contract files in packages/shared/src/api/ define them (they are committed); reuse the shared pickers/hooks in apps/web/src/components (built in the contracts phase) instead of re-implementing them.

UX bar: this is a commercial product for busy Tamil shopkeepers — fast keyboard flows, large tap targets, clear Tamil copy, Indian formats (₹1,23,456.00, dd-MM-yyyy), sensible defaults, empty states that teach, skeleton loading, optimistic feedback with toasts, confirm dialogs for destructive actions, permission-aware UI (hide/disable what the user can't do via can()/hasFeature()), responsive down to 390px phones (tables → cards), no layout jank, accessible labels/focus.
Replace the placeholder pages of your routes (apps/web/src/features/<name>/routes.tsx) with real pages, keeping the route paths unchanged.

Screens & behaviour to build:
${fe.spec}

Tests: Vitest + Testing Library + MSW for the critical flows of your screens (forms validation & submit payloads matching the contract, list filtering/pagination calls, permission-hidden actions). Visual self-check: build and run the web (vite dev on port ${m.port + 100} with the API at ${m.port} if the backend is runnable, or MSW in the browser via a dev-only mock mode if not) and take Playwright screenshots (chromium preinstalled at /opt/pw-browsers; write any throwaway script under /tmp, not in the repo) of your main pages in Tamil and English at 1366x768 and 390x844 into /tmp/kadai-shots/${m.key}/; open them with the Read tool and fix visual problems.
`

const REVIEW = (m, reports) => `${COMMON(m)}
YOUR ROLE: REVIEWER & FINISHER for the "${m.title}" module (you may edit any path owned by this module: ${m.serverPaths}; ${m.frontends.map((f) => f.paths).join('; ')}; the module contract file; band ${m.band} migrations; module i18n files).

Reports from the build agents:
${reports}

Do, in order:
1) Run everything: pnpm install check (flock), pnpm --filter @kadai/shared typecheck/test, pnpm --filter @kadai/server typecheck, server tests of this module (and the full server suite once), pnpm --filter @kadai/web typecheck/test/build, eslint for touched paths. Fix all failures at the root cause.
2) Contract alignment: every frontend call matches the backend route + schema exactly (paths, methods, query params, field names, envelopes, error codes). Diff the contract's CONTRACT CHANGELOG against both sides.
3) Adversarial review against the module specification below and ARCHITECTURE.md — look for: wrong GST/money maths or rounding, posting that bypasses core services, missing transaction boundaries, missing row locks on documents being posted/cancelled, race conditions, missing permission/feature/store-scope checks, cross-tenant leaks (raw systemDb use), unvalidated input, N+1 queries or missing indexes for list filters, broken pagination totals, idempotency gaps, missing audit entries, incorrect status transitions (e.g. cancel twice), i18n gaps (hard-coded strings, missing ta keys — compare ta vs en key sets), poor UX/accessibility, missing empty/loading/error states. Fix every real issue; add regression tests.
4) Run the backend + frontend together (API port ${m.port}, web ${m.port + 100}) against the module dev DB, create realistic data for the relevant vertical(s) (Tamil names), exercise the main flows through the browser with a Playwright script under /tmp, take screenshots into /tmp/kadai-shots/${m.key}/review-*.png, Read them, and fix problems. Kill servers afterwards.
5) Commit all module work on branch mod/${m.key} in the worktree (git add -A; git commit) with a descriptive message ending with these two lines exactly:
Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01R9SwozABHzZsWcbEK6M9h1
Do not push. Do not merge.

Module specification (for reference):
BACKEND:
${m.be}
FRONTEND:
${m.frontends.map((f) => (f.label ? '[' + f.label + '] ' : '') + f.spec).join('\n')}
`

// ---------------------------------------------------------------------------
// Module catalogue
// ---------------------------------------------------------------------------
const ALL = [
  // ------------------------------------------------------------------ catalog
  {
    key: 'catalog',
    group: 'A',
    port: 8110,
    band: '0100-0199',
    contract: 'catalog',
    title: 'Catalog (products, categories, brands, tax rules, promotions, labels)',
    apiSection: 'catalog',
    serverPaths: 'apps/server/src/modules/catalog/**',
    be: `
- Categories: tree CRUD (parent validation, no cycles, max depth 3, unique name per parent, delete = hard delete only when no products/children else 409 with hint to deactivate), ?flat=true listing with path ("Grocery > Rice"), default hsn_code/gst_rate_bp/tax_slab_rule_id inherited by new products when not provided.
- Brands CRUD (case-insensitive unique). Tax slab rules CRUD (slabs validated: ascending max_unit_value_paise, last slab null/unbounded, rates in GST_RATES_BP; cannot delete when referenced → 409).
- Products CRUD: vertical attributes validated with attributesSchemaFor(tenant.business_type); sku optional but unique (case-insensitive); auto SKU when settings say so; GST rate must be valid; HSN format; MRP ≥ sale price unless explicitly allowed; pack_size/allow_loose rules (allow_loose requires pack_size>1); decimal_qty for decimal units only; kind rules (variant_parent not sellable/not stock-tracked itself; service → track_inventory false); track_batches forced true for pharmacy medicines when settings say so; plan limit 'products' via assertWithinLimit; audit on price/GST changes and deactivation; if_updated_at optimistic concurrency on PATCH (409 STALE_WRITE). GET list: q (trigram/ILIKE on search_text, plus exact barcode/sku match boosted first), category_id (including descendants), brand_id, kind, is_active, low_stock (join stock_levels for ?store_id or ctx store), sort (name, -updated_at, sale_price), pagination; include primary barcode and (when store_id given) stock_qty_milli summed across batches. GET :id includes barcodes, variants (for parents), category path, brand.
- POST /products/:id/variants: cartesian product of axes values (e.g. size [S,M,L,XL] × color [Red,Blue]) → child products (kind variant, parent kind becomes variant_parent, variant_axes stored), names "<parent> - M / Red" (Tamil name likewise), SKU "<parentSku>-M-RED", inherit category/brand/tax/prices/attributes, optional per-variant price overrides, skip existing combinations (idempotent), optional auto internal barcodes; feature 'variants'.
- Barcodes: add (unique per tenant, qty_milli for case barcodes), delete, auto-generate internal EAN-13 (generateInternalBarcode with a per-tenant sequence stored in a small band-0100 migration table or computed safely under lock) — validate EAN-13/UPC checksums when numeric of length 8/12/13.
- GET /products/lookup?code=: exact barcode → product (+qty_milli from barcode), else SKU, else scale barcode (parseScaleBarcode with tenant settings.pos.scale_barcode → scale_plu → product with qty/price), else 404. Must be fast (indexed).
- Bulk update (ids up to 500): gst_rate_bp, category_id, brand_id, is_active, price change (percent or absolute on sale_price, rounding to rupee optional) — one transaction, audited.
- CSV import: client uploads file via POST /files (identity module) then POST /products/import {file_id, mode: 'create_only'|'upsert', dry_run} → validates every row (columns: sku, barcode, name, name_ta, category_path, brand, unit, pack_size, hsn_code, gst_rate (percent), mrp, sale_price, purchase_price, price_includes_tax, track_batches, reorder_level, attributes as extra columns e.g. schedule/generic_name for pharmacy, size/color for apparel), creates categories/brands on the fly, upserts by sku or barcode, records imports row with errors [{row, field, message}]; files > 1000 rows processed by a job (catalog.import) with progress; GET /imports/:id. Template CSV download endpoint GET /products/import/template?business_type=.
- GET /products/export?format=csv (streamed, same columns as import).
- Promotions CRUD with rules validated per kind using shared promotion schemas; feature 'promotions'; GET list with active filter (now within window). Store prices (feature 'store_pricing'): GET by store, PUT bulk upsert/delete.
- POST /labels: returns label print model [{product_id, name, name_ta, price_paise, mrp_paise, barcode (existing or generated-if-requested), batch_no, expiry, size, color, copies}] for templates '38x25', '50x25', 'a4_65' (feature 'barcode_labels').
- GET /units (from shared UNITS) and GET /hsn/search?q= backed by a bundled curated dataset modules/catalog/data/hsn.json of ~400 HSN codes common in Indian retail (groceries, FMCG, apparel/textiles, footwear, medicines/pharma, electronics, hardware, stationery, bakery) with English description and suggested GST rate (note in file: verify with current notifications).
Invariants to test: variant generation idempotent; lookup precedence; import upsert idempotent and error reporting; cross-tenant barcode uniqueness is per tenant; products limit on free plan.`,
    frontends: [
      {
        label: '',
        paths: 'apps/web/src/features/catalog/**',
        namespaces: ['catalog'],
        spec: `
- Products list (/catalog/products): DataTable with image thumb, name + Tamil name, SKU/barcode, category, sale price / MRP, GST %, stock (for current store), status; search box that also accepts a scanned barcode; filters (category tree select, brand, kind, active, low stock); bulk select → bulk update dialog (GST, category, brand, activate/deactivate, price change %); import & export buttons; "New product".
- Product form (/catalog/products/new, /catalog/products/:id) in sections (cards with sticky save bar): Basic (name, Tamil name, aliases chips (Tanglish search words), category, brand, description, image upload via files API), Pricing (price includes tax toggle, MRP, sale price, wholesale price, purchase price, min price, max discount %, live margin % and markup display, savings vs MRP), Tax (HSN search combobox from /hsn/search with suggested GST, GST rate select, cess, price-slab rule select with explanation), Units & pack (unit select from /units, decimal qty for weighed goods, pack size + allow loose for pharmacy strips with a live "1 strip = 10 tablets, ₹2.50 per tablet" helper), Inventory (track inventory, track batches & expiry, reorder level & qty, weighing scale PLU), Barcodes (list, add/scan, generate internal, print label), Vertical attributes (pharmacy: generic name, composition, manufacturer, schedule (OTC/G/H/H1/X with explanation), requires prescription, storage; apparel: fabric, gender, fit, occasion, season; footwear; electronics: model, warranty, serial tracked; grocery: veg/non-veg, loose), Variants (apparel/footwear: axis chips editor for sizes & colours with presets (S/M/L/XL/XXL, 28–44, 6–11, common colours with Tamil names) → preview matrix → generate; variants table with per-variant price/barcode/stock). Unsaved-changes guard. Keyboard: Ctrl+S save.
- Categories (/catalog/categories): tree view with add child, rename (en/ta), defaults (HSN, GST, slab rule), deactivate/delete, product counts.
- Brands (/catalog/brands): simple list with inline add/edit.
- Tax rules (/catalog/tax-rules): slab rules editor (ascending slabs with currency inputs and rate selects) with a live calculator ("₹2,400 shirt → 5%, ₹2,800 → 18%").
- Promotions (/catalog/promotions): list (status: active/scheduled/expired), editor per kind with targeting pickers (products/categories/brands via shared pickers), schedule (date range, days of week), priority & stackable, live example explanation in Tamil/English.
- Labels (/catalog/labels): pick products/variants/batches (search + scan), copies, template (38x25 mm, 50x25 mm thermal roll, A4 65-up), render with JsBarcode (EAN-13/CODE128 auto) incl. shop name, Tamil/English name, MRP & price, batch/expiry (pharmacy), size/colour (apparel); print via lib/print with exact mm page CSS.
- Import (/catalog/import): download template for the tenant's vertical, upload CSV (files API), dry-run preview with per-row errors table, then import; progress for job-based imports (poll /imports/:id).
- Store prices page or section (feature store_pricing): per-store price grid with search.`,
      },
    ],
  },
  // ------------------------------------------------------------------ parties
  {
    key: 'parties',
    group: 'B',
    port: 8120,
    band: '0200-0299',
    contract: 'parties',
    title: 'Parties (customers & khata, suppliers, doctors, loyalty)',
    apiSection: 'parties',
    serverPaths: 'apps/server/src/modules/parties/**',
    be: `
- Customers CRUD: phone normalized & unique per tenant (409 DUPLICATE with existing id), GSTIN validated (checksum) → state_code derived from GSTIN when not given, customer_type/price_tier, credit limit & days, tags, whatsapp opt-in, deactivate (never delete when it has documents). Opening balance on create → postJournal (Dr receivable(party) / Cr opening_balance, source 'opening') and changing it later posts the delta as an adjusting entry (audited). balance_paise is ONLY changed by core ledger posting.
- List: q (name/Tamil name trigram, phone digits, GSTIN), has_due (balance_paise > 0), credit (balance < 0), tag, customer_type, sort (name, -balance_paise, -last_invoice_at), pagination; include balance, last_invoice_at (lateral subquery on sales_invoices), loyalty points.
- GET /customers/lookup?phone= (exact, normalized) — fast path used by POS.
- GET /customers/:id/ledger?from=&to=: khata statement from journal_lines on the receivable account for that party: opening balance before 'from', rows (date, source_type, document number resolved by joining the source document tables (sales_invoices.number, credit_notes.number, payments.number/reference), description, debit, credit, running balance), closing balance; CSV export.
- GET /customers/:id/summary: lifetime sales total & count, last 12 months monthly sales, average bill, last visit, top 10 items, current due & overdue (due invoices older than credit_days), loyalty points, open payment links.
- Loyalty (feature 'loyalty'): implement apps/server/src/core/loyalty.ts if the contracts phase did not (earnPoints/redeemPoints/reversePoints/adjustPoints writing loyalty_ledger + customers.loyalty_points atomically with row lock, never negative) and endpoints POST /customers/:id/loyalty/adjust {points, notes} (audited), GET /customers/:id/loyalty (ledger).
- POST /customers/import (CSV: name, name_ta, phone, email, gstin, address fields, opening_balance, credit_limit, tags) with dry-run & errors like catalog import (inline ≤1000 rows).
- Suppliers CRUD analogous (payable opening balance: Cr payable(party) / Dr opening_balance), drug_license_no, payment terms, bank details (store only last 4 digits of account number + IFSC; never full account numbers), UPI VPA validated; ledger statement on payable account (purchase bills, debit notes, payments out); list with has_due.
- Doctors CRUD (registration_no, clinic), search; used by pharmacy POS.
Invariants to test: opening balance journal and balance consistency (customer.balance_paise equals Σ AR party lines after several operations), ledger running balance correctness with from/to windows, duplicate phone conflict, GSTIN-derived state, supplier bank details sanitization, loyalty never negative under concurrency.`,
    frontends: [
      {
        label: '',
        paths: 'apps/web/src/features/parties/**',
        namespaces: ['parties'],
        spec: `
- Customers (/parties/customers): DataTable with name (ta/en), phone (tap to call/WhatsApp), due (red) / credit (green), last visit, tags; quick filters chips (All, With due, Overdue, Credit balance, Wholesale); search; "Add customer" (dialog form: name, Tamil name, mobile, GSTIN with live validation + auto state, type, credit limit & days, opening balance, address, birthday/anniversary, tags, WhatsApp consent).
- Customer detail (/parties/customers/:id) "Khata" page: header with name, phone actions (call, WhatsApp), big current due/credit, credit limit utilisation bar, overdue badge; tabs: Ledger (statement with running balance, date range presets, print & share statement (print via lib/print in Tamil/English), CSV), Invoices (list linked to sales invoice detail), Payments, Loyalty (points ledger + adjust), Profile (edit). Actions: "Receive payment" (calls payments contract POST /payments with direction in, FIFO allocation default), "Send reminder" (POST /customers/:id/remind from notifications contract; channel WhatsApp/SMS; shows preview of the Tamil message), "Payment link" (POST /payments/links).
- Suppliers (/parties/suppliers + /parties/suppliers/:id): list with payable dues, detail with ledger, bills, payments, profile (drug licence for pharmacy, payment terms, bank details last-4 + IFSC, UPI ID), "Pay supplier" action (payments contract, direction out).
- Doctors (/parties/doctors): list & dialog form (pharmacy tenants; hidden otherwise).
- Customer import page/dialog (template download, dry run, errors).
- Export reusable components for other modules from apps/web/src/features/parties/components/index.ts: CustomerQuickAddDialog, CustomerSummaryCard (due/loyalty mini card used by POS), PartyLedgerTable.`,
      },
    ],
  },
  // ------------------------------------------------------------------ identity
  {
    key: 'identity',
    group: 'B',
    port: 8130,
    band: '1100-1199',
    contract: 'identity',
    title:
      'Identity & settings (users, roles, stores, registers, devices, settings, number series, audit log, files)',
    apiSection: 'identity',
    serverPaths: 'apps/server/src/modules/identity/**',
    be: `
- Users (members of the tenant): list (with role, stores, status, last login), invite/create by phone (existing global user → add membership; else create user with a temporary password returned once OR an OTP-based first login; enforce plan limit 'users'), update role/store_ids/name, disable/enable (cannot disable yourself or the last owner), set/reset POS PIN (4–6 digits, argon2 hash, clears pin lock), membership changes invalidate the rbac cache (NOTIFY kadai_cache) and revoke the user's sessions for this tenant on disable. Audited.
- Roles: list (system + custom), create/update/delete custom roles (feature custom_roles; permissions must be valid codes from shared permissions; cannot delete a role in use), system roles: permissions read-only (owner always all). GET /permissions catalogue (codes, groups, ta/en labels).
- Stores CRUD (plan limit 'stores'; feature multi_store required for >1 store; code A-Z0-9 ≤4 unique; state code; GSTIN optional with checksum and state code must match GSTIN prefix; drug licence & FSSAI numbers), deactivate (not the last active store). Registers CRUD (plan limit 'registers', code ≤2 chars unique per store). Devices: create (name, store, register) → returns {device, device_secret} ONCE (store sha256 hash or argon2); list; revoke (revokes sessions bound to device).
- Settings: GET /settings → {tenant profile subset, settings (resolved with defaults)}; PATCH /settings deep-partial validated by TenantSettingsSchema (reject unknown keys), audit with diff of changed paths; GET/PATCH /settings/business (name, name_ta, legal_name, gstin (checksum + state consistency), pan, gst_scheme (changing scheme only allowed when no invoices exist in the current FY or with explicit confirm flag — audited), state_code, phone, email, address, logo_file_id, default_locale).
- Number series: list for the current FY (and peek next number), update prefix/padding (validate the 16-char GST limit and allowed chars; cannot change prefix if documents already issued in this FY for that series unless 'force' with audit; next_number can only increase).
- Audit logs list (feature audit_log; filters user_id, action prefix, entity_type, entity_id, from/to; includes user name).
- Files: POST /files multipart (@fastify/multipart, limits per purpose: logo/product_image ≤ 2 MB images (png/jpeg/webp), prescription ≤ 5 MB (images/pdf), import ≤ 10 MB (csv/xlsx)), uses core/files storage; GET /files/:id (metadata), GET /files/:id/content (stream with content-type, content-disposition, cache headers; tenant-scoped).
Invariants to test: limits (users/stores/registers on free plan), last owner protection, PIN lock reset, device secret shown once and revocation kills device sessions, settings validation & audit diff, number series constraints, file type/size enforcement and cross-tenant file access denied.`,
    frontends: [
      {
        label: '',
        paths:
          'apps/web/src/features/settings/** (except the pages for /settings/payments, /settings/notifications, /settings/billing, /settings/api-keys, /settings/system which other modules own — leave their placeholders untouched)',
        namespaces: ['settings'],
        spec: `
- Settings layout with a left sub-nav (Business, Stores, Registers & devices, Users, Roles, Invoice & printing, POS & stock, Pharmacy (pharmacy only), Loyalty & credit, Number series, Audit log, plus links to the pages owned by other modules: Payments/UPI, Notifications, Plan & billing, API keys, System).
- Business (/settings/business): profile form (name, Tamil name, legal name, GSTIN with live checksum + derived state, PAN, GST scheme with clear Tamil explanation of regular vs composition, address with Tamil Nadu districts suggestions, phone, email, logo upload with preview, default language).
- Stores (/settings/stores): list + form (code, name, Tamil name, GSTIN, state, address, drug licence numbers (pharmacy), FSSAI (food)), plan-limit aware "add store" (upgrade hint on 402).
- Registers & devices (/settings/registers): registers per store; "Register this computer as a counter" flow → POST /devices → saves {device_id, device_secret, register_id, store_id} with lib/auth device storage and shows success; list devices with last seen & revoke.
- Users (/settings/users): members table, invite dialog (mobile, name, role, store access, optional PIN), edit role/stores, disable/enable, reset PIN; shows temporary password once if returned.
- Roles (/settings/roles): system roles read-only view; custom roles editor with permission matrix grouped by area with Tamil/English labels and "select all in group".
- Invoice & printing (/settings/invoice): print format (thermal 58/80 mm, A4), bilingual, show HSN, MRP savings, UPI QR on invoice, round off, footer (en/ta), terms, copies, with a live preview of a sample receipt (simple render inside the page).
- POS & stock settings (section on /settings/invoice or a sub-page under settings routes you own): negative stock, FEFO, expiry warning days, block expired sale, scale barcode config (prefixes, lengths, weight/price) with a test-scan box, discount limits, default payment method, quick keys picker (shared product picker).
- Pharmacy settings (schedules requiring prescription, H1 register), Loyalty & credit settings (earn rate, point value, min redeem, expiry; default credit days, block over limit).
- Number series (/settings/... sub page): table of series with prefix/padding editing and live example of the next number (≤16 chars validation).
- Audit log (/settings/audit-log): filterable timeline/table with user, action, entity link, diff viewer.`,
      },
    ],
  },
  // ------------------------------------------------------------------ inventory
  {
    key: 'inventory',
    group: 'A',
    port: 8140,
    band: '0300-0399',
    contract: 'inventory',
    title:
      'Inventory (stock, movements, batches & expiry, adjustments, stock take, transfers, opening stock, alerts)',
    apiSection: 'inventory',
    serverPaths: 'apps/server/src/modules/inventory/**',
    be: `
- GET /stock: stock levels aggregated per product (and per batch when ?group=batch) for a store (default ctx store; 'all' for owners with multi_store) joined with products/categories: qty_milli, value at avg cost (amountForQty(avg_cost, qty, pack_size)) and at MRP, reorder level, low_stock / out_of_stock flags and filters, q search, category filter (descendants), sort, pagination, totals (sum value) in the response meta; CSV export.
- GET /stock/products/:productId: per store and batch (batch_no, expiry, mrp, qty, cost), last 20 movements.
- GET /stock/movements: filters (product, store, type, ref, from/to), running balance via balance_after_milli, user names, document references.
- Batches: list with filters (product, expiring_within_days, expired, with_stock_only, store), PATCH batch (mrp, sale price, expiry, mfg — audited; expiry change allowed only with permission inventory.adjust).
- Stock adjustments: draft CRUD (lines: product, batch, qty_delta_milli or counted_qty for stock_take, reason, unit cost default = current avg cost), POST :id/post → number ('stock_adjustment' series), for stock_take compute system qty at post time under lock and post the difference; postStock with movement types per kind; journal per ARCHITECTURE §10 (loss → inventory_adjustment or inventory_writeoff (expiry/damage); gain → credit inventory_adjustment); total_value_paise; POST :id/cancel reverses stock & journal (only posted, once). Batch-tracked products require batch on lines. Audited.
- POST /stock/opening: opening stock lines (with batch details for batch-tracked products, creating batches) → 'opening' movements + journal Dr inventory / Cr opening_balance; refuses products that already have movements unless 'force' (audited).
- Transfers (feature stock_transfers + multi_store): draft CRUD, dispatch (number 'stock_transfer'; transfer_out at source at current cost, store access check for source), receive (store access to destination; received qty per line ≤ dispatched; transfer_in at the same unit cost; any shortfall posted as 'damage' loss at source cost with journal), cancel (draft: delete; dispatched-not-received: reverse transfer_out). Journal on receive: Dr inventory (store=to) / Cr inventory (store=from).
- GET /stock/alerts: counts + top items: low stock, out of stock, expiring within settings.inventory.expiry_warning_days, expired with stock.
- Job inventory.alerts (daily 08:00 IST cron, fan-out per tenant via systemDb listing active tenants): builds a low-stock/expiry digest and enqueues a notification for owners using core notify (template low_stock_digest / expiry_digest) when settings.notifications.low_stock_digest.
Invariants to test: Σ movements == stock_levels per (store, product, batch) after mixed operations; stock take posts exact differences; cancel twice rejected; transfer conservation (total qty across stores unchanged except recorded shortfall); journals balanced and inventory account balance == Σ stock value movements at cost for the scenario.`,
    frontends: [
      {
        label: '',
        paths: 'apps/web/src/features/inventory/**',
        namespaces: ['inventory'],
        spec: `
- Stock (/inventory/stock): store selector, search/scan, filters (category, low stock, out of stock), DataTable (product ta/en, unit, qty with packs+loose display for pharmacy, value at cost & MRP, reorder level, status badge), totals bar (items, stock value), CSV export; row click → drawer with per-batch stock & recent movements; quick actions: adjust, transfer, reorder (link to purchases reorder suggestions).
- Movements (/inventory/movements): filterable ledger with type badges, +/− coloured qty, balance, document links.
- Adjustments (/inventory/adjustments, /new, /:id): list; editor with kind selector (adjustment, stock take, damage, expiry write-off), scan/search to add lines, batch selection for batch-tracked items, stock-take mode with "system qty vs counted qty" grid and difference highlighting (keyboard-friendly entry, count by category), reason per line, value impact summary; post with confirmation; detail view with posted movements; cancel.
- Opening stock: a page or dialog (reachable from stock page) with a fast grid (product search, qty, cost, batch/expiry when needed) and CSV-paste support.
- Transfers (/inventory/transfers, /new, /:id): create (from → to store, lines), dispatch, receive with received-qty entry & shortfall reason, status timeline, print transfer note (lib/print).
- Batches & expiry (/inventory/batches): tabs Expired / ≤30 days / ≤60 / ≤90 / All with stock; table with batch, product, expiry (colour coded), qty, value; actions: write off (creates adjustment draft prefilled), return to supplier (navigate to /purchases/returns/new?batch_ids=... prefilled — coordinate via query params documented in your report), edit batch MRP/expiry.
- Export a StockBadge / StockByBatch component for reuse.`,
      },
    ],
  },
  // ------------------------------------------------------------------ sales
  {
    key: 'sales',
    group: 'B',
    port: 8150,
    band: '0400-0499',
    contract: 'sales',
    title:
      'Sales & POS (POS bootstrap, pricing, invoices, held bills, estimates, cancellations, credit notes, offline sync, printing, public invoice)',
    apiSection: 'sales & POS',
    serverPaths: 'apps/server/src/modules/sales/**',
    be: `
- Pricing service (modules/sales/pricing.ts) used by quote, create, held completion and sync: builds the document with the shared engine from cart input lines {product_id | ad-hoc {name, hsn, gst_rate_bp, unit}, qty_milli, unit_price_paise? (defaults to store price override > price tier (wholesale customer) > product sale price; for batch-tracked items batch sale price/MRP if set), discount_bp/discount_paise, batch_id?, serial_numbers?}, bill discount, customer, place_of_supply (default store state), tenant gst_scheme → tax_mode & doc_type (tax_invoice vs bill_of_supply), slab rules (resolveSlabRate), promotions (applyPromotions with active promotions for the store/time), loyalty redemption (points → paise per settings, capped). Validations: price override (unit price ≠ resolved price) requires sales.price_override and ≥ min_sale_price; discounts above settings.pos.max_discount_bp_without_override or product.max_discount_bp require sales.discount_override; batch-tracked products require a batch — when absent auto-pick FEFO via pickBatchesFefo and SPLIT the line across batches if needed (document it in the response); expired batch → 422 EXPIRED_BATCH when settings.inventory.block_expired_sale; schedule H/H1/X lines (attributes.schedule in settings.pharmacy.require_rx_for_schedules) require rx {doctor_name, patient_name} → 422 RX_REQUIRED; negative stock per policy via postStock; credit (unpaid remainder) requires a customer + permission sales.credit and respects credit limit (settings.credit.block_over_limit → 422 CREDIT_LIMIT_EXCEEDED unless sales.discount_override? no — unless permission 'sales.credit' plus explicit override flag + audit). Response contains every line computation, totals, tax breakup, applied promotions, mrp savings, warnings (near expiry, low stock).
- GET /pos/bootstrap?register_id=&since=: everything in ARCHITECTURE §12 (sellable products with resolved store prices, barcodes, active promotions, slab rules, categories, batches with available qty & expiry for the store (FEFO order), quick keys, relevant settings, store & register, the register invoice series state via peekSeries, VPA payment providers (public fields only), top 200 recent customers (id, name, phone, balance) for offline lookup), delta mode returns changed rows since cursor + ids of deactivated products; must handle 20k products efficiently (single queries, no N+1; measure).
- POST /pos/quote → pricing result (no writes).
- POST /sales/invoices {client_ref (required for POS), status: completed|held|draft, register_id, store_id, customer_id?, customer snapshot override, lines, bill_discount, tenders [{method, amount_paise, payment_intent_id?, reference?, tendered_paise? (cash), }], rx?, notes, salesperson_id?, loyalty_redeem_points?, invoice_date? (back office only, permission), offline_number?}: idempotent via client_ref (replay returns the same invoice); plan limit invoices_per_month (assertWithinLimit + incrementUsage in the same tx); for completed: number via nextNumber (register series when register_id), insert header + lines, postStock 'sale' (cost captured into lines' unit_cost/cost and header cost_paise), postJournal sale + COGS (§10), recordPayment per tender (cash change: amount applied = min(tendered, remaining) and change stored in payment notes/meta; UPI tender with payment_intent_id must be consumed exactly once — recordPayment validates via core), remainder → due (credit) as validated, loyalty earn/redeem via core/loyalty, share_token (random 22 chars), audit overrides, attach to the open shift of the register when one is open (register_shifts) — if feature shifts is enabled and settings require it, reject with 422 when no open shift. Held/draft: stored with computed totals, no number/stock/journal.
- GET list/detail (detail includes lines, payments with methods, credit notes, journal entry id, shift, customer, rx, audit summary); PATCH/DELETE held/draft; POST :id/complete; GET /sales/held?store_id=.
- POST /sales/invoices/:id/cancel {reason} (sales.cancel; not if credit notes exist; lock): stock 'sale_cancel' at original costs, reverseJournal, cancel each payment via core cancelPayment (UPI: mark that a PSP refund must be done manually unless provider supports refunds — note in response), reverse loyalty, status cancelled, audit. Cancel twice → 409.
- POST /sales/invoices/:id/payments (collect due: tenders) → recordPayment allocations; updates payment_status.
- GET /sales/invoices/:id/print?format=: print model {tenant & store header (name, name_ta, GSTIN, address, phone, drug licence, FSSAI, logo url), doc title per type (Tax Invoice / Bill of Supply / Estimate; Tamil titles), number/date/time, cashier, customer block, lines (name/name_ta, hsn, qty display with unit, mrp, rate, discount, taxable, gst %, amount), tax breakup by rate (CGST/SGST or IGST), totals, round off, amount in words (en & ta), payments & change, due, savings vs MRP, loyalty, UPI QR uri for the due amount (when a VPA provider exists), composition declaration when applicable, footer/terms (ta/en) from settings, rx block for pharmacy}. Same for credit notes (GET /sales/credit-notes/:id/print).
- POST /sales/invoices/:id/share {channel, phone?} → ensures share_token, enqueues notification (template invoice_share with link PUBLIC_BASE_URL/i/<token>) via core notify; returns {url}.
- Public: GET /public/v1/invoices/:share_token → public print model (no internal costs/ids), plus a pay link when due (UPI uri via VPA provider).
- Estimates: POST /sales/estimates (doc_type estimate, number 'estimate', no stock/journal; validity date), POST /sales/estimates/:id/convert → creates a completed or draft invoice (re-priced at current prices unless keep_prices) and marks the estimate converted.
- Credit notes: GET /sales/invoices/:id/returnable (per line: sold, returned, returnable qty); POST /sales/credit-notes {invoice_id?, client_ref, lines [{invoice_line_id, qty_milli, restock}], reason, settlement, notes}: returnable validation; amounts pro-rata from the ORIGINAL line (taxable/tax/total scaled by qty; the final return of a line takes the exact remainder so totals never drift), round off; number 'credit_note'; stock 'sale_return' for restocked lines at the original unit cost (expired/damaged not restocked); journal (§10); settlement: cash/upi/bank → recordPayment(out) refund; adjust_due → reduces the original invoice's due (returned_paise, due_paise, payment_status) via allocation semantics; store_credit → leaves credit balance; updates invoice lines returned_qty_milli & invoice returned_paise; loyalty reversal proportional. Free-form return without invoice allowed only with permission and requires product lines + prices. Cancel credit note (reverse everything). List/detail.
- POST /pos/sync {register_id, invoices: [...same shape as create + offline_number + offline_created_at], credit_notes: [...]} processed IN ORDER, each in its own transaction (one failure doesn't block others; returns per-item {client_ref, status: created|duplicate|renumbered|failed, id, number, error}); uses acceptOfflineNumber; negative stock allowed for offline items (flag in meta + audit).
Invariants to test (exhaustive): totals reconcile with shared engine for inclusive/exclusive, interstate, cess, composition (bill of supply, zero tax), slab GST apparel thresholds, promotions; journal balanced and AR/customer balances correct for cash, split, credit, UPI-intent sales; stock Σ invariants; idempotent create (same client_ref twice → one invoice); gapless numbering with concurrent POS saves; held → complete; cancel reversal restores stock, ledger and customer balance; multiple partial returns sum exactly to the original line; returns settlement variants; offline sync in-order acceptance and renumbering; rx and expired-batch enforcement; FEFO split; credit limit; plan monthly invoice limit on free plan.`,
    frontends: [
      {
        label: 'POS',
        paths:
          'apps/web/src/features/pos/** (POS screen, customer display, offline cache & outbox, print templates in apps/web/src/features/pos/print/**)',
        namespaces: ['pos'],
        spec: `
- POS screen (/pos), full-screen layout tuned for 1366x768 counters and touch; also usable on a 390px phone (stacked cart + bottom action bar). Left: cart table (line no, name ta/en with variant/batch/expiry chips, qty with unit-aware stepper & direct entry (F7), rate (editable only with sales.price_override), discount, amount, remove (Del)); top: search box with barcode-wedge detection (burst of keys + Enter → GET /products/lookup or the local cache, scale barcodes parsed with shared parseScaleBarcode using bootstrap settings) and a product combobox searching name/Tamil name/aliases/SKU from the IndexedDB catalog (instant, offline); category tiles & quick keys grid toggle. Right: customer panel (search by phone/name from cache + API, quick add (parties CustomerQuickAddDialog if available or own minimal dialog against the parties contract), shows due & loyalty), totals panel (items count, gross, MRP savings "நீங்கள் சேமித்தது ₹x", discount, taxes, round off, big grand total), action bar with F-key hints (F2 search, F3 customer, F4 hold, F5 recall, F6 bill discount, F7 qty, F8 pay, F9 cash exact, F10 UPI, F12 save & print, Esc clear (confirm), Ctrl+P reprint last, F1 help overlay).
- Pricing: compute live with the shared engine from the bootstrap data (identical to server); call POST /pos/quote before saving when online to get authoritative totals (show diff warnings if any).
- Payment dialog: tenders list with split support; Cash (amount tendered with quick note buttons ₹10/20/50/100/200/500 and "exact", change to return shown huge), UPI (dynamic: POST /payments/intents then show QR from upi_uri/image_url with countdown and live status through the payments contract SSE/poll; static VPA: render QR from shared buildUpiUri with amount + "Payment received" confirm with optional UTR; offline: static VPA only), Card (approval code), Khata/credit (requires customer; shows new due vs credit limit), loyalty redeem; on complete → POST /sales/invoices with client_ref (newId) and Idempotency-Key, then print automatically per settings and offer WhatsApp share.
- Hold / recall (held bills list with time, items, total; recall loads into cart), estimates (save as estimate), returns shortcut (open /sales/returns/new).
- Vertical helpers: pharmacy batch picker (FEFO default, expiry colouring, block expired) and Rx dialog (doctor picker via parties contract /doctors, patient name/age) when scheduled drugs are in cart; apparel variant matrix picker when a variant parent is selected; weighed items qty dialog (kg/g quick buttons, decimal entry); loose tablets (packs + loose entry).
- Shift integration: if feature 'shifts' and no open shift for the register (accounting contract GET /shifts/current) → prompt to open a shift (opening cash) using accounting contract endpoints (build a small dialog here if no shared component exists); show shift status; close shift link.
- Cashier switch via PIN (use the auth feature's PIN switch dialog) on trusted devices; register selection (from device or me.registers).
- Offline: Dexie catalog cache (bootstrap + delta sync every 5 min and on focus), offline banner, invoices queued in the outbox with local numbering from the register series state (prefix + next number persisted locally, incremented atomically), printed immediately; background sync via POST /pos/sync in order with per-item results UI (renumbered/failed items visible in a sync panel); never lose a bill (persist the cart continuously).
- On-prem counter hardware (on-prem is our main segment): weighing scale over Web Serial (Chrome/Edge: connect once per register, remember the port, parse common Indian scale protocols — continuous ASCII weight strings like 'ST,GS,  1.250kg' / '   1.250' with configurable baud/regex in register settings — live weight in the qty dialog with "use weight" button, works offline), barcode scanners as keyboard wedge (already), silent receipt printing when the browser runs with --kiosk-printing (detect and skip the print dialog flow; otherwise normal print), cash drawer note (opens via printer driver). Export the scale helper (apps/web/src/features/pos/hardware/scale.ts) for the system/hardware test page.
- Customer display (/pos/display): second-window view (open from POS) receiving cart/totals/UPI QR/thank-you via the BroadcastChannel helper; large Tamil-first typography, shop logo/name.
- Print templates (apps/web/src/features/pos/print/): React→HTML renderers for thermal 58 mm & 80 mm receipts and A4 tax invoice from the print model contract (GET /sales/invoices/:id/print) and for credit notes; bilingual; HSN tax table; amount in words ta/en; UPI QR for due; composition declaration; pharmacy rx block & drug licence; exported API: printSalesDocument({ kind: 'invoice' | 'credit_note', id, format? }) and renderSalesDocumentHtml(model, format) — the back-office agent imports these.
- Tests: cart reducer & pricing parity with server fixtures, barcode wedge detection, tender/change maths, offline outbox numbering & sync result handling, hotkeys.`,
      },
      {
        label: 'Sales back office',
        paths:
          'apps/web/src/features/sales/** (invoices, returns, estimates, public invoice page /i/:token)',
        namespaces: ['sales'],
        spec: `
- Invoices list (/sales/invoices): filters (date range presets, store, register, status, doc type, payment status, customer search, invoice number search), DataTable (number, date/time, customer, items, total, paid/due, payment status badge, status), totals for the filtered range, CSV export.
- Invoice detail (/sales/invoices/:id): header (number, type, status, store/register/cashier, customer with link to khata), lines with tax details, tax breakup, payments (method, reference/UTR, time), credit notes linked, rx details (pharmacy), audit trail snippet; actions: Print (format choice; uses printSalesDocument from apps/web/src/features/pos/print — being built concurrently by the POS agent in this worktree with exactly that signature; if it's not there yet when you finish, code against the agreed signature and note it), Share on WhatsApp/SMS (POST share), Collect payment (tenders dialog: cash/UPI (static or intent)/card/bank), Cancel (reason, permission, confirm with consequences), Create return.
- Returns: list (/sales/returns), new (/sales/returns/new?invoice_id=): find invoice by number/scan/customer → returnable lines with qty inputs (max returnable), restock toggles (default off for expired/damaged reasons), reason, settlement choice (cash refund, UPI refund, adjust against due, store credit) with explanation, live credit-note totals → submit with client_ref → print credit note; detail (/sales/returns/:id) with cancel.
- Estimates (/sales/estimates): list, view, print, convert to invoice.
- Public invoice page (/i/:token, no app chrome): mobile-first invoice view from GET /public/v1/invoices/:token in the customer's language toggle (ta/en), shop branding, items, totals, "Pay ₹x by UPI" button (upi:// deep link) + QR for desktop, download/print.`,
      },
    ],
  },
  // ------------------------------------------------------------------ payments
  {
    key: 'payments',
    group: 'B',
    port: 8160,
    band: '0500-0599',
    contract: 'payments',
    title:
      'Payments & UPI (providers, intents, Razorpay, webhooks, polling, reconciliation, receipts/vouchers, payment links)',
    apiSection: 'payments & UPI',
    serverPaths: 'apps/server/src/modules/payments/**',
    be: `
- Provider adapters in modules/payments/providers/ implementing the ARCHITECTURE §11.1 interface: upi_vpa (buildUpiUri, no polling — manual confirmation), razorpay (fetch-based client with timeouts (8 s), retries for idempotent GETs on 5xx/network, error mapping to PROVIDER_ERROR with provider error code; base URL configurable via RAZORPAY_API_BASE for tests): createQr → POST /v1/payments/qr_codes {type:'upi_qr', name (≤ shop name), usage:'single_use', fixed_amount:true, payment_amount, description, close_by (unix; at least 15 minutes ahead per Razorpay rules — keep our own shorter expires_at and close the QR ourselves on expiry), notes {tenant_id, intent_id, reference_code}} returning id & image_url (and image_content if present); createLink → POST /v1/payment_links {amount, currency:'INR', reference_id: reference_code, description, customer {name, contact}, notify {sms:false, email:false}, reminder_enable:false, expire_by, notes}; fetchStatus → GET /v1/payments/qr_codes/:id/payments (captured payment → paid with vpa, rrn from acquirer_data, payment id) or GET /v1/payment_links/:id (status paid); verifyWebhook HMAC-SHA256 hex of the raw body with the webhook secret (timing-safe); parseWebhook for qr_code.credited, payment_link.paid, payment.failed (normalize payer vpa, rrn/utr, amount, payment id); cancel → POST /v1/payments/qr_codes/:id/close / POST /v1/payment_links/:id/cancel; testCredentials → GET /v1/payments?count=1. mock provider (only when KADAI_ENABLE_MOCK_PAYMENTS): auto-pay after metadata.delay_ms or via mock-pay endpoint.
- Provider accounts CRUD: credentials (key_id, key_secret) and webhook_secret encrypted with core/crypto, never returned (return key_id masked, has_webhook_secret flag), webhook URL in the response (PUBLIC_BASE_URL/webhooks/payments/razorpay/<account_id>), store scoping, one default per store (transactional switch), settlement_account_id (bank accounts only), MCC; dynamic providers require feature upi_dynamic; POST :id/test.
- Intents: create (amount, purpose, ref, register, customer; provider = explicit or the store default; idempotency_key; reference_code via generateReferenceCode; expires_at = now + settings.payments.intent_expiry_seconds; status pending once the provider call succeeds; provider failure → 502 PROVIDER_ERROR and intent failed), get, list (filters for reconciliation: status, provider, date, unapplied (paid & payment_id null), register), cancel (close at provider; cannot cancel paid), manual confirm (upi_vpa only, permission payments.collect, optional UTR, audited, confirmation 'manual'), mock-pay (dev only), apply (paid & unapplied → recordPayment for an invoice or customer with FIFO allocation; consumes the intent).
- Marking paid is ONE function (markIntentPaid) used by webhook processing, polling and manual confirm: lock intent row, idempotent if already paid with the same provider payment id, amount check (mismatch → record as unapplied with failure_reason note), set payer fields/utr/paid_at/confirmation, NOTIFY kadai_payment_intents {tenant_id, intent_id, status} inside the tx.
- SSE GET /payments/intents/:id/stream: authenticated, tenant-checked; sends current status immediately, then pushes on NOTIFY via core/events, heartbeats every 15 s, closes on terminal status or client disconnect; also include a long-poll fallback GET /payments/intents/:id?wait=25.
- Webhooks: POST /webhooks/payments/:provider/:account_id (public, rate limited, raw body): load account via systemDb (justify), decrypt secret, verify signature (invalid → 401, still logged in payment_webhook_events with signature_valid=false), dedupe by provider event id (x-razorpay-event-id or payload id) via payment_webhook_events unique, process inside withTenant for the account's tenant; respond 200 fast; processing failures stored and retried by a job (payments.process-webhook).
- Jobs: payments.poll-intents (every 15 s via cron or a self-rescheduling job; select pending intents of polling-capable providers whose last_polled_at older than a backoff (3 s, 5 s, 10 s, then 30 s), fan out per tenant), payments.expire-intents (every minute; expire and close at provider), payments.process-webhook.
- Payment links for customer dues: POST /payments/links {customer_id, amount_paise? (default customer due), send_via?} → razorpay link when a dynamic provider exists, else a Kadai public pay page: GET /public/v1/pay/:reference_code returning {shop, amount, upi_uri, status} (UPI deep link to the shop VPA with tr=reference_code); optional notification via core notify (template payment_link). When a link intent is paid → recordPayment for the customer with FIFO allocation to oldest due invoices.
- Receipts & vouchers: GET /payments (filters direction, party, method, date range, store, status; totals), GET /payments/:id (allocations with document numbers), POST /payments {direction, party, method, amount, payment_date, reference, allocations[] | auto_allocate: 'fifo'} (direction out requires payments.pay; numbering via core number:true), POST /payments/:id/cancel (core cancelPayment; not for payments linked to completed POS invoices — those are cancelled with the invoice; 409).
- GET /payments/upi-qr?provider_account_id=&amount_paise= → static/standee QR payload (upi uri without amount when amount absent).
Tests: a fake Razorpay HTTP server (Fastify on a random port in the test) covering QR create, link create, polling transitions, webhook with valid/invalid signature, duplicate event idempotency, amount mismatch, expiry+close, SSE delivery on paid, manual confirm audit, apply unapplied intent, FIFO allocation of receipts, supplier payment allocation to purchase bills, credentials never returned.`,
    frontends: [
      {
        label: '',
        paths:
          'apps/web/src/features/payments/** and the /settings/payments page route (apps/web/src/features/payments/settings/**, wired into the settings route that already exists for /settings/payments — edit only that route entry in apps/web/src/features/settings/routes.tsx)',
        namespaces: ['payments'],
        spec: `
- UPI & payment setup (/settings/payments): explain options in simple Tamil ("உங்கள் UPI ID மூலம் இலவசம் — கைமுறை உறுதிப்படுத்தல்" vs "Razorpay — தானியங்கி உறுதிப்படுத்தல், கட்டணம் உண்டு"); add UPI ID (validate VPA, payee name, MCC preset by business type (5411 grocery, 5912 pharmacy, 5651 clothing, 5661 footwear, 5732 electronics, 5251 hardware, 5462 bakery, 5943 stationery), show a ₹1 test QR to scan with their own phone), add Razorpay (key id/secret, webhook secret, mode test/live, shows webhook URL with copy and the events to enable), set default per store, test connection, deactivate.
- Reusable POS components exported from apps/web/src/features/payments/components/index.ts: UpiQrPanel ({intent | static {vpa, payee_name, amount_paise}}, renders QR via the qrcode lib or provider image_url, amount, countdown, live status via SSE (fetch-based reader from lib/api) with long-poll fallback, success animation, manual confirm button + optional UTR for VPA, cancel/regenerate), useCreatePaymentIntent, usePaymentIntentStatus, PaymentMethodIcon.
- Receipts & payments (/payments): list with direction/method/party/date filters and totals; "Receive payment" dialog (customer picker, amount (default due), method, reference/UTR, allocation table with FIFO auto-fill and manual edits against due invoices), "Pay supplier" dialog (supplier picker, due bills allocation), detail drawer with allocations, cancel; print receipt (simple bilingual receipt via lib/print).
- UPI reconciliation (/payments/upi): today's intents live table (status chips, provider, amount, payer VPA, UTR, linked invoice), tabs: Pending / Paid-unapplied / Paid / Failed-Expired, actions: apply unapplied payment to an invoice or customer, cancel pending, manual confirm (VPA) with UTR; daily totals by provider.
- Standee QR (a page or dialog from /settings/payments): printable A5/A4 poster with shop name (Tamil + English), UPI QR (no amount), VPA text, "எந்த UPI செயலியிலும் ஸ்கேன் செய்யவும்".
- Public pay page route /pay/:code (add to your routes.tsx outside the authenticated layout): shows shop, amount, status, "Pay with UPI" deep-link button and QR (GET /public/v1/pay/:code), Tamil/English.`,
      },
    ],
  },
  // ------------------------------------------------------------------ purchases
  {
    key: 'purchases',
    group: 'A',
    port: 8170,
    band: '0600-0699',
    contract: 'purchases',
    title: 'Purchases (purchase orders, purchase bills/GRN, debit notes, reorder suggestions)',
    apiSection: 'purchases',
    serverPaths: 'apps/server/src/modules/purchases/**',
    be: `
- Purchase orders (feature purchases): CRUD while draft (lines: product, qty, unit cost per pack, gst; totals via shared computePurchaseLine; interstate from supplier state vs store state), number 'purchase_order' assigned on create, send (status sent, sent_at; optional WhatsApp to supplier via core notify template po_to_supplier with a text summary), cancel, close; received qty & status updated from posted bills (partially_received/received).
- Purchase bills: draft create/update {supplier_id, store_id, purchase_order_id?, supplier_invoice_no, supplier_invoice_date, received_date, due_date (default supplier terms), is_interstate (default from states), reverse_charge, itc_eligible, other_charges_paise, round_off override?, lines [{product_id, batch_no, mfg_date, expiry_date, mrp_paise, qty_milli, free_qty_milli, unit_cost_paise, discount_bp, discount_paise, gst_rate_bp (default product), cess_rate_bp, sale_price_paise? (update selling price)}]}: computes all line & header totals server-side (shared purchase helpers), landed cost per pack (other charges allocated by taxable value with allocateProRata; free qty dilutes cost; non-ITC tax capitalised), validates batch-tracked products have batch_no + expiry (expiry in future unless flag), duplicate supplier invoice no per supplier per FY → 409 with existing bill id.
- POST :id/post: lock; number 'purchase_bill' (GRN); resolve/create batches (update batch mrp/cost/sale price); postStock 'purchase' qty+free at landed cost; update product purchase_price_paise (and mrp/sale price when provided, audited); journal (§10: Dr inventory (taxable + other charges + non-ITC tax), Dr input taxes when itc_eligible, Cr payable(supplier) total, round off); PO lines received qty; status posted. POST :id/cancel: only if the received stock is still available (else 422 unless negative stock allowed) → purchase_cancel movements, reverseJournal, cancel linked payments allocations (refuse if payments exist → 409 asking to cancel payments first), audited.
- POST /purchase-bills/from-order/:orderId → draft prefilled with remaining qty. GET :id/returnable.
- Debit notes (purchase returns): create from bill lines (returnable qty, batch) or free-form lines (product+batch) e.g. pharmacy expiry returns; amounts pro-rata from bill lines (exact remainder on final return) or computed for free-form; number 'debit_note'; stock 'purchase_return' at the line's landed cost; journal (Dr payable total, Cr inventory, Cr input taxes); settlement adjust_due (reduce bill due; record allocation semantics) | refund_cash | refund_bank (recordPayment direction in from supplier); cancel (reverse).
- GET /purchases/reorder-suggestions?store_id=: products at/below reorder level with current stock, avg daily sales over 30 days, suggested qty (max(reorder_qty, 2×reorder_level − stock)), last supplier & last cost from the latest posted bill line; grouped by supplier.
- Lists with filters (supplier, status, payment status, date range, store, q by number/supplier invoice no), CSV export; detail endpoints include lines with product names, batches, payments allocations.
Invariants to test: totals & landed cost exactness (other charges + free qty), journal balanced and supplier balance equals AP ledger, input tax only when ITC eligible, stock & batches created with costs, product price updates audited, duplicate invoice guard, cancel reversal (and refusal when stock consumed), partial PO receipt status, debit note pro-rata exactness, reorder suggestions maths.`,
    frontends: [
      {
        label: '',
        paths: 'apps/web/src/features/purchases/**',
        namespaces: ['purchases'],
        spec: `
- Purchase bills (/purchases/bills, /new, /:id): list with filters & due highlighting; the bill entry screen is the key UX — a fast keyboard grid like desktop billing software: supplier picker (shows due & last bills), supplier invoice no/date, received date, interstate auto with override, then line grid (product search/scan → row; columns: product, batch, expiry (MM/YY quick entry), MRP, qty, free, cost, disc %, GST %, taxable, tax, amount, new sale price with margin % indicator vs MRP/cost), Enter moves across cells, auto-add row, batch/expiry required for batch-tracked items, warnings (cost above last cost, MRP changed, near expiry); other charges, round off, totals panel with tax split; attach supplier invoice photo (files API); save draft / post (confirmation summary: stock in, payable, price updates); detail view with GRN number, payments (pay now via payments contract), cancel, create return.
- Purchase orders (/purchases/orders, /new, /:id): create from reorder suggestions or manually, send to supplier (WhatsApp), print PO (lib/print bilingual), receive → navigates to new bill prefilled (from-order).
- Purchase returns / debit notes (/purchases/returns, /new, /:id): from a bill (returnable lines) or free-form for expiry returns (accept prefill via query params ?batch_ids=… from the inventory batches page: load those batches with qty), reason, settlement, print debit note.
- Reorder suggestions (as a tab or page under /purchases/orders): grouped by supplier, select items & qty → create POs.
- Supplier quick view drawer (due, recent bills) reachable from bills.`,
      },
    ],
  },
  // ------------------------------------------------------------------ accounting
  {
    key: 'accounting',
    group: 'A',
    port: 8180,
    band: '0700-0799',
    contract: 'accounting',
    title:
      'Accounting (chart of accounts, journals, expenses, register shifts, books, financial statements)',
    apiSection: 'accounting',
    serverPaths: 'apps/server/src/modules/accounting/**',
    be: `
- Accounts: list (tree by type with balances as of a date), create custom accounts (types; code unique; parent of the same type), update (system accounts: rename/name_ta only; custom: deactivate when no lines), bank accounts with details (bank name, last 4, IFSC). Add a system account for cash short/excess if the chart lacks one (band 0700 migration backfilling existing tenants + update shared DEFAULT_CHART/onboarding seeding accordingly — report this cross-module change).
- Journal entries: list (date range, source type, account, party, q by number/narration), detail with lines & source document link info, manual create (accounting.write; balanced; ≥ 2 lines; no system receivable/payable lines without a party; numbering 'journal'; audited), POST :id/reverse (manual entries only; once).
- Expenses (expenses.write): create {store_id, expense_date, expense_account_id (expense type), description, taxable_paise, gst_rate_bp, itc_eligible, is_interstate?, payment_method (cash/upi/card/bank/cheque/credit), paid_from_account_id (cash/bank default by method), supplier_id (required for credit), reference, attachment_file_id, shift_id auto (open shift when cash)} → compute taxes, number 'expense', journal (Dr expense (+ input tax if ITC) / Cr cash/bank or payable(supplier)); list with filters & totals by category; detail; cancel (reverse, audited).
- Shifts (feature shifts): POST /shifts/open (register access, one open per register, opening cash), GET /shifts/current?register_id=, POST /shifts/:id/cash-entries (pay_in/pay_out with reason & counter account (drawings, expense, bank deposit) → journal Dr/Cr cash), POST /shifts/:id/close {counted_cash_paise, denominations, notes} → expected cash = opening + cash receipts (payments in, method cash, shift) − cash payments out (refunds, supplier payments in shift) + pay-ins − pay-outs − cash expenses; difference posted to cash short/excess; summary JSON (sales count/total by payment method, returns, discounts, cancelled bills, top items, cash movements) saved; GET /shifts (list), GET /shifts/:id (X report while open, Z report when closed). Manager permission (shifts.manage) to close others' shifts or reopen? (no reopen; corrections via journal).
- Books: GET /books/day-book?date=&store_id= (all journal entries of the day with lines and source refs), GET /books/cash-book?from=&to=&account_id? (opening, entries, running balance, closing), GET /books/ledger/:accountId?from=&to=&party_id= (same for any account; for receivable/payable can filter a party).
- Statements: trial balance (as_of; debit/credit balances per account; totals equal), profit & loss (from/to: income (sales − sales returns + other income + round off) − COGS − expenses = net profit; optional comparison period; by store filter using journal_lines.store_id), balance sheet (as_of: assets, liabilities, equity incl. current-period net profit; Assets = Liabilities + Equity check returned). All CSV-exportable.
Invariants to test: shift expected-cash maths with mixed tenders/refunds/expenses/pay-ins, one open shift per register under concurrency, expense postings with/without ITC & on credit (supplier balance), trial balance always balanced after a scenario of sales/purchases/payments/expenses/returns (use core services to seed), P&L net profit equals balance-sheet current earnings, manual journal validations & reversal once.`,
    frontends: [
      {
        label: '',
        paths: 'apps/web/src/features/accounting/**',
        namespaces: ['accounting'],
        spec: `
- Expenses (/accounting/expenses): list with category totals chart and filters; quick add dialog optimised for daily use (category tiles: Rent வாடகை, Electricity மின்சாரம், Salaries சம்பளம், Transport போக்குவரத்து, Tea & snacks, Repairs…, amount, paid via, GST with ITC toggle, note, bill photo) and detail/cancel.
- Shifts (/accounting/shifts, /:id): list (register, cashier, opened/closed, expected vs counted, difference badge); detail = X/Z report printable (thermal 80 mm & A4 via lib/print); export reusable POS components from apps/web/src/features/accounting/components/index.ts: ShiftStatusBadge, OpenShiftDialog (opening cash with denomination counter), CloseShiftDialog (denomination counter grid ₹2000/500/200/100/50/20/10 + coins → counted total, shows expected & difference, notes), CashEntryDialog (pay in/out).
- Day book (/accounting/day-book): date picker, entries grouped with source document links, totals.
- Ledgers (/accounting/ledgers): account picker (and party picker for receivable/payable), cash book shortcut, ledger table with running balance, date presets, print/CSV.
- Journal (/accounting/journal): list + manual journal form (dynamic lines with account picker, debit/credit inputs, live balance indicator, narration), reverse.
- Statements (/accounting/statements): tabs P&L, Balance sheet, Trial balance with date/as-of pickers, comparative period toggle, store filter, print/CSV; clear Tamil labels (இலாப நஷ்ட கணக்கு, இருப்புநிலைக் குறிப்பு, சோதனை இருப்பு).
- Chart of accounts management (section/page under accounting routes): tree with balances, add custom account, rename.`,
      },
    ],
  },
  // ------------------------------------------------------------------ reports
  {
    key: 'reports',
    group: 'B',
    port: 8190,
    band: '0800-0899',
    contract: 'reports',
    title: 'Reports, dashboard & GST returns',
    apiSection: 'reports & GST',
    serverPaths: 'apps/server/src/modules/reports/**',
    be: `
All read-only, SQL-aggregated (CTEs/window functions; no per-row loops), store filter (respect ctx.storeIds), date-range validation (max 366 days for detailed reports), CSV via ?format=csv with localized-neutral English headers, totals rows. Only completed (non-cancelled) documents count; credit notes reduce sales.
- GET /reports/dashboard: today vs yesterday (net sales, bills, avg bill, gross profit & margin %), last 30 days daily series (sales, profit), payment mix today, top 10 items today/7d, receivables total + top 5 debtors, payables total, low stock / out of stock / expiring / expired counts, open shifts, pending UPI intents, unapplied UPI receipts.
- Sales: sales-summary (group_by day|month|store|register|user|payment_method|hour), item-sales (qty, net sales, tax, cost, profit, margin %, returns), category-sales, brand-sales, profit (by item/category with margin), discounts (item/bill/promotion), cancellations (who/when/why), shifts summary.
- Stock: stock-summary (qty & value at cost/MRP by category & product, as of now), stock-ageing (days since last inbound per product/batch buckets 0-30/31-60/61-90/90+), expiry (expired & within N days with value), dead-stock (no sales in N days but stock > 0).
- Parties: customer-outstanding (ageing buckets 0–30/31–60/61–90/90+ computed from due invoices by invoice date, plus unallocated credits), supplier-outstanding (same on purchase bills by due date).
- GST (feature gst_reports, perm reports.gst): GET /reports/tax/gstr1?period=YYYY-MM → sections: b2b (per customer GSTIN → invoices with items grouped by rate: txval, rt, iamt/camt/samt/csamt; pos; inv_typ R; rchrg), b2cl (inter-state unregistered invoices > ₹1,00,000), b2cs (aggregated by pos + rate + supply type INTRA/INTER, typ OE), cdnr (credit notes to registered), cdnur (to unregistered inter-state large), hsn (HSN-wise summary with UQC from shared units, total qty, value, taxable, taxes, rate — split B2B/B2C per current GSTR-1 HSN rules), doc_issue (invoice & credit note series: from, to, total, cancelled, net issued); amounts in rupees with 2 decimals in the export; GET /reports/tax/gstr1/export?period=&format=json produces the GST offline-tool JSON {gstin, fp (MMYYYY), version, hash: 'hash', b2b, b2cl, b2cs, cdnr, cdnur, hsn, doc_issue} (document the target schema version constant in code), format=csv produces a zip-less multi-section CSV or one CSV per section via ?section=. Validation warnings list (missing/invalid customer GSTIN on B2B, missing HSN, place of supply missing, rate not in GST list). Composition tenants: GSTR-4/CMP-08 style summary instead (turnover by quarter) — return a clear 'composition' payload.
- GST: gstr3b?period= (3.1 a/b/c/d/e outward supplies & taxes, 3.2 inter-state to unregistered by state, 4 eligible ITC from posted purchase bills & ITC-eligible expenses (A(5) all other ITC), reversed/ineligible, 5 exempt/nil inward, 6.1 tax payable summary net of ITC), hsn-summary (from/to), sales-register & purchase-register (invoice-wise with tax split).
- Pharmacy: h1-register (from/to: date, invoice no, patient name, doctor name & reg no, drug name, batch, expiry, qty) and schedule-sales (H/H1/X sales summary).
Tests: build a realistic scenario via core services and direct inserts (B2B/B2C intra & inter-state, high-value inter-state B2C, credit notes, cancelled invoice, purchases with ITC/non-ITC, expenses) and assert every number in dashboard, GSTR-1 sections (incl. B2CL threshold, doc_issue counts with cancelled), GSTR-3B and outstanding ageing; CSV output headers; store scoping.`,
    frontends: [
      {
        label: '',
        paths: 'apps/web/src/features/reports/** and apps/web/src/features/dashboard/**',
        namespaces: ['reports', 'dashboard'],
        spec: `
- Dashboard (/): greeting with shop name & date in Tamil, store selector, KPI tiles (today's sales, bills, avg bill, profit & margin vs yesterday with up/down), 30-day sales & profit chart (Recharts, Indian number formatting on axes), payment mix donut (cash/UPI/card/credit), top items list, alert cards (low stock, expiring, expired, dues to collect with top debtors and a "send reminders" link, payables, pending/unapplied UPI) linking into modules, quick actions (New bill, Add product, Purchase entry, Receive payment). Fast skeletons; works on phones (owner checks sales on mobile).
- Reports index (/reports): grouped cards (Sales, Stock, Customers & suppliers, GST, Pharmacy (pharmacy only), Shifts & controls) with descriptions in Tamil/English.
- Generic report viewer (/reports/:reportKey): one config-driven viewer (report key → endpoint, filters (date range presets incl. this FY, store, group by, N days), columns with formats (money/qty/percent/date), totals row, optional chart), sticky header table, CSV export, print (lib/print A4 landscape with shop header); remember last filters per report (localStorage).
- GST returns (/reports/gst): period picker (month), GSTIN header, section summary cards for GSTR-1 (B2B, B2CL, B2CS, CDNR, CDNUR, HSN, Docs) with counts/taxable/tax, drill-down tables, warnings panel with links to fix (e.g. customer without valid GSTIN), "Download JSON for GST portal" & CSV buttons, GSTR-3B summary table matching the form layout, HSN summary tab; composition tenants see their quarterly summary instead.`,
      },
    ],
  },
  // ------------------------------------------------------------------ notifications
  {
    key: 'notifications',
    group: 'A',
    port: 8200,
    band: '0900-0999',
    contract: 'notifications',
    title:
      'Notifications (SMS / WhatsApp / email outbox, providers, templates, reminders, summaries)',
    apiSection: 'notifications',
    serverPaths: 'apps/server/src/modules/notifications/**',
    be: `
- Providers (modules/notifications/providers/): log (dev: writes to logger and stores rendered body), msg91 SMS (Flow API: POST https://control.msg91.com/api/v5/flow with authkey header, template_id (DLT), recipients [{mobiles: '91XXXXXXXXXX', ...vars}]; env MSG91_AUTH_KEY, MSG91_SENDER_ID, per-template DLT ids from env/template config), whatsapp_cloud (Meta Graph API: POST https://graph.facebook.com/v20.0/<PHONE_NUMBER_ID>/messages with bearer token, type 'template', template {name, language {code: 'ta'|'en'}, components [{type:'body', parameters:[{type:'text', text}]}]} and optional URL button; env WHATSAPP_TOKEN, WHATSAPP_PHONE_NUMBER_ID, WHATSAPP_APP_SECRET for webhook signature), smtp email (implement a minimal SMTP client is NOT allowed — if no mail library is installed, support email via an HTTP provider-agnostic 'webhook' provider posting JSON to EMAIL_WEBHOOK_URL, document it). Base URLs overridable for tests; timeouts; error classification (retryable vs permanent).
- Default templates (code-defined, ta & en, placeholders {{shop_name}}, {{customer_name}}, {{amount}}, {{invoice_no}}, {{link}}, {{due}} …) for: invoice_share, payment_receipt, due_reminder, payment_link, daily_summary, low_stock_digest, expiry_digest, po_to_supplier, otp, welcome. Natural Tamil wording. Tenant overrides via notification_templates (GET list merges defaults + overrides, PUT upsert with placeholder validation, DELETE override → back to default).
- Implement the sending side: job notifications.send (and a sweep cron every minute for stuck 'queued'/'sending' > 5 min) → load notification, check tenant settings & customer whatsapp_opt_in where applicable, render (escape/limit lengths; WhatsApp uses template params, SMS needs DLT-approved text), send via provider for the channel (SMS_PROVIDER / WHATSAPP_PROVIDER env), status sent/failed with error, attempts with exponential backoff up to 5, usage_counters metric 'sms'/'whatsapp' per month. The enqueue side is core/notify.ts (built in the contracts phase) — use it, don't duplicate.
- Wire the real OTP sender: replace the dev OTP sender with a provider-backed one (SMS via msg91 DLT otp template; in dev/log provider keep logging) without breaking the auth module's injectable sender interface (cross-module change in app deps — keep minimal and report it).
- API: GET /notifications (filters status, channel, template, recipient, from/to), POST /notifications/:id/retry, POST /notifications/send (ad-hoc, notifications.send permission, template-based only (no free text over SMS due to DLT), rate limited), GET/PUT/DELETE /notification-templates..., POST /customers/:id/remind {channel} (customers.write; due > 0 required; builds due reminder with a payment link using the payments module contract endpoint semantics — call its service function if exported, otherwise create the link intent via a small internal helper that inserts a payment_intent of kind 'link' for the VPA provider consistent with payments' public pay page /pay/<reference_code>; coordinate via the payments contract), POST /webhooks/notifications/:provider (WhatsApp status callbacks: verify X-Hub-Signature-256 HMAC with the app secret; GET verification challenge; msg91 delivery reports) updating delivered/read/failed.
- Jobs: notifications.due-reminders (daily 10:00 IST: customers with due and the oldest due invoice age in settings.notifications.due_reminder_days, opt-in, not reminded in the last 3 days (track via notifications ref_type/ref_id)), notifications.daily-summary (21:30 IST: to owners' phones: today's sales, bills, cash/UPI/card split, dues collected, top item, low stock count).
Tests: rendering ta/en with overrides, provider adapters against fake HTTP servers (msg91, WhatsApp), retry/backoff & permanent failure, opt-out respected, daily jobs selection logic with time zone (IST), webhook signature verification, remind endpoint creating a link + notification.`,
    frontends: [
      {
        label: '',
        paths:
          'apps/web/src/features/notifications/** and the /settings/notifications page (apps/web/src/features/notifications/settings/**, wired into the existing /settings/notifications route entry in apps/web/src/features/settings/routes.tsx — edit only that entry)',
        namespaces: ['notifications'],
        spec: `
- Outbox (/notifications): list with channel icons, template, recipient, status chips (queued/sent/delivered/read/failed), error tooltip, retry, filters, auto-refresh.
- Notification settings (/settings/notifications): provider status cards (SMS, WhatsApp, email: configured or not, from /notification-templates meta or settings), toggles bound to tenant settings.notifications (WhatsApp invoice sharing, SMS invoice, due reminders with day chips 7/15/30/45/60, daily summary to owner, low stock digest) via the identity settings contract (PATCH /settings), template editor: list codes × channel × language, editor with placeholder chips, live preview with sample data, reset to default; DLT note for SMS in Tamil/English.
- Export a SendReminderDialog component (customer, channel select, Tamil/English preview, send) from apps/web/src/features/notifications/components/index.ts for the parties/customer pages.`,
      },
    ],
  },
  // ------------------------------------------------------------------ platform
  {
    key: 'platform',
    group: 'A',
    port: 8210,
    band: '1000-1049',
    contract: 'platform',
    title: 'Platform (cloud SaaS billing with offers & coupons, API keys, system info)',
    apiSection: 'platform, billing & system (cloud billing, api-keys, system info)',
    serverPaths: 'apps/server/src/modules/platform/**',
    be: `
- Cloud billing (cloud only; billing.manage): GET /billing/plans (public plans with features & limits, prices excl. GST and incl. 18% GST, monthly/yearly), GET /billing/subscription (subscription, plan, entitlements, usage vs limits incl. invoices this month, trial days left, active offers for this tenant from the vendor offers table (automatic campaigns matching audience: business type, state, segment new/existing) — read via systemDb with a justification comment), POST /billing/quote {plan_code, cycle, coupon_code?} → price breakdown with offer discount + GST (place of supply = tenant state vs vendor state KADAI_VENDOR_STATE_CODE) using the shared vendor pricing helper from the licensing contract, POST /billing/checkout {plan_code, cycle, coupon_code?}: yearly (and monthly prepaid) purchases create a vendor_orders row (kind cloud_plan, tenant_id) + Razorpay Payment Link (POST /v1/payment_links) with the discounted total → returns short_url; monthly auto-renew uses Razorpay Subscriptions (POST /v1/subscriptions {plan_id from env RAZORPAY_PLAN_<CODE>_<CYCLE>, total_count 120, customer_notify 1, notes}) where offers of kind free_months are honoured by start_at in the future and percent offers by a discounted first-cycle order; POST /billing/cancel (cancel at period end), GET /billing/invoices (vendor_orders paid for this tenant + platform_invoices). Webhook POST /webhooks/platform/razorpay (verify RAZORPAY_PLATFORM_WEBHOOK_SECRET; payment_link.paid → mark order paid, record offer redemption, issue GST invoice number KD/<FY>/<seq> (system_settings counter, gapless under lock), extend/activate subscription for the paid term; subscription.activated/charged/pending/halted/cancelled/completed state machine; idempotent by event id via payment_webhook_events provider 'razorpay_platform'); update tenants.plan_code + subscriptions, invalidate entitlements.
- Job platform.subscription-renewals (hourly, cloud): trial ended without paid subscription → plan 'free' (data kept), past_due > 7 days → downgrade, renewal reminders 7 and 1 day before period end for prepaid plans (core notify to owners with a checkout link and any active renewal offer).
- In-app announcements for cloud tenants: GET /announcements (active announcements & offer banners targeted at this tenant: channel cloud, business type, plan; read via systemDb, justified) and POST /announcements/:id/dismiss (store dismissals in tenant settings or a small band-1000 table).
- System info (both modes, settings.manage): GET /system/info (version, git commit, mode, node version, uptime, db version & size, migrations count/last, worker heartbeat age, storage driver; on-prem specifics are added by the onprem module — expose an extension hook or keep the endpoint generic).
- API keys (feature api_access, settings.manage): create {name, permissions ⊆ creator's permissions, store_ids?, expires_at?} → full key 'kd_live_<prefix>_<secret>' shown ONCE (hash stored), list (prefix, last used, expiry, revoked), revoke; throttle last_used_at updates to once per minute.
Tests: plans/subscription/usage payloads, quote with coupon & GST split (intra vs inter-state), checkout + webhook state machine against a fake Razorpay server (incl. idempotency, offer redemption limits), renewal job, announcements targeting, API keys create-once/hash/revoke & permission subset.`,
    frontends: [
      {
        label: '',
        paths:
          'apps/web/src/features/billing/** and the page components for /settings/billing and /settings/api-keys (wire them by editing only those two route entries in apps/web/src/features/settings/routes.tsx)',
        namespaces: ['billing'],
        spec: `
- Plan & billing (/settings/billing, cloud): current plan card (Tamil plan names Thodakkam/Valarchi/Peru), trial days left, usage meters (stores, users, counters, products, invoices this month) vs limits, plan comparison cards with monthly/yearly toggle (prices ₹ + GST, yearly savings badge, highlight Valarchi), coupon code field with live quote, active offer banners (e.g. Deepavali offer) applied automatically, upgrade → checkout (Razorpay short_url in a new tab, then poll subscription), cancel at period end, invoices list with GST invoice print.
- FeatureGate + UpgradeDialog exported from apps/web/src/features/billing/components/index.ts: FeatureGate wraps UI requiring a feature (friendly lock card with upgrade CTA — in on-prem mode the CTA says "upgrade your Kadai Server edition" and links to /settings/system license page); a global listener opens UpgradeDialog for any ApiError FEATURE_NOT_IN_PLAN / PLAN_LIMIT_REACHED (minimal event-emitter hook in lib/api if missing — report the cross-module change).
- Announcement banner strip component (cloud: GET /announcements; on-prem: the onprem contract exposes the same shape from the last check-in) shown under the top bar with dismiss; offer banners link to billing/renewal.
- API keys (/settings/api-keys): list, create dialog (name, permission subset picker, stores, expiry) → show the key once with copy & warning, revoke.`,
      },
    ],
  },
  // ------------------------------------------------------------------ licensing (vendor control plane)
  {
    key: 'licensing',
    group: 'B',
    port: 8220,
    band: '1050-1099',
    contract: 'licensing',
    title:
      'Licensing & vendor console (our control plane: on-prem licenses, activations, AMC renewals, price book, offers & coupons, orders & GST invoices, partners/resellers, releases, announcements, cloud tenant admin, Kadai Connect, cloud backup storage, messaging relay)',
    apiSection: 'licensing & vendor console (new section — add it to docs/API.md)',
    serverPaths: 'apps/server/src/modules/licensing/**',
    be: `
Context: this is the VENDOR (us) side. It runs on our cloud deployment when KADAI_VENDOR_CONSOLE=true (add config: KADAI_VENDOR_CONSOLE, KADAI_LICENSE_SIGNING_KEY (Ed25519 PKCS8 PEM, vendor secret), KADAI_LICENSE_SIGNING_KID, KADAI_RELEASE_SIGNING_KEY, KADAI_VENDOR_STATE_CODE, KADAI_VENDOR_GSTIN, S3 bucket for backups — cross-module change to apps/server/src/config, report it). Tables: migration 0010 (platform_staff, partners, vendor_customers, license_products, licenses, license_activations, license_events, releases, offers, vendor_orders, offer_redemptions, partner_commissions, announcements, installation_snapshots, cloud_backups) — system pool only (they have no tenant_id and are revoked from the runtime role); every handler documents that. Licenses are signed with the existing core/license.ts format (kadai-license-v1; extend LicensePayloadSchema backward-compatibly with optional fields: license_type, edition (product_code), updates_until, support_until, grace_days, addons, customer_id, partner_id, check_in_days — the on-prem verifier must accept old and new payloads). Add 'connect' and 'cloud_backup' to shared FEATURES (and fix the shared drift tests to account for 0010's plan seeds).
- Staff & access: vendor console routes require platform staff (platform_staff role: owner/admin full; sales: customers, licenses, orders, offers; support: customers, activations, releases read, announcements; finance: orders, invoices, commissions; partner: only their own customers/licenses/orders/commissions with partner pricing). Keep users.is_platform_admin in sync (true for any active staff). CLI: create-platform-admin also inserts platform_staff role owner. All mutations write platform_audit_logs.
- Price book CRUD (license_products) and a SHARED pricing helper in packages/shared (licensing contract): priceOrder({lines, offers, coupon, buyer_state, vendor_state, partner_discount_bp}) → per-line discounts, offer application (percent/flat/free_months/price_override, stackable rules, max_discount, audience match), GST split CGST+SGST vs IGST at each product's rate, totals — used by the vendor console, cloud billing (platform module) and on-prem renewal quotes.
- Customers CRUD (search by phone/business/GSTIN, partner, tags), customer 360 (licenses, activations, orders, AMC status, last check-in, versions).
- Licenses: issue (from a paid order or manually by staff: product → plan_code/limits/addons, type perpetual/subscription/trial/nfr, valid/updates/support dates (editions include included_amc_months of updates), max_activations) → generate human key 'KD-XXXX-XXXX-XXXX-XXXX' (Crockford base32, check char) shown once to staff and sent to the customer via WhatsApp/SMS/email, store only sha256 + prefix; suspend/resume/revoke; upgrade edition; add add-ons (counters/stores/connect/cloud backup) — recompute limits; renew AMC/subscription (extends updates_until/support_until or valid_until from max(today, current end)); transfer (deactivate an activation so the customer can activate a new PC; limit transfers per year, audited); re-download the signed license file for an activation; license_events for everything.
- Public licensing API (scope public, authenticated by license key / installation signature, strict rate limits, no shop data ever required):
  * POST /public/v1/licensing/activate {license_key, installation_id, installation_public_key, fingerprint_hash, machine_name, os, app_version, business_name} → validates key/status/max activations (re-activation of the same installation is idempotent; same installation_id with a different fingerprint → clone_suspected event + 409), creates license_activations, returns {signed_license (kadai-license-v1 bound to installation_id), check_in_days, vendor_public_info}.
  * Offline activation: on-prem builds an activation REQUEST (JSON signed with the installation private key, base64 for copy/paste or a .kadai-request file); staff or the customer uploads it at the vendor console (/platform/licenses/offline-activate or a public page /activate with the license key) → returns a signed license file to download/WhatsApp; same validations.
  * POST /public/v1/licensing/check-in (signed with the installation key: headers X-Kadai-Installation, X-Kadai-Timestamp, X-Kadai-Signature over method+path+timestamp+sha256(body); reject skew > 10 min and replays): body {license_id, version, stats (counts only), connect_snapshot? , update_status?} → {license (refreshed signed license when dates/limits changed — e.g. after renewal), announcements (targeted: channel onprem, edition, version range, amc active/expired, business type), offers (renewal/upgrade offers for this customer with priced quotes), latest_release (eligible = released_at ≤ updates_until; plus newest ineligible release to nudge AMC renewal), renewal {due_on, quote, checkout_url}, connect/cloud_backup entitlement}.
  * GET /public/v1/licensing/releases?channel=&from_version= (signed request) → eligible releases with artifacts (url, sha256, size, Ed25519 signature over sha256|version|platform made with KADAI_RELEASE_SIGNING_KEY).
  * POST /public/v1/licensing/renewal-checkout (signed) {product_codes, coupon_code?} → vendor order + Razorpay payment link (customer pays from inside the on-prem app); webhook payment_link.paid (reuse the platform webhook endpoint dispatch by order kind, or a /webhooks/licensing/razorpay endpoint) → fulfil: extend license, new signed license delivered on next check-in (and an immediate refresh endpoint), GST invoice number, partner commission accrual, offer redemption, WhatsApp receipt.
  * Kadai Connect: snapshot ingestion via check-in (store latest per activation in installation_snapshots, only when the license has the 'connect' feature and the install opted in); owner access on our cloud: POST /public/v1/connect/otp/request + verify {phone of the licensee customer} → short-lived connect token; GET /public/v1/connect/shops (activations of licenses owned by that phone) and GET /public/v1/connect/shops/:activationId/snapshot.
  * Cloud backup storage (feature cloud_backup): POST /public/v1/licensing/backups/upload-url (signed) {size_bytes, sha256} → S3 presigned PUT URL + backup id (quota 10 GB per add-on, retention 30 days), POST .../backups/:id/complete, GET .../backups (list), POST .../backups/:id/download-url. We never hold the decryption key.
  * Messaging relay (so on-prem shops need no own WhatsApp/DLT setup): POST /public/v1/licensing/relay/messages (signed) {channel, template_code, locale, to, params} → sends through OUR notification providers (reuse the notifications module provider layer — call its exported sender, coordinate via its contract; until merged, define a small interface and inject), metered per license/month with quotas by edition, returns status; delivery status pull via GET .../relay/messages/:id.
- Offers & coupons CRUD (codes and automatic campaigns, audience targeting, schedule, limits, partner-exclusive, banner content ta/en), redemption tracking, validation endpoint for checkout.
- Orders: create quote/order (staff or partner) with the shared pricing helper, payment via Razorpay payment link or manual (UTR) or partner credit, status machine draft → pending_payment → paid → fulfilled (license issued/extended automatically), cancel/refund (void commission), GST invoice (gapless number, vendor GSTIN, buyer GSTIN, place of supply, SAC 997331) with a print model.
- Partners CRUD, partner pricing (discount_bp off list price for partner-placed orders), commissions (accrue on paid orders they referred; approve/pay with reference), partner portal scoping.
- Releases CRUD (version, channel, notes ta/en, artifacts with sha256 + signature generated server-side from the uploaded sha256, mandatory flag, min_upgrade_from).
- Announcements CRUD with audience targeting (cloud tenants via the platform module's GET /announcements — expose a shared selector function both modules use).
- Cloud tenant admin (moved here from the old platform module): GET /platform/tenants (search, plan, status, business type, created range, usage counts), GET /platform/tenants/:id, POST suspend/resume {reason}, POST /platform/tenants/:id/plan {plan_code, limit_overrides, period_end}, PUT /platform/plans/:code.
- Metrics dashboard: GET /platform/metrics → cloud (tenants by plan/status/type/state, MRR, signups 90d, invoices/day) + on-prem (active licenses by edition/type, activations, check-ins last 7d, version adoption, AMC renewals due in 30/60/90 days and renewal rate, license revenue by month, partner revenue, top districts).
- Jobs: licensing.renewal-reminders (daily 10:00 IST: AMC/subscription ending in 30/15/7/1 days and lapsed 7/30 days → WhatsApp/SMS to the customer with a renewal link + any active renewal offer; notify the partner), licensing.stale-installations (no check-in for 45 days → flag for support), licensing.backup-retention.
Tests: key generation/format/check char, activation (limits, idempotent re-activation, clone suspicion, revoked/suspended), offline activation round trip, signed check-in verification (skew, replay, bad signature), license refresh after renewal, release eligibility by updates_until and artifact signatures, pricing helper (offers stacking, audience, GST split) incl. property tests in shared, order → payment webhook → fulfilment → invoice number gapless, partner scoping & commissions, connect OTP + snapshot access isolation (one owner never sees another's shop), backup presign quota, relay metering, staff role permissions, runtime role cannot read vendor tables.`,
    frontends: [
      {
        label: '',
        paths:
          'apps/web/src/features/platform/** (vendor console; you may add routes under /platform/* and Platform nav entries in apps/web/src/app/nav.ts — report it), plus a public owner page /connect and a public page /activate (offline activation) in your routes.tsx outside the authenticated layout',
        namespaces: ['platform'],
        spec: `
Vendor console (/platform/*, platform staff only; partner users see a scoped "Partner portal" version of the same screens):
- Dashboard (/platform): KPI tiles (MRR cloud, license revenue this month, active licenses, AMC renewals due 30 days, renewal rate, active installs 7d), charts (revenue by month split cloud/on-prem, version adoption, renewals pipeline), top districts map-ish table, recent orders.
- Customers (/platform/customers, /:id): list with search & filters; customer 360 page: profile, licenses (edition, type, AMC/valid dates with colour status), activations (machine, version, last check-in, Connect/backup flags), orders & invoices, timeline of license_events, actions (issue license, renew, upgrade, add add-on, transfer/deactivate activation, resend key via WhatsApp, download license file).
- Licenses (/platform/licenses, /:id): list (status, edition, AMC due), detail with events; issue-license wizard (customer → product/edition → type & dates → add-ons → review → shows the key ONCE with copy + "send on WhatsApp"); offline activation tool (paste/upload request → download license file).
- Orders (/platform/orders, /new, /:id): quote builder with price book, coupon/offer application and live GST breakup (shared pricing helper), payment link generation & status, manual payment entry, fulfilment status, GST invoice print (bilingual).
- Offers & coupons (/platform/offers): list (active/scheduled/expired), editor (code or automatic campaign, kind/value, applies to products, audience: channel, business types, states, segment, schedule, limits, partner, banner text ta/en with live preview of the in-app banner), redemption stats.
- Partners (/platform/partners, /:id): list, detail (customers, orders, commissions with approve/pay), partner users.
- Price book (/platform/products), Releases (/platform/releases: create with notes ta/en, artifacts, adoption chart), Announcements (/platform/announcements: editor with audience & preview), Cloud tenants (/platform/tenants, /:id: usage, subscription, suspend/resume, change plan), Plans (/platform/plans), Staff (/platform/staff: roles).
Public pages:
- /connect (Kadai Connect, mobile-first, Tamil-first): owner logs in with phone OTP → list of their shops → snapshot view (today's sales, bills, cash/UPI split, dues to collect, low stock & expiring counts, last updated time) with pull-to-refresh.
- /activate: offline activation for customers (license key + upload request file → download license file), Tamil/English.`,
      },
    ],
  },
  // ------------------------------------------------------------------ onprem (shop side)
  {
    key: 'onprem',
    group: 'A',
    port: 8230,
    band: '1200-1249',
    contract: 'onprem',
    title:
      'On-prem server experience (license activation, AMC & renewals, check-in, update center with host updater, local/USB/cloud backups & restore, Kadai Connect push, messaging relay, LAN access, support bundle, hardware setup)',
    apiSection:
      'on-prem system (new section — add it to docs/API.md; supersedes the old /system/license and /system/backups lines)',
    serverPaths:
      'apps/server/src/modules/onprem/** and deploy/onprem/updater/** (host updater scripts) — on-prem is our PRIMARY customer segment: this must be rock solid and simple for a shopkeeper',
    be: `
All routes mode 'onprem' (404 in cloud) unless noted; permission settings.manage unless noted. KADAI_VENDOR_URL (default https://kadai.app) is the vendor control plane (licensing module); every vendor call is optional — the shop must keep working fully offline forever (perpetual licenses never need the internet).
- Installation identity: on first boot generate installation_id (exists in core) and an Ed25519 installation keypair (private key encrypted with core/crypto in system_settings), fingerprint_hash (sha256 of machine id (/etc/machine-id or Windows MachineGuid via a small helper; fall back to hostname+MAC) + Postgres system_identifier). Signing helper for vendor requests (X-Kadai-Installation/Timestamp/Signature as defined by the licensing contract).
- License: GET /system/license (status: none/valid/expired/tampered, edition, type, licensee, limits, valid_until, updates_until (AMC), support_until, days left, grace, activation method), POST /system/license/activate {license_key} → online activation via vendor API → store signed license → invalidate entitlements; offline activation: GET /system/license/activation-request (download signed request file / copyable code), PUT /system/license (upload signed license file; verify with core/license; bound installation must match); POST /system/license/refresh (fetch refreshed license after renewal); POST /system/license/deactivate (for moving to a new PC — calls vendor, then removes local license, audited). Read-only mode messaging when tampered (existing core behaviour).
- Check-in job onprem.check-in (every 6 h when online, plus on demand; exponential backoff offline): sends version, counts-only stats, optional Connect snapshot (when entitled + opted in: build from the reports dashboard service — import the reports module's dashboard function if merged; otherwise compute a minimal snapshot with direct aggregate queries and keep it behind an interface), receives announcements/offers/latest release/renewal info + refreshed license; persist in system_settings ('vendor_state'); GET /system/vendor-state for the UI (announcements, offers with quotes, renewal due + checkout, latest release, connect/backup entitlements, last successful check-in time). POST /system/renewal-checkout {product_codes, coupon_code?} → vendor renewal-checkout → returns payment URL; after payment the next check-in (or /license/refresh) brings the extended license.
- Update center: GET /system/updates (current version, eligible releases from the last check-in or a live vendor call, release notes ta/en, AMC eligibility message for ineligible newer releases), POST /system/updates/install {version} → validates eligibility + artifact signature metadata, creates a pre_upgrade backup (below), writes an update request to KADAI_DATA_DIR/updates/request.json (version, artifact url, sha256, signature, requested_by, requested_at) and returns 202; GET /system/updates/status reads KADAI_DATA_DIR/updates/status.json written by the host updater (states downloading, verifying, stopping, migrating, starting, health_check, done, rolled_back, failed with log tail). Host updater scripts in deploy/onprem/updater/: Windows PowerShell (scheduled task every minute via the installer: picks request.json, downloads, verifies sha256 + Ed25519 signature with the embedded release public key, stops the WinSW service, swaps the app folder keeping the previous one, starts, polls /health/ready for 120 s, rolls back on failure, writes status.json), Linux bash (systemd timer, same steps for the native install) and Docker mode (docker compose pull with the new tag + up -d + health check + rollback to the previous tag). Update deploy/onprem install scripts minimally to install the updater (report cross-module changes to deploy/).
- Backups: scheduled job onprem.backup (daily at settings time, default 23:00 IST) and POST /system/backups (manual) → pg_dump -Fc via spawn (no shell) to KADAI_DATA_DIR/backups with sha256/size rows in backups; retention policy (keep last 14 daily + 12 monthly + manual 10); optional second copy to an external drive/USB path configured in settings (GET/PUT /system/backup-settings {schedule_time, retention, external_path, cloud_enabled}) with a writability test endpoint; encrypted cloud backup add-on (feature cloud_backup): client-side AES-256-GCM with a key derived (scrypt) from a recovery code generated once and shown to the owner (store only a verifier), upload via the vendor presigned URL API, list/download; GET /system/backups (local + external + cloud), GET /system/backups/:id/download (stream). Restore: CLI 'restore' (exists or add) with explicit --yes, plus POST /system/backups/:id/restore-request that writes a restore request for the host updater (same mechanism) — never restore from inside the running process; status via the same status.json channel.
- Messaging relay provider: register a notifications provider 'kadai_relay' used in on-prem mode when no own SMS/WhatsApp provider is configured — sends via the vendor relay API (signed), maps statuses; coordinate with the notifications module's provider interface (if not merged yet, implement against the documented interface in its contract and keep the adapter in modules/onprem/relay.ts; report).
- LAN access: GET /system/network (any member with settings.manage or pos.use) → server LAN addresses (IPv4 of active interfaces), port, URLs (http://<ip>:<port>/pos) for counters and phones, hostname, firewall hint; QR shown by the UI.
- Support bundle: POST /system/support-bundle → zip (or tar.gz using node:zlib + a minimal tar writer — no new deps) with version, config (secrets redacted), migrations status, last 2000 log lines if logs are on disk (KADAI_DATA_DIR/logs), disk usage, worker heartbeat, last check-in result, recent job failures; never DB data. GET /system/disk (data dir free space; warn below 2 GB).
- Hardware setup info: GET /system/hardware-guide is static content in the web; no server work needed except storing printer/scale preferences per register (registers.settings via the identity contract).
Tests: identity keypair persistence, signed request format against the licensing contract helper, activation success/failure paths against a fake vendor HTTP server, offline request/response round trip, refresh after renewal, check-in backoff & persistence, update request validation (ineligible version rejected, signature fields required), backup job + retention + external copy (temp dirs) + cloud upload against a fake presigned endpoint (encryption round trip with the recovery code), restore request file, network info, support bundle redaction (no secrets), cloud mode 404s. Shell scripts: bash -n + a dry-run test harness for the Linux updater (no real service), PSScriptAnalyzer-free careful review for PowerShell (pwsh may be unavailable; if pwsh exists run Pester-style smoke).`,
    frontends: [
      {
        label: '',
        paths:
          'apps/web/src/features/system/** and the /settings/system page (wire it by editing only that route entry in apps/web/src/features/settings/routes.tsx); also a first-run "activate your license" step appended to the existing on-prem setup flow (small, careful edit in apps/web/src/features/auth — report it)',
        namespaces: ['system'],
        spec: `
On-prem is our main market: every screen here must be understandable by a non-technical shop owner in Tamil, with big clear status cards and one obvious next action.
- System home (/settings/system) with tabs/cards: License & AMC, Updates, Backups, Network & devices, Hardware, Support.
- License & AMC: status card (✅ valid / ⚠ AMC ending in N days / ❌ expired) with edition, type (perpetual/yearly), licensee, limits (stores, counters, users), validity, updates & support until; Activate (enter license key KD-XXXX-XXXX-XXXX-XXXX with auto-format) → success; "No internet? Activate offline" flow (download request file or show code + QR, upload license file); Renew / upgrade: shows offers from the vendor (e.g. "Deepavali offer: AMC renewal 30% off") with priced quote incl. GST, coupon field, pay (opens payment URL), then "refresh license"; Move to a new computer (deactivate) with strong confirmation.
- Updates: current version, available update with Tamil/English release notes, "Install update" (explains: a backup is taken first, Kadai restarts in about 2 minutes, counters reconnect automatically) → live progress from /system/updates/status, success/rollback messages; AMC-expired explanation with renew CTA when a newer release is not eligible.
- Backups: last backup time with health colour, "Backup now", schedule time, retention, external drive/USB folder picker (path text + test write), cloud backup add-on (enable, recovery code shown once with "write this down / print" and confirmation, cloud backup list), list of backups with download, restore request flow with double confirmation and clear warning.
- Network & devices: LAN URLs + big QR codes to open Kadai on other counters/phones/tablets, register-this-counter shortcut (identity devices flow), firewall tip.
- Hardware: guides with screenshots-free step lists in Tamil/English for thermal printers (58/80 mm, set as default printer, silent printing via the Kadai desktop shortcut that uses Edge/Chrome --kiosk-printing — show the exact shortcut target), barcode scanners (keyboard wedge test box), weighing scales (Web Serial connect + live weight test using the POS scale helper if present), cash drawer (open via printer driver setting).
- Support: create support bundle & download, support contacts (WhatsApp/phone), version info.
- Announcement & offer banners from the last check-in shown app-wide in on-prem mode (use the billing module's banner strip component if present, else a local one with the same props) and an AMC-expiry reminder banner 30 days before.
- Setup flow addition: after the on-prem setup wizard creates the business, a "Activate license" step (key or offline, or "Continue with free evaluation").`,
      },
    ],
  },
]

// ---------------------------------------------------------------------------
// STAGE: contracts — runs in the integration checkout /home/user/my_shop
// ---------------------------------------------------------------------------
const STAGE = (args && args.stage) || 'build'

const CONTRACT_COMMON = `
You are a senior engineer on the team building "Kadai" (கடை): an enterprise-grade vertical retail ERP for Indian — especially Tamil Nadu — small shops. ONE codebase ships as multi-tenant cloud SaaS and single-tenant on-premise. Production software.
Repository: /home/user/my_shop (integration checkout, branch claude/laughing-hamilton-cleqkb). The foundation (shared domain library, server core with posting services and auth, web shell, deploy/CI) is complete and committed.
READ FIRST: docs/ARCHITECTURE.md, docs/API.md, docs/PRODUCT.md, apps/server/migrations/*.sql, packages/shared/src/** (especially api/common.ts incl. the defineRoutes/RouteDef helper, api/auth.ts as the style reference, enums.ts, pricing.ts, settings.ts, permissions.ts, features.ts), apps/server/src/core/** and apps/server/src/modules/auth/** (how routes use contract schemas), apps/web/src/lib/api.ts.

Foundation notes:
${NOTES}

Hard rules: no git commits unless your task says so; serialize any pnpm install with flock /tmp/kadai-pnpm.lock; strict TypeScript; another contracts agent works concurrently on OTHER modules' contract files — touch only your files.
`

const CONTRACT_TASK = (mods, extra) => `${CONTRACT_COMMON}
YOUR TASK (Phase: Contracts): design and write the API contract files for these modules: ${mods.map((m) => m.key).join(', ')} — i.e. packages/shared/src/api/<module>.ts (replace the ownership stubs). Two module teams (backend + frontend) will then build each module IN PARALLEL purely against your contract, so it must be complete, precise and consistent with the SQL schema, docs/API.md and the module specifications below.

Each contract file must export, with Zod 4 and inferred TS types (export type X = z.output<typeof XSchema>; request input types via z.input):
1. Entity/response schemas mirroring DB columns (snake_case, *_paise ints, *_milli ints, *_bp ints, uuid ids, zDateStr dates, timestamps exactly per the convention in api/common.ts), with list-row variants (lighter) and detail variants (nested lines, related names e.g. product_name, customer_name, user_name) where the UI needs them. Never expose secrets (password/pin hashes, encrypted credentials, device secrets except the one-time create response).
2. Request schemas for EVERY endpoint of the module in docs/API.md and the module spec: Create/Update (PATCH = partial + optional if_updated_at), list query schemas extending PageQuerySchema with typed filters (coerced from query strings) and a sort enum, action bodies, and computed/report payload schemas.
3. A route catalogue built with defineRoutes from api/common.ts: one entry per endpoint {method, path (with :params, relative to /api/v1 unless public/webhook), permission(s), feature?, mode? ('cloud'|'onprem'), params?, query?, body?, response} — this is the single source of truth both sides use (server registers routes with these schemas; web calls through a typed client).
4. Constants the UI needs (e.g. report keys & their filter definitions, label templates, enum label keys) and small pure helpers specific to the module that both sides need (e.g. shift expected-cash formula, returnable qty computation) — keep domain maths in packages/shared where it must match on both sides.
Keep validation messages as error codes/keys, not English sentences. Use .describe() for non-obvious fields (shows in OpenAPI). Prefer explicit enums from enums.ts.
Add focused unit tests in packages/shared for any helper logic and a schema smoke test per file (parse a realistic fixture for each request/response). Run pnpm --filter @kadai/shared typecheck && pnpm --filter @kadai/shared test && pnpm exec eslint packages/shared.
${extra}

Module specifications (what the teams will build — your contract must support all of it):
${mods
  .map(
    (m) => `
==================== MODULE ${m.key} (${m.title}) — docs/API.md section "${m.apiSection}" ====================
BACKEND SPEC:${m.be}
FRONTEND SPEC:${m.frontends.map((f) => (f.label ? '\n[' + f.label + '] ' : '\n') + f.spec).join('')}`,
  )
  .join('\n')}
`

const CONTRACT_REVIEW = (reports) => `${CONTRACT_COMMON}
YOUR TASK (Phase: Contracts — consistency & shared web building blocks). All module contract files in packages/shared/src/api/*.ts have just been written by three agents. Their reports:
${reports}

Do:
1) Cross-contract consistency review and fixes: identical naming for shared concepts across files (customer/supplier/product summaries, document number/date fields, payment tenders, money/qty fields, statuses from enums.ts, list envelopes, sort conventions), route paths exactly as docs/API.md (update docs/API.md where a contract legitimately refined a path), permissions/features exist in shared permissions.ts/features.ts, no duplicate route keys, every endpoint in docs/API.md has a route entry, schemas used by other modules (e.g. sales uses catalog product summaries, POS uses payments intent schemas and accounting shift schemas, parties ledger uses payments) are exported and imported rather than re-declared. Typecheck + test packages/shared.
2a) Server route registration from catalogues: in apps/server/src/core/http.ts (or core/routes.ts) add registerRoute(app, def, handler) / registerRoutes(app, routesMap, handlers) that registers a RouteDef from packages/shared (method, scope prefix handling — module plugins are mounted under /api/v1 while public/webhook scopes mount at /public/v1 and /webhooks, schema params/query/body/response with the zod type provider so handlers get typed req, status code, permission any-of guard, feature guard, mode guard (404 in the other mode), idempotency hook when def.idempotent, auth 'public' opt-out) — with tests. Convert modules/auth to export authRoutes via defineRoutes in packages/shared/src/api/auth.ts and register through the helper if it is straightforward (keep behaviour identical, tests green).
2) Typed API client for the web: in apps/web/src/lib/api.ts add (if missing) a typed call helper built on the route catalogues — e.g. callRoute(route, { params, query, body, idempotencyKey }) returning z.output of the response schema (no runtime parsing by default; optional dev-mode validation) — plus a TanStack Query helper (useRouteQuery / useRouteMutation) in apps/web/src/lib/query.ts. Tests.
3) Shared cross-module web components in apps/web/src/components/pickers/ (exported from an index.ts), built strictly on the contracts with MSW-tested behaviour: ProductPicker (debounced search GET /products?q, exact code lookup GET /products/lookup on Enter/scan, keyboard navigation, shows Tamil/English name, price, stock when available, variant parents expandable), CustomerPicker (search by name/phone, lookup by phone, inline "create" slot callback, shows due), SupplierPicker, DoctorPicker, AccountPicker (filter by type/subtype), CategoryPicker (tree), BrandPicker, StorePicker & RegisterPicker (from the me payload), UserPicker, BatchPicker (batches with stock & expiry for a product/store, FEFO sorted, expired disabled). Use the UI kit (Combobox etc.). Add i18n keys to apps/web/src/locales/{ta,en}/common.json (pickers.*).
4) Cross-module server helpers check: verify apps/server/src/core/notify.ts (enqueueNotification) and core/loyalty.ts exist and are tested (written by the contract agents) and that core/payments.ts recordPayment consumes payment intents correctly (lock, status paid, unused, amount match, sets payment_intents.payment_id) with tests; fix gaps.
5) Run the whole repo checks: pnpm lint, pnpm typecheck, pnpm test, pnpm build — all green.
6) Commit everything on the current branch in /home/user/my_shop with message "Add module API contracts, shared pickers and cross-module helpers" ending with exactly these two lines:
Co-Authored-By: Claude Opus 5.5 <noreply@anthropic.com>
Claude-Session: https://claude.ai/code/session_01R9SwozABHzZsWcbEK6M9h1
Do not push.
In your report's notes list every contract file with its exported route keys (one line per module) and the picker components' props.
`

const CONTRACT_REPORT = {
  type: 'object',
  properties: {
    summary: { type: 'string' },
    files: { type: 'array', items: { type: 'string' } },
    verification: { type: 'string' },
    decisions: {
      type: 'string',
      description:
        'contract design decisions other teams must know (conventions, shared sub-schemas, deviations from docs/API.md)',
    },
    notes: { type: 'string', description: 'per module: exported schema names and route keys' },
  },
  required: ['summary', 'files', 'verification', 'decisions', 'notes'],
}

if (STAGE === 'contracts') {
  const by = (keys) => keys.map((k) => ALL.find((m) => m.key === k))
  const groups = [
    {
      label: 'contracts:catalog-parties-inventory-identity',
      mods: by(['catalog', 'parties', 'inventory', 'identity']),
      extra:
        'ALSO implement apps/server/src/core/loyalty.ts (earnPoints, redeemPoints, reversePoints, adjustPoints — writes loyalty_ledger and customers.loyalty_points atomically with a row lock, never negative, points maths from settings.loyalty) with integration tests in apps/server (follow existing core test patterns).',
    },
    {
      label: 'contracts:sales-payments-purchases',
      mods: by(['sales', 'payments', 'purchases']),
      extra:
        'ALSO make sure apps/server/src/core/payments.ts recordPayment handles payment_intent_id correctly (lock the intent, require status paid and payment_id null, same tenant/store, amount equal to the tender amount (or ≤ for partial application rules you define and document), then set payment_intents.payment_id) — add it with tests if missing. The print model schema for sales documents (invoice & credit note) must be complete enough to render a GST-compliant bilingual A4 invoice and thermal receipt without further calls.',
    },
    {
      label: 'contracts:platform-licensing-onprem',
      mods: by(['platform', 'licensing', 'onprem']),
      extra:
        'On-prem is the PRIMARY customer segment and the vendor control plane (licensing) is how WE sell and manage it — design these contracts with special care. Read apps/server/migrations/0010_vendor_licensing.sql and apps/server/src/core/license.ts. The licensing contract must also export the shared pure helpers both sides need: license key format/validation (KD-XXXX-XXXX-XXXX-XXXX Crockford base32 with check char), the signed-request canonical string builder for installation signatures (method, path, timestamp, sha256(body)), the vendor pricing helper priceOrder() (offers/coupons/partner discount/GST split) with exhaustive unit + property tests, release eligibility (released_at ≤ updates_until; semver compare), announcement/offer audience matching, and AMC status computation (active/ending_soon/expired with days). Extend the LicensePayloadSchema in apps/server/src/core/license.ts backward-compatibly (optional license_type, edition, updates_until, support_until, grace_days, addons, customer_id, partner_id, check_in_days) with tests, and add the 0010 tables to schema.generated.ts by running pnpm db:migrate && pnpm db:types (0010 is already in the migrations folder).',
    },
    {
      label: 'contracts:accounting-reports-notifications',
      mods: by(['accounting', 'reports', 'notifications']),
      extra:
        'The notifications contract must define the pluggable provider interface (channel, send(message) → {provider_message_id, status}, classify errors retryable/permanent) and a provider registry so the onprem module can register a kadai_relay provider and the licensing module can call the sender for relayed messages. ALSO implement apps/server/src/core/notify.ts: enqueueNotification(tx, ctx, {channel, template_code, to, recipient_name?, locale?, params, ref_type?, ref_id?, scheduled_at?}) inserting into the notifications outbox inside the business transaction and enqueuing the notifications.send job after commit (or relying on the sweep), with tests. Reports contract: define a REPORTS catalogue (key, endpoint route key, group, title i18n key, filters definition, columns definition with formats) that the generic web report viewer will render from.',
    },
  ]
  phase('Contracts')
  const reps = await parallel(
    groups.map(
      (g) => () =>
        agent(CONTRACT_TASK(g.mods, g.extra), {
          label: g.label,
          phase: 'Contracts',
          schema: CONTRACT_REPORT,
        }),
    ),
  )
  const reportText = reps
    .map((r, i) =>
      r
        ? `### ${groups[i].label}\nSUMMARY: ${r.summary}\nVERIFICATION: ${r.verification}\nDECISIONS: ${r.decisions}\nNOTES: ${r.notes}`
        : `### ${groups[i].label}\n(AGENT FAILED — write the missing contract files for: ${groups[i].mods.map((m) => m.key).join(', ')})`,
    )
    .join('\n\n')
  const review = await agent(CONTRACT_REVIEW(reportText), {
    label: 'contracts:consistency+pickers',
    phase: 'Contracts',
    schema: CONTRACT_REPORT,
  })
  return { contracts: reps, review }
}
// ---------------------------------------------------------------------------
const SKIP = new Set((args && args.skip) || [])
const skipStub = (label, m) => ({
  summary: `${label} was completed in an earlier run; its work is committed on branch mod/${m.key} (see git log --oneline claude/laughing-hamilton-cleqkb..HEAD and the diff in /home/user/wt/${m.key}).`,
  files: [],
  verification: 'Completed earlier — re-verify as part of the review.',
  contract_changes: 'See the CONTRACT CHANGELOG block at the top of the module contract file.',
  cross_module_changes:
    'Unknown from this run — inspect the branch diff against the integration branch.',
  known_gaps: 'Unknown from this run — review carefully.',
})
const runOrSkip = (label, m, fn) => (SKIP.has(label) ? Promise.resolve(skipStub(label, m)) : fn())
const selected = ALL.filter((m) =>
  args && args.modules ? args.modules.includes(m.key) : m.group === GROUP,
)
log(`Group ${GROUP}: ${selected.map((m) => m.key).join(', ')}`)

const results = await pipeline(
  selected,
  // Stage 1: backend ∥ frontend(s) in the same worktree
  (m) =>
    parallel([
      () =>
        runOrSkip(`${m.key}:backend`, m, () =>
          agent(BACKEND(m), { label: `${m.key}:backend`, phase: 'Build', schema: REPORT }),
        ),
      ...m.frontends.map((fe) => {
        const lbl = `${m.key}:frontend${fe.label ? '-' + fe.label.toLowerCase().replace(/\s+/g, '-') : ''}`
        return () =>
          runOrSkip(lbl, m, () =>
            agent(FRONTEND(m, fe), { label: lbl, phase: 'Build', schema: REPORT }),
          )
      }),
    ]),
  // Stage 2: review, fix, commit on mod/<key>
  (built, m) => {
    const reports = built
      .map((r, i) => {
        const who = i === 0 ? 'BACKEND' : 'FRONTEND ' + (m.frontends[i - 1].label || '')
        return r
          ? `### ${who}\nSUMMARY: ${r.summary}\nVERIFICATION: ${r.verification}\nCONTRACT CHANGES: ${r.contract_changes}\nCROSS-MODULE: ${r.cross_module_changes}\nGAPS: ${r.known_gaps}`
          : `### ${who}\n(AGENT FAILED — inspect the worktree and complete this side yourself)`
      })
      .join('\n\n')
    return runOrSkip(`${m.key}:review`, m, () =>
      agent(REVIEW(m, reports), { label: `${m.key}:review`, phase: 'Review', schema: REPORT }),
    ).then((review) => ({ key: m.key, build: built, review }))
  },
)

return results.filter(Boolean).map((r) => ({
  key: r.key,
  review_summary: r.review && r.review.summary,
  review_verification: r.review && r.review.verification,
  cross_module: [
    r.review && r.review.cross_module_changes,
    ...r.build.filter(Boolean).map((b) => b.cross_module_changes),
  ]
    .filter(Boolean)
    .join(' | '),
  gaps: [r.review && r.review.known_gaps, ...r.build.filter(Boolean).map((b) => b.known_gaps)]
    .filter(Boolean)
    .join(' | '),
}))
