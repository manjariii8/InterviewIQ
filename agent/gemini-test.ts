import { GoogleGenAI } from "@google/genai";
import { resolve } from "node:path";

process.loadEnvFile(resolve(process.cwd(), ".env.local"));

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY!,
});

async function main() {
  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents: "What is 2 + 2? Explain in one sentence.",
  });

  console.log("Gemini response:", response.text);
}

main().catch(console.error);