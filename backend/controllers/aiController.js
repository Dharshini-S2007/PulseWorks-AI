const ai = require("../config/gemini");
const logger = require("../utils/logger");

const delay = (ms) =>
  new Promise((resolve) => setTimeout(resolve, ms));

const summarizeTask = async (req, res) => {
  const { description } = req.body;

  if (!description || !description.trim()) {
    logger.warn("Task summarization rejected: description is missing", {
      userId: req.user?._id?.toString()
    });

    return res.status(400).json({
      success: false,
      message: "Task description is required."
    });
  }

  // Maximum 3 attempts
  for (let attempt = 1; attempt <= 3; attempt++) {
    try {
      const response = await ai.models.generateContent({
        model: "gemini-3.5-flash-lite",
        contents: `Summarize this task in 3 to 5 clear bullet points.
        Keep the summary simple and professional.

        Task Description:
        ${description}`
      });

      const summary = response.text;

      if (!summary) {
        throw new Error("Gemini returned an empty response.");
      }

      logger.info("Task summarized successfully using Gemini", {
        userId: req.user?._id?.toString(),
        attempt
      });

      return res.status(200).json({
        success: true,
        message: "Task summarized successfully.",
        summary: summary.trim()
      });

    } catch (error) {
      const is503 =
        error.status === 503 ||
        error.message?.includes('"code":503');

      logger.error(`Gemini attempt ${attempt} failed`, {
        message: error.message,
        status: error.status,
        userId: req.user?._id?.toString(),
        attempt
      });

      if (is503 && attempt < 3) {
        logger.warn("Retrying Gemini request after temporary overload", {
          attempt,
          nextRetryInMs: attempt * 3000
        });

        await delay(attempt * 3000);
        continue;
      }

      return res.status(is503 ? 503 : 500).json({
        success: false,
        message: is503
          ? "Gemini is currently overloaded. Please try again later."
          : "Unable to summarize the task. Please try again."
      });
    }
  }
};

module.exports = { summarizeTask };