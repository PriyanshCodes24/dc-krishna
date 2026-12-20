const express = require("express");
const crypto = require("crypto");
const Plot = require("../models/Plot");
const requireAdmin = require("../middleware/adminAuth");
const {
  normalizePlotNo,
  isValidKrishnaFormat,
} = require("../utils/plotHelper");

const router = express.Router();

const generateSetupCode = () => String(crypto.randomInt(100000, 1000000));

const parseVehicles = (raw) => {
  if (Array.isArray(raw)) {
    return raw.map((v) => String(v).trim().toUpperCase()).filter(Boolean);
  }
  if (typeof raw === "string") {
    return raw
      .split(",")
      .map((v) => v.trim().toUpperCase())
      .filter(Boolean);
  }
  return [];
};

// Get all plots sorted naturally (Admin gets full info; residents do not receive phone numbers for Open Plots)
router.get("/", async (req, res) => {
  try {
    const adminPin = req.headers["x-admin-pin"];
    const isAdminRequest =
      Boolean(adminPin) &&
      Boolean(process.env.ADMIN_PIN) &&
      adminPin === process.env.ADMIN_PIN;

    const plots = await Plot.find().lean();
    plots.sort((a, b) =>
      a.plotNo.localeCompare(b.plotNo, undefined, { numeric: true }),
    );

    if (isAdminRequest) {
      return res.json(plots);
    }

    const sanitized = plots.map((p) => {
      if (p.plotStatus === "Open Plot") {
        return {
          _id: p._id,
          plotNo: p.plotNo,
          plotStatus: p.plotStatus,
          owner: { name: p.owner?.name || "" },
        };
      }
      return p;
    });

    res.json(sanitized);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Add a new Krishna wing plot (Admin only) + auto-generate 6-digit setupCode
router.post("/", requireAdmin, async (req, res) => {
  try {
    const normalized = normalizePlotNo(req.body.plotNo || "");
    if (!isValidKrishnaFormat(normalized)) {
      return res.status(400).json({
        error:
          "Only Krishna wing plots (B1–B137 or registered Krishna A-series plots) are allowed.",
      });
    }

    const exists = await Plot.findOne({ plotNo: normalized });
    if (exists) {
      return res
        .status(400)
        .json({ error: `Plot ${normalized} already exists.` });
    }

    const setupCode = generateSetupCode();

    const plot = await Plot.create({
      plotNo: normalized,
      plotStatus: req.body.plotStatus || "Occupied - Owner",
      owner: {
        name: req.body.owner?.name?.trim() || "",
        phone: req.body.owner?.phone?.trim() || "",
        city: req.body.owner?.city?.trim() || "",
      },
      tenant: {
        name: req.body.tenant?.name?.trim() || "",
        phone: req.body.tenant?.phone?.trim() || "",
      },
      vehicles: parseVehicles(req.body.vehicles),
      setupCode,
      resetRequested: false,
    });

    const responseObj = plot.toObject();
    delete responseObj.passwordHash;
    responseObj.setupCode = setupCode;

    res.status(201).json(responseObj);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Edit an existing plot (Admin only)
router.put("/:id", requireAdmin, async (req, res) => {
  try {
    const updates = {};

    if (req.body.plotNo) {
      const normalized = normalizePlotNo(req.body.plotNo);
      if (!isValidKrishnaFormat(normalized)) {
        return res.status(400).json({
          error:
            "Only B1–B137 and registered Krishna A-series Plots are allowed.",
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

    if (req.body.plotStatus) {
      updates.plotStatus = req.body.plotStatus;
    }

    if (req.body.owner) {
      updates.owner = {
        name: req.body.owner.name?.trim() || "",
        phone: req.body.owner.phone?.trim() || "",
        city: req.body.owner.city?.trim() || "",
      };
    }

    if (req.body.tenant) {
      updates.tenant = {
        name: req.body.tenant.name?.trim() || "",
        phone: req.body.tenant.phone?.trim() || "",
      };
    }

    if (req.body.vehicles !== undefined) {
      updates.vehicles = parseVehicles(req.body.vehicles);
    }

    const updated = await Plot.findByIdAndUpdate(
      req.params.id,
      { $set: updates },
      { new: true, runValidators: true },
    );

    if (!updated) {
      return res.status(404).json({ error: "Plot not found." });
    }

    res.json(updated);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Delete a plot (Admin only)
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
