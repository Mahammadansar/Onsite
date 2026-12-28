const PDFDocument = require("pdfkit");

function drawHeader(doc, title, subtitle) {
  doc.rect(0, 0, doc.page.width, 72).fill("#0B0F0C");
  doc.fillColor("#22C55E").fontSize(11).text("ONSITE", 40, 22);
  doc.fillColor("#FFFFFF").fontSize(18).text(title, 40, 38);
  doc.fillColor("#9FB3A6").fontSize(9).text("Built by WebGraphz", doc.page.width - 180, 28, {
    width: 140,
    align: "right",
  });
  doc.fillColor("#5D6B62").fontSize(9).text(subtitle || "", 40, 86);
}

function drawTable(doc, columns, rows) {
  const startX = 40;
  let y = 112;
  const tableWidth = doc.page.width - 80;
  const colWidth = tableWidth / columns.length;
  const rowHeight = 22;

  function header() {
    doc.rect(startX, y, tableWidth, rowHeight).fill("#16A34A");
    doc.fillColor("#FFFFFF").fontSize(8);
    columns.forEach((col, i) => {
      doc.text(col.label, startX + i * colWidth + 6, y + 7, { width: colWidth - 10 });
    });
    y += rowHeight;
  }

  header();

  rows.forEach((row, index) => {
    if (y > doc.page.height - 50) {
      doc.addPage();
      y = 40;
      header();
    }
    if (index % 2 === 0) doc.rect(startX, y, tableWidth, rowHeight).fill("#F4F7F5");
    doc.fillColor("#122016").fontSize(8);
    columns.forEach((col, i) => {
      const value = row[col.key] == null ? "—" : String(row[col.key]);
      doc.text(value, startX + i * colWidth + 6, y + 7, { width: colWidth - 10, ellipsis: true });
    });
    y += rowHeight;
  });

  if (!rows.length) {
    doc.fillColor("#5D6B62").fontSize(10).text("No records found for the selected filters.", startX, y + 12);
  }
}

function sendPdf(res, filename, title, subtitle, columns, rows) {
  const landscape = columns.length > 6;
  const doc = new PDFDocument({
    size: "A4",
    layout: landscape ? "landscape" : "portrait",
    margin: 40,
  });
  res.setHeader("Content-Type", "application/pdf");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  doc.pipe(res);
  drawHeader(doc, title, subtitle);
  drawTable(doc, columns, rows);
  doc.end();
}

module.exports = { sendPdf };
