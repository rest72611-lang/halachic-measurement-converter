import { StoredDocument } from "../3-models/rag-model.js";

interface StructuredChunkOptions {
  baseId: string;
  text: string;
  metadata?: Record<string, unknown>;
  chunkSize: number;
  chunkOverlap: number;
}

export function buildStructuredDocuments({
  baseId,
  text,
  metadata = {},
  chunkSize,
  chunkOverlap
}: StructuredChunkOptions): StoredDocument[] {
  const normalizedText = normalizeText(text);

  if (!normalizedText) {
    return [];
  }

  if (looksTabular(normalizedText)) {
    return buildTableChunks({
      baseId,
      text: normalizedText,
      metadata,
      chunkSize,
      chunkOverlap
    });
  }

  return buildSlidingWindowChunks({
    baseId,
    text: normalizedText,
    metadata,
    chunkSize,
    chunkOverlap
  });
}

function buildTableChunks({
  baseId,
  text,
  metadata,
  chunkSize,
  chunkOverlap
}: StructuredChunkOptions): StoredDocument[] {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return [];
  }

  const headerLines = takeHeaderLines(lines);
  const dataLines = lines.slice(headerLines.length);
  const contextPrefix = headerLines.length > 0 ? `${headerLines.join(" | ")}\n` : "";

  if (dataLines.length === 0) {
    return [
      createDocument(baseId, 1, text, {
        ...metadata,
        chunkType: "table-header"
      })
    ];
  }

  const chunks: StoredDocument[] = [];
  let currentLines: string[] = [];
  let currentLength = contextPrefix.length;
  let chunkIndex = 1;

  for (const line of dataLines) {
    const nextLength = currentLength + line.length + 1;

    if (currentLines.length > 0 && nextLength > chunkSize) {
      chunks.push(
        createDocument(baseId, chunkIndex, `${contextPrefix}${currentLines.join("\n")}`, {
          ...metadata,
          chunkType: "table-row-group",
          header: headerLines.join(" | ")
        })
      );

      const overlapLines = collectOverlapLines(currentLines, chunkOverlap);
      currentLines = [...overlapLines, line];
      currentLength = contextPrefix.length + currentLines.reduce((sum, item) => sum + item.length + 1, 0);
      chunkIndex += 1;
      continue;
    }

    currentLines.push(line);
    currentLength = nextLength;
  }

  if (currentLines.length > 0) {
    chunks.push(
      createDocument(baseId, chunkIndex, `${contextPrefix}${currentLines.join("\n")}`, {
        ...metadata,
        chunkType: "table-row-group",
        header: headerLines.join(" | ")
      })
    );
  }

  return chunks;
}

function buildSlidingWindowChunks({
  baseId,
  text,
  metadata,
  chunkSize,
  chunkOverlap
}: StructuredChunkOptions): StoredDocument[] {
  const chunks: StoredDocument[] = [];
  let start = 0;
  let chunkIndex = 1;

  while (start < text.length) {
    const end = Math.min(start + chunkSize, text.length);
    const chunk = text.slice(start, end).trim();

    if (chunk) {
      chunks.push(
        createDocument(baseId, chunkIndex, chunk, {
          ...metadata,
          chunkType: "text-window"
        })
      );
      chunkIndex += 1;
    }

    if (end === text.length) {
      break;
    }

    start = Math.max(end - chunkOverlap, start + 1);
  }

  return chunks;
}

function looksTabular(text: string): boolean {
  const lines = text
    .split("\n")
    .map((line) => line.trim())
    .filter(Boolean);

  if (lines.length < 3) {
    return false;
  }

  const scoredLines = lines.filter((line) => {
    const hasNumbers = /\d/.test(line);
    const hasColumnGaps = /\s{2,}|\t|\||:/.test(line);
    const isCompact = line.length <= 120;
    return hasNumbers && hasColumnGaps && isCompact;
  });

  return scoredLines.length / lines.length >= 0.25;
}

function normalizeText(text: string): string {
  return String(text || "")
    .replace(/\r\n/g, "\n")
    .replace(/\u00a0/g, " ")
    .replace(/[ \t]+/g, " ")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function takeHeaderLines(lines: string[]): string[] {
  const headers: string[] = [];

  for (const line of lines.slice(0, 3)) {
    const isHeaderCandidate = line.length <= 80 && !/\d{2,}/.test(line);

    if (!isHeaderCandidate) {
      break;
    }

    headers.push(line);
  }

  return headers;
}

function collectOverlapLines(lines: string[], chunkOverlap: number): string[] {
  const overlap: string[] = [];
  let total = 0;

  for (let index = lines.length - 1; index >= 0; index -= 1) {
    const line = lines[index];
    total += line.length + 1;

    if (total > chunkOverlap && overlap.length > 0) {
      break;
    }

    overlap.unshift(line);
  }

  return overlap;
}

function createDocument(
  baseId: string,
  chunkIndex: number,
  text: string,
  metadata: Record<string, unknown>
): StoredDocument {
  return {
    id: `${baseId}-chunk-${chunkIndex}`,
    text,
    metadata: {
      ...metadata,
      sourceId: baseId,
      chunkIndex
    }
  };
}
