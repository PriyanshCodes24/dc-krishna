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
// Vote or switch vote (Atomic update — prevents concurrent VersionError)
router.post("/:id/vote", requireResident, async (req, res) => {
  try {
    const { optionId } = req.body;
    const plotNo = req.resident.plotNo;

    // 1. Ensure poll exists, is open, and optionId belongs to this poll
    const existingPoll = await Poll.findOne({
      _id: req.params.id,
      "options._id": optionId,
    }).lean();

    if (!existingPoll) {
      return res.status(404).json({ error: "Poll or option not found." });
    }
    if (existingPoll.isClosed) {
      return res.status(400).json({ error: "Voting on this poll is closed." });
    }

    // 2. Atomically remove plotNo from all options, then add to the chosen option
    await Poll.updateOne(
      { _id: req.params.id },
      { $pull: { "options.$[].votes": plotNo } },
    );

    const updatedPoll = await Poll.findOneAndUpdate(
      { _id: req.params.id, "options._id": optionId },
      { $addToSet: { "options.$.votes": plotNo } },
      { new: true },
    );

    req.app
      .get("io")
      ?.emit("polls:updated", { type: "updated", poll: updatedPoll });
    res.json(updatedPoll);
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
