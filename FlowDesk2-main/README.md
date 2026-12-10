# FlowDesk
Multi-specialty healthcare discovery, booking and clinic workflow platform (React + Express + PostgreSQL + Leaflet/OpenStreetMap + optional Gemini AI).
All doctors, clinics and reviews are **fictional demo data**. Not reviewed for healthcare-regulation compliance.

## Free services used
| Service | Needed? | Notes |
|---|---|---|
| PostgreSQL (local or [Neon](https://neon.tech) free tier) | Yes | Free tier has storage/compute limits |
| Vercel Hobby | For hosting | Non-commercial use; function time limits |
| OpenStreetMap tiles | Yes | Fair-use policy; fine for demos |
| Google Gemini API key | Optional | Free quota is limited; app falls back to rule-based answers |

## Run locally
1. Create a Postgres DB (`createdb flowdesk`) or a Neon project.
2. Backend: `cd backend && npm install && cp .env.example .env` (Windows cmd: `copy`). Fill DATABASE_URL, JWT_SECRET, ADMIN_EMAIL, ADMIN_PASSWORD, DEMO_PASSWORD.
3. `npm run migrate && npm run seed && npm run dev` (API :4000). `npm run reset` restores demo data.
4. Frontend: `cd frontend && npm install && npm run dev` → http://localhost:5173

## Demo logins
Password = your `DEMO_PASSWORD`: `patient@demo.flowdesk.test`, `clinic1@demo.flowdesk.test` … `clinic5@…`, `clinic-pending@demo.flowdesk.test` (pending application). Admin = `ADMIN_EMAIL` / `ADMIN_PASSWORD`.
The first admin is created only by the seed script from environment variables; there is no public admin signup.

## Deploy to Vercel (free)
1. Create a free Neon database; copy its connection string.
2. From your own computer run the schema + seed against it (Vercel can't run these):
   `cd backend && npm install`, set `DATABASE_URL` (Neon string) plus the other values in `.env`, then `npm run migrate && npm run seed`.
3. Push this folder to GitHub (`.env` is git-ignored).
4. Vercel → Add New Project → import the repo. Keep the **root directory as the repo root**; `vercel.json` handles build and routing.
5. Add Environment Variables: `DATABASE_URL`, `JWT_SECRET`, `ADMIN_EMAIL`, `ADMIN_PASSWORD`, `DEMO_PASSWORD` (only needed if you re-seed), optional `GEMINI_API_KEY` (and `GEMINI_MODEL` if the default model name is retired).
6. Deploy. Frontend and API share one domain, so no CORS setup is needed.

## Notes and limits
- Uploaded photos/documents are stored as base64 in Postgres (Vercel has no persistent disk); size caps are 250 KB per image and 600 KB per document.
- Rate limiting is in-memory per serverless instance: fine for demos, not strict in production.
- Slots are generated for 14 days from each doctor's availability rules (timezone Asia/Kolkata). Re-save availability to extend.
- API reference: `docs/API.md`.

## Test checklist
Search "Cardiology" → map markers → book a slot as guest → book same slot again in a second tab (expect conflict message) → log in as patient, reschedule/cancel → log in as clinic1, confirm/complete appointment, edit availability, run AI summary → register a new clinic → approve it as admin → it appears in search.
