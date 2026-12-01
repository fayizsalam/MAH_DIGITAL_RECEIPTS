const mongoose = require("mongoose");
const receiptSchema = new mongoose.Schema({
  receiptNo: { type: String, required: true, unique: true, index: true },
  year: { type: Number, required: true, index: true },
  sequence: { type: Number, required: true },
  receiptDate: { type: Date, required: true },
  name: { type: String, required: true, trim: true, maxlength: 120 },
  place: { type: String, trim: true, maxlength: 120, default: "" },
  amount: { type: Number, required: true, min: 0.01 },
  status: { type: String, enum: ["Paid", "Pending"], default: "Paid" },
  notes: { type: String, trim: true, maxlength: 500, default: "" },
  createdBy: { type: require("mongoose").Schema.Types.ObjectId, ref: "User", required: true },
  createdAt: { type: Date, default: Date.now }
});
receiptSchema.index({ name: "text", place: "text", receiptNo: "text" });
module.exports = mongoose.model("Receipt", receiptSchema);
