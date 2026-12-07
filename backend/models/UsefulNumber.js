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
      trim: true,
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
      trim: true,
    },
  },
  { timestamps: true },
);

module.exports = mongoose.model("UsefulNumber", usefulNumberSchema);
