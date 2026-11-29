# Pantry Day

Pantry Day is a small household pantry tracker built to help people use food before it expires. Add ingredients with their quantity, expiry date, category, and storage location; filter what you own; and adjust stock as you cook.

## Stack

- **Frontend:** Next.js App Router, React, TypeScript, and Lucide icons (`apps/web`)
- **Backend:** Node.js, Express, and TypeScript (`apps/api`)
- **Persistence:** Local JSON file created automatically at `apps/api/data/pantry.json`

## Run locally

Requires Node.js 20.9 or later.

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The API listens on [http://localhost:4000](http://localhost:4000) and seeds sample pantry items the first time it starts.

```bash
npm run typecheck
npm run build
```

Set `NEXT_PUBLIC_API_URL` for the frontend API base URL, `PORT` for the API port, and `WEB_ORIGIN` for the allowed frontend origin.

## API

- `GET /api/health` reports service status.
- `GET /api/items` lists pantry items ordered by expiry date.
- `POST /api/items` validates and creates an item.
- `PATCH /api/items/:id` updates an item's quantity.
- `DELETE /api/items/:id` removes an item.

Invalid input returns HTTP 400 with a readable error; unknown item IDs return HTTP 404. The UI displays connection and request errors and can retry the initial load.