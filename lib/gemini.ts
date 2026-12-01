import { GoogleGenAI } from "@google/genai";
import { cfg } from "./config";

let client: { key: string; ai: GoogleGenAI } | null = null;

/** Returns parsed JSON or null on any failure (no key, timeout, bad JSON). One retry, 15 s timeout each. */
export async function geminiJson<T>(o: { system: string; prompt: string; schema: object; temperature: number }): Promise<T | null> {
  const c = cfg();
  if (!c.geminiKey) return null;
  if (!client || client.key !== c.geminiKey) client = { key: c.geminiKey, ai: new GoogleGenAI({ apiKey: c.geminiKey, apiVersion: "v1beta" }) };
  for (let attempt = 0; attempt < 2; attempt++) {
    const ctl = new AbortController();
    const timer = setTimeout(() => ctl.abort(), 15000);
    try {
      const res = await client.ai.models.generateContent({
        model: c.geminiModel,
        contents: o.prompt,
        config: {
          systemInstruction: o.system,
          responseMimeType: "application/json",
          responseJsonSchema: o.schema,
          temperature: o.temperature,
          abortSignal: ctl.signal,
        },
      });
      const text = res.text;
      if (text) return JSON.parse(text) as T;
    } catch (e) {
      console.error("gemini call failed", String((e as Error).message).slice(0, 200)); // no prompt or reply text
      /* retry once, then fall back */
    } finally {
      clearTimeout(timer);
    }
  }
  return null;
}
