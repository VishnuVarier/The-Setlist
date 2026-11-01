# The-Setlist command cheat sheet

All commands below assume the terminal is at the The-Setlist repo root unless a `cd client` or `cd server` line says otherwise.

## Check tools

```bash
pwd
ls -la
node -v
npm -v
ng version
```

## Install and workspaces

```bash
npm install
npm install --workspace shared
npm install --workspace server
npm install --workspace client
```

## Create the Angular client

```bash
ng new client --skip-git --routing --style=css --defaults
cd client
ng generate service core/auth --skip-tests
ng generate service core/api --skip-tests
ng generate component shared --skip-tests
ng generate component features/bands --skip-tests
ng generate component features/setlists --skip-tests
ng generate component features/songs/song-editor --skip-tests
ng generate component features/songs/song-view --skip-tests
ng generate component features/songs/transpose-widget --skip-tests
ng generate component features/auth --skip-tests
cd ..
```

## Shared package

```bash
npm test --workspace @setlist/shared
cd shared
npm test
cd ..
```

## Server package

```bash
npm run build --workspace @setlist/server
npm run dev --workspace @setlist/server
npm start --workspace @setlist/server
```

## Client package

```bash
npm run build --workspace client
cd client
ng build
ng serve --proxy-config proxy.conf.json
cd ..
```

## Whole workspace

```bash
npm test
npm run build
```

## Deploying on Render

One web service: Express serves the API and the built Angular client.

- Build command: `npm ci --include=dev && npm run build`
- Start command: `npm start`
- Health check path: `/health`
- Environment variables (set values in the Render dashboard): `MONGODB_URI`, `MONGODB_DB_NAME`, `JWT_ACCESS_SECRET`, `JWT_REFRESH_SECRET`, `JWT_ACCESS_EXPIRES_IN`, `JWT_REFRESH_EXPIRES_IN`, `CLIENT_ORIGIN` (Render sets `PORT` itself)
- Also set `NODE_ENV=production` (Express then hides its own error details). JWT secrets must be at least 32 characters or the server will not start.
