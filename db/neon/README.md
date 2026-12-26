# Neon migration (issue #137)

Supabase Free pauses after ~7 quiet days; Neon Free does not pause for
inactivity (compute scales to zero and wakes on the next query), so there
is nothing to keep alive.

## One-time setup (Loretta)

1. Create a free project at https://neon.tech (no credit card).
2. Copy the connection string. In Netlify: Site settings -> Environment
   variables -> add `DATABASE_URL` with that value. **Never commit it**
   and never prefix it with `VITE_` (that would ship it to browsers).
3. Run `001_liked_games.sql` in the Neon SQL editor.
4. (Optional, existing data) Copy rows from Supabase — see below.
5. Deploy on Netlify and check the library loads; then the Supabase
   project can be paused/deleted.

## Copy existing rows from Supabase

No credentials are stored in this repo; fill in your own connection
strings locally. Supabase connection string: Dashboard -> Settings ->
Database -> Connection string (URI). Neon: Dashboard -> Connection Details.

```bash
# Export just the table data from Supabase
pg_dump "$SUPABASE_DATABASE_URL" --data-only --table=liked_games \
  --no-owner --no-privileges -f liked_games_data.sql

# Import into Neon (schema from 001_liked_games.sql must exist first)
psql "$DATABASE_URL" -f liked_games_data.sql
```

If `pg_dump` is unavailable, export `liked_games` as CSV from the Supabase
table editor and import it in the Neon SQL editor / `psql \copy`.

## How the app talks to Neon

Browser -> `/.netlify/functions/games` -> Neon. The function
(`netlify/functions/games.js`) is the only thing holding `DATABASE_URL`;
it validates input and only allows list / save-or-increment /
popularity +/-1, so the open anonymous-write policies from #134 go away.
