# The-Setlist server notes

The server follows a simple request flow:

1. A route matches an HTTP method and URL.
2. Middleware checks authentication, roles, and request data.
3. A controller reads the request and calls a service.
4. A service performs business rules and uses a model for MongoDB data.
5. The controller sends the result back to the client.
6. The central error handler formats unexpected errors consistently.

Controllers should stay small because they translate HTTP requests. Services contain business decisions so the same rules can be reused by other entry points. Models describe the data stored in MongoDB.

This project uses TypeScript with NodeNext modules. With NodeNext, a relative import in TypeScript must use the `.js` extension that will exist after TypeScript compiles the source. For example, a source file should write `import { app } from './app.js';`, even though the source file itself is `app.ts`.

## Status

The server files are Phase 1 stubs. They will be implemented after the shared music theory package is tested.
