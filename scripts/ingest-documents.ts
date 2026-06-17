import fs from "node:fs/promises";
import path from "node:path";
import { appConfig } from "../Backend/src/2-utils/app-config.js";
import { buildStructuredDocuments } from "../Backend/src/2-utils/chunk-structured-text.js";
import { StoredDocument } from "../Backend/src/3-models/rag-model.js";

const SUPPORTED_EXTENSIONS = new Set([".md", ".txt"]);

async function main(): Promise<void> {
  const sourceDirectory = path.resolve(process.argv[2] || appConfig.importDirectoryPath);
  const outputPath = appConfig.storagePath;

  await fs.mkdir(sourceDirectory, { recursive: true });
  await fs.mkdir(path.dirname(outputPath), { recursive: true });

  const files = await collectSupportedFiles(sourceDirectory);
  const documents: StoredDocument[] = [];

  for (const filePath of files) {
    const text = await fs.readFile(filePath, "utf8");
    const relativePath = path.relative(sourceDirectory, filePath);
    const baseId = slugify(relativePath.replace(/\.[^.]+$/, ""));

    documents.push(
      ...buildStructuredDocuments({
        baseId,
        text,
        metadata: {
          sourceFile: relativePath,
          filePath,
          ingestionMode: "cli",
          sourceDirectory
        },
        chunkSize: appConfig.chunkSize,
        chunkOverlap: appConfig.chunkOverlap
      })
    );
  }

  await fs.writeFile(outputPath, JSON.stringify(documents, null, 2), "utf8");

  console.log(`Ingested ${files.length} source file(s).`);
  console.log(`Created ${documents.length} chunk(s).`);
  console.log(`Wrote ${outputPath}`);

  if (!process.env.OPENAI_API_KEY || process.env.OPENAI_API_KEY.includes("your_openai")) {
    console.log("No real OPENAI_API_KEY detected. Vector index will be built lazily when a key is provided.");
  }
}

async function collectSupportedFiles(directoryPath: string): Promise<string[]> {
  const entries = await fs.readdir(directoryPath, { withFileTypes: true });
  const files: string[] = [];

  for (const entry of entries) {
    const fullPath = path.join(directoryPath, entry.name);

    if (entry.isDirectory()) {
      files.push(...await collectSupportedFiles(fullPath));
      continue;
    }

    if (SUPPORTED_EXTENSIONS.has(path.extname(entry.name).toLowerCase())) {
      files.push(fullPath);
    }
  }

  return files.sort();
}

function slugify(value: string): string {
  return value
    .toLowerCase()
    .replace(/[\\/]+/g, "-")
    .replace(/[^a-z0-9א-ת-]+/gi, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "") || `document-${Date.now()}`;
}

main().catch((error) => {
  console.error("Document ingestion failed:");
  console.error(error);
  process.exitCode = 1;
});
