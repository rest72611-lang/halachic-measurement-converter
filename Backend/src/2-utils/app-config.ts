import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const rootDir = path.resolve(__dirname, "../../..");

loadEnvFile(path.resolve(rootDir, ".env"));

class AppConfig {
  public readonly port = Number(process.env.PORT || 3001);
  public readonly chunkSize = Number(process.env.CHUNK_SIZE || 900);
  public readonly chunkOverlap = Number(process.env.CHUNK_OVERLAP || 120);
  public readonly storagePath = path.resolve(rootDir, process.env.STORAGE_PATH || "./data/documents.json");
  public readonly indexPersistPath = path.resolve(rootDir, process.env.INDEX_PERSIST_PATH || "./data/index");
  public readonly importDirectoryPath = path.resolve(
    rootDir,
    process.env.IMPORT_DIRECTORY_PATH || "./documents/READY"
  );
  public readonly openAIEmbeddingModel = process.env.OPENAI_EMBED_MODEL || "text-embedding-3-small";
  public readonly openAIChatModel = process.env.OPENAI_CHAT_MODEL || "gpt-4o-mini";
  public readonly frontendDistPath = path.resolve(rootDir, "dist/frontend");
  public readonly hasOpenAIKey = Boolean(process.env.OPENAI_API_KEY && !process.env.OPENAI_API_KEY.includes("your_openai") && !process.env.OPENAI_API_KEY.includes("test_key"));
}

export const appConfig = new AppConfig();

function loadEnvFile(filePath: string): void {
  if (!fs.existsSync(filePath)) {
    return;
  }

  const fileContent = fs.readFileSync(filePath, "utf8");
  const lines = fileContent.split(/\r?\n/);

  for (const rawLine of lines) {
    const line = rawLine.trim();

    if (!line || line.startsWith("#")) {
      continue;
    }

    const separatorIndex = line.indexOf("=");

    if (separatorIndex <= 0) {
      continue;
    }

    const key = line.slice(0, separatorIndex).trim();
    let value = line.slice(separatorIndex + 1).trim();

    if (
      (value.startsWith("\"") && value.endsWith("\"")) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }

    if (!(key in process.env)) {
      process.env[key] = value;
    }
  }
}
