import { GoogleGenerativeAI } from "@google/generative-ai";

const genAI = new GoogleGenerativeAI(process.env.GEMINI_API_KEY);
const model = genAI.getGenerativeModel({ model: "gemini-3.6-flash" });

export async function extractTask(text) {
  const today = new Date().toISOString().split("T")[0];

  const prompt = `You are a task extraction assistant. Analyze the following message and determine if it contains a task or to-do item.

Return ONLY valid JSON with no markdown formatting:
{ "is_task": boolean, "description": string, "due_date": string or null, "priority": "high" | "medium" | "low" }

Rules:
- Resolve relative dates (e.g. "Friday", "tomorrow", "next Monday") against today's date: ${today}
- Use YYYY-MM-DD format for due_date
- Set is_task to false for greetings, casual chat, or non-actionable messages
- Understand informal Ghanaian English (e.g. "chale" = friend, "make I" = let me)
- priority: "high" for urgent/deadline-critical, "low" for casual/flexible, "medium" otherwise

Message: "${text}"`;

  const result = await model.generateContent(prompt);
  const raw = result.response.text().replace(/```json\n?|\n?```/g, "").trim();
  return JSON.parse(raw);
}
