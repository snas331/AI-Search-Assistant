import { Router, type IRouter } from "express";
import { SearchBody, SearchResponse } from "@workspace/api-zod";
import { logger } from "../lib/logger";

const router: IRouter = Router();

router.post("/search", async (req, res): Promise<void> => {
  const parsed = SearchBody.safeParse(req.body);
  if (!parsed.success) {
    res.status(400).json({ error: parsed.error.message });
    return;
  }

  const { query, max_results = 5 } = parsed.data;

  const tavilyApiKey = process.env.TAVILY_API_KEY;
  const groqApiKey = process.env.GROQ_API_KEY;

  if (!tavilyApiKey || !groqApiKey) {
    req.log.error("Missing TAVILY_API_KEY or GROQ_API_KEY");
    res.status(500).json({ error: "Server configuration error: missing API keys" });
    return;
  }

  req.log.info({ query }, "Starting AI search");

  let tavilyResults: Array<{ title: string; url: string; content: string; score?: number }> = [];

  try {
    const tavilyRes = await fetch("https://api.tavily.com/search", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        api_key: tavilyApiKey,
        query,
        max_results,
        include_answer: false,
        search_depth: "basic",
      }),
    });

    if (!tavilyRes.ok) {
      const errText = await tavilyRes.text();
      req.log.error({ status: tavilyRes.status, body: errText }, "Tavily search failed");
      res.status(500).json({ error: "Web search failed" });
      return;
    }

    const tavilyData = (await tavilyRes.json()) as {
      results: Array<{ title: string; url: string; content: string; score?: number }>;
    };
    tavilyResults = tavilyData.results ?? [];
  } catch (err) {
    req.log.error({ err }, "Tavily request threw");
    res.status(500).json({ error: "Web search request failed" });
    return;
  }

  req.log.info({ count: tavilyResults.length }, "Tavily results received");

  const contextText = tavilyResults
    .map((r, i) => `[${i + 1}] ${r.title}\n${r.url}\n${r.content}`)
    .join("\n\n");

  const systemPrompt = `You are a knowledgeable AI assistant. Answer the user's question based on the web search results provided below. Be concise, accurate, and helpful. Cite sources using [1], [2], etc. notation when referencing specific results. If the results don't contain enough information, say so honestly.

Web search results:
${contextText}`;

  let aiAnswer = "";

  try {
    const groqRes = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${groqApiKey}`,
      },
      body: JSON.stringify({
        model: "llama-3.3-70b-versatile",
        messages: [
          { role: "system", content: systemPrompt },
          { role: "user", content: query },
        ],
        temperature: 0.5,
        max_tokens: 1024,
      }),
    });

    if (!groqRes.ok) {
      const errText = await groqRes.text();
      req.log.error({ status: groqRes.status, body: errText }, "Groq API failed");
      res.status(500).json({ error: "AI generation failed" });
      return;
    }

    const groqData = (await groqRes.json()) as {
      choices: Array<{ message: { content: string } }>;
    };

    aiAnswer = groqData.choices?.[0]?.message?.content ?? "No answer generated.";
  } catch (err) {
    req.log.error({ err }, "Groq request threw");
    res.status(500).json({ error: "AI generation request failed" });
    return;
  }

  req.log.info("AI answer generated successfully");

  const response = SearchResponse.parse({
    answer: aiAnswer,
    query,
    results: tavilyResults.map((r) => ({
      title: r.title,
      url: r.url,
      content: r.content,
      score: r.score ?? null,
    })),
  });

  res.json(response);
});

export default router;
