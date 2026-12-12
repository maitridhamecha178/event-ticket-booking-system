# EventHub Frontend

React + Vite + Tailwind CSS SPA for the EventHub backend.

## Run
1. Start the backend (`npm run seed && npm run dev` in `eventhub-backend`, port 4000).
2. In this folder: `npm install && npm run dev` → http://localhost:5173

Dev requests to `/api` are proxied to `http://localhost:4000` (see `vite.config.js`).
For a production build set `VITE_API_URL` (see `.env.example`) and run `npm run build`.

## Structure
- `src/api.js` – fetch wrapper + every endpoint
- `src/context.jsx` – auth (JWT persisted in localStorage) and toast providers
- `src/ui.jsx` – formatters, Modal, Field, Spinner
- `src/pages/` – Auth, Events (search/filter/book), Bookings, Admin
