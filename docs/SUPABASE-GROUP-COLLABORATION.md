# Supabase group collaboration backend

This migration is the database foundation for authenticated, cross-device group play. It is not active on the public website until a Supabase project is connected, the migration is applied, frontend configuration is supplied and the client integration is enabled.

## Included data model

- `lmi_groups`: group name, owner, private invitation code, ticket price and estimated prize amount.
- `lmi_group_members`: authenticated member identity, display name and agreed share percentage.
- `lmi_group_lines`: unique 7-number combinations for each group.
- `lmi_group_events`: read-only activity history for group members.
- Row Level Security: only authenticated group members can read their group records; only owners can update group settings, member shares and ticket lines.
- RPC functions: create a group with a database-generated invitation secret, join by invitation code, update a member's share and finalize shares after checking that they total 100%.

## Setup

1. Create a Supabase project for Lotto Max Intelligence.
2. Apply `supabase/migrations/202612020001_group_collaboration.sql` in the Supabase SQL editor or with the Supabase CLI.
3. Enable an authentication provider (email magic link is a good starting point) and configure allowed redirect URLs for the deployed website.
4. Keep the project URL and anon/publishable key in public frontend configuration only. Never place the service-role key in browser code or commit it to GitHub.
5. Wire the authenticated client to the Group Play UI and test owner, invited member, non-member and signed-out access separately.
6. Confirm database backups, email delivery, rate limits and production RLS behavior before enabling live groups.

## Invitation model

The group invite code is generated in the database and is not readable by anonymous visitors. An authenticated owner creates a group through `lmi_create_group(name, line_price_cad, prize_estimate_cad)`; the function returns the group ID and a database-generated invitation code. An authenticated user joins through `lmi_join_group(invite_code, display_name)`; the function returns only the group ID, group name and new/existing membership ID. Direct table inserts are not granted to browser clients. Share links should use the invite code as a bearer secret and should not expose the full group roster or ticket portfolio in a URL.

## Important boundaries

This backend is for group planning and record-keeping. It does not collect contributions, process payments, validate government identity, buy lottery tickets, establish legal ownership, or submit prize claims. Groups should still agree in writing on ticket custody, contribution deadlines and prize sharing.

Before public launch, have the SQL reviewed and test RLS with separate authenticated accounts. Do not enable anonymous database access.
