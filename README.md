## AuthCore

Email-only OTP authentication API. Production-ready Node.js + Express + TypeScript + MongoDB (Mongoose) with JWT, containerized via Docker and docker-compose.

### Features
- **Email OTP auth**: 6-digit codes, hashed with argon2, 10-minute expiry, single-use
- **JWT**: 30-minute access tokens, payload `{ sub: userId }`
- **MongoDB**: Mongoose models with TTL index to purge expired OTPs
- **Security**: No plain OTP storage, generic responses, minimal IP/email rate-limiting
- **CORS allowlist**: Comma-separated origins from env
- **Dockerized**: One command to run API and Mongo

### Tech Stack
- Node.js 20, Express 4, TypeScript 5
- MongoDB 6, Mongoose 8
- argon2, jsonwebtoken, express-rate-limit, cors

## Quickstart

### Local (no Docker)
1) Create `.env` in project root:

```
MONGODB_URI=mongodb://localhost:27017/min_auth
JWT_SECRET=please_change_me
PORT=3000
CORS_ORIGINS=http://localhost:3000,http://localhost:5173
RATE_LIMIT_ENABLED=true
RATE_LIMIT_IP_WINDOW_MS=60000
RATE_LIMIT_IP_MAX=60
RATE_LIMIT_EMAIL_WINDOW_MS=600000
RATE_LIMIT_EMAIL_MAX=10
```

2) Install and run

```bash
npm install
npm run dev
```

### Docker
1) Create `.env` (same as above). If you prefer a template, copy from `env.example` (or create `.env` manually if your environment blocks dotfiles).

2) Build and run

```bash
docker compose up --build
```

API will be on `http://localhost:3000` and MongoDB service available inside compose at `mongodb://mongo:27017/min_auth`.

## API

Base URL: `/`

### POST `/auth/request-otp`
Request:
```json
{ "email": "user@example.com", "type": "login" }
```

Notes:
- `type` is optional: `login` | `signup` (default `login`)
- Always returns generic success to avoid email enumeration
- Logs mocked email to console with the OTP

Response:
```json
{ "success": true }
```

### POST `/auth/verify-otp`
Request:
```json
{ "email": "user@example.com", "code": "123456", "type": "login" }
```

Behavior:
- Validates latest unexpired, unused OTP for `email + type`
- Marks OTP used
- Find-or-create user, sets `isEmailVerified = true`
- Returns 30m JWT and user

Response:
```json
{
  "accessToken": "<JWT>",
  "user": { "id": "...", "email": "user@example.com", "isEmailVerified": true }
}
```

### GET `/auth/me`
Headers: `Authorization: Bearer <JWT>`

Response:
```json
{ "id": "...", "email": "user@example.com", "isEmailVerified": true }
```

### Curl examples
```bash
# Request OTP
curl -X POST http://localhost:3000/auth/request-otp \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@example.com","type":"login"}'

# Verify OTP
curl -X POST http://localhost:3000/auth/verify-otp \
  -H 'Content-Type: application/json' \
  -d '{"email":"user@example.com","code":"123456","type":"login"}'

# Me
curl http://localhost:3000/auth/me \
  -H "Authorization: Bearer <JWT>"
```

## Implementation Details

### Models
- `User`: `{ email (unique, required), isEmailVerified: boolean, createdAt, updatedAt }`
- `OTP`: `{ email, codeHash, type, expiresAt, used, createdAt, updatedAt }` with TTL index on `expiresAt`

### Security
- OTPs are hashed with `argon2id`; never stored in plaintext
- `request-otp` always returns a generic success body
- Minimal rate limiters:
  - Per-IP using `express-rate-limit`
  - Per-email in-memory counter (simple stub; resets on restart)
- CORS allowlist is read from `CORS_ORIGINS`

### JWT
- Payload: `{ sub: userId }`, signed with `JWT_SECRET`, `expiresIn: 30m`

### Email
- Delivery is mocked to console via `sendEmailMock`
- Replace with a real provider (SendGrid/Mailgun) inside `src/utils/otp.ts`

## Scripts
- `npm run dev` — Start with ts-node-dev
- `npm run build` — TypeScript build to `dist/`
- `npm start` — Run compiled code

## Environment Variables
See `.env` or `env.example`:
- `MONGODB_URI` — Mongo connection string (default inside Docker: `mongodb://mongo:27017/min_auth`)
- `JWT_SECRET` — Token signing secret
- `PORT` — API port (default `3000`)
- `CORS_ORIGINS` — Comma-separated allowlist (e.g. `http://localhost:3000,http://localhost:5173`)
- `RATE_LIMIT_ENABLED` — Toggle rate limiting (`true`/`false`)
- `RATE_LIMIT_IP_WINDOW_MS`, `RATE_LIMIT_IP_MAX` — Per-IP limiter
- `RATE_LIMIT_EMAIL_WINDOW_MS`, `RATE_LIMIT_EMAIL_MAX` — Per-email limiter

## Roadmap
- Replace email mock with provider integration
- Add refresh tokens / sessions
- Add audit logs and admin dashboard
- Validate inputs with a schema library (e.g. Zod)

## Notes
- OTPs expire after 10 minutes and are single-use
- Clean JSON error handling: 400/401/500
- Docker compose runs MongoDB and the API on port `3000`
