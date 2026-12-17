import {
  SpreadsheetAnalysisReport,
  ColumnStatistic,
  SpreadsheetChartPoint,
} from "../types";

/**
 * Parses a CSV or TSV text string into rows and columns, handling quoted fields properly.
 */
export function parseDelimitedText(rawText: string): string[][] {
  if (!rawText || !rawText.trim()) return [];
  const normalized = rawText.replace(/\r\n/g, "\n").replace(/\r/g, "\n");
  const lines = normalized.split("\n").filter((l) => l.trim().length > 0);
  if (lines.length === 0) return [];

  // Auto-detect delimiter (comma, tab, semicolon)
  const sampleLine = lines[0];
  const commaCount = (sampleLine.match(/,/g) || []).length;
  const tabCount = (sampleLine.match(/\t/g) || []).length;
  const semiCount = (sampleLine.match(/;/g) || []).length;

  let delimiter = ",";
  if (tabCount > commaCount && tabCount >= semiCount) {
    delimiter = "\t";
  } else if (semiCount > commaCount && semiCount > tabCount) {
    delimiter = ";";
  }

  const rows: string[][] = [];
  for (const line of lines) {
    const row: string[] = [];
    let current = "";
    let inQuotes = false;

    for (let i = 0; i < line.length; i++) {
      const ch = line[i];
      if (ch === '"') {
        if (inQuotes && line[i + 1] === '"') {
          current += '"';
          i++;
        } else {
          inQuotes = !inQuotes;
        }
      } else if (ch === delimiter && !inQuotes) {
        row.push(current.trim());
        current = "";
      } else {
        current += ch;
      }
    }
    row.push(current.trim());
    rows.push(row);
  }

  return rows;
}

function isMissingValue(val: string | undefined): boolean {
  if (val === undefined || val === null) return true;
  const cleaned = val.trim().toLowerCase();
  return (
    cleaned === "" ||
    cleaned === "na" ||
    cleaned === "n/a" ||
    cleaned === "null" ||
    cleaned === "none" ||
    cleaned === "nan" ||
    cleaned === "-" ||
    cleaned === "?"
  );
}

function parseNumericValue(val: string): number | null {
  if (isMissingValue(val)) return null;
  // Strip currency symbols, commas, percentage signs
  const stripped = val.replace(/[$₹€£,\s%]/g, "");
  if (!/^[-+]?\d*\.?\d+(?:[eE][-+]?\d+)?$/.test(stripped)) return null;
  const num = Number(stripped);
  return Number.isFinite(num) ? num : null;
}

function roundStat(num: number): number {
  return Math.round(num * 100) / 100;
}

/**
 * Analyzes tabular CSV/TSV/Spreadsheet text:
 * - Cleans duplicate & empty rows
 * - Detects missing values
 * - Computes statistical summary (count, mean, median, min, max, stdDev)
 * - Generates top 5 data-driven insights
 * - Builds chart series and cleaned downloadable CSV
 */
export function analyzeSpreadsheetText(
  rawText: string,
  fileName: string
): SpreadsheetAnalysisReport | null {
  const parsedRows = parseDelimitedText(rawText);
  if (parsedRows.length < 2) return null;

  const rawHeaders = parsedRows[0];
  const numCols = rawHeaders.length;
  if (numCols === 0) return null;

  const headers = rawHeaders.map((h, idx) => h.trim() || `Column_${idx + 1}`);
  const dataRows = parsedRows.slice(1);
  const totalRows = dataRows.length;

  // 1. Data Cleaning: remove completely empty rows & exact duplicate rows
  const seenRowSignatures = new Set<string>();
  const cleanedDataRows: string[][] = [];
  let removedDuplicateRows = 0;
  let missingValuesCount = 0;

  for (const r of dataRows) {
    // Normalize row length to numCols
    const normalizedRow: string[] = [];
    let nonEmptyCells = 0;
    for (let c = 0; c < numCols; c++) {
      const cell = (r[c] ?? "").trim();
      if (isMissingValue(cell)) {
        missingValuesCount++;
        normalizedRow.push("");
      } else {
        nonEmptyCells++;
        normalizedRow.push(cell);
      }
    }

    if (nonEmptyCells === 0) continue;

    const sig = normalizedRow.join("||").toLowerCase();
    if (seenRowSignatures.has(sig)) {
      removedDuplicateRows++;
      continue;
    }
    seenRowSignatures.add(sig);
    cleanedDataRows.push(normalizedRow);
  }

  const cleanedRows = cleanedDataRows.length;
  if (cleanedRows === 0) return null;

  // 2. Column-wise statistical analysis & missing value imputation for cleaned export
  const columnStats: ColumnStatistic[] = [];
  const columnImputedValues: (string | number)[] = [];

  for (let c = 0; c < numCols; c++) {
    const colName = headers[c];
    const colValues = cleanedDataRows.map((r) => r[c] ?? "");
    const nonMissing = colValues.filter((v) => !isMissingValue(v));
    const missingCount = cleanedRows - nonMissing.length;
    const uniqueSet = new Set(nonMissing.map((v) => v.toLowerCase()));

    const numericVals: number[] = [];
    for (const v of nonMissing) {
      const num = parseNumericValue(v);
      if (num !== null) numericVals.push(num);
    }

    const isNumericCol =
      nonMissing.length > 0 && numericVals.length >= nonMissing.length * 0.7;

    if (nonMissing.length === 0) {
      columnStats.push({
        column: colName,
        type: "empty",
        totalCount: cleanedRows,
        missingCount,
        uniqueCount: 0,
      });
      columnImputedValues.push("N/A");
    } else if (isNumericCol && numericVals.length > 0) {
      const sorted = [...numericVals].sort((a, b) => a - b);
      const sum = sorted.reduce((acc, v) => acc + v, 0);
      const mean = sum / sorted.length;
      const mid = Math.floor(sorted.length / 2);
      const median =
        sorted.length % 2 !== 0
          ? sorted[mid]
          : (sorted[mid - 1] + sorted[mid]) / 2;
      const min = sorted[0];
      const max = sorted[sorted.length - 1];
      const variance =
        sorted.reduce((acc, v) => acc + Math.pow(v - mean, 2), 0) /
        sorted.length;
      const stdDev = Math.sqrt(variance);

      columnStats.push({
        column: colName,
        type: "numeric",
        totalCount: cleanedRows,
        missingCount,
        uniqueCount: uniqueSet.size,
        mean: roundStat(mean),
        median: roundStat(median),
        min: roundStat(min),
        max: roundStat(max),
        stdDev: roundStat(stdDev),
      });
      columnImputedValues.push(roundStat(median));
    } else {
      const freqMap = new Map<string, number>();
      for (const v of nonMissing) {
        freqMap.set(v, (freqMap.get(v) || 0) + 1);
      }
      const topValues = Array.from(freqMap.entries())
        .map(([value, count]) => ({ value, count }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 5);

      columnStats.push({
        column: colName,
        type: "categorical",
        totalCount: cleanedRows,
        missingCount,
        uniqueCount: uniqueSet.size,
        topValues,
      });
      columnImputedValues.push(topValues[0]?.value || "Unknown");
    }
  }

  // 3. Build Cleaned CSV (with missing values imputed cleanly)
  const escapeCsvCell = (val: string) => {
    if (val.includes(",") || val.includes('"') || val.includes("\n")) {
      return `"${val.replace(/"/g, '""')}"`;
    }
    return val;
  };

  const cleanedCsvLines: string[] = [headers.map(escapeCsvCell).join(",")];
  for (const r of cleanedDataRows) {
    const rowCells = r.map((cell, cIdx) => {
      const finalVal = isMissingValue(cell)
        ? String(columnImputedValues[cIdx] ?? "")
        : cell;
      return escapeCsvCell(finalVal);
    });
    cleanedCsvLines.push(rowCells.join(","));
  }
  const cleanedCsvContent = cleanedCsvLines.join("\n");

  // 4. Generate Top 5 Data-Driven Insights
  const topInsights: string[] = [];

  topInsights.push(
    `Dataset Overview: Processed ${totalRows} raw rows across ${numCols} columns; retained ${cleanedRows} clean records${
      removedDuplicateRows > 0
        ? ` after removing ${removedDuplicateRows} duplicate row(s)`
        : ""
    }.`
  );

  const totalCells = totalRows * numCols;
  const missingPct =
    totalCells > 0 ? roundStat((missingValuesCount / totalCells) * 100) : 0;
  if (missingValuesCount > 0) {
    const worstCol = [...columnStats].sort(
      (a, b) => b.missingCount - a.missingCount
    )[0];
    topInsights.push(
      `Data Completeness & Cleaning: Detected ${missingValuesCount} missing cell(s) (${missingPct}% of dataset), highest in "${worstCol.column}" (${worstCol.missingCount} missing). Missing values were automatically imputed in the cleaned export.`
    );
  } else {
    topInsights.push(
      `Data Completeness: 100% complete dataset with zero missing or null cells across all ${numCols} columns.`
    );
  }

  const numericCols = columnStats.filter((c) => c.type === "numeric");
  const categoricalCols = columnStats.filter((c) => c.type === "categorical");

  for (const numCol of numericCols.slice(0, 2)) {
    topInsights.push(
      `${numCol.column} Distribution: Ranges from ${numCol.min} to ${numCol.max} with a Mean of ${numCol.mean}, Median of ${numCol.median}, and Standard Deviation of ${numCol.stdDev}.`
    );
  }

  if (categoricalCols.length > 0) {
    const catCol = categoricalCols[0];
    const topItem = catCol.topValues?.[0];
    if (topItem) {
      const sharePct = roundStat((topItem.count / cleanedRows) * 100);
      topInsights.push(
        `Dominant Category in "${catCol.column}": "${topItem.value}" is the most frequent entry (${topItem.count} records, ${sharePct}% share) out of ${catCol.uniqueCount} unique values.`
      );
    }
  }

  if (topInsights.length < 5 && numericCols.length >= 3) {
    const thirdNum = numericCols[2];
    topInsights.push(
      `${thirdNum.column} Summary: Average value is ${thirdNum.mean} (Median: ${thirdNum.median}, Min: ${thirdNum.min}, Max: ${thirdNum.max}).`
    );
  }

  while (topInsights.length < 5) {
    topInsights.push(
      `Schema Composition: Contains ${numericCols.length} numerical metric column(s) and ${categoricalCols.length} categorical/text attribute column(s).`
    );
    break;
  }

  // 5. Build Chart Data for Visualization
  let chartTitle = `${fileName} — Visual Distribution`;
  let chartXLabel = headers[0] || "Category";
  let chartYLabel = "Value";
  const chartData: SpreadsheetChartPoint[] = [];

  if (numericCols.length > 0) {
    const primaryMetric = numericCols[0];
    const labelColIndex =
      categoricalCols.length > 0
        ? headers.indexOf(categoricalCols[0].column)
        : 0;
    const metricColIndex = headers.indexOf(primaryMetric.column);

    chartTitle = `${primaryMetric.column} by ${headers[labelColIndex] || "Record"}`;
    chartXLabel = headers[labelColIndex] || "Record";
    chartYLabel = primaryMetric.column;

    for (let i = 0; i < Math.min(cleanedDataRows.length, 10); i++) {
      const r = cleanedDataRows[i];
      const rawLabel = r[labelColIndex] || `Row ${i + 1}`;
      const numVal = parseNumericValue(r[metricColIndex] || "");
      if (numVal !== null) {
        chartData.push({
          label: rawLabel.length > 18 ? `${rawLabel.slice(0, 16)}…` : rawLabel,
          value: roundStat(numVal),
        });
      }
    }
  } else if (categoricalCols.length > 0 && categoricalCols[0].topValues) {
    const primaryCat = categoricalCols[0];
    chartTitle = `Top Frequencies in ${primaryCat.column}`;
    chartXLabel = primaryCat.column;
    chartYLabel = "Count";
    for (const item of primaryCat.topValues) {
      chartData.push({
        label:
          item.value.length > 18 ? `${item.value.slice(0, 16)}…` : item.value,
        value: item.count,
      });
    }
  }

  // 6. Build sample Markdown table (first 8 rows) for LLM prompt context
  const sampleRows = cleanedDataRows.slice(0, 8);
  const mdHeader = `| ${headers.join(" | ")} |`;
  const mdDivider = `| ${headers.map(() => "---").join(" | ")} |`;
  const mdBody = sampleRows
    .map((r) => `| ${r.map((c) => c || "-").join(" | ")} |`)
    .join("\n");
  const sampleMarkdownTable = `${mdHeader}\n${mdDivider}\n${mdBody}`;

  return {
    fileName,
    totalRows,
    cleanedRows,
    removedDuplicateRows,
    totalColumns: numCols,
    missingValuesCount,
    columns: columnStats,
    topInsights: topInsights.slice(0, 5),
    chartTitle,
    chartXLabel,
    chartYLabel,
    chartData,
    cleanedCsvContent,
    sampleMarkdownTable,
  };
}

/**
 * Formats a SpreadsheetAnalysisReport into a rich context prompt for the AI model.
 */
export function formatSpreadsheetReportForPrompt(
  report: SpreadsheetAnalysisReport
): string {
  const statsLines = report.columns.map((c) => {
    if (c.type === "numeric") {
      return `- **${c.column}** (Numeric): Count=${c.totalCount}, Missing=${c.missingCount}, Mean=${c.mean}, Median=${c.median}, Min=${c.min}, Max=${c.max}, StdDev=${c.stdDev}`;
    }
    if (c.type === "categorical") {
      const topStr = (c.topValues || [])
        .map((t) => `${t.value} (${t.count})`)
        .join(", ");
      return `- **${c.column}** (Categorical): Count=${c.totalCount}, Missing=${c.missingCount}, Unique=${c.uniqueCount}, Top Values=[${topStr}]`;
    }
    return `- **${c.column}** (Empty): Missing=${c.missingCount}`;
  });

  return `[AUTOMATED SPREADSHEET & DATA ANALYSIS REPORT FOR "${report.fileName}"]:
- Total Raw Rows: ${report.totalRows}
- Cleaned Active Rows: ${report.cleanedRows} (Removed ${report.removedDuplicateRows} duplicate rows)
- Total Columns: ${report.totalColumns}
- Missing Cells Detected & Imputed: ${report.missingValuesCount}

[Statistical Summary by Column]:
${statsLines.join("\n")}

[Top 5 Automated Insights]:
${report.topInsights.map((ins, i) => `${i + 1}. ${ins}`).join("\n")}

[Sample Data Preview (First ${Math.min(8, report.cleanedRows)} Cleaned Rows)]:
${report.sampleMarkdownTable}`;
}
