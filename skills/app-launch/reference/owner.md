# The owner's account

**Why.** The dashboard is how the owner sees everything people do. It is its own login, on the web at `/admin`, apart from the app's.

## What the agent does

- Sets `OWNER_EMAIL` in Vercel: the team's emails, comma-separated (not a secret: an email counts only once Supabase confirms it).
- In demo mode, shows the dashboard: open `/admin` in the browser and sign in with any email; it is the team's.

## What is the person's

- On the live site: open `/admin` and sign in there with an email in `OWNER_EMAIL`; the same login in the app is a member's account.
- Other coaches? Give them `COACH_CODE`: they sign in at `/admin` and enter it, and the owner assigns members to them from each member's page (each coach sees only their own).
- The dashboard's People shows when each person was last in the app and on what (the web, iPhone or Android, and the app's version); Settings shows which integrations are on.
- Sign up as a member on a phone and walk the whole path once before real people use it.

## How to check it

- The person can open `https://<domain>/admin`; Settings lists the integrations `/api/health` reports.
