# Account creation in The-Setlist

This document explains what happens when a new musician creates an account and how the account is stored in MongoDB Atlas.

## Overview

```text
Angular registration form
        |
        v
POST /api/auth/register
        |
        v
Zod input validation
        |
        v
Password hashed with bcryptjs
        |
        v
User document saved in MongoDB Atlas
        |
        v
Access and refresh JWTs returned to Angular
```

The browser never sends a password directly to MongoDB. The browser sends it to the server over the registration API. The server hashes the password and stores only the hash.

## 1. The user fills in the registration form

The registration screen is implemented in [`client/src/app/features/auth/auth.ts`](../client/src/app/features/auth/auth.ts) and [`client/src/app/features/auth/auth.html`](../client/src/app/features/auth/auth.html).

The form collects:

- `name`
- `email`
- `password`

When the user submits the form, the Angular authentication service sends this request:

```http
POST /api/auth/register
Content-Type: application/json
```

```json
{
  "name": "Anita",
  "email": "anita@example.com",
  "password": "a-password-with-8-or-more-characters"
}
```

The request is sent by [`client/src/app/core/auth.ts`](../client/src/app/core/auth.ts).

## MongoDB Atlas setup

Before starting the server:

1. Create or open your MongoDB Atlas project and cluster.
2. Create a database user under **Database Access**. This is separate from your Atlas website login.
3. Add your development machine's public IP under **Network Access**.
4. In the cluster's **Connect** dialog, choose **Drivers**, choose **Node.js**, and copy the connection string.
5. Put the connection string in [`server/.env`](../server/.env) as `MONGODB_URI`.
6. Set `MONGODB_DB_NAME=the-setlist`.

Example configuration shape:

```env
MONGODB_URI=mongodb+srv://USERNAME:PASSWORD@CLUSTER_HOST/
MONGODB_DB_NAME=the-setlist
```

Do not put the database name only in comments or in the frontend. The server explicitly passes `MONGODB_DB_NAME` to Mongoose. This prevents accidental use of a default database such as `test`.

If the database or collection does not appear in Atlas immediately, create the first account through the registration page. MongoDB creates the database and `users` collection when the first document is inserted.

## 2. The server validates the request

The route is declared in [`server/src/routes/auth.routes.ts`](../server/src/routes/auth.routes.ts).

It sends the request to the `register` controller in [`server/src/controllers/auth.controller.ts`](../server/src/controllers/auth.controller.ts).

The controller validates the body with Zod:

- `name` must not be empty.
- `email` must be a valid email address.
- `password` must contain at least eight characters.
- `defaultInstrument`, when supplied, must not be empty.

Invalid input receives an HTTP `400` response. The central error handler is in [`server/src/middleware/errorHandler.ts`](../server/src/middleware/errorHandler.ts).

## 3. The server checks for duplicate email addresses

The controller calls `registerUser` in [`server/src/services/auth.service.ts`](../server/src/services/auth.service.ts).

Before creating a user, the service checks whether the email already exists:

```text
If the email exists  -> return HTTP 409
If the email is new  -> continue account creation
```

The email field is also marked as unique in [`server/src/models/User.ts`](../server/src/models/User.ts). The application check gives the user a friendly error, while the database index provides an additional safety layer.

## 4. The password is hashed

The server uses `bcryptjs` to hash the password:

```text
plain password -> bcrypt hash -> passwordHash
```

The plain password is not stored in MongoDB. The server stores only a value similar to this:

```text
$2b$12$...
```

The exact hash is different for every password because bcrypt uses a salt. During login, bcrypt compares the submitted password with the stored hash without needing to recover the original password.

## 5. The user document is saved in Atlas

The server connects to MongoDB using `MONGODB_URI` from [`server/.env`](../server/.env). The connection code is in [`server/src/config/db.ts`](../server/src/config/db.ts), and environment validation is in [`server/src/config/env.ts`](../server/src/config/env.ts). `MONGODB_DB_NAME=the-setlist` is passed explicitly to Mongoose, so the application does not fall back to MongoDB's default `test` database.

The `User` model stores documents with this shape:

```json
{
  "_id": "MongoDB-generated-id",
  "name": "Anita",
  "email": "anita@example.com",
  "passwordHash": "bcrypt-hash-not-the-original-password",
  "defaultInstrument": "guitar",
  "refreshTokens": []
}
```

MongoDB generates `_id` automatically. The default instrument is intentionally optional; users choose instruments when creating a band or adding a band member.

In MongoDB Atlas, you can view the document by opening:

```text
Database -> Browse Collections -> the-setlist database -> users collection
```

The exact database name comes from the database name in your Atlas connection string. The collection name is generated from the `User` model.

## 6. Access and refresh tokens are created

After saving the user, the authentication service creates two JWTs:

- An access token, used for normal API requests.
- A refresh token, used to obtain a new access token after expiry.

The refresh token is also stored in the user's `refreshTokens` array in MongoDB. This lets the server check that a refresh token belongs to an existing user and has not been removed.

The server returns the tokens and safe user details to Angular. It does not return `passwordHash`.

```json
{
  "user": {
    "id": "MongoDB-generated-id",
    "name": "Anita",
    "email": "anita@example.com"
  },
  "accessToken": "...",
  "refreshToken": "..."
}
```

## 7. Angular stores the session

The Angular authentication service stores the access and refresh tokens in browser `localStorage`.

For later protected API requests, the interceptor in [`client/src/app/core/api.ts`](../client/src/app/core/api.ts) adds this header:

```http
Authorization: Bearer <access-token>
```

The server middleware in [`server/src/middleware/auth.ts`](../server/src/middleware/auth.ts) verifies the access token and sets `request.user.id`.

If the access token expires, the interceptor uses the refresh token to call:

```http
POST /api/auth/refresh
```

The server rotates the refresh token, stores the new token, and returns a new token pair.

## Security notes

- Never store a plain password in MongoDB.
- Never put Atlas credentials in Angular code.
- Never commit [`server/.env`](../server/.env).
- Keep `server/.env` in `.gitignore`.
- Use a restricted Atlas database user instead of an Atlas administrator account.
- Add only trusted IP addresses to the Atlas IP access list.
- Use HTTPS when deploying the client and server publicly.
- For production, consider secure, `httpOnly` cookies instead of browser `localStorage` for refresh tokens.

## Testing the account flow locally

Start the server:

```bash
npm run dev --workspace @setlist/server
```

Start Angular in another terminal:

```bash
npm start --workspace client
```

Open [`http://localhost:4200`](http://localhost:4200), choose **Create an account**, and submit the form. Then check the `users` collection in MongoDB Atlas to confirm that the account was created and that only the bcrypt password hash was stored.
