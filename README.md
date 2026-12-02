# Plush (Raj Nirmal) — Operations App

> Goal: making the Plush online brand a 1000 cr company.

Independent app for Raj Nirmal's online brand Plush. Same base as the Techno Knit Craft Operations app: one link, each person signs in with their own user ID and password, the owner approves what they can see and enter, and every save records who made it.

## Modules
- **Home** — yesterday's and this month's net sales, return %, estimated profit, in-house and FBA stock, SKUs running out, sales lost to stock-outs, open and delayed lots, my tasks, upload reminder.
- **Sales & returns** — upload any portal's orders, returns or settlement report (CSV / Excel). Columns are auto-detected and can be changed. Re-uploading the same report adds nothing twice; cancelled orders are skipped. Unknown portal SKUs are linked once. Views by portal, article, article·colour, return reasons, uploads.
- **Stock** — In-house, Flipkart FBA, Amazon FBA, Returns to check, Reject. Every figure is a sum of movements (packed lots, sales, returns, transfers, wholesale, return grading, owner count adjust). Cover days per SKU.
- **Production** — lots with size-wise cut quantities; stages Cutting 2 d → Printing @ TKC 4 d → Stitching 4 d → Kaaj/label 1 d → Press 1 d → Packing 1 d (editable). Receive / send on with rejects and reasons, shortage flags, delay colours, owner approval for lots made by others, packed lot → stock, Vastra import.
- **What to make** — cutting plan from net 30-day sales speed, stock and WIP to reach target cover (high-return articles held back), fabric kg, one-tap lot / fabric request; FBA refill from in-house; lost sales linked to the lot that is coming.
- **P&L** — monthly gross, returns, net, portal fees (settlement uploads or fee %), product cost, ads, contribution, overheads, profit; by portal and by article; expense entry.
- **Masters** — articles (sizes, colours, fabric, g/pc, MRP, wholesale, cost, target cover) with sheet import; portal listings.
- **TKC link** — fabric requests to Techno Knit Craft with status; cut pieces at TKC for printing.
- **Tasks** — tasks, departments, Monday commit and doer scoring (same rules as TKC).

## Files
- `index.html` — shared core (language, database layer, team access, forms, tasks & scoring)
- `plush.js` — all Plush screens
- `platform.js` — login screen, Supabase connection, 👤 account menu
- `config.js` — Supabase URL and publishable key (public by design; access enforced by row-level security)
- `supabase/schema.sql`, `supabase/scoring.sql` — database setup (safe to re-run)

## Access
First person to sign up becomes the owner. Others sign up from the same link and wait in More → Team access until the owner picks their role.
Roles: Owner, Planner, Production supervisor, Store, Online & dispatch, Accounts, HR.

## Deploy
Vercel project linked to this repository; every push to `main` goes live in about a minute.
