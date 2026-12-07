const express = require("express");
const UsefulNumber = require("../models/UsefulNumber");
const requireAdmin = require("../middleware/adminAuth");

const router = express.Router();

const CATEGORY_ORDER = {
  Emergency: 1,
  Society: 2,
  Maintenance: 3,
  "Local Services": 4,
};

// Get all useful numbers (public to all residents)
router.get("/", async (req, res) => {
  try {
    const items = await UsefulNumber.find().lean();
    items.sort((a, b) => {
      const catDiff =
        (CATEGORY_ORDER[a.category] || 99) - (CATEGORY_ORDER[b.category] || 99);
      if (catDiff !== 0) return catDiff;
      return a.role.localeCompare(b.role);
    });
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add a useful number (Admin only)
router.post("/", requireAdmin, async (req, res) => {
  try {
    const name = req.body.name?.trim() || "";
    const role = req.body.role?.trim() || "";
    const phone = req.body.phone?.trim() || "";
    const category = req.body.category || "Maintenance";
    const notes = req.body.notes?.trim() || "";

    if (!name || !role || !phone) {
      return res
        .status(400)
        .json({ error: "Name, Role/Service, and Phone Number are required." });
    }

    const created = await UsefulNumber.create({
      name,
      role,
      category,
      phone,
      notes,
    });
    res.status(201).json(created);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Edit a useful number (Admin only)
router.put("/:id", requireAdmin, async (req, res) => {
  try {
    const updates = {};
    if (req.body.name !== undefined) updates.name = req.body.name.trim();
    if (req.body.role !== undefined) updates.role = req.body.role.trim();
    if (req.body.category !== undefined) updates.category = req.body.category;
    if (req.body.phone !== undefined) updates.phone = req.body.phone.trim();
    if (req.body.notes !== undefined) updates.notes = req.body.notes.trim();

    const updated = await UsefulNumber.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true },
    );

    if (!updated) {
      return res.status(404).json({ error: "Contact not found." });
    }
    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete a useful number (Admin only)
router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    const deleted = await UsefulNumber.findByIdAndDelete(req.params.id);
    if (!deleted) {
      return res.status(404).json({ error: "Contact not found." });
    }
    res.json({ message: "Contact deleted.", id: req.params.id });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
