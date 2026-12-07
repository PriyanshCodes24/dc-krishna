const mongoose = require("mongoose");

const usefulNumberSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    role: {
      type: String,
      required: true,
      trim: true, // e.g. "Plumber", "Electrician", "Security Gate", "Ambulance"
    },
    category: {
      type: String,
      enum: ["Emergency", "Maintenance", "Society", "Local Services"],
      default: "Maintenance",
    },
    phone: {
      type: String,
      required: true,
      trim: true,
    },
    notes: {
      type: String,
      default: "",
      trim: true, // e.g. "Available 24x7" or "Morning 8 AM – 11 AM"
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("UsefulNumber", usefulNumberSchema);
