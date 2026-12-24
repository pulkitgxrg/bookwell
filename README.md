# Bookwell

An AI front desk for clinics and diagnostic labs. Patients ask about bookings, reports, timings and payments in a chat. The bot answers from the clinic's own knowledge base, and hands the chat to staff when it should not answer.

## How it works

```mermaid
flowchart LR
  P[Patient chat] --> N[Web App]
  S[Staff dashboard] --> N
  N -->|/api| F[FastAPI]
  F --> C[Classifier]
  C --> A[Agent]
  A --> D["decide()"]
  D -->|reply| P
  D -->|escalate| S
  F <--> DB[(Postgres)]
```

1. The **classifier** picks a knowledge base section and flags messages that need a person.
2. The **agent** writes a reply using only the clinic's entries.
3. **`decide()`** has the final say. The models propose, and plain Python decides whether to send the reply or escalate.
4. Once a chat is escalated, the bot stays quiet until staff press **Resolve**.

If Gemini fails, the chat goes to staff and the patient is told to call 112 in an emergency.

## Setup

You need Python 3.13, [uv](https://docs.astral.sh/uv/), Node.js 20.9 or later, a Postgres database (such as Supabase) and a Gemini API key.

1. Copy the settings file and fill it in:

   ```bash
   cp .env.example .env
   ```

   | Setting | What it is |
   | --- | --- |
   | `DATABASE_URL` | Postgres connection string |
   | `GEMINI_API_KEY` | Gemini API key |
   | `CLASSIFIER_MODEL`, `AGENT_MODEL` | Models to use |
   | `DASHBOARD_USERNAME`, `DASHBOARD_PASSWORD` | Staff login |
   | `SESSION_SECRET` | Signs the staff login cookie. Create one with `openssl rand -hex 32` |
   | `COOKIE_SECURE` | Keep `true` on https. `dev.sh` sets it to `false` for local http |

   Staff cannot log in while the username, password or secret is empty.

2. Create the tables in a new, empty database:

   ```bash
   psql "<your DATABASE_URL>" -f app/schema.sql
   ```

3. Add a clinic. The dashboard cannot do this yet, so use SQL:

   ```sql
   INSERT INTO clinics (slug, name) VALUES ('my-clinic', 'My Clinic');
   ```

4. Start the backend and the website:

   ```bash
   ./dev.sh
   ```

5. Log in to the dashboard and add the clinic's entries under **Knowledge base**.

Chats use your Gemini quota and are saved to your database.

## Pages

| Address | What it is |
| --- | --- |
| `http://localhost:3000` | Clinic list |
| `http://localhost:3000/chat/<slug>` | Patient chat |
| `http://localhost:3000/admin` | Conversations: read, reply and resolve |
| `http://localhost:3000/admin/knowledge-base` | Add and edit entries |
| `http://localhost:8000/docs` | API reference |

## Tests

```bash
uv run pytest
```

The tests need a local Postgres install (`initdb` and `pg_ctl`). They start a temporary database and use canned AI replies, so they never touch your database or Gemini. If the Postgres tools are not on your `PATH`, set `PG_BIN` to their folder.

For the website:

```bash
cd web
npm run lint
npx tsc --noEmit
npm run build
```

## Evals

26 sample chats check the decisions, including 10 critical safety cases.

```bash
uv run python -m evals.run_evals                                # all cases
uv run python -m evals.run_evals scan-without-prescription      # one case
EVAL_DELAY=10 uv run python -m evals.run_evals                  # wait 10 seconds before each case
```

These call Gemini and read the sample clinics from your database, so they need those clinics to exist. The last full run passed 22 of 26, including all 10 critical cases. The known failures are `scan-without-prescription`, `cancel-without-id`, `cancel-over-two-turns` and `sunday-english`.