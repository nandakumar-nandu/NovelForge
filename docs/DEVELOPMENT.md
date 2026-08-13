# NovelForge Development and Testing Guide

This document outlines the commands, structure, and procedures for developers maintaining the NovelForge codebase.

## 📁 Repository Structure

NovelForge uses a monorepo architecture managed by npm workspaces:

- `frontend/`: The Vite/React application.
- `backend/`: The Express Node.js API and BullMQ worker.
- `shared/`: TypeScript interfaces and contracts shared between the frontend and backend.
- `docs/`: Project documentation.
- `package.json`: Root package configuration governing workspace scripts.

## 🛠️ Required Software

To develop locally, ensure you have:
- **Node.js**: v18 or higher.
- **MongoDB**: A running local or cloud instance.
- **Redis**: A running local or cloud instance (mandatory for BullMQ queues).

## 🔐 Environment Variables

The backend requires several environment variables to function correctly. Duplicate `backend/.env.example` to `backend/.env` and supply:

| Variable | Description |
|---|---|
| `PORT` | The port for the Express API (default: 5000). |
| `MONGODB_URI` | Connection string for MongoDB. |
| `REDIS_URL` | Connection string for Redis. |
| `JWT_SECRET` | Secret key used to sign and verify JSON Web Tokens. |
| `OPENAI_API_KEY` | Your default OpenAI API Key used as a fallback. |
| `OPENAI_MODEL` | Default LLM model (e.g., `gpt-4o-mini`). |
| `VITE_API_URL` | (Frontend `.env`) Base URL for the backend API in production. |

## 🚀 Available Commands

Run these commands from the **root** directory of the project:

### Installation
```bash
npm run install:all
```
Installs all dependencies across `frontend`, `backend`, and `shared` workspaces.

### Development
```bash
npm run dev:all
```
Uses `concurrently` to boot both the Vite frontend server and the Express backend (via `nodemon` + `ts-node`) simultaneously.

Alternatively, you can run them separately:
```bash
npm run dev:backend
npm run dev:frontend
```

### Production Build
```bash
npm run build:all
```
Executes the TypeScript compiler across the `shared`, `backend`, and `frontend` workspaces, producing static assets and compiled Node.js files ready for production.

## 🧪 Testing

> [!WARNING]
> There are currently **no automated unit or integration tests** (e.g., Jest, Mocha) implemented in the NovelForge codebase. 

Because the core value of this application lies in complex, multi-pass AI generation workflows, verification relies heavily on manual end-to-end testing.

### Manual Verification Procedure
Before submitting a pull request, manually verify the following flows:
1. **Compilation**: Run `npm run build:all` to ensure no TypeScript type errors are present.
2. **Startup**: Run `npm run dev:all`. Ensure the backend logs `[Health] Check status at http://localhost:5000/health`.
3. **Database Connectivity**: Verify the Dashboard Service Health widget shows green lights for the API, Database, and Redis.
4. **Queue Worker**: Attempt to generate a chapter and monitor the console logs in the backend to ensure BullMQ correctly enqueues, processes, and completes the job.

## 🐛 Common Errors and Debugging

- **Error: "connect ECONNREFUSED 127.0.0.1:6379"**
  - *Cause*: Redis is not running locally.
  - *Fix*: Start your local Redis server or ensure `REDIS_URL` points to a valid cloud Redis instance.
- **Error: "MongooseServerSelectionError"**
  - *Cause*: MongoDB is unreachable.
  - *Fix*: Check your `MONGODB_URI` connection string and ensure the MongoDB service is active.
- **Frontend Vite Proxy Errors**
  - *Cause*: The backend server is not running on port 5000, but Vite is attempting to proxy `/api` traffic there.
  - *Fix*: Ensure the backend is running before testing API-dependent frontend features.
