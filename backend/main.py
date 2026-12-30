import io
import os

from dotenv import load_dotenv
from fastapi import FastAPI, File, HTTPException, UploadFile
from fastapi.middleware.cors import CORSMiddleware
from google import genai
from pydantic import BaseModel, Field
from pypdf import PdfReader

load_dotenv()

app = FastAPI()

# Allow frontend requests from Vercel and local development
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "https://prepzo-ai-interview.vercel.app",
        "http://localhost:5173",
    ],
    allow_credentials=False,
    allow_methods=["*"],
    allow_headers=["*"],
)

MODEL = os.getenv("GEMINI_MODEL", "gemini-2.5-flash")


class Turn(BaseModel):
    q: str
    a: str


class QuestionRequest(BaseModel):
    role: str
    level: str
    history: list[Turn] = Field(default_factory=list, max_length=5)


class ReportRequest(BaseModel):
    role: str
    history: list[Turn] = Field(default_factory=list)


def ask(prompt: str) -> str:
    api_key = os.getenv("GEMINI_API_KEY")

    if not api_key:
        raise HTTPException(
            status_code=500,
            detail="Gemini API key is not configured."
        )

    try:
        client = genai.Client(api_key=api_key)
        response = client.models.generate_content(
            model=MODEL,
            contents=prompt
        )
        return response.text or "No response generated."

    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))


@app.get("/")
def home():
    return {"message": "Prepzo AI Interview API is running!"}


@app.get("/health")
def health():
    return {"status": "healthy"}


@app.post("/api/question")
def generate_question(data: QuestionRequest):
    history_text = "\n".join(
        f"Question: {item.q}\nAnswer: {item.a}"
        for item in data.history
    )

    prompt = f"""
You are a professional interview coach.

Role: {data.role}
Difficulty: {data.level}

Previous interview conversation:
{history_text}

Ask exactly ONE relevant interview question.
Do not give the answer.
Keep the question clear and beginner-friendly.
"""

    return {"text": ask(prompt)}


@app.post("/api/report")
def generate_report(data: ReportRequest):
    history_text = "\n".join(
        f"Question: {item.q}\nAnswer: {item.a}"
        for item in data.history
    )

    prompt = f"""
You are a professional interview evaluator.

Job role: {data.role}

Evaluate this interview:
{history_text}

Provide:
1. Overall performance
2. Strengths
3. Areas to improve
4. Communication feedback
5. Technical knowledge feedback
6. Suggestions for improvement
7. Overall score out of 10

Be supportive and constructive.
"""

    return {"text": ask(prompt)}


@app.post("/api/resume")
async def analyze_resume(file: UploadFile = File(...)):
    if not file.filename.lower().endswith(".pdf"):
        raise HTTPException(
            status_code=400,
            detail="Please upload a PDF resume."
        )

    try:
        content = await file.read()
        pdf = PdfReader(io.BytesIO(content))

        resume_text = "\n".join(
            page.extract_text() or ""
            for page in pdf.pages
        )

        if not resume_text.strip():
            raise HTTPException(
                status_code=400,
                detail="Could not extract text from this PDF."
            )

        prompt = f"""
You are an expert resume reviewer.

Analyze this resume for interview preparation.

Resume:
{resume_text}

Give:
1. Short resume summary
2. Important skills
3. Possible interview questions
4. Areas to improve
5. Suggestions for better preparation
"""

        return {"text": ask(prompt)}

    except HTTPException:
        raise
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))
