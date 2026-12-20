const express = require("express");
const crypto = require("crypto");
const Plot = require("../models/Plot");
const requireAdmin = require("../middleware/adminAuth");
const {
  normalizePlotNo,
  isValidKrishnaFormat,
} = require("../utils/plotHelper");

const router = express.Router();
const TOKEN_SECRET =
  process.env.JWT_SECRET || process.env.ADMIN_PIN || "dc-krishna-secret";

const generateSetupCode = () => String(crypto.randomInt(100000, 1000000));

function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString("hex");
  const hash = crypto.scryptSync(password, salt, 64).toString("hex");
  return `${salt}:${hash}`;
}

function verifyPassword(password, stored) {
  if (!stored || !stored.includes(":")) return false;
  const [salt, key] = stored.split(":");
  const keyBuffer = Buffer.from(key, "hex");
  const derivedKey = crypto.scryptSync(password, salt, 64);
  return crypto.timingSafeEqual(keyBuffer, derivedKey);
}

function signResidentToken(plot) {
  const payload = Buffer.from(
    JSON.stringify({
      plotNo: plot.plotNo,
      // exp: Date.now() + 90 * 24 * 3600 * 1000,
    }),
  ).toString("base64url");
  const sig = crypto
    .createHmac("sha256", TOKEN_SECRET)
    .update(payload)
    .digest("base64url");
  return `${payload}.${sig}`;
}

function getWhatsAppTarget(plot) {
  const isTenant =
    plot.plotStatus === "Occupied - Tenant" &&
    Boolean(plot.tenant?.phone?.trim());
  return {
    phone: isTenant
      ? plot.tenant.phone.trim()
      : plot.owner?.phone?.trim() || "",
    recipientName: isTenant
      ? plot.tenant?.name?.trim() || plot.owner?.name?.trim() || "Resident"
      : plot.owner?.name?.trim() || "Resident",
  };
}

// Committee Admin PIN check
router.post("/verify-pin", (req, res) => {
  const pin = String(req.body?.pin || "").trim();
  if (!process.env.ADMIN_PIN || pin !== process.env.ADMIN_PIN) {
    return res
      .status(401)
      .json({ valid: false, error: "Invalid Committee PIN" });
  }
  res.json({ valid: true });
});

// Step 1: Check if plot is in Krishna wing & if password is already set
router.post("/check-plot", async (req, res) => {
  try {
    const plotNo = normalizePlotNo(req.body?.plotNo);
    if (!isValidKrishnaFormat(plotNo)) {
      return res.status(403).json({
        error:
          "This plot is not part of Krishna Parivaar. Only B1–B137 and registered Krishna A-series plot can log in.",
      });
    }

    const plot = await Plot.findOne({ plotNo }).select("+passwordHash");
    if (!plot) {
      return res.status(404).json({
        error: `Plot ${plotNo} is not registered in the Krishna directory. Contact the committee.`,
      });
    }

    res.json({
      plotNo: plot.plotNo,
      ownerName: plot.owner.name,
      hasPassword: Boolean(plot.passwordHash),
      resetRequested: Boolean(plot.resetRequested),
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Step 2A: First-time password setup (verifies 6-digit Committee Setup Code)
router.post("/setup-password", async (req, res) => {
  try {
    const plotNo = normalizePlotNo(req.body?.plotNo);
    const setupCode = String(req.body?.setupCode || "").replace(/\D/g, "");
    const password = String(req.body?.password || "").trim();

    if (password.length < 4) {
      return res
        .status(400)
        .json({ error: "Password must be at least 4 characters." });
    }

    const plot = await Plot.findOne({ plotNo }).select(
      "+passwordHash +setupCode",
    );
    if (!plot) return res.status(404).json({ error: "Plot not found." });
    if (plot.passwordHash) {
      return res
        .status(400)
        .json({ error: "Password already set. Please log in." });
    }

    if (!plot.setupCode) {
      return res.status(401).json({
        error:
          "No active setup code for this plot. Ask a Committee Admin to send your WhatsApp code.",
      });
    }

    if (setupCode.length !== 6 || setupCode !== plot.setupCode) {
      return res.status(401).json({
        error:
          "Invalid 6-digit setup code. Check the WhatsApp message from the committee.",
      });
    }

    plot.passwordHash = hashPassword(password);
    plot.setupCode = null;
    plot.resetRequested = false;
    await plot.save();

    const token = signResidentToken(plot);
    res.json({
      token,
      plotNo: plot.plotNo,
      ownerName: plot.owner.name,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Step 2B: Returning resident login
router.post("/login", async (req, res) => {
  try {
    const plotNo = normalizePlotNo(req.body?.plotNo);
    const password = String(req.body?.password || "").trim();

    if (!isValidKrishnaFormat(plotNo)) {
      return res
        .status(403)
        .json({ error: "Only Krishna wing plots are permitted." });
    }

    const plot = await Plot.findOne({ plotNo }).select("+passwordHash");
    if (!plot || !plot.passwordHash) {
      return res
        .status(401)
        .json({ error: "Invalid plot number or password not set yet." });
    }

    if (!verifyPassword(password, plot.passwordHash)) {
      return res.status(401).json({ error: "Incorrect password." });
    }

    const token = signResidentToken(plot);
    res.json({
      token,
      plotNo: plot.plotNo,
      ownerName: plot.owner.name,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Resident helper: request password / mobile number reset from Committee Admins
router.post("/request-reset", async (req, res) => {
  try {
    const plotNo = normalizePlotNo(req.body?.plotNo);
    if (!isValidKrishnaFormat(plotNo)) {
      return res.status(400).json({ error: "Invalid plot number." });
    }

    const plot = await Plot.findOneAndUpdate(
      { plotNo },
      { $set: { resetRequested: true } },
      { new: true },
    );
    if (!plot) return res.status(404).json({ error: "Plot not found." });

    res.json({
      message: `Reset request sent for Plot ${plotNo}. A Committee Admin will send your new code on WhatsApp shortly.`,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin helper: generate/re-issue a 6-digit setup code (for existing unclaimed plots)
router.post("/generate-setup-code", requireAdmin, async (req, res) => {
  try {
    const plotNo = normalizePlotNo(req.body?.plotNo);
    const setupCode = generateSetupCode();

    const plot = await Plot.findOneAndUpdate(
      { plotNo },
      { $set: { setupCode, resetRequested: false } },
      { new: true },
    );
    if (!plot) return res.status(404).json({ error: "Plot not found." });

    const { phone, recipientName } = getWhatsAppTarget(plot);
    res.json({
      plotNo: plot.plotNo,
      recipientName,
      phone,
      setupCode,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Admin helper: reset a resident's forgotten password & issue a fresh 6-digit setup code
router.post("/reset-plot-password", requireAdmin, async (req, res) => {
  try {
    const plotNo = normalizePlotNo(req.body?.plotNo);
    const setupCode = generateSetupCode();

    const plot = await Plot.findOneAndUpdate(
      { plotNo },
      {
        $set: {
          passwordHash: null,
          setupCode,
          resetRequested: false,
        },
      },
      { new: true },
    );
    if (!plot) return res.status(404).json({ error: "Plot not found." });

    const { phone, recipientName } = getWhatsAppTarget(plot);
    res.json({
      message: `Password reset for ${plotNo}`,
      plotNo: plot.plotNo,
      recipientName,
      phone,
      setupCode,
    });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Public list for the login modal search dropdown (minimal fields only)
router.get("/plot-list", async (req, res) => {
  try {
    const plots = await Plot.find({}, { _id: 1, plotNo: 1, "owner.name": 1 })
      .sort({ plotNo: 1 })
      .lean();
    res.json(plots);
  } catch (err) {
    console.error("Error fetching plot list:", err);
    res.status(500).json({ error: "Failed to load plot list" });
  }
});

module.exports = router;
