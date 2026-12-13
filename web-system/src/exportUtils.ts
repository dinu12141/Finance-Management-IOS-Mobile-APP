import * as XLSX from "xlsx";

export interface ExportColumn<T = any> {
  header: string;
  accessor: (row: T) => string | number;
}

export function exportToExcel<T>(filename: string, columns: ExportColumn<T>[], rows: T[]) {
  const sheetRows = rows.map((row) => {
    const obj: Record<string, string | number> = {};
    columns.forEach((c) => {
      obj[c.header] = c.accessor(row) ?? "";
    });
    return obj;
  });

  const worksheet = XLSX.utils.json_to_sheet(
    sheetRows.length > 0
      ? sheetRows
      : [Object.fromEntries(columns.map((c) => [c.header, ""]))],
  );

  // Auto-fit column widths
  worksheet["!cols"] = columns.map((c) => {
    const maxLen = Math.max(
      c.header.length,
      ...sheetRows.map((r) => String(r[c.header] ?? "").length),
    );
    return { wch: Math.min(45, Math.max(12, maxLen + 3)) };
  });

  const workbook = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(workbook, worksheet, "Report");
  const dateStr = new Date().toISOString().slice(0, 10);
  XLSX.writeFile(workbook, `${filename}-${dateStr}.xlsx`);
}

export function exportToPDF<T>(title: string, columns: ExportColumn<T>[], rows: T[]) {
  const escapeHtml = (val: string | number) =>
    String(val ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;");

  const ths = columns.map((c) => `<th>${escapeHtml(c.header)}</th>`).join("");
  const trs = rows
    .map(
      (row) =>
        `<tr>${columns.map((c) => `<td>${escapeHtml(c.accessor(row))}</td>`).join("")}</tr>`
    )
    .join("");

  const html = `
    <!doctype html>
    <html>
      <head>
        <meta charset="utf-8" />
        <title>${escapeHtml(title)}</title>
        <style>
          body { font-family: 'Segoe UI', system-ui, sans-serif; padding: 28px; color: #0F172A; }
          .top { display: flex; justify-content: space-between; align-items: flex-end; border-bottom: 2px solid #10B981; padding-bottom: 12px; margin-bottom: 18px; }
          .brand { font-size: 20px; font-weight: 700; color: #059669; }
          .title { font-size: 16px; font-weight: 600; margin-top: 4px; }
          .meta { font-size: 12px; color: #475569; text-align: right; }
          table { width: 100%; border-collapse: collapse; font-size: 12px; }
          th, td { border: 1px solid #CBD5E1; padding: 8px 10px; text-align: left; }
          th { background: #F1F5F9; font-weight: 700; text-transform: uppercase; font-size: 11px; }
          tr:nth-child(even) td { background: #F8FAFC; }
          @media print { body { padding: 0; } }
        </style>
      </head>
      <body>
        <div class="top">
          <div>
            <div class="brand">LendBook Cloud System</div>
            <div class="title">${escapeHtml(title)}</div>
          </div>
          <div class="meta">
            Generated: ${new Date().toLocaleString()}<br/>
            Total Records: ${rows.length}
          </div>
        </div>
        <table>
          <thead><tr>${ths}</tr></thead>
          <tbody>${trs || `<tr><td colspan="${columns.length}">No records</td></tr>`}</tbody>
        </table>
        <script>window.onload = function() { window.print(); };</script>
      </body>
    </html>
  `;

  const w = window.open("", "_blank");
  if (!w) return;
  w.document.open();
  w.document.write(html);
  w.document.close();
}
