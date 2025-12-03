import { GoogleGenerativeAI } from "@google/generative-ai";

const geminiKey = import.meta.env.VITE_GEMINI_API_KEY;
export const genAI = new GoogleGenerativeAI(geminiKey);

export async function analyzeEntry(content, role = "user") {
  if (!content?.trim()) return { summary: "", negative: false };

  let prompt = "";

  if (role === "admin") {
    prompt = `
  Summarize system-wide user activity trends from these diary entries:
  "${content}"

  Return ONLY JSON like:
  {"summary": "...", "negative": false}
      `;
    } else {
      prompt = `
  Analyze this diary entry for emotional support and daily reflections:
  "${content}"

  Return ONLY JSON like:
  {"summary": "supportive feedback and suggestions", "negative": true or false}
      `;
    }

  try {
    const model = genAI.getGenerativeModel({ model: "gemini-2.5-flash" });
    const result = await model.generateContent(prompt);
    let text = result.response.text().trim();

    text = text.replace(/^```json\s*/, "").replace(/```$/, "");

    try {
      return JSON.parse(text);
    } catch (err) {
      console.warn("⚠️ Gemini returned invalid JSON:", text);
      return { summary: "", negative: false };
    }
  } catch (err) {
    console.error("❌ Gemini analyzeEntry error:", err);
    return { summary: "", negative: false };
  }
}



