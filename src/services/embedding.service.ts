import { EmbeddingError } from "../errors/service-errors.js";

const OLLAMA_URL = "http://127.0.0.1:11434";
const EMBEDDING_MODEL = "nomic-embed-text";
const EMBEDDING_TIMEOUT_MS = 15_000;
const EXPECTED_DIMENSIONS = 768;

interface EmbeddingResponse {
  model: string;
  embeddings: number[][];
}

export async function generateEmbedding(text: string): Promise<number[]> {
  try {
    const response = await fetch(`${OLLAMA_URL}/api/embed`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({
        model: EMBEDDING_MODEL,
        input: text
      }),
      signal: AbortSignal.timeout(EMBEDDING_TIMEOUT_MS)
    });

    if (!response.ok) {
      throw new EmbeddingError();
    }

    const data = (await response.json()) as EmbeddingResponse;
    const embedding = data.embeddings?.[0];

    if (
      !Array.isArray(embedding) ||
      embedding.length !== EXPECTED_DIMENSIONS ||
      !embedding.every(
        (value) => typeof value === "number" && Number.isFinite(value)
      )
    ) {
      throw new EmbeddingError("Invalid embedding response from Ollama");
    }

    return embedding;

  } catch (error) {
    if (error instanceof EmbeddingError) {
      throw error;
    }

    throw new EmbeddingError();
  }
}
