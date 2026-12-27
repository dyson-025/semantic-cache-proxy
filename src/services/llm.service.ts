
import OpenAI from "openai";
import { LLMProviderError } from "../errors/service-errors.js";

let client: OpenAI | undefined;

function getClient(): OpenAI {
  if (!client) {
    const apiKey = process.env.GROQ_API_KEY;

    if (!apiKey) {
      throw new LLMProviderError(
        "LLM provider is not configured"
      );
    }

    client = new OpenAI({
      apiKey,
      baseURL: "https://api.groq.com/openai/v1",
      timeout: 30_000,
      maxRetries: 0
    });
  }

  return client;
}

export interface ChatMessage {
  role: "system" | "user" | "assistant";
  content: string;
}

export interface GenerationOptions {
  temperature?: number;
  top_p?: number;
  max_tokens?: number;
  seed?: number;
}

export async function generateResponse(
  model: string,
  messages: ChatMessage[],
  options: GenerationOptions = {}
) {
  try {
    const groq = getClient();

    return await groq.chat.completions.create({
      model,
      messages,
      ...options
    });
  } catch {
    throw new LLMProviderError();
  }
}
