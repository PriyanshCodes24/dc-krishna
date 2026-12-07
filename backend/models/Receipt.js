const mongoose = require("mongoose");
const { normalizePlotNo } = require("../utils/plotHelper");

const receiptSchema = new mongoose.Schema(
  {
    receiptNo: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    plotNo: {
      type: String,
      required: true,
      trim: true,
      uppercase: true,
      set: (val) => (typeof val === "string" ? normalizePlotNo(val) : val),
    },
    payerName: {
      type: String,
      required: true,
      trim: true,
    },
    category: {
      type: String,
      enum: ["Maintenance", "Donation"],
      required: true,
      default: "Maintenance",
    },
    purpose: {
      type: String,
      required: true,
      trim: true,
    },
    amount: {
      type: Number,
      required: true,
      min: [1, "Amount must be greater than 0."],
    },
    paymentMode: {
      type: String,
      enum: ["UPI", "Cash", "Cheque", "Bank Transfer"],
      default: "Cash",
    },
    transactionRef: {
      type: String,
      trim: true,
      default: "",
    },
    generatedBy: {
      type: String,
      trim: true,
      default: "",
    },
  },
  { timestamps: true },
);

receiptSchema.index({ plotNo: 1, createdAt: -1 });

module.exports = mongoose.model("Receipt", receiptSchema);