# NovelForge Architecture Overview

NovelForge is a modern, full-stack application composed of a Vite-powered React frontend, an Express/Node.js API, and a robust background job processing system. The architecture is designed to handle long-running generative AI tasks securely and asynchronously while maintaining real-time communication with the client.

## 1. System Layers

### The Frontend (Client Workspace)
- **Technology**: React 18, Vite, Tailwind CSS, TypeScript.
- **Centralized State**: The main `App.tsx` file acts as the primary layout hub, managing the overarching application state (authentication status, active tabs, project lists).
- **Conditional Navigation**: Rather than traditional URL routing, NovelForge uses conditional overlay navigation (slide-over panels and full-screen modals) to swap between tools like the Chapter Editor and Story Bible while maintaining background state.

### The Backend (API Gateway)
- **Technology**: Express, Node.js, TypeScript.
- **REST Controllers**: Endpoints for managing projects, generating the Story Bible, and queueing jobs are located in `backend/src/index.ts`.
- **Authentication**: JWT-based middleware intercepts private routes, verifies the token stored in the client's `localStorage`, and prevents unauthorized access to endpoints.

### Shared TypeScript Contracts
- **Technology**: TypeScript interfaces inside the `shared` workspace package.
- **Purpose**: Both the frontend and backend import interfaces (e.g., `Project`, `StoryBible`, `Chapter`) from the same package. This guarantees that API responses on the backend perfectly match the state objects expected by the frontend UI.

### Database and ODM
- **Technology**: MongoDB, Mongoose.
- **Data Model**: The primary entity is the `Project` document. Mongoose enforces strict schema validation for complex, deeply-nested properties like the Story Bible, continuity ledgers, and generation jobs.

## 2. Asynchronous Generation Pipeline

Generating an entire novel requires substantial processing time. Doing this synchronously would cause HTTP timeouts. NovelForge solves this using an asynchronous background architecture:

### Job Queuing (BullMQ & Redis)
- When a user requests to generate chapters, the Express API creates a job and places it into a BullMQ queue.
- BullMQ relies on **Redis** as a fast, in-memory datastore to manage the job list, state tracking, and exponential backoff retry logic.
- After queueing the job, the backend immediately returns a `202 Accepted` response to the frontend, indicating the process has started safely.

### The Background Worker
- A persistent background worker runs independently of the Express request cycle.
- The worker sequentially pulls chapter-generation jobs from the Redis queue.
- It assembles the necessary context (Chapter Outline + Story Bible + Continuity Ledger) and triggers the generative AI services.

### AI Services
- Powered by the OpenAI Node API library.
- NovelForge uses multi-pass prompting. Instead of one massive generation call, it breaks the task into discrete services:
  - `bibleService.ts`: Extracts rules, characters, and lore.
  - `plotService.ts`: Crafts narrative arcs and blueprints.
  - `reviewService.ts`: An automated critic agent that reviews drafted text for continuity and pacing errors.
  - `continuityService.ts`: Extracts new facts from a completed chapter to update the continuity ledger.

## 3. Real-Time Communication

### Socket.io Streaming
- While the background worker processes a chapter, the user needs to know what is happening.
- **QueueEvents**: BullMQ emits progress events (e.g., "Drafting", "Reviewing") within the backend.
- **Socket.io Integration**: The Express server intercepts these events and broadcasts them instantly over WebSocket connections.
- The `socket.io-client` on the frontend receives these events and drives the live progress bar and terminal logs in the Generation Panel.

## 4. Document Export

- **Technology**: `docx` npm library.
- When the user is ready to export, the `GET /api/projects/:id/export` endpoint iterates through all completed chapters in MongoDB.
- It programmatically constructs a Microsoft Word document containing a title page and fully formatted chapter runs, returning a binary buffer for the user to download.

## 5. Deployment and Runtime Structure

NovelForge is designed to run in standard containerized or Node-supported cloud environments:
- **Production Builds**: `npm run build:all` transpiles TypeScript and produces static frontend assets.
- **Custom Server Wrapper**: `server.js` serves as a deployment entry point to initialize health check routes required by environments like Hostinger, before executing the compiled backend code.
- **Environment Variables**: Managed via `.env` files locally and secure configuration vaults in production to protect the MongoDB URI, Redis URI, and OpenAI API Key.
