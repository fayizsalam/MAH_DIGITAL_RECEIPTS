const PDFDocument = require("pdfkit");
const path = require("path");
const fs = require("fs");

function makeReceiptPdf(r, output) {
  const doc = new PDFDocument({ size: "A5", margin: 34, bufferPages: true });
  doc.pipe(output);
  const fontPath = path.join(__dirname, "..", "..", "fonts", "NotoSansMalayalam-Regular.ttf");
  const hasMalayalamFont = fs.existsSync(fontPath);
  const org = process.env.ORGANIZATION_NAME || "WISDOM";
  const subtitle = process.env.ORGANIZATION_SUBTITLE || "Islamic Organization";
  const purple = "#48206f";

  doc.rect(0, 0, doc.page.width, 95).fill(purple);
  doc.fillColor("#ffffff").font("Helvetica-Bold").fontSize(23).text(org, 34, 25, { align: "center" });
  doc.font("Helvetica").fontSize(10).text(subtitle, 34, 54, { align: "center" });
  const address = process.env.ORGANIZATION_ADDRESS || "";
  const phone = process.env.ORGANIZATION_PHONE || "";
  if (address || phone) doc.fontSize(8).text([address, phone].filter(Boolean).join(" | "), 34, 72, { align: "center" });

  doc.fillColor("#222222").font("Helvetica-Bold").fontSize(17).text("OFFICIAL RECEIPT", 34, 115, { align: "center" });
  if (hasMalayalamFont) {
    doc.font(fontPath).fontSize(11).fillColor("#48206f").text("രസീത്", 34, 137, { align: "center" });
  } else {
    doc.font("Helvetica").fontSize(8).fillColor("#9b1c1c").text("Malayalam font not installed - see README to enable Malayalam PDF text.", 34, 140, { align: "center" });
  }

  const left = 42, right = 160, start = 180, gap = 29;
  const rows = [
    ["Receipt No.", r.receiptNo],
    ["Date", new Date(r.receiptDate).toLocaleDateString("en-IN")],
    ["Received from", r.name],
    ["Place", r.place || "-"],
    ["Amount", `Rs. ${Number(r.amount).toLocaleString("en-IN", { minimumFractionDigits: 2 })}`],
    ["Status", r.status]
  ];
  rows.forEach((row, i) => {
    const y = start + i * gap;
    doc.fillColor("#666666").font("Helvetica").fontSize(9).text(row[0], left, y, { width: 110 });
    doc.fillColor("#222222").font("Helvetica-Bold").fontSize(10).text(String(row[1]), right, y, { width: 220 });
    doc.moveTo(left, y + 19).lineTo(doc.page.width - 42, y + 19).strokeColor("#e6e0eb").lineWidth(0.6).stroke();
  });
  if (r.notes) {
    doc.fillColor("#666666").font("Helvetica").fontSize(9).text("Notes", left, start + rows.length * gap + 5);
    doc.fillColor("#222222").fontSize(9).text(r.notes, right, start + rows.length * gap + 5, { width: 205 });
  }
  const bottom = doc.page.height - 78;
  doc.fillColor("#555555").font("Helvetica").fontSize(9).text("Thank you for your contribution.", 34, bottom, { align: "center" });
  doc.moveTo(185, bottom + 42).lineTo(340, bottom + 42).strokeColor("#777777").stroke();
  doc.fontSize(8).text("Authorized Signature", 185, bottom + 47, { width: 155, align: "center" });
  doc.end();
}
module.exports = { makeReceiptPdf };
