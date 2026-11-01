# The-Setlist

## Project description

The-Setlist is a MEAN-stack web app for bands to create, share, view, and transpose setlists and songs.

## Tech stack

- Angular and TypeScript for the client.
- Node.js, Express, TypeScript, and MongoDB/Mongoose for the server.
- Plain JavaScript ES modules for shared music theory helpers.

## Planned features

- User accounts and refresh-token authentication.
- Bands, members, roles, setlists, and sharing.
- Song views for different instruments.
- Western and Carnatic music theory with transposition.
- Optional live updates with Socket.io.

## Folder structure

See [docs/PROJECT_STRUCTURE.md](docs/PROJECT_STRUCTURE.md) for the complete directory tree and file descriptions. See [docs/ACCOUNT_CREATION.md](docs/ACCOUNT_CREATION.md) for the account and MongoDB Atlas flow.
For a file-by-file map and customization guide, see [docs/FILE_GUIDE.md](docs/FILE_GUIDE.md).

## How to run

Install dependencies at the repo root with `npm install`. Then use the commands in [docs/COMMANDS.md](docs/COMMANDS.md). The server uses MongoDB Atlas values in `server/.env`; the explicit `MONGODB_DB_NAME=the-setlist` setting prevents the application from using a default or test database.

## Roadmap

1. Complete the project skeleton.
2. Implement and test shared music theory.
3. Implement the server API.
4. Implement the Angular client.
5. Add optional live updates.
