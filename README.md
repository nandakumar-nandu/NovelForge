<div align="center">
  <img src="assets/Banner.png" alt="NovelForge Banner" width="100%"/>
</div>

<br />

NovelForge is an AI-powered workspace for creating full-length novels. Instead of relying on single-shot prompts that lead to continuity drift and character inconsistencies, NovelForge uses a structured, queue-based multi-agent pipeline to generate context-continuous chapters that strictly adhere to a central "Story Bible."

## 🌐 Live Demo

Experience the live deployment of NovelForge:

🔗 **[https://www.novelforge.nanduverse.com](https://www.novelforge.nanduverse.com)**

> [!TIP]
> Click **"Explore Demo Sandbox"**

---

## 🌟 Core Features

- **Centralized Story Bible**: AI-assisted extraction and maintenance of world rules, locations, and character profiles.
- **Narrative Outlining**: Automatically generated master plot structures and detailed scene-by-scene blueprints.
- **Asynchronous Chapter Writing**: Long-running background worker (BullMQ) ensures generation continues even if your browser closes.
- **Continuity Ledger**: Auto-tracks factual changes (deaths, injuries, reveals) across chapters to prevent AI hallucinations and drift.
- **Real-Time Monitoring**: Live generation progress streamed to your dashboard via Socket.io.
- **Manuscript Editor & Export**: Read, manually edit, regenerate individual chapters, and export directly to DOCX format.

---

## 📚 Documentation

Detailed documentation is available in the `docs` folder:

- **[Getting Started](docs/GETTING_STARTED.md)**: Beginner installation and first-run instructions.
- **[User Guide](docs/USER_GUIDE.md)**: How to navigate the dashboard, generate a Story Bible, build outlines, and write your novel.
- **[Architecture](docs/ARCHITECTURE.md)**: Deep dive into the frontend, backend, AI pipeline, and queue architecture.
- **[Development](docs/DEVELOPMENT.md)**: Setup instructions for developers, environment variables, and local scripts.
- **[Deployment](docs/DEPLOYMENT.md)**: Production configurations for hosting the platform.

---

## 🚀 Quick Start (Local Development)

To run NovelForge locally on your machine, you will need **Node.js (v18+)**, **MongoDB**, and **Redis**. 

1. **Install Dependencies**:
   ```bash
   npm run install:all
   ```

2. **Configure Environment Variables**:
   Duplicate `backend/.env.example` as `backend/.env` and insert your OpenAI API key and local database credentials.

3. **Start the Application**:
   ```bash
   npm run dev:all
   ```
   *This starts both the Vite frontend and Express backend concurrently.*

For a comprehensive, step-by-step setup tutorial, please refer to the **[Getting Started Guide](docs/GETTING_STARTED.md)**.
