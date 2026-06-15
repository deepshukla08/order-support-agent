import express from "express";
import { runSupportGraph } from "../graph/supportGraph.js";
import { logger } from "../utils/logger.js";
import { trimHistory } from "../utils/trimHistory.js";

const router = express.Router();

/**
 * POST /api/support/run
 * Body: { message: string }
 * Response: { success, finalResponse, events, state }
 */
router.post("/run", async (req, res) => {
  const { message, conversationId, conversationHistory, previousEntities } =
    req.body;

  if (!message || typeof message !== "string" || message.trim() === "") {
    return res
      .status(400)
      .json({ success: false, error: "message is required" });
  }

  const history = trimHistory(
    Array.isArray(conversationHistory) ? conversationHistory : [],
  );
  const prevEntities =
    previousEntities && typeof previousEntities === "object"
      ? previousEntities
      : null;

  try {
    logger.info(
      `[Support Run] conversationId=${conversationId} message="${message}"`,
    );
    const result = await runSupportGraph(
      message.trim(),
      conversationId,
      history,
      prevEntities,
    );
    res.json({ success: true, ...result });
  } catch (err) {
    logger.error("[Support Run] error:", err);
    res.status(500).json({ success: false, error: "Internal server error" });
  }
});

export default router;
