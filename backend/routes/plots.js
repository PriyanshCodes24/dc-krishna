const express = require("express");
const Plot = require("../models/Plot");
const requireAdmin = require("../middleware/adminAuth");
const { normalizePlotNo, isValidKrishnaFormat } = require("../utils/plotHelper");

const router = express.Router();

router.get("/", async (req, res) => {
  try {
    const plots = await Plot.find().lean();
    plots.sort((a, b) =>
      a.plotNo.localeCompare(b.plotNo, undefined, { numeric: true })
    );
    res.json(plots);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/", requireAdmin, async (req, res) => {
  try {
    const normalized = normalizePlotNo(req.body.plotNo || "");
    if (!isValidKrishnaFormat(normalized)) {
      return res.status(400).json({
        error: "Only Krishna wing plots (A1–A50 or B1–B130) are allowed.",
      });
    }

    const exists = await Plot.findOne({ plotNo: normalized });
    if (exists) {
      return res
        .status(400)
        .json({ error: `Plot ${normalized} already exists.` });
    }

    const plot = await Plot.create({
      ...req.body,
      plotNo: normalized,
    });
    res.status(201).json(plot);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Edit an existing plot (Admin only)
router.put("/:id", requireAdmin, async (req, res) => {
  try {
    const updates = { ...req.body };
    delete updates.passwordHash; // Never overwrite password hash from edit form

    if (updates.plotNo) {
      const normalized = normalizePlotNo(updates.plotNo);
      if (!isValidKrishnaFormat(normalized)) {
        return res.status(400).json({
          error: "Only Krishna wing plots (A1–A50 or B1–B130) are allowed.",
        });
      }
      const duplicate = await Plot.findOne({
        plotNo: normalized,
        _id: { $ne: req.params.id },
      });
      if (duplicate) {
        return res
          .status(400)
          .json({ error: `Plot ${normalized} already exists.` });
      }
      updates.plotNo = normalized;
    }

    const updated = await Plot.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true }
    );

    if (!updated) {
      return res.status(404).json({ error: "Plot not found." });
    }

    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    const deleted = await Plot.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: "Plot not found." });
    }
    res.json({ message: "Plot deleted.", id: req.params.id });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;