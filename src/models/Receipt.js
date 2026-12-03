const mongoose = require("mongoose");

const receiptSchema = new mongoose.Schema({
  receiptNo: { type: String, required: true, unique: true, trim: true },
  year: { type: Number, required: true },
  sequence: { type: Number, required: true },
  receiptDate: { type: Date, required: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  place: { type: String, trim: true, maxlength: 120, default: "" },
  amount: { type: Number, required: true, min: 0.01, max: 999999999 },
  status: { type: String, enum: ["Paid", "Pending"], default: "Paid" },
  notes: { type: String, trim: true, maxlength: 500, default: "" },
  createdBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", required: true },
  updatedBy: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
  createdAt: { type: Date, default: Date.now },
  updatedAt: { type: Date, default: null }
});

receiptSchema.index({ year: 1, sequence: 1 }, { unique: true });
receiptSchema.index({ year: -1, sequence: -1, createdAt: -1 });
receiptSchema.index({ name: "text", place: "text", receiptNo: "text" });

module.exports = mongoose.model("Receipt", receiptSchema);