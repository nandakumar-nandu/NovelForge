# NovelForge Deployment Configuration

> [!NOTE]
> This document outlines theoretical repository configurations for deploying NovelForge. These deployment targets are defined in the source code but are **not runtime-verified**. Actual deployment behavior may vary depending on the host's specific node environment and firewall rules.

## 1. Supported Platforms

The repository contains configuration files hinting at support for the following deployment platforms:
- **Hostinger**: Custom server wrapper (`server.js`).
- **Railway**: Configured via `railway.json`.
- **Vercel**: Configured via `vercel.json`.

## 2. Environment Variables

In production, you must set the following environment variables in your hosting provider's dashboard:

| Variable | Description |
|---|---|
| `PORT` | Required by most hosts to bind the Express API. |
| `MONGODB_URI` | The connection string to a production MongoDB cluster (e.g., MongoDB Atlas). |
| `REDIS_URL` | The connection string to a production Redis instance (e.g., Upstash). |
| `JWT_SECRET` | A secure, random string for signing user tokens. |
| `OPENAI_API_KEY` | Your production OpenAI API key. |
| `VITE_API_URL` | For frontend deployment. Must point to your deployed backend URL. |

## 3. Production Build Behavior

Building the application for production compiles the TypeScript source code and bundles the frontend.

```bash
npm run build:all
```

This script:
1. Builds the `shared` workspace into a `dist/` folder.
2. Builds the `backend` Express server into `backend/dist/`.
3. Builds the `frontend` React application into a static `frontend/dist/` bundle using Vite.

## 4. Platform Configurations

### Hostinger (Node.js Container)
- **Configuration File**: `server.js` (Root directory)
- **Purpose**: Some cloud platforms require a specific entry point that quickly responds to health checks before the main application is fully initialized. 
- **Startup**: The platform should be configured to run `npm start` or directly execute `node server.js`.

### Railway
- **Configuration File**: `railway.json`
- **Purpose**: Defines the build provider (`nixpacks`) and the start command.
- **Start Command**: `npm run start` (which maps to `node dist/index.js` in the backend workspace).

### Vercel (Frontend Only)
- **Configuration File**: `vercel.json`
- **Purpose**: Specifies rewriting rules to handle single-page application (SPA) routing, ensuring all frontend routes fallback to `index.html`.
- **Note**: This is for hosting the frontend only. The backend requires long-running background processes (BullMQ) which are typically not supported on Vercel's Serverless Functions.
