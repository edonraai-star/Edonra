import { MessageAttachment } from "../types";
import {
  analyzeSpreadsheetText,
  formatSpreadsheetReportForPrompt,
} from "./spreadsheetAnalyzer";

export const MAX_ATTACHMENT_SIZE_BYTES = 20 * 1024 * 1024; // 20 MB limit
export const SUPPORTED_FILE_TYPES_SUMMARY =
  "Images (PNG, JPG, WEBP), PDF, Word (DOCX), Text (TXT, MD), Spreadsheets (CSV, TSV, XLSX) • Max 20 MB";

/**
 * Formats byte size into human readable string (e.g., "340 KB", "2.1 MB")
 */
export function formatFileSize(bytes?: number): string {
  if (!bytes || isNaN(bytes)) return "";
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

/**
 * Extracts readable text from a .docx file buffer by scanning XML <w:t> tags
 * or DecompressionStream if available.
 */
async function extractDocxText(file: File): Promise<string> {
  try {
    const buffer = await file.arrayBuffer();
    const bytes = new Uint8Array(buffer);
    const rawLatin = new TextDecoder("utf-8", { fatal: false }).decode(bytes);

    // Check if XML tags are directly visible or extract readable ASCII/UTF-8 runs
    const wtMatches = rawLatin.match(/<w:t[^>]*>([^<]+)<\/w:t>/g);
    if (wtMatches && wtMatches.length > 0) {
      return wtMatches
        .map((m) => m.replace(/<[^>]+>/g, ""))
        .join(" ")
        .replace(/\s+/g, " ")
        .trim();
    }

    // Fallback: extract printable text segments from binary document container
    const printableChunks =
      rawLatin
        .replace(/[^\x20-\x7E\u0900-\u097F\n\r\t]/g, " ")
        .replace(/\s{3,}/g, "\n")
        .split("\n")
        .map((line) => line.trim())
        .filter((line) => line.length > 12 && /[a-zA-Z\u0900-\u097F]{3,}/.test(line)) || [];

    return printableChunks.slice(0, 250).join("\n").slice(0, 25000);
  } catch {
    return "";
  }
}

/**
 * Extracts tabular rows from a binary .xlsx / .xls or XML spreadsheet if uploaded,
 * or converts it to CSV text for analysis.
 */
async function extractExcelOrCsvText(file: File): Promise<string> {
  const lowerName = file.name.toLowerCase();
  if (lowerName.endsWith(".csv") || lowerName.endsWith(".tsv")) {
    return await file.text();
  }

  // If XML/HTML-based .xls or text-readable spreadsheet
  const textAttempt = await file.text();
  if (
    textAttempt &&
    !textAttempt.startsWith("PK\x03\x04") &&
    (textAttempt.includes(",") || textAttempt.includes("\t"))
  ) {
    return textAttempt;
  }

  // For .xlsx (ZIP container), attempt to extract sharedStrings.xml and sheet1.xml readable text
  try {
    const buffer = await file.arrayBuffer();
    const raw = new TextDecoder("utf-8", { fatal: false }).decode(
      new Uint8Array(buffer)
    );
    const tMatches = raw.match(/<t[^>]*>([^<]+)<\/t>/g);
    if (tMatches && tMatches.length > 0) {
      const cells = tMatches.map((m) => m.replace(/<[^>]+>/g, "").trim());
      // Group into rows of 4-6 columns if structure is flat
      const cols = Math.min(6, Math.max(2, Math.round(Math.sqrt(cells.length))));
      const rows: string[] = [];
      for (let i = 0; i < cells.length; i += cols) {
        rows.push(cells.slice(i, i + cols).join(","));
      }
      return rows.join("\n");
    }
  } catch {
    // ignore
  }

  return "";
}

/**
 * Process uploaded files (PDFs, Images, Spreadsheets, DOCX, TXT) into a standard MessageAttachment object
 */
export async function processAttachmentFile(
  file: File
): Promise<MessageAttachment> {
  if (file.size > MAX_ATTACHMENT_SIZE_BYTES) {
    throw new Error(
      `File is too large (${formatFileSize(file.size)}). Maximum supported file size is 20 MB.`
    );
  }

  const fileName = file.name || "attachment";
  const lowerName = fileName.toLowerCase();

  const isPdf =
    file.type === "application/pdf" || lowerName.endsWith(".pdf");

  const isImage =
    file.type.startsWith("image/") ||
    /\.(jpg|jpeg|png|webp|gif|svg|bmp)$/i.test(lowerName);

  const isSpreadsheet =
    file.type === "text/csv" ||
    file.type === "text/tab-separated-values" ||
    file.type.includes("spreadsheet") ||
    file.type.includes("excel") ||
    /\.(csv|tsv|xlsx|xls)$/i.test(lowerName);

  const isDocx =
    file.type.includes("wordprocessingml") ||
    file.type === "application/msword" ||
    /\.(docx|doc)$/i.test(lowerName);

  const isPlainText =
    file.type.startsWith("text/") ||
    file.type === "application/json" ||
    /\.(txt|md|json|py|js|ts|tsx|java|cpp|c|sql|html|css|xml|yaml|yml)$/i.test(
      lowerName
    );

  // 1. Image Processing (with downscaling for mobile responsiveness)
  if (isImage) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();

      reader.onload = (e) => {
        const result = e.target?.result as string;
        if (!result) {
          return reject(new Error("Failed to read image file"));
        }

        const img = new Image();
        img.onload = () => {
          const MAX_DIMENSION = 1600;
          let width = img.width;
          let height = img.height;

          if (width > MAX_DIMENSION || height > MAX_DIMENSION) {
            if (width > height) {
              height = Math.round((height * MAX_DIMENSION) / width);
              width = MAX_DIMENSION;
            } else {
              width = Math.round((width * MAX_DIMENSION) / height);
              height = MAX_DIMENSION;
            }
          }

          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");

          if (!ctx) {
            return resolve({
              type: "image",
              data: result,
              mimeType: file.type || "image/jpeg",
              name: fileName,
              size: file.size,
              formattedSize: formatFileSize(file.size),
            });
          }

          ctx.drawImage(img, 0, 0, width, height);
          const mimeType =
            file.type === "image/png" ? "image/png" : "image/jpeg";
          const compressedDataUrl = canvas.toDataURL(mimeType, 0.85);

          resolve({
            type: "image",
            data: compressedDataUrl,
            mimeType,
            name: fileName,
            size: file.size,
            formattedSize: formatFileSize(file.size),
          });
        };

        img.onerror = () => {
          resolve({
            type: "image",
            data: result,
            mimeType: file.type || "image/jpeg",
            name: fileName,
            size: file.size,
            formattedSize: formatFileSize(file.size),
          });
        };

        img.src = result;
      };

      reader.onerror = () => reject(new Error("Failed to read image file"));
      reader.readAsDataURL(file);
    });
  }

  // 2. Spreadsheet / CSV / TSV / Excel Processing with Automated Statistical & Cleaning Engine
  if (isSpreadsheet) {
    const rawSpreadsheetText = await extractExcelOrCsvText(file);
    const analysisReport = rawSpreadsheetText
      ? analyzeSpreadsheetText(rawSpreadsheetText, fileName)
      : null;

    const extractedSummary = analysisReport
      ? formatSpreadsheetReportForPrompt(analysisReport)
      : rawSpreadsheetText.slice(0, 25000);

    const base64Data = `data:text/csv;base64,${btoa(
      unescape(encodeURIComponent(rawSpreadsheetText.slice(0, 100000)))
    )}`;

    return {
      type: "spreadsheet",
      data: base64Data,
      mimeType: "text/csv",
      name: fileName,
      size: file.size,
      formattedSize: formatFileSize(file.size),
      extractedText: extractedSummary,
      spreadsheetAnalysis: analysisReport || undefined,
    };
  }

  // 3. Word Document (.docx / .doc) Processing
  if (isDocx) {
    const extracted = await extractDocxText(file);
    const readerResult = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = (e) => resolve((e.target?.result as string) || "");
      reader.onerror = () => reject(new Error("Failed to read Word document"));
      reader.readAsDataURL(file);
    });

    return {
      type: "document",
      data: readerResult,
      mimeType: "text/plain",
      name: fileName,
      size: file.size,
      formattedSize: formatFileSize(file.size),
      extractedText:
        extracted ||
        `[Uploaded Word Document: ${fileName} (${formatFileSize(file.size)})]`,
    };
  }

  // 4. Plain Text / Markdown / Code / JSON Processing
  if (isPlainText && !isPdf) {
    const textContent = (await file.text()).slice(0, 40000);
    const base64Data = `data:text/plain;base64,${btoa(
      unescape(encodeURIComponent(textContent))
    )}`;

    return {
      type: "document",
      data: base64Data,
      mimeType: "text/plain",
      name: fileName,
      size: file.size,
      formattedSize: formatFileSize(file.size),
      extractedText: `[Uploaded Text Document "${fileName}"]:\n\n${textContent}`,
    };
  }

  // 5. PDF Document (Native Gemini Multimodal inlineData)
  return new Promise((resolve, reject) => {
    const reader = new FileReader();

    reader.onload = (e) => {
      const result = e.target?.result as string;
      if (!result) {
        return reject(new Error("Failed to read document"));
      }

      const mimeType = isPdf
        ? "application/pdf"
        : file.type || "application/octet-stream";
      resolve({
        type: isPdf ? "pdf" : "document",
        data: result,
        mimeType,
        name: fileName,
        size: file.size,
        formattedSize: formatFileSize(file.size),
      });
    };

    reader.onerror = () => reject(new Error("Failed to read document"));
    reader.readAsDataURL(file);
  });
}
