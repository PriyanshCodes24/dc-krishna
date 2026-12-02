const express = require("express");
const Complaint = require("../models/Complaint");
const requireAdmin = require("../middleware/adminAuth");
const requireResident = require("../middleware/residentAuth");

const router = express.Router();

// Get complaints (Admin gets all; signed-in resident gets ONLY their own plot's)
router.get("/", async (req, res) => {
  try {
    const adminPin = req.headers["x-admin-pin"];
    if (
      adminPin &&
      process.env.ADMIN_PIN &&
      adminPin === process.env.ADMIN_PIN
    ) {
      const allComplaints = await Complaint.find()
        .sort({ createdAt: -1 })
        .lean();
      return res.json(allComplaints);
    }

    return requireResident(req, res, async () => {
      try {
        const myComplaints = await Complaint.find({
          plotNo: req.resident.plotNo,
        })
          .sort({ createdAt: -1 })
          .lean();
        res.json(myComplaints);
      } catch (err) {
        res.status(500).json({ error: err.message });
      }
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Submit a private complaint (Verified resident only)
router.post("/", requireResident, async (req, res) => {
  try {
    const { category, message } = req.body;
    if (!message || !message.trim()) {
      return res
        .status(400)
        .json({ error: "Please write your complaint details." });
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

    const complaint = await Complaint.create({
      plotNo: req.resident.plotNo,
      category: cleanCategory,
      message: message.trim(),
    });

    req.app.get("io")?.emit("complaints:updated", {
      type: "created",
      complaint,
      plotNo: complaint.plotNo,
    });

    res.status(201).json(complaint);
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

    const updated = await Complaint.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true },
    );

    if (!updated) {
      return res.status(404).json({ error: "Complaint not found." });
    }

    req.app.get("io")?.emit("complaints:updated", {
      type: "updated",
      complaint: updated,
      plotNo: updated.plotNo,
    });

    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete a complaint (Admin only)
router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    const deleted = await Complaint.findByIdAndDelete(req.params.id);

    if (!deleted) {
      return res.status(404).json({ error: "Complaint not found." });
    }

    req.app.get("io")?.emit("complaints:updated", {
      type: "deleted",
      id: deleted._id.toString(),
      plotNo: deleted.plotNo,
    });

    res.json({ message: "Complaint deleted.", id: deleted._id });
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;