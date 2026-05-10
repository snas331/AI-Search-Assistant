import os
import httpx
from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware
from pydantic import BaseModel, Field

app = FastAPI(title="AI Search API", version="0.1.0")

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_methods=["*"],
    allow_headers=["*"],
)


# ── Схемы данных ──────────────────────────────────────────────────────────────

class SearchInput(BaseModel):
    query: str = Field(..., min_length=1, description="Поисковый запрос пользователя")
    max_results: int = Field(default=5, description="Максимальное количество результатов")


class WebResult(BaseModel):
    title: str
    url: str
    content: str
    score: float | None = None


class SearchOutput(BaseModel):
    answer: str
    query: str
    results: list[WebResult]


class HealthStatus(BaseModel):
    status: str


# ── Эндпоинты ─────────────────────────────────────────────────────────────────

@app.get("/api/healthz", response_model=HealthStatus)
async def health_check():
    return HealthStatus(status="ok")


@app.post("/api/search", response_model=SearchOutput)
async def search(body: SearchInput):
    tavily_api_key = os.environ.get("TAVILY_API_KEY")
    groq_api_key = os.environ.get("GROQ_API_KEY")

    if not tavily_api_key or not groq_api_key:
        raise HTTPException(status_code=500, detail="Missing API keys: TAVILY_API_KEY or GROQ_API_KEY")

    # ── Шаг 1: поиск в интернете через Tavily ─────────────────────────────────
    async with httpx.AsyncClient(timeout=30.0) as client:
        tavily_response = await client.post(
            "https://api.tavily.com/search",
            json={
                "api_key": tavily_api_key,
                "query": body.query,
                "max_results": body.max_results,
                "include_answer": False,
                "search_depth": "basic",
            },
        )

    if tavily_response.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail=f"Tavily search failed: {tavily_response.text}"
        )

    tavily_data = tavily_response.json()
    raw_results: list[dict] = tavily_data.get("results", [])

    # ── Шаг 2: формируем контекст для LLM ────────────────────────────────────
    context_text = "\n\n".join(
        f"[{i + 1}] {r['title']}\n{r['url']}\n{r['content']}"
        for i, r in enumerate(raw_results)
    )

    system_prompt = (
        "You are a knowledgeable AI assistant. Answer the user's question based on the "
        "web search results provided below. Be concise, accurate, and helpful. "
        "Cite sources using [1], [2], etc. notation when referencing specific results. "
        "If the results don't contain enough information, say so honestly.\n\n"
        f"Web search results:\n{context_text}"
    )

    # ── Шаг 3: генерация ответа через Groq ───────────────────────────────────
    async with httpx.AsyncClient(timeout=30.0) as client:
        groq_response = await client.post(
            "https://api.groq.com/openai/v1/chat/completions",
            headers={
                "Authorization": f"Bearer {groq_api_key}",
                "Content-Type": "application/json",
            },
            json={
                "model": "llama-3.3-70b-versatile",
                "messages": [
                    {"role": "system", "content": system_prompt},
                    {"role": "user", "content": body.query},
                ],
                "temperature": 0.5,
                "max_tokens": 1024,
            },
        )

    if groq_response.status_code != 200:
        raise HTTPException(
            status_code=502,
            detail=f"Groq API failed: {groq_response.text}"
        )

    groq_data = groq_response.json()
    answer = groq_data["choices"][0]["message"]["content"]

    # ── Шаг 4: возвращаем результат ──────────────────────────────────────────
    results = [
        WebResult(
            title=r["title"],
            url=r["url"],
            content=r["content"],
            score=r.get("score"),
        )
        for r in raw_results
    ]

    return SearchOutput(answer=answer, query=body.query, results=results)
