
import { pool } from "../plugins/postgres.js";
import { DatabaseError } from "../errors/service-errors.js";

export interface CacheEntry {
  prompt: string;
  embedding: number[];
  response: string;
  model: string;
  generationConfig: Record<string, number | null>;
}

export async function saveCache(entry: CacheEntry) {
  const embeddingString = JSON.stringify(entry.embedding);

  try {
    await pool.query(
      `
      INSERT INTO semantic_cache
        (prompt, embedding, response, model, generation_config)
      VALUES
        ($1, $2::vector, $3, $4, $5::jsonb)
      `,
      [
        entry.prompt,
        embeddingString,
        entry.response,
        entry.model,
        JSON.stringify(entry.generationConfig)
      ]
    );
  } catch (error) {
    throw new DatabaseError();
  }
}



export async function findSimilarCache(
  embedding: number[],
  model: string,
  generationConfig: Record<string, number | null>
) {
  const embeddingString = JSON.stringify(embedding);

  try {
    const result = await pool.query(
      `
      SELECT
        prompt,
        response,
        1 - (embedding <=> $1::vector) AS similarity
      FROM semantic_cache
      WHERE model = $2
        AND generation_config = $3::jsonb
      ORDER BY embedding <=> $1::vector
      LIMIT 1
      `,
      [
        embeddingString,
        model,
        JSON.stringify(generationConfig)
      ]
    );

    const candidate = result.rows[0];

    if (!candidate) return null;

    return {
      ...candidate,
      similarity: Number(candidate.similarity)
    };
  } catch (error) {
    throw new DatabaseError();
  }
}



export async function deleteExpiredCache(expiryHours = 24) {
  try {
    const result = await pool.query(
      `
      DELETE FROM semantic_cache
      WHERE created_at < NOW() - ($1 * INTERVAL '1 hour')
      `,
      [expiryHours]
    );

    return result.rowCount;
  } catch (error) {
    throw new DatabaseError();
  }
}
