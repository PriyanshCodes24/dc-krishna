const mongoose = require("mongoose");

const suggestionSchema = new mongoose.Schema(
  {
    plotNo: {
      type: String,
      required: true,
      uppercase: true,
      trim: true,
      index: true,
    },
    category: {
      type: String,
      enum: ["Water", "Streetlight", "Cleanliness", "Security", "Other"],
      default: "Other",
    },
    message: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ["Received", "In Progress", "Resolved"],
      default: "Received",
    },
    adminReply: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("Suggestion", suggestionSchema);