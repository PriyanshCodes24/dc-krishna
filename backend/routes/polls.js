const express = require("express");
const Poll = require("../models/Poll");
const requireAdmin = require("../middleware/adminAuth");
const requireResident = require("../middleware/residentAuth");

const router = express.Router();

// Get all polls (newest first)
router.get("/", async (req, res) => {
  try {
    const polls = await Poll.find().sort({ createdAt: -1 }).lean();
    res.json(polls);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Create a new poll (Admin only)
router.post("/", requireAdmin, async (req, res) => {
  try {
    const { question, description, options } = req.body;
    if (!question || !question.trim()) {
      return res.status(400).json({ error: "Poll question is required." });
    }

    const cleanOptions = (options || [])
      .map((opt) => (typeof opt === "string" ? opt.trim() : opt?.text?.trim()))
      .filter(Boolean)
      .map((text) => ({ text, votes: [] }));

    if (cleanOptions.length < 2) {
      return res
        .status(400)
        .json({ error: "Please provide at least 2 valid options." });
    }

    const poll = await Poll.create({
      question: question.trim(),
      description: description ? description.trim() : "",
      options: cleanOptions,
    });

    req.app.get("io")?.emit("polls:updated", { type: "created", poll });
    res.status(201).json(poll);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Vote or switch vote (One vote per verified Krishna plot)
router.post("/:id/vote", requireResident, async (req, res) => {
  try {
    const { optionId } = req.body;
    const plotNo = req.resident.plotNo;

    const poll = await Poll.findById(req.params.id);
    if (!poll) return res.status(404).json({ error: "Poll not found." });
    if (poll.isClosed) {
      return res.status(400).json({ error: "Voting on this poll is closed." });
    }

    const targetOption = poll.options.id(optionId);
    if (!targetOption) {
      return res.status(400).json({ error: "Selected option not found." });
    }

    // Remove this plot's previous vote from all options, then add to chosen option
    poll.options.forEach((opt) => {
      opt.votes = opt.votes.filter((p) => p !== plotNo);
    });
    targetOption.votes.push(plotNo);

    await poll.save();

    req.app.get("io")?.emit("polls:updated", { type: "updated", poll });
    res.json(poll);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete a poll (Admin only)
router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    const deleted = await Poll.findByIdAndDelete(req.params.id);
    if (!deleted) return res.status(404).json({ error: "Poll not found." });
    req.app
      .get("io")
      ?.emit("polls:updated", { type: "deleted", id: req.params.id });
    res.json({ message: "Poll deleted.", id: req.params.id });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Close or reopen poll (Admin only)
router.patch("/:id/toggle-close", requireAdmin, async (req, res) => {
  try {
    const poll = await Poll.findById(req.params.id);
    if (!poll) return res.status(404).json({ error: "Poll not found." });

    poll.isClosed = !poll.isClosed;
    await poll.save();

    req.app.get("io")?.emit("polls:updated", { type: "updated", poll });
    res.json(poll);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
