# HotelOS — QloApps-Inspired Rebuild Plan

## Decision

HotelOS remains a Next.js App Router + TypeScript application on Vercel, with Supabase Auth, PostgreSQL, Row Level Security, Storage and Realtime. QloApps is the product/workflow reference, not a PHP runtime dependency.

Reference repository: https://github.com/Qloapps/QloApps (upstream default branch: develop).

## Compatibility finding

QloApps upstream documents PHP 8.2–8.5, MySQL 5.7–8.4 and Apache/Nginx/IIS. Its core is OSL-3.0; individual modules may have separate licenses (including AFL-3.0). This runtime is not directly deployable as a Next.js application on Vercel, and its MySQL schema cannot be pointed at Supabase Postgres without a deliberate port.

Therefore this branch adapts product concepts and workflows. It does not copy the upstream source wholesale. Before reusing any upstream code, assets or module, review the exact file's license and attribution obligations.

## Target architecture

- Web/UI: Next.js App Router, React, TypeScript, responsive premium hospitality UI.
- Runtime: Vercel serverless/edge-compatible routes; no PHP/MySQL server requirement.
- Identity: Supabase Auth; role and property authorization sourced from trusted database records, never editable user metadata.
- Data: Supabase PostgreSQL with property-scoped records, RLS on every exposed table, transactional RPCs for booking/inventory/payment-critical writes.
- Live operations: Supabase Realtime for reservation, room status, housekeeping and waiter dispatch updates.
- Files: Supabase Storage with private buckets and scoped policies.
- Integrations: server-only secrets; signed webhooks; idempotency and audit events.
- Tenancy: every operational record belongs to a property; enforce membership and role permissions in database policies and server actions.

## Product capabilities to adapt

1. Property setup, hotel profile, room types, room inventory and floor/room map.
2. Booking engine: availability search, rate plans, reservations, guest profiles, booking modifications and cancellation rules.
3. Front desk: arrivals, check-in, room assignment, stay extensions, checkout and folio.
4. Housekeeping: room status, cleaning queues, assignments, inspections and maintenance blocks.
5. Revenue: rate calendar, occupancy, taxes, invoices, refunds and payment reconciliation.
6. Guest experience: direct booking pages, guest portal, QR/NFC access, room service and service requests.
7. Distribution: channel/calendar sync as an integration layer, not a claim of built-in OTA connectivity until provider integrations are implemented.
8. Operations: staff roles, shifts, task ownership, audit trail, notifications and live activity.
9. Owner controls: property settings, policies, billing/trial, staff access and exports.

## Existing HotelOS capabilities to preserve or revalidate

The current main branch already contains substantial Next.js/Supabase work: property-scoped operations, trial and role enforcement, guest menu/order workflows, payment and UPI review flows, reservation RPCs, night audit, private iCal feed, owner backup/restore, and waiter floor-dispatch tracking. These must be audited and mapped to the target product before any removal. Do not drop live tables, auth users, payment records, storage objects, or deployed domains as part of a frontend rewrite.

## Baseline infrastructure audit (2026-12-09)

- The selected Supabase project is ACTIVE_HEALTHY in ap-southeast-1.
- The database already has a broad hotel operations schema (properties, members, room types, rooms, guests, reservations, folios, payments, housekeeping, inventory, rate plans, notifications, menu/order workflows and waiter floor presence).
- All inspected public tables have RLS enabled. Two tables currently have no policies: `hotel_notification_deliveries` and `hotel_platform_admins`. Their intended access paths must be confirmed before adding policies; do not open them broadly.
- Security advisors report five SECURITY DEFINER functions callable by anon: `create_guest_menu_order`, `create_table_menu_order`, `get_guest_wifi_details`, `get_order_tracking`, and `get_public_hotel_menu`. Some may intentionally serve public guest flows, but each must be reviewed for input validation, data minimization and explicit EXECUTE grants.
- Security advisors also report 13 SECURITY DEFINER functions callable by authenticated users, plus leaked-password protection disabled. Review each function's authorization checks and enable breached-password protection in Auth settings.
- Performance advisors report 20 foreign keys without covering indexes, three RLS init-plan warnings, and multiple permissive policies. Unused-index findings should not be acted on until workload is representative.
- No production schema, auth, data, or secret changes were made during this audit.

## Safe migration sequence

- Keep `main` unchanged as the current production/source baseline.
- Keep `backup/pre-qloapps-rebuild-2026-12-09` as the immutable starting-point branch.
- Implement on `qloapps-adaptation`; make small reviewable commits.
- Inventory current routes, tables, RPCs, RLS policies, storage buckets, edge functions, environment-variable names and deployment connections.
- Map each existing feature to a QloApps-inspired capability: keep, redesign, replace or retire.
- Add only additive, reversible Supabase migrations first. No destructive schema/data changes without a reviewed backup and explicit migration plan.
- Build and test locally/CI; verify auth, role boundaries, booking concurrency, payments, property isolation and mobile UI.
- Deploy preview first. Promote to production only after smoke tests pass.

## Free-tier operating assumptions

Vercel Hobby and Supabase Free can support development and a small proof of concept within their current quotas, but neither guarantees unlimited production use, uptime, backups or capacity. Recheck current provider limits before launch and avoid promising zero cost at scale.

## Current infrastructure discovered

- GitHub application repository: `techstudio-88/Hotelos`, default branch `main`.
- Vercel project linked to this GitHub repository under the `Hotel os` account: `hotelos` (Next.js; Node 22.x; Hobby plan).
- Supabase project: `Hotelos` (`xurmihnlrfrbmmqhlzqh`, ACTIVE_HEALTHY, ap-southeast-1).
- Do not expose or commit environment-variable values, API keys or service-role secrets.

## Completion criteria

- One coherent dashboard/navigation model with role-aware modules.
- Booking, inventory, check-in/out, housekeeping, folio and payment flows are backed by real Supabase data.
- RLS and cross-property isolation tests pass.
- Existing payment and guest workflows are either preserved or deliberately migrated.
- No placeholder controls presented as working features.
- Production build, typecheck, lint and end-to-end smoke tests pass.
- Production release is made once from the verified commit, with rollback path retained.
