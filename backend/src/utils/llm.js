import { ChatOpenAI } from "@langchain/openai";
import { ChatAnthropic } from "@langchain/anthropic";

/**
 * Get a configured LLM instance.
 * @param {{ provider?: string, level?: "fast"|"smart", temperature?: number }} options
 * @returns {ChatOpenAI | ChatAnthropic}
 */
export function getLLM({ provider, level = "fast", temperature = 0.3 } = {}) {
  const resolvedProvider = provider ?? process.env.DEFAULT_PROVIDER ?? "openai";

  if (resolvedProvider === "anthropic") {
    const model =
      level === "smart"
        ? (process.env.ANTHROPIC_SMART_MODEL ?? "claude-3-5-sonnet-latest")
        : (process.env.ANTHROPIC_FAST_MODEL ?? "claude-3-5-haiku-latest");

    return new ChatAnthropic({
      model,
      temperature,
      apiKey: process.env.ANTHROPIC_API_KEY,
    });
  }

  // Default: openai
  const model =
    level === "smart"
      ? (process.env.OPENAI_SMART_MODEL ?? "gpt-4o")
      : (process.env.OPENAI_FAST_MODEL ?? "gpt-4o-mini");

  return new ChatOpenAI({
    model,
    temperature,
    apiKey: process.env.OPENAI_API_KEY,
  });
}
