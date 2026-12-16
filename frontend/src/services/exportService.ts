import * as FileSystem from "expo-file-system/legacy";
import * as Sharing from "expo-sharing";
import * as Print from "expo-print";
import * as XLSX from "xlsx";
import { Alert, Platform } from "react-native";

export const exportService = {
  /**
   * Generates a real Excel (.xlsx) workbook matching Web System format and opens Share / triggers download.
   */
  async exportToCSV(filename: string, headers: string[], rows: any[][]): Promise<boolean> {
    try {
      const sheetRows = rows.map((row) => {
        const obj: Record<string, string | number> = {};
        headers.forEach((h, idx) => {
          obj[h] = row[idx] ?? "";
        });
        return obj;
      });

      const worksheet = XLSX.utils.json_to_sheet(
        sheetRows.length > 0
          ? sheetRows
          : [Object.fromEntries(headers.map((h) => [h, ""]))]
      );

      // Auto-fit column widths matching Web System exportUtils.ts
      worksheet["!cols"] = headers.map((h) => {
        const maxLen = Math.max(
          h.length,
          ...sheetRows.map((r) => String(r[h] ?? "").length)
        );
        return { wch: Math.min(45, Math.max(12, maxLen + 3)) };
      });

      const workbook = XLSX.utils.book_new();
      XLSX.utils.book_append_sheet(workbook, worksheet, "Report");
      const dateStr = new Date().toISOString().slice(0, 10);
      const outName = `${filename}-${dateStr}.xlsx`;

      if (Platform.OS === "web") {
        XLSX.writeFile(workbook, outName);
        return true;
      }

      const base64 = XLSX.write(workbook, { type: "base64", bookType: "xlsx" });
      const fileUri = `${FileSystem.cacheDirectory}${outName}`;
      await FileSystem.writeAsStringAsync(fileUri, base64, {
        encoding: FileSystem.EncodingType.Base64,
      });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(fileUri, {
          mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
          dialogTitle: `Export ${outName}`,
          UTI: "org.openxmlformats.spreadsheetml.sheet",
        });
        return true;
      } else {
        Alert.alert("Sharing Not Available", "Sharing is not supported on this device.");
        return false;
      }
    } catch (e: any) {
      Alert.alert("Export Failed", e.message || "An error occurred during Excel export.");
      return false;
    }
  },

  /**
   * Generates a branded LendBook Cloud System PDF matching Web System format.
   */
  async exportToPDF(filename: string, htmlContent: string): Promise<boolean> {
    try {
      const fullHtml = `
        <!doctype html>
        <html>
        <head>
          <meta charset="utf-8" />
          <title>${filename}</title>
          <style>
            body {
              font-family: 'Segoe UI', system-ui, -apple-system, BlinkMacSystemFont, Roboto, Helvetica, Arial, sans-serif;
              color: #0F172A;
              padding: 28px;
              line-height: 1.5;
            }
            .top {
              display: flex;
              justify-content: space-between;
              align-items: flex-end;
              border-bottom: 2px solid #10B981;
              padding-bottom: 12px;
              margin-bottom: 18px;
            }
            .brand {
              font-size: 20px;
              font-weight: 700;
              color: #059669;
            }
            .subbrand {
              font-size: 13px;
              color: #475569;
              margin-top: 2px;
            }
            .meta {
              font-size: 12px;
              color: #475569;
              text-align: right;
            }
            h1 {
              color: #0F172A;
              font-size: 18px;
              font-weight: 700;
              margin: 0 0 10px 0;
            }
            h2 {
              color: #334155;
              font-size: 15px;
              margin-top: 20px;
              margin-bottom: 10px;
            }
            table {
              width: 100%;
              border-collapse: collapse;
              margin-bottom: 20px;
              font-size: 12px;
            }
            th, td {
              border: 1px solid #CBD5E1;
              padding: 8px 10px;
              text-align: left;
            }
            th {
              background-color: #F1F5F9;
              font-weight: 700;
              text-transform: uppercase;
              font-size: 11px;
              color: #334155;
            }
            tr:nth-child(even) td {
              background-color: #F8FAFC;
            }
            .text-right {
              text-align: right;
            }
            .badge {
              padding: 4px 8px;
              border-radius: 4px;
              font-size: 11px;
              font-weight: 600;
              display: inline-block;
            }
            .badge-success { background-color: #DCFCE7; color: #15803D; }
            .badge-danger { background-color: #FEE2E2; color: #B91C1C; }
            .badge-info { background-color: #DBEAFE; color: #1D4ED8; }
            .footer {
              text-align: center;
              margin-top: 32px;
              font-size: 11px;
              color: #64748B;
              border-top: 1px solid #E2E8F0;
              padding-top: 12px;
            }
            @media print { body { padding: 0; } }
          </style>
        </head>
        <body>
          <div class="top">
            <div>
              <div class="brand">LendBook Cloud System</div>
              <div class="subbrand">Financial &amp; Lending Report</div>
            </div>
            <div class="meta">
              Generated: ${new Date().toLocaleString()}<br/>
              Report: ${filename}
            </div>
          </div>
          ${htmlContent}
          <div class="footer">
            LendBook Cloud System • Generated on ${new Date().toLocaleDateString()}
          </div>
        </body>
        </html>
      `;

      if (Platform.OS === "web") {
        const w = typeof window !== "undefined" ? window.open("", "_blank") : null;
        if (w) {
          w.document.open();
          w.document.write(fullHtml + "<script>window.onload=function(){window.print();};</script>");
          w.document.close();
          return true;
        }
      }

      const { uri } = await Print.printToFileAsync({ html: fullHtml });
      const dateStr = new Date().toISOString().slice(0, 10);
      const cleanUri = `${FileSystem.cacheDirectory}${filename}-${dateStr}.pdf`;
      await FileSystem.moveAsync({
        from: uri,
        to: cleanUri,
      });

      if (await Sharing.isAvailableAsync()) {
        await Sharing.shareAsync(cleanUri, {
          mimeType: "application/pdf",
          dialogTitle: `Export ${filename}`,
          UTI: "com.adobe.pdf",
        });
        return true;
      } else {
        Alert.alert("Sharing Not Available", "Sharing is not supported on this device.");
        return false;
      }
    } catch (e: any) {
      Alert.alert("Export Failed", e.message || "An error occurred during PDF export.");
      return false;
    }
  },
};
