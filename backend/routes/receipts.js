const express = require("express");
const jwt = require("jsonwebtoken");
const Receipt = require("../models/Receipt");
const requireAdmin = require("../middleware/adminAuth");
const { normalizePlotNo } = require("../utils/plotHelper");

const router = express.Router();

// Get receipts (Admin gets full ledger; residents get only their own plot's receipts)
router.get("/", async (req, res) => {
  try {
    const adminPin = req.headers["x-admin-pin"];
    const isAdminRequest =
      Boolean(adminPin) &&
      Boolean(process.env.ADMIN_PIN) &&
      adminPin === process.env.ADMIN_PIN;

    if (isAdminRequest) {
      const allReceipts = await Receipt.find().sort({ createdAt: -1 }).lean();
      return res.json(allReceipts);
    }

    // Resolve resident plot(s) from Bearer token or x-plot-no header
    let allowedPlots = [];
    const authHeader = req.headers.authorization || "";
    if (authHeader.startsWith("Bearer ") && process.env.JWT_SECRET) {
      try {
        const decoded = jwt.verify(authHeader.slice(7), process.env.JWT_SECRET);
        if (Array.isArray(decoded.plots) && decoded.plots.length > 0) {
          allowedPlots = decoded.plots.map((p) => normalizePlotNo(p));
        } else if (decoded.plotNo) {
          allowedPlots = [normalizePlotNo(decoded.plotNo)];
        }
      } catch {
        // Fall through to header check
      }
    }

    if (allowedPlots.length === 0 && req.headers["x-plot-no"]) {
      allowedPlots = String(req.headers["x-plot-no"])
        .split(",")
        .map((p) => normalizePlotNo(p))
        .filter(Boolean);
    }

    if (allowedPlots.length === 0) {
      return res
        .status(401)
        .json({ error: "Sign in with your plot to view receipts." });
    }

    const myReceipts = await Receipt.find({
      plotNo: { $in: allowedPlots },
    })
      .sort({ createdAt: -1 })
      .lean();

    res.json(myReceipts);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Issue a new receipt (Admin only)
router.post("/", requireAdmin, async (req, res) => {
  try {
    const cleanPlot = normalizePlotNo(req.body.plotNo || "");
    const generatedBy = String(req.body.generatedBy || "").trim();

    if (!cleanPlot) {
      return res.status(400).json({ error: "Plot number is required." });
    }
    if (!generatedBy) {
      return res
        .status(400)
        .json({ error: "Collected By (Committee Member) is required." });
    }

    const count = await Receipt.countDocuments();
    const year = new Date().getFullYear();
    const receiptNo = `RCP-${year}-${String(count + 1).padStart(3, "0")}`;

    const receipt = await Receipt.create({
      ...req.body,
      plotNo: cleanPlot,
      generatedBy,
      receiptNo,
    });

    res.status(201).json(receipt);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;
