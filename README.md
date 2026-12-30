# AI Interviewer (local setup)
Needs Python 3.10+, Node.js 20+, and a Gemini API key from https://aistudio.google.com/apikey

## Terminal 1: backend
    cd backend
    python -m venv venv
    venv\Scripts\activate          # Windows
    source venv/bin/activate       # Mac/Linux
    pip install -r requirements.txt
    copy .env.example .env         # Windows (Mac/Linux: cp .env.example .env)
Put your key in .env, then:
    uvicorn main:app --reload

## Terminal 2: frontend
    cd frontend
    npm install
    npm run dev
Open http://localhost:5173 in Chrome.

This is for local use. Before putting it online, add login and per-user rate limits.
