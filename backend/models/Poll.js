const mongoose = require("mongoose");

const pollOptionSchema = new mongoose.Schema({
  text: { type: String, required: true, trim: true },
  votes: [{ type: String, uppercase: true, trim: true }],
});

const pollSchema = new mongoose.Schema(
  {
    question: { type: String, required: true, trim: true },
    description: { type: String, trim: true, default: "" },
    options: {
      type: [pollOptionSchema],
      validate: {
        validator: (arr) => Array.isArray(arr) && arr.length >= 2,
        message: "A poll must have at least 2 options.",
      },
    },
    isClosed: { type: Boolean, default: false },
  },
  { timestamps: true },
);

module.exports = mongoose.model("Poll", pollSchema);
