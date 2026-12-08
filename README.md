# The-Setlist

## Project description

The-Setlist is a MEAN-stack web app for bands to create, share, view, and transpose setlists and songs.

## Tech stack

- Angular and TypeScript for the client.
- Node.js, Express, TypeScript, and MongoDB/Mongoose for the server.
- Plain JavaScript ES modules for shared music theory helpers.

## Features and design

See [docs/PROJECT_OVERVIEW.md](docs/PROJECT_OVERVIEW.md) for the features, architecture, repo structure and security design.

## Run locally

You need Node.js 24 (see `.node-version`) and a MongoDB database (for example a free MongoDB Atlas cluster).

1. Install dependencies at the repo root:

   ```bash
   npm install
   ```

2. Copy `server/.env.example` to `server/.env` and fill in your own values. Never commit `server/.env`.
   - `MONGODB_URI`: your MongoDB connection string.
   - `MONGODB_DB_NAME`: keep this set explicitly (for example `the-setlist`) so the app never uses a default or test database.
   - `JWT_ACCESS_SECRET` and `JWT_REFRESH_SECRET`: two different random strings of at least 32 characters. The server will not start without them.
   - `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`, `PORT` and `CLIENT_ORIGIN`: the example values work for local development.

3. Start the server and the client together:

   ```bash
   npm run dev
   ```

   The server runs on http://localhost:3000, and the client runs on http://localhost:4200. The client passes `/api` and `/socket.io` requests on to the server.

4. Run the shared package tests:

   ```bash
   npm test
   ```

## Deploy

The app is deployed on Render as one web service. Express serves both the API and the built Angular client.

- Build command: `npm ci --include=dev && npm run build`
- Start command: `npm start`
- Health check path: `/health`
- Environment variables: set the same variables as `server/.env.example` in the Render dashboard, with production values, plus `NODE_ENV=production`. Render sets `PORT` itself.

## Known limitations

- The app has no sign-up page, and the admin tool that creates accounts is not in this repository. A fresh copy of this repo therefore needs its first user added to the database another way.
- Sign-in tokens are stored in the browser's `localStorage`.
- Helmet's strict Content-Security-Policy is currently turned off.

## Admin tool

Accounts are invite-only. Creating accounts, resetting passwords and taking backups are done with a separate, local-only admin tool used by the project maintainer. It is intentionally not included in this repository.
