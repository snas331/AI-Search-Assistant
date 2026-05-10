# AI Search

An AI-powered search engine that takes user queries, searches the web via Tavily, and generates synthesized answers using Groq LLM — with web sources shown in a side panel.

## Run & Operate

- `pnpm --filter @workspace/api-server run dev` — run the API server (port 5000)
- `pnpm run typecheck` — full typecheck across all packages
- `pnpm run build` — typecheck + build all packages
- `pnpm --filter @workspace/api-spec run codegen` — regenerate API hooks and Zod schemas from the OpenAPI spec
- `pnpm --filter @workspace/db run push` — push DB schema changes (dev only)
- Required env: `TAVILY_API_KEY`, `GROQ_API_KEY`

## Stack

- pnpm workspaces, Node.js 24, TypeScript 5.9
- Frontend: React + Vite (artifacts/ai-search)
- API: Express 5 (artifacts/api-server)
- DB: PostgreSQL + Drizzle ORM (not used currently)
- Validation: Zod (`zod/v4`), `drizzle-zod`
- API codegen: Orval (from OpenAPI spec)
- Build: esbuild (CJS bundle)
- Search: Tavily API
- LLM: Groq (llama-3.3-70b-versatile)
- Markdown: react-markdown

## Where things live

- `lib/api-spec/openapi.yaml` — API contract source of truth
- `artifacts/api-server/src/routes/search.ts` — search route (Tavily + Groq)
- `artifacts/ai-search/src/pages/home.tsx` — main search UI
- `lib/api-client-react/src/generated/` — generated React Query hooks
- `lib/api-zod/src/generated/` — generated Zod schemas

## Architecture decisions

- Search is done server-side in the Express API server to keep API keys safe
- Tavily is called first for web results, then results + query are sent to Groq for synthesis
- Groq uses `llama-3.3-70b-versatile` model for fast, high-quality answers
- Frontend uses the Orval-generated `useSearch` mutation hook (not raw fetch)
- react-markdown renders the AI answer with proper formatting

## Product

Users type any query and get:
1. An AI-synthesized answer in the main panel (left/center), rendered as markdown with citations
2. Web search sources in the right panel with favicons, clickable titles, and content snippets
3. Skeleton loading states while the search runs

## User preferences

_Populate as you build — explicit user instructions worth remembering across sessions._

## Gotchas

- `react-markdown` needs `react`/`react-dom` aliases in vite.config.ts to avoid duplicate React instances
- API keys are server-side only (never exposed to frontend)
- After each OpenAPI spec change, re-run codegen before using the updated types

## Pointers

- See the `pnpm-workspace` skill for workspace structure, TypeScript setup, and package details
