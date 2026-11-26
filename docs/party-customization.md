# Party customization

## Behavior

The existing Next.js 14 / React / Prisma architecture, dark theme and installed Lucide library are retained. No dependency was added. Both party builder layouts use the same modal editor. Click a party icon or its role / Düzenle button to customize it; Yeni parti opens the same editor.

The editor supports name, role, capacity, description, a searchable category-filtered icon picker, ten preset colors, custom six-digit HEX colors, eight editable party presets and live preview. Native dialog provides focus containment, Escape dismissal and focus restoration. Icons support Tab, Enter/Space, arrow keys, Home and End, with native name tooltips and accessible selected states.

Only explicitly imported Lucide components appear in the controlled registry. The database stores icon identifiers, never SVG/HTML. Unknown identifiers (including inherited object keys) fall back to Swords or Shield. Colors fall back safely. PartyIcon centralizes rendering in management, assignment columns, read-only war roster and generated Discord cards. Existing tactical maps do not render party rosters.

Existing MAIN/FLANK/DEFENSE values remain supported. New roles map to existing analysis buckets: Defense to DEFENSE, Scout and legacy Flank to FLANK, others to MAIN. isDefense stays synchronized. The existing edit restriction on multiple defense parties remains. Existing automatic party creation remains compatible.

## Database deployment

Apply scripts/party-customization.sql to the target PostgreSQL database **before deploying the application**. The SQL was prepared but was not executed against the configured database.

```sh
npx prisma db execute --file scripts/party-customization.sql
npx prisma generate
```

Use the target environment's database connection. This repository currently has no Prisma migration history; the additive SQL follows its existing scripts-based schema setup. It adds icon, color, description and capacity; role already exists. It deletes no records or assignments. Old parties retain capacity 20; defense parties receive Shield / #4BB98B defaults. Presets use capacity 5. Capacity stays within the existing 1–20 limit and cannot be reduced below current membership. API member writes and drag/drop check the configured capacity. Deploying code before this SQL will cause missing-column database errors.

## Changed files

- prisma/schema.prisma — additive party fields; existing role retained.
- scripts/party-customization.sql — transactional additive database update.
- src/lib/party-customization.ts — identifiers, categories, roles, presets, validation and fallback colors.
- src/components/party-icon.tsx — central explicit SVG registry and safe fallback renderer.
- src/components/icon-picker.tsx — searchable, keyboard accessible icon selection.
- src/components/party-color-picker.tsx — preset and custom HEX colors.
- src/components/party-editor.tsx — shared create/edit dialog, presets and live preview.
- src/components/party-builder.tsx — both builder layouts, per-party capacity, save errors and server-state reload on assignment errors.
- src/components/party-column.tsx — customized headers, colors and descriptions.
- src/app/savaslar/[id]/page.tsx — read-only party roster and party metadata types.
- src/app/savaslar/[id]/parti/page.tsx — party metadata types for the full builder.
- src/app/api/wars/[id]/parties/route.ts — creation validation and persistence.
- src/app/api/wars/[id]/parties/[partyId]/route.ts — editing validation, membership-aware capacity and war-scoped updates/deletes.
- src/app/api/wars/[id]/parties/[partyId]/members/route.ts — war scope, capacity and member-list validation; existing character selections retained.
- src/app/api/party-card/[warId]/route.tsx — customized Discord party headers.
- src/app/api/analiz/route.ts — normalization into existing analysis buckets.
- scripts/test-party-customization.cjs — isolated validator, SVG and mocked API contract regression checks.
- src/types/react-dom-server-browser.d.ts — typed alias for React 18’s exported browser-compatible server serializer.
- scripts/test-party-card.cjs — offline PNG rendering of the actual party-card route, asserting all eight embedded SVGs and their colors.
- package.json — test:party-customization and test:party-card commands.
- docs/party-customization.md — implementation and deployment report.

## Verification

- npm run build: passed (project configuration skips lint during build).
- npx tsc --noEmit: passed.
- npx prisma validate / prisma generate: passed.
- npm run test:party-customization: 39 checks passed.
- npm run test:combat-sessions: passed.
- npm run test:party-card: passed; generated PNG visually checked for all eight icons and colors.
- Changed-file lint: no errors; one pre-existing useEffect dependency warning in the war page.
- Full npm run lint: fails on existing errors in unrelated files (fetch-patch-notes, companion asset, forum comments, geo APIs, member profile, basvuru page and combat-map-preview).
- git diff --check: passed.

Tests use mocked persistence; no real database writes or authenticated end-to-end browser checks were performed. The offline party-card test renders the actual route with eight sample parties and validates all SVG image payloads and colors. It applies a test-only workaround to Next.js OG's Windows font URL loader; production dependency files are unchanged. Lucide SVGs are serialized as data-URI images for Satori because direct forwardRef rendering produced empty icon containers. Shared PartyIcon containers, selected colors and fallback lookup are retained. Party headers use two lines to keep names, roles and capacity readable.
