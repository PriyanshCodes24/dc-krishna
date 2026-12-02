const express = require("express");
const Suggestion = require("../models/Suggestion");
const requireAdmin = require("../middleware/adminAuth");
const requireResident = require("../middleware/residentAuth");

const router = express.Router();

// Get suggestions (Admin gets all; signed-in resident gets ONLY their own plot's)
router.get("/", async (req, res) => {
  try {
    const adminPin = req.headers["x-admin-pin"];
    if (
      adminPin &&
      process.env.ADMIN_PIN &&
      adminPin === process.env.ADMIN_PIN
    ) {
      const allSuggestions = await Suggestion.find()
        .sort({ createdAt: -1 })
        .lean();
      return res.json(allSuggestions);
    }

    return requireResident(req, res, async () => {
      try {
        const mySuggestions = await Suggestion.find({
          plotNo: req.resident.plotNo,
        })
          .sort({ createdAt: -1 })
          .lean();
        res.json(mySuggestions);
      } catch (err) {
        res.status(500).json({ error: err.message });
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Submit a private suggestion (Verified resident only)
router.post("/", requireResident, async (req, res) => {
  try {
    const { category, message } = req.body;
    if (!message || !message.trim()) {
      return res
        .status(400)
        .json({ error: "Please write your suggestion details." });
    }

    const allowedCategories = [
      "Water",
      "Streetlight",
      "Cleanliness",
      "Security",
      "Other",
    ];
    const cleanCategory = allowedCategories.includes(category)
      ? category
      : "Other";

    const suggestion = await Suggestion.create({
      plotNo: req.resident.plotNo,
      category: cleanCategory,
      message: message.trim(),
    });

    req.app.get("io")?.emit("suggestions:updated", {
      type: "created",
      suggestion,
      plotNo: suggestion.plotNo,
    });

    res.status(201).json(suggestion);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Update status and/or official committee reply (Admin only)
router.patch("/:id", requireAdmin, async (req, res) => {
  try {
    const { status, adminReply } = req.body;
    const updates = {};

    const allowedStatuses = ["Received", "In Progress", "Resolved"];
    if (status && allowedStatuses.includes(status)) {
      updates.status = status;
    }
    if (typeof adminReply === "string") {
      updates.adminReply = adminReply.trim();
    }

    const updated = await Suggestion.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true },
    );

    if (!updated) {
      return res.status(404).json({ error: "Suggestion not found." });
    }

    req.app.get("io")?.emit("suggestions:updated", {
      type: "updated",
      suggestion: updated,
      plotNo: updated.plotNo,
    });

    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete a suggestion (Admin only)
router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    const deleted = await Suggestion.findByIdAndDelete(req.params.id);

    if (!deleted) {
      return res.status(404).json({ error: "Suggestion not found." });
    }

    req.app.get("io")?.emit("suggestions:updated", {
      type: "deleted",
      id: deleted._id.toString(),
      plotNo: deleted.plotNo,
    });

    res.json({ message: "Suggestion deleted.", id: deleted._id });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;