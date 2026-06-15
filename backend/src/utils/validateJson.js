import { z } from "zod";

/**
 * Parse and validate JSON string or object against a Zod schema.
 * @param {string|object} input
 * @param {import("zod").ZodSchema} schema
 * @returns {{ data: object|null, error: string|null }}
 */
export function validateJson(input, schema) {
  try {
    const parsed = typeof input === "string" ? JSON.parse(input) : input;
    const result = schema.safeParse(parsed);
    if (!result.success) {
      return { data: null, error: result.error.message };
    }
    return { data: result.data, error: null };
  } catch (err) {
    return { data: null, error: `JSON parse error: ${err.message}` };
  }
}

/**
 * Extract the first JSON object found in a string (e.g. from LLM output).
 * @param {string} text
 * @returns {string|null}
 */
export function extractJsonFromText(text) {
  const match = text.match(/\{[\s\S]*\}/);
  return match ? match[0] : null;
}
