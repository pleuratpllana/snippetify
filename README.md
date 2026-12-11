# Snippetify

Snippetify is a personal code snippet manager. Save and organize snippets, browse folders, and ask AI for help from the same responsive workspace.

## Stack

- Next.js 16 App Router and React 19
- Tailwind CSS 4
- Supabase Auth and database
- Supabase Edge Functions for AI and account deletion

## Features

- Create, edit, organize, search, filter, sort, and delete code snippets.
- Group snippets into folders, mark favorites, and reorder cards with drag and drop.
- View syntax-highlighted code, copy snippets, and export them in supported formats.
- Use a responsive interface with light and dark themes, desktop navigation, and mobile navigation.
- Sign in with Supabase Auth, including email flows and configured OAuth providers.
- Ask AI coding questions in saved chat sessions. Server-side prompt limits protect the Gemini integration.
- Manage profile and password settings, and request account deletion.

## Architecture

The repository keeps the web application and Supabase backend together:

```text
frontend/
  src/app/           App Router routes, layouts, loading and error boundaries
  src/views/         Page-level UI and interaction flows
  src/components/    Reusable interface and form components
  src/context/       Auth, snippets, folders, filters, and theme state
  src/hooks/         Shared client-side behavior
  src/lib/           Supabase client setup
supabase/
  migrations/        Ordered database changes
  functions/         Edge Functions (askAI, deleteAccount)
  config.toml        Local Supabase and function configuration
```

Next.js App Router route files compose the existing page views and define shared layouts, metadata, loading UI, and error boundaries. The UI uses React client components for interactive flows; shared contexts hold the signed-in user, snippet and folder data, filtering, and theme state. Tailwind CSS 4 provides styling, with component libraries for accessible controls, icons, animation, and drag-and-drop interactions.

The browser client connects to Supabase using only the project URL and a public anon/publishable key. Supabase Auth manages sessions and OAuth callbacks. Postgres stores user-owned snippets, folders, and AI chat history; Row Level Security policies scope access to the owner. The `askAI` Edge Function verifies the bearer token, consumes the server-side prompt quota, and calls Gemini using a server secret. `deleteAccount` verifies the caller before using the Supabase admin API to remove that account. Service-role and Gemini keys stay in Supabase Edge Function secrets and are never exposed to browser code.

Database changes are maintained as timestamped migrations in `supabase/migrations`. Apply those migrations to the intended Supabase project before deploying functions that depend on them. The schema snapshot in `supabase/schema.sql` is for reference; it is not an additional migration.

## Run locally

Use Node.js 20.9 or later. Copy `frontend/.env.example` to `frontend/.env.local`, then set the Supabase project URL and public anon/publishable key. Keep service role keys and the Gemini API key in Supabase secrets; never add them to `NEXT_PUBLIC_` variables.

```bash
cd frontend
npm install
npm run dev
```

The app runs at `http://localhost:3000`. Use `npm run build` to create the production build, `npm run start` to serve it, and `npm run lint` to run ESLint.

## Routes

- Public: `/`, `/login`, `/register`, `/forgotpassword`, `/resetpassword`, `/auth/callback`
- Authenticated: `/dashboard`, `/snippet/[id]`, `/folders`, `/folders/[id]`, `/folders/[id]/snippets`, `/ask-ai`, `/profile`

The Supabase Edge Functions and SQL migrations remain under `supabase/`.

## Supabase setup

### Before changing the hosted database

These migrations are ordered. They create the baseline schema when missing, add the AI quota table and snippet language column, and add insert guards for the existing Free plan caps. They do not delete application rows. The baseline migration replaces only policies with its own names; restrictive owner policies also prevent other permissive `authenticated` policies from widening access. The insert guards may reject new snippets or folders for accounts already above the Free plan caps.

Do not assume the hosted schema or migration history is empty. First take a current database backup, confirm the project reference, and inspect the existing tables, columns, RLS policies, and migration history. In particular, the baseline uses `CREATE TABLE IF NOT EXISTS`, which preserves rows but does not repair an existing table whose columns or types differ from this app's schema. Stop and reconcile any such differences before applying migrations.

In Dashboard → SQL Editor, these read-only checks show the current public-table columns and policies. Run the final two count queries only when the `snippets` and `folders` tables already exist; they identify accounts whose existing rows exceed the caps and whose future inserts will be rejected:

```sql
select table_name, column_name, data_type, is_nullable
from information_schema.columns
where table_schema = 'public'
  and table_name in ('snippets', 'folders', 'ask_ai_chat_sessions', 'ask_ai_chat_messages', 'ask_ai_prompt_limits')
order by table_name, ordinal_position;

select tablename, policyname, permissive, roles, cmd
from pg_policies
where schemaname = 'public'
  and tablename in ('snippets', 'folders', 'ask_ai_chat_sessions', 'ask_ai_chat_messages')
order by tablename, policyname;

select tablename, indexname, indexdef
from pg_indexes
where schemaname = 'public'
  and tablename in ('snippets', 'folders', 'ask_ai_chat_sessions', 'ask_ai_chat_messages', 'ask_ai_prompt_limits')
order by tablename, indexname;

select user_id, count(*) as item_count
from public.snippets
group by user_id
having count(*) > 50;

select user_id, count(*) as item_count
from public.folders
group by user_id
having count(*) > 5;
```

### Apply migrations with the Supabase CLI

Install the [Supabase CLI](https://supabase.com/docs/guides/local-development/cli/getting-started), open a terminal at the repository root, then authenticate and link this checkout to the intended project:

```bash
supabase login
supabase link --project-ref YOUR_PROJECT_REF
supabase migration list --remote
```

Review the target and pending migration versions. Run a dry run first, confirm that it targets the intended project, then apply the migrations:

```bash
supabase db push --dry-run --remote
supabase db push --remote
supabase migration list --remote
```

The migrations must apply in timestamp order:

1. `20261210000000_initial_schema.sql`
2. `20261211000000_server_side_ask_ai_prompt_limits.sql`
3. `20261211000100_persist_snippet_language.sql`
4. `20261212000000_enforce_free_plan_collection_limits.sql`

`supabase/schema.sql` is a complete schema snapshot for reference; do not apply it as an extra step when using the migration files. If the existing `ask_ai_chat_messages` table is present, check for duplicate message positions before creating its unique index:

```sql
select session_id, position, count(*) as duplicate_count
from public.ask_ai_chat_messages
group by session_id, position
having count(*) > 1;
```

If this query returns rows, stop and reconcile positions without deleting chat messages before applying the baseline migration.

Prefer this CLI path because it records migration history. If you instead run SQL manually in Dashboard → SQL Editor, run the files in the same order and verify each completes. Direct SQL Editor changes do not record migration history; before using `db push` later, mark only fully applied files as applied, for example:

```bash
supabase migration repair 20261210000000 --status applied --remote
```

Repeat that command for each migration that was completely applied. Never repair migration history after a partial or failed SQL run.

### Configure and deploy Edge Functions

In the Supabase Dashboard for the same project, open **Edge Functions → Secrets** and add `GEMINI_API_KEY` if it is not already present. Supabase injects `SUPABASE_URL`, `SUPABASE_PUBLISHABLE_KEYS`, and `SUPABASE_SECRET_KEYS` into hosted functions; older projects may expose `SUPABASE_ANON_KEY` and `SUPABASE_SERVICE_ROLE_KEY`. Do **not** try to create dashboard secrets with the reserved `SUPABASE_` prefix, and never place secret/service-role keys in `frontend/.env.local` or any `NEXT_PUBLIC_` variable. The [Supabase secrets guide](https://supabase.com/docs/guides/functions/secrets) documents these defaults.

After the migrations succeed and the Gemini secret is set, deploy both functions from the repository root:

```bash
supabase functions deploy askAI
supabase functions deploy deleteAccount
```

`askAI` calls the `consume_ask_ai_prompt` database function and will return 503 until its migration is applied. Both functions set `verify_jwt = false` in `supabase/config.toml` because they validate the caller's bearer token themselves; keep that validation in place. See Supabase's [function deployment guide](https://supabase.com/docs/guides/functions/deploy).
