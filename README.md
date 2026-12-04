# HotelOS

Premium hotel operations software for independent hotels and hospitality teams.

## Product areas
- Property overview and live operating dashboard
- Room inventory, room types, room readiness and maintenance holds
- Reservations, guest profiles, arrivals, departures and front-desk workflows
- Housekeeping tasks, staff assignments and shift visibility
- Guest folios, invoices, UPI payments, payment review and receipts
- Inventory, analytics, audit history and property settings
- Role-scoped access for owners, managers, front desk, finance, housekeeping and maintenance

## Stack
- Next.js App Router, React 19 and TypeScript
- Framer Motion and Lucide for interaction and visual language
- Supabase Auth, Postgres, Row Level Security and Realtime-ready tables
- Vercel hosting for the web application
- Optional external Laravel UPI Gateway service for signed payment webhooks

## Local setup
1. Use Node.js 22 or later.
2. Run \`npm install\`.
3. Copy \`.env.example\` to \`.env.local\`.
4. Configure the Hotelos Supabase URL and publishable key.
5. Run \`npm run dev\`.

## Supabase
Apply \`supabase/migrations/20261204000000_hotelos_core.sql\` to the Hotelos Supabase project. The migration creates property-scoped tables and RLS policies. Never disable RLS in production.

The \`create_hotel_property(name, slug, city)\` RPC creates a property and assigns its creator the owner role. A signed-in owner can then invite or add hotel staff through the membership workflow.

## Payments and UPI
The configured UPI VPA is \`8859985492@axl\`. HotelOS generates a payment-specific UPI intent and QR from this VPA and the invoice amount. The uploaded PhonePe artwork is a visual reference only: its QR payload could not be verified, so it is not treated as the live destination QR.

Manual UPI transfers remain \`pending\` or \`under_review\` until a finance/owner review approves the UTR. The app must never mark a payment as paid merely because the guest opened a QR, returned to the app, or typed a reference.

### Optional Laravel UPI Gateway integration
The public [UPI-Gateway-saas](https://github.com/mynkdev-21/UPI-Gateway-saas) project is a separate Laravel/PHP + MySQL application. It is not a Vercel-native runtime. Host it on compatible PHP/MySQL infrastructure, configure its official provider credentials there, and set these HotelOS server-only variables:
- \`UPI_GATEWAY_BASE_URL\`
- \`UPI_GATEWAY_API_KEY\`
- \`UPI_GATEWAY_API_SECRET\`
- \`UPI_GATEWAY_WEBHOOK_SECRET\`

HotelOS calls its documented \`POST /api/v1/orders\` endpoint server-side and verifies timestamped HMAC-SHA256 webhook signatures at \`/api/payments/webhook\`. Do not put gateway API keys or webhook secrets in \`NEXT_PUBLIC_*\` variables. Do not enable live processing until the gateway host, provider merchant account and webhook URL have been configured and tested.

## Security notes
- The browser receives only the Supabase publishable key.
- The Supabase service-role key is server-only and is required only for the signed gateway webhook handler.
- All hotel records are scoped by property membership and RLS.
- Finance and payment review are role restricted.
- Payment webhook events are deduplicated by the provider event ID.
- Use HTTPS, enable backups, test restore procedures and review Supabase security advisors before launch.

## Release checklist
- [ ] Apply and verify the HotelOS database migration.
- [ ] Configure Supabase Auth redirect URLs for the final HotelOS domain.
- [ ] Configure Google OAuth credentials in Supabase Auth if Google sign-in is enabled.
- [ ] Add the server-only service-role key to Vercel for webhook processing.
- [ ] If using the external gateway, host the Laravel project separately and configure live provider credentials and webhook secrets.
- [ ] Test booking, check-in, checkout, folio, payment pending, UTR review and signed webhook paths.
- [ ] Test RLS with two different properties and verify cross-property reads/writes fail.
- [ ] Run typecheck, lint, production build and end-to-end smoke tests.
- [ ] Configure the Vercel Git connection and perform the single final production deployment.
