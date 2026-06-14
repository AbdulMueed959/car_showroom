# AI Agent Guidance for Showroom Website

## Project purpose
A full-stack showroom management platform with:
- Node.js + Express backend
- SQLite database initialized and seeded at startup
- Vanilla HTML/CSS/JS frontend served from `public/`
- Role-based JWT authentication via cookies and bearer tokens
- Local file uploads under `uploads/cars` and `uploads/parts`

## Key files and folders
- `server.js` — main Express app, static serving, route registration, security middleware
- `database/init.js` — SQLite database initialization and seeding
- `middleware/auth.js` — JWT auth helpers and role middleware
- `routes/` — API handlers for auth, cars, parts, dashboard, admin, leads, wishlist, reviews, testdrive, compare
- `public/` — frontend assets, views, static SPA entrypoint
- `.env.example` — environment variables required in local development

## Development commands
- `npm install` — install dependencies
- `npm run dev` — run with `nodemon` during development
- `npm start` — production start

## Important conventions
- The backend is plain JavaScript; do not introduce TypeScript unless the project explicitly migrates.
- API routes are mounted under `/api/*`; non-API requests should fallback to `public/index.html`.
- Use `process.env.JWT_SECRET` in `.env` for production security; a fallback secret exists in development.
- All authentication relies on role checks in `middleware/auth.js`: `owner`, `admin`, or authenticated user.

## What agents should do first
- Review `README.md` for project intent and setup notes.
- Inspect `server.js` and `middleware/auth.js` before changing authentication or route behavior.
- Avoid modifying the client-side SPA routing without checking the static fallback in `server.js`.

## Links
- [README.md](README.md)
- [.env.example](.env.example)
