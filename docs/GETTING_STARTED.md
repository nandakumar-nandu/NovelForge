# Getting Started with NovelForge

Welcome to NovelForge! This guide is designed for beginners and will walk you step-by-step through setting up the application on your own computer.

## 🛠️ Prerequisites

Before you begin, ensure you have the following installed on your system:

1. **Node.js (v18 or higher)**: Required to run the application. [Download Node.js](https://nodejs.org/)
2. **MongoDB**: Required for saving projects, characters, and manuscripts. You can use the free cloud version ([MongoDB Atlas](https://www.mongodb.com/cloud/atlas)) or install it locally.
3. **Redis**: Required for managing the background AI generation queues. You can use a free cloud version ([Upstash Redis](https://upstash.com/)) or install it locally (e.g., via Docker or Windows WSL).
4. **OpenAI API Key**: Required for AI generation. You will need a funded OpenAI developer account. [Get an API Key](https://platform.openai.com/api-keys)

## 📦 Step 1: Installation

1. Open your terminal or command prompt.
2. Navigate to the folder where you downloaded or cloned NovelForge.
3. Install all the required dependencies across the workspace by running:

```bash
npm run install:all
```

*This command automatically installs the dependencies for the frontend, backend, and shared libraries.*

## 🔐 Step 2: Environment Configuration

NovelForge needs your database connections and API keys to work properly.

1. Navigate to the `backend` folder.
2. Find the file named `.env.example` and duplicate it.
3. Rename the duplicated file to exactly `.env`.
4. Open the `.env` file in a text editor and update the following values:

```env
# Your MongoDB connection string (local or cloud)
MONGODB_URI=mongodb://localhost:27017/novelforge

# Your Redis connection string (local or cloud)
REDIS_URL=redis://localhost:6379

# A secret string used for securing user login sessions
JWT_SECRET=create_a_random_secure_password_here

# Your OpenAI API Key (starts with 'sk-')
OPENAI_API_KEY=sk-your-api-key-here
```

> [!WARNING]
> Never share your `.env` file or commit it to GitHub. It contains sensitive credentials!

## 🚀 Step 3: Start the Application

Once your dependencies are installed and your `.env` file is configured, you are ready to start NovelForge.

1. Return to the root folder of the project in your terminal.
2. Run the start command:

```bash
npm run dev:all
```

*This command uses a tool called `concurrently` to start the backend server and the frontend interface at the same time.*

3. If everything is successful, you will see output indicating that the backend is running (typically on port 5000) and the frontend is available at `http://localhost:5173`.
4. Open your web browser and navigate to the frontend URL to view the NovelForge login screen!

## ✅ Next Steps

Congratulations! You have successfully installed and launched NovelForge. 

To learn how to create your first project, structure your story, and generate chapters, please proceed to the **[User Guide](USER_GUIDE.md)**.
