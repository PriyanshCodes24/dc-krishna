const crypto = require("crypto");
const mongoose = require("mongoose");
const express = require("express");
const router = express.Router();
const Receipt = require("../models/Receipt");
const requireAdmin = require("../middleware/adminAuth");
const residentAuth = require("../middleware/residentAuth");
const {
  normalizePlotNo,
  isValidKrishnaFormat,
} = require("../utils/plotHelper");

const VALID_CATEGORIES = ["Maintenance", "Donation"];
const VALID_PAYMENT_MODES = ["UPI", "Cash", "Cheque", "Bank Transfer"];

const hasValidAdminPin = (req) => {
  const adminPin = process.env.ADMIN_PIN;
  const headerPin = req.headers["x-admin-pin"];
  return Boolean(adminPin && headerPin && String(headerPin) === String(adminPin));
};

const generateReceiptNo = async () => {
  const year = new Date().getFullYear();
  const prefix = `DCK-${year}-`;

  const latest = await Receipt.findOne({
    receiptNo: { $regex: `^${prefix}` },
  })
    .sort({ createdAt: -1 })
    .select("receiptNo")
    .lean();

  let nextSeq = 1;
  if (latest?.receiptNo) {
    const match = latest.receiptNo.match(/(\d+)$/);
    if (match) {
      nextSeq = Number(match[1]) + 1;
    }
  }

  for (let attempt = 0; attempt < 5; attempt += 1) {
    const seq = nextSeq + attempt;
    const candidate = `${prefix}${String(seq).padStart(4, "0")}`;
    const exists = await Receipt.exists({ receiptNo: candidate });
    if (!exists) return candidate;
  }

  const suffix = crypto.randomBytes(2).toString("hex").toUpperCase();
  return `${prefix}${suffix}`;
};

// GET /api/receipts — Role-scoped: Admins get all receipts; Residents get only their plot's receipts
router.get("/", residentAuth, async (req, res) => {
  try {
    const isAdmin = hasValidAdminPin(req);
    const residentPlotNo = req.resident?.plotNo
      ? normalizePlotNo(req.resident.plotNo)
      : "";

    if (!isAdmin && !residentPlotNo) {
      return res.status(401).json({
        error: "Sign in with your Plot No or unlock Admin PIN to view receipts.",
      });
    }

    const query = isAdmin ? {} : { plotNo: residentPlotNo };
    const receipts = await Receipt.find(query).sort({ createdAt: -1 }).lean();

    return res.json(receipts);
  } catch (err) {
    console.error("GET /api/receipts error:", err);
    return res.status(500).json({ error: "Failed to load receipts." });
  }
});

// POST /api/receipts — Admin only
router.post("/", requireAdmin, async (req, res) => {
  try {
    const cleanPlot = normalizePlotNo(req.body?.plotNo || "");
    const cleanPayer = String(req.body?.payerName || "").trim();
    const cleanCategory = String(req.body?.category || "Maintenance").trim();
    const cleanPurpose = String(req.body?.purpose || "").trim();
    const numericAmount = Number(req.body?.amount);
    const cleanPaymentMode = String(req.body?.paymentMode || "Cash").trim();
    const cleanRef = String(req.body?.transactionRef || "").trim();
    const cleanCollector = String(req.body?.generatedBy || "").trim();

    if (!cleanPlot || !cleanPayer || !cleanPurpose || !cleanCollector) {
      return res.status(400).json({
        error: "Plot No, Payer Name, Purpose, and Collected By are required.",
      });
    }

    if (!isValidKrishnaFormat(cleanPlot)) {
      return res.status(400).json({
        error: "Invalid Krishna Vibhag plot format (use A1–A50 or B1–B130).",
      });
    }

    if (Number.isNaN(numericAmount) || numericAmount <= 0) {
      return res.status(400).json({
        error: "Amount must be greater than ₹0.",
      });
    }

    if (!VALID_CATEGORIES.includes(cleanCategory)) {
      return res.status(400).json({
        error: "Invalid receipt category.",
      });
    }

    if (!VALID_PAYMENT_MODES.includes(cleanPaymentMode)) {
      return res.status(400).json({
        error: "Invalid payment mode.",
      });
    }

    const receiptNo = await generateReceiptNo();

    const created = await Receipt.create({
      receiptNo,
      plotNo: cleanPlot,
      payerName: cleanPayer,
      category: cleanCategory,
      purpose: cleanPurpose,
      amount: numericAmount,
      paymentMode: cleanPaymentMode,
      transactionRef: cleanRef,
      generatedBy: cleanCollector,
    });

    const io = req.app.get("io");
    if (io) {
      io.emit("receipts:updated", { type: "created", receipt: created });
    }

    return res.status(201).json(created);
  } catch (err) {
    if (err?.code === 11000) {
      return res.status(409).json({
        error: "Duplicate receipt number conflict. Please retry.",
      });
    }
    if (err?.name === "ValidationError") {
      return res.status(400).json({ error: err.message });
    }
    console.error("POST /api/receipts error:", err);
    return res.status(500).json({ error: "Failed to create receipt." });
  }
});

// DELETE /api/receipts/:id — Admin only
router.delete("/:id", requireAdmin, async (req, res) => {
  try {
    const { id } = req.params;

    if (!mongoose.Types.ObjectId.isValid(id)) {
      return res.status(400).json({ error: "Invalid receipt ID." });
    }

    const deleted = await Receipt.findByIdAndDelete(id);
    if (!deleted) {
      return res.status(404).json({ error: "Receipt not found." });
    }

    const io = req.app.get("io");
    if (io) {
      io.emit("receipts:updated", { type: "deleted", id: String(deleted._id) });
    }

    return res.json({
      message: "Receipt deleted successfully.",
      id: deleted._id,
      receiptNo: deleted.receiptNo,
    });
  } catch (err) {
    console.error("DELETE /api/receipts/:id error:", err);
    return res.status(500).json({ error: "Failed to delete receipt." });
  }
});

module.exports = router;