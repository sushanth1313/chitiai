# Chitti AI — Personal AI Chatbot

A production-ready, full-stack conversational AI application inspired by ChatGPT and powered by the official **Google Gemini API (`@google/genai`)** with **automatic real-time Google Search grounding**, built with **React + Vite + Tailwind CSS** on the frontend and **Node.js + Express + MongoDB** on the backend.

## Key Features
- **Luminous Lavender-White & Dark UI:** Modern SaaS layout with soft lavender-blue ambient canvas, rounded glassmorphic sidebar, Inter typography, and light/dark theme switching.
- **Real-Time Google Search Grounding:** Automatically detects current-affairs, political officeholders, leadership transitions, and recent tech release queries (`realtimeDetector.js`), retrieves live Google Search results via Gemini's native `googleSearch` tool, prioritizes official government and reliable news domains, and displays clickable **Sources** below answers.
- **Real-Time SSE Streaming:** Smooth token streaming via `/api/ai/stream` with **Stop Generating**, **Copy**, **Regenerate**, Markdown/GFM tables, and syntax-highlighted code blocks.
- **Persistent Multi-Turn History:** MongoDB storage with automatic AI-generated conversation titles, debounced search (`Ctrl + K`), rename, and delete.
- **JWT Authentication:** Secure bcrypt password hashing, JWT protected routes, and strict per-user conversation isolation.
- **Deployment Ready:** Includes `render.yaml` (Render Blueprint), `frontend/vercel.json` (Vercel SPA routing), reverse-proxy trust configuration, and environment templates.

---

## Project Structure
```text
chitti-ai/
├── render.yaml
├── .gitignore
├── README.md
├── backend/
│   ├── config/db.js
│   ├── controllers/ (authController, chatController, aiController)
│   ├── middleware/  (authMiddleware, errorMiddleware)
│   ├── models/      (User, Conversation)
│   ├── routes/      (authRoutes, chatRoutes, aiRoutes)
│   ├── scripts/     (testDetectorUnit, testRealtimeGrounding)
│   ├── services/    (geminiService, realtimeDetector)
│   ├── server.js
│   ├── package.json
│   └── .env.example
└── frontend/
    ├── vercel.json
    ├── index.html
    ├── tailwind.config.js
    ├── vite.config.js
    ├── package.json
    ├── .env.example
    └── src/
        ├── components/
        ├── context/
        ├── hooks/
        ├── pages/
        ├── services/
        └── utils/
```

---

## Local Setup

### Prerequisites
- Node.js `v18+`
- MongoDB (local or MongoDB Atlas)
- Google Gemini API Key (from Google AI Studio)

### 1. Backend
```bash
cd chitti-ai/backend
npm install
cp .env.example .env
```
Edit `backend/.env` with your `MONGODB_URI`, `JWT_SECRET`, and `GEMINI_API_KEY`. Then run:
```bash
npm run dev
```
Verify health check: `GET http://localhost:5000/api/health`

Run verification tests:
```bash
npm run test:detector     # Offline intent-detection unit tests
npm run test:grounding    # Live Gemini + Google Search grounding & streaming tests
```

### 2. Frontend
```bash
cd chitti-ai/frontend
npm install
cp .env.example .env
npm run dev
```
Open `http://localhost:5173`, register an account, and start chatting.

---

## Deployment Guide

### 1. Backend on Render (Option A: Blueprint via `render.yaml`)
1. Push `chitti-ai/` to a GitHub repository.
2. In **Render**, click **New + -> Blueprint**, select your repo, and Render will automatically read `render.yaml`.
3. Fill in the prompted environment variables:
   - `MONGODB_URI`: Your MongoDB Atlas connection string
   - `GEMINI_API_KEY`: Your Google Gemini API key
   - `GROQ_API_KEY`: Your Groq API key (automatic fallback + selectable Groq model)
   - `CLIENT_URL`: Your Vercel frontend URL (`https://chitiai-nine.vercel.app`)
4. Deploy and copy your live Render backend URL (e.g., `https://chitiai.onrender.com`).

*(Option B: Manual Web Service — Root Directory: `backend`, Build Command: `npm install`, Start Command: `npm start`, Health Check Path: `/api/health`.)*

### 2. Frontend on Vercel
1. In **Vercel**, click **Add New Project** and import the same GitHub repository.
2. Configure:
   - **Root Directory:** `frontend`
   - **Framework Preset:** `Vite`
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add Environment Variable:
   - `VITE_API_URL=https://chitiai.onrender.com/api`
4. Deploy! `frontend/vercel.json` automatically handles SPA route rewrites for `/login` and `/register`.
5. Ensure `CLIENT_URL` on Render matches `https://chitiai-nine.vercel.app`.

---

## API Reference
| Method | Endpoint | Auth | Description |
| :--- | :--- | :---: | :--- |
| `GET` | `/api/health` | No | Service health check |
| `POST` | `/api/auth/register` | No | Register a new user |
| `POST` | `/api/auth/login` | No | Authenticate and receive JWT |
| `GET` | `/api/auth/me` | Yes | Get current authenticated user |
| `GET` | `/api/chats` | Yes | List/search user's conversations |
| `POST` | `/api/chats` | Yes | Create a new conversation |
| `GET` | `/api/chats/:id` | Yes | Get full conversation & messages |
| `PUT` | `/api/chats/:id` | Yes | Rename or update conversation |
| `DELETE` | `/api/chats/:id` | Yes | Delete a conversation |
| `POST` | `/api/ai/chat` | Yes | Send message (non-streaming + auto grounding) |
| `POST` | `/api/ai/stream` | Yes | Stream Gemini response via SSE + auto grounding |
