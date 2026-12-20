# Agent desk

A page where AI assistants can ask a business questions and get its own published words back, plus a log of what
they asked. Answers come from the site's Sanity content. No AI model writes anything.

| Address | What it does |
|---|---|
| `/ask` | How to ask, and every question with a ready answer |
| `/ask/how-much-does-it-cost` or `/ask?q=…` | An answer, with links for the next question |
| `/ask/c/{conversation}/{question}` | A follow-up, which keeps the subject of the question before it |
| `/ask/all` | Every answer on one page |
| `/studio/agent-desk` | The log: questions to answer, conversations, who asked, answers held back, a box to try it |

## What's where

- `core/`: search, answers, log and request handling. Plain TypeScript, no framework.
- `sanity/`: the "Desk answer" document type and the Studio tab.
- `migrations/`: the log's tables (Cloudflare D1).
- `test/`: tests for the core. `test/site/` holds this site's questions and a copy of its content.
- `src/lib/agent-desk.ts` (outside this folder): everything specific to this site. Which content becomes answers,
  synonyms, name and contact details.

## How it decides

- A passage with a note in `[square brackets]` is held back whole, and listed in the Studio.
- **Answered:** the passage covers most of the question. **Nearest given:** it covers some, so up to three
  passages are shown and described as the closest we have. **No answer:** no passage fits.
- The last two also carry the **brand map**: what the business does, where, its limits and how to judge a request
  that isn't named. The visitor's AI does the interpreting. It's built from Sanity content in `src/lib/agent-desk.ts`.
- The last two appear under "To answer" in the Studio. "Write an answer" starts a draft; it reaches the desk once
  it's published with "Use this on the desk" on.

## Turning it on

1. `npx wrangler d1 create sortedbyus-desk`, then add the `database_id` it prints to `wrangler.jsonc`.
2. `npm run desk:migrate` creates the tables.
3. `openssl rand -hex 24` makes a key. Save it with `npx wrangler secret put AGENT_DESK_KEY`.
4. Deploy, open `/studio/agent-desk` and paste the same key. It's stored as `secrets.agentDesk`, which Sanity
   only shows to people signed in to the project.
5. Add a line about saved questions to the privacy policy.

Without steps 1 and 2 the desk still answers; it just doesn't log.

## Privacy

The log keeps the question, the time, the assistant's name and the answer given. No IP addresses. Email addresses
and phone numbers are removed first, but names and other details someone types are kept. Rows are deleted after 180
days, when the Studio tab is next opened (`keepDays`).

An assistant's name comes from its user agent, which anyone can fake. Only questions put to the desk are seen:
what someone types into ChatGPT is never visible to a website.

## Working on it

- `npm run desk:migrate:local` once, and `AGENT_DESK_KEY` in `.env.local`.
- `npm run test:desk` runs the tests.
- `npm run desk:report` lists tuning questions the search gets wrong; add `-- held-out` for the set that's never
  tuned on. Add real questions from the log to the tuning set.

## Another site

Copy `agent-desk/`, the two routes (`src/app/ask`, `src/app/api/desk`) and `src/lib/agent-desk-runtime.ts`. Write
that site's own version of `src/lib/agent-desk.ts`, add `deskFact` to its schema and `agentDeskTool()` to its Studio,
and copy the `d1_databases` and `ratelimits` blocks in `wrangler.jsonc` with a new `namespace_id`. If the Studio is on
another address, pass `apiUrl` to the tool and list that address in `studioOrigins`.

To search by meaning, pass your own `createSearch` in the site's file. Tested on our held-out questions with
bge-small-en-v1.5, combining it with the keyword search showed the right passage for 22 of 24, against 19.
