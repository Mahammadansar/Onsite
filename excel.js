const ExcelJS = require("exceljs");

async function sendExcel(res, filename, title, columns, rows) {
  const workbook = new ExcelJS.Workbook();
  workbook.creator = "OnSite by WebGraphz";
  workbook.created = new Date();
  const sheet = workbook.addWorksheet(title.slice(0, 31) || "Report");

  sheet.mergeCells(1, 1, 1, columns.length);
  sheet.getCell("A1").value = `OnSite · ${title}`;
  sheet.getCell("A1").font = { bold: true, size: 14, color: { argb: "FF0B0F0C" } };
  sheet.getCell("A2").value = `Built by WebGraphz · Generated ${new Date().toLocaleString()}`;
  sheet.getCell("A2").font = { size: 10, color: { argb: "FF5D6B62" } };

  const headerRow = sheet.getRow(4);
  columns.forEach((col, index) => {
    const cell = headerRow.getCell(index + 1);
    cell.value = col.label;
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: "FF16A34A" } };
    sheet.getColumn(index + 1).width = Math.max(14, col.label.length + 6);
  });

  rows.forEach((row, rowIndex) => {
    const excelRow = sheet.getRow(5 + rowIndex);
    columns.forEach((col, index) => {
      excelRow.getCell(index + 1).value = row[col.key] == null ? "" : row[col.key];
    });
  });

  res.setHeader("Content-Type", "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
  res.setHeader("Content-Disposition", `attachment; filename="${filename}"`);
  await workbook.xlsx.write(res);
  res.end();
}

module.exports = { sendExcel };
