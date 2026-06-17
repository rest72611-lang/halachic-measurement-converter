import crypto from "node:crypto";
import fs from "node:fs/promises";
import path from "node:path";
import { OpenAI, OpenAIEmbedding } from "@llamaindex/openai";
import { SimpleDirectoryReader } from "@llamaindex/readers/directory";
import { Document, MetadataMode, NodeWithScore, Settings, VectorStoreIndex, storageContextFromDefaults } from "llamaindex";
import { appConfig } from "../2-utils/app-config.js";
import { buildStructuredDocuments } from "../2-utils/chunk-structured-text.js";
import { resolveKnowledgeQuery } from "../2-utils/measurement-knowledge.js";
import { DocumentInput, QueryResponse, RagStats, StoredDocument } from "../3-models/rag-model.js";

interface RagServiceOptions {
  storagePath: string;
  indexPersistPath: string;
  importDirectoryPath: string;
  openAIEmbeddingModel: string;
  openAIChatModel: string;
  chunkSize: number;
  chunkOverlap: number;
}

const DOC_STORE_FILENAME = "doc_store.json";
const INDEX_STORE_FILENAME = "index_store.json";
const VECTOR_STORE_FILENAME = "vector_store.json";

export class RagService {
  private readonly storagePath: string;
  private readonly indexPersistPath: string;
  private readonly importDirectoryPath: string;
  private readonly openAIEmbeddingModel: string;
  private readonly openAIChatModel: string;
  private readonly chunkSize: number;
  private readonly chunkOverlap: number;
  private readonly llm: OpenAI;
  private cachedIndex: VectorStoreIndex | null = null;
  private indexPromise: Promise<VectorStoreIndex> | null = null;

  public constructor({
    storagePath,
    indexPersistPath,
    importDirectoryPath,
    openAIEmbeddingModel,
    openAIChatModel,
    chunkSize,
    chunkOverlap
  }: RagServiceOptions) {
    this.storagePath = storagePath;
    this.indexPersistPath = indexPersistPath;
    this.importDirectoryPath = importDirectoryPath;
    this.openAIEmbeddingModel = openAIEmbeddingModel;
    this.openAIChatModel = openAIChatModel;
    this.chunkSize = chunkSize;
    this.chunkOverlap = chunkOverlap;
    this.llm = new OpenAI({
      model: this.openAIChatModel,
      temperature: 0.2
    });

    this.configureLlamaIndex();
  }

  public async ingestDocuments(
    documents: DocumentInput[]
  ): Promise<{ insertedDocuments: number; totalDocuments: number }> {
    const normalized = documents.flatMap((document, index) =>
      normalizeInputDocument(document, index, this.chunkSize, this.chunkOverlap)
    );
    const current = await this.readStoredDocuments();
    const merged = mergeDocuments(current, normalized);

    await this.writeStoredDocuments(merged);
    await this.rebuildIndex(merged);

    return {
      insertedDocuments: normalized.length,
      totalDocuments: merged.length
    };
  }

  public async ingestDirectory(
    directoryPath = this.importDirectoryPath
  ): Promise<{ insertedDocuments: number; totalDocuments: number; directoryPath: string }> {
    await fs.mkdir(directoryPath, { recursive: true });

    const reader = new SimpleDirectoryReader();
    const loadedDocuments = await reader.loadData(directoryPath);
    const normalizedDirectoryPath = path.resolve(directoryPath);
    const normalized = loadedDocuments.flatMap((document, index) =>
      normalizeDirectoryDocument({
        baseId: document.id_ || `file-${Date.now()}-${index}-${crypto.randomUUID()}`,
        text: document.getContent(MetadataMode.NONE),
        metadata: document.metadata || {},
        chunkSize: this.chunkSize,
        chunkOverlap: this.chunkOverlap
      })
    );

    const current = await this.readStoredDocuments();
    const retained = current.filter((document) => !isDocumentInsideDirectory(document, normalizedDirectoryPath));
    const merged = mergeDocuments(retained, normalized);

    await this.writeStoredDocuments(merged);
    await this.rebuildIndex(merged);

    return {
      insertedDocuments: normalized.length,
      totalDocuments: merged.length,
      directoryPath
    };
  }

  public async query(query: string, topK = 5): Promise<QueryResponse> {
    const directResult = resolveKnowledgeQuery(query);

    if (directResult) {
      return {
        query,
        topK,
        answer: directResult.answer,
        matches: [],
        prompt: "",
        responseMode: directResult.mode
      };
    }

    const storedDocuments = await this.readStoredDocuments();

    if (storedDocuments.length === 0) {
      return {
        query,
        topK,
        answer: "אין עדיין מסמכים מאונדקסים, ולכן אין לי מספיק מידע לענות.",
        matches: [],
        prompt: buildPrompt(query, []),
        responseMode: "rag"
      };
    }

    const index = await this.getOrCreateIndex();
    const retriever = index.asRetriever({ similarityTopK: topK });
    const matches = await retriever.retrieve(query);

    const prompt = buildPrompt(query, matches);
    const answer = await this.generateAnswer(prompt);

    return {
      query,
      topK,
      answer,
      matches: matches.map((match) => ({
        id: match.node.id_,
        score: Number((match.score || 0).toFixed(4)),
        content: match.node.getContent(MetadataMode.NONE),
        metadata: match.node.metadata || {}
      })),
      prompt,
      responseMode: "rag"
    };
  }

  public async getStats(): Promise<RagStats> {
    const documents = await this.readStoredDocuments();

    return {
      documents: documents.length,
      storagePath: this.storagePath,
      importDirectoryPath: this.importDirectoryPath
    };
  }

  public async ensureIndexReady(): Promise<void> {
    const storedDocuments = await this.readStoredDocuments();

    if (storedDocuments.length === 0) {
      return;
    }

    await this.getOrCreateIndex(storedDocuments);
  }

  private configureLlamaIndex(): void {
    Settings.embedModel = new OpenAIEmbedding({
      model: this.openAIEmbeddingModel
    });
    Settings.chunkSize = this.chunkSize;
    Settings.chunkOverlap = this.chunkOverlap;
  }

  private async generateAnswer(prompt: string): Promise<string> {
    const response = await this.llm.chat({
      messages: [
        {
          role: "system",
          content: [
            "You are a precision-first Hebrew RAG assistant for halachic measurements.",
            "Answer only from the retrieved context.",
            "Never invent values, sources, units, or opinions.",
            "If the context is insufficient, contradictory, or does not contain the exact requested information, say clearly that there is not enough information in the provided sources.",
            "When different shiurim or opinions appear, keep them separate and label each one clearly.",
            "Do not merge values from different methods or authorities into one answer.",
            "Prefer exact numeric values and units as they appear in the context.",
            "Answer in Hebrew unless the user explicitly asked in another language."
          ].join(" ")
        },
        {
          role: "user",
          content: prompt
        }
      ]
    });

    if (typeof response.message.content === "string") {
      return response.message.content;
    }

    return extractTextFromMessageContent(response.message.content);
  }

  private async getOrCreateIndex(storedDocuments?: StoredDocument[]): Promise<VectorStoreIndex> {
    if (this.cachedIndex) {
      return this.cachedIndex;
    }

    if (this.indexPromise) {
      return this.indexPromise;
    }

    const buildPromise = this.loadOrCreateIndex(storedDocuments);
    this.indexPromise = buildPromise;

    try {
      this.cachedIndex = await buildPromise;
      return this.cachedIndex;
    } finally {
      if (this.indexPromise === buildPromise) {
        this.indexPromise = null;
      }
    }
  }

  private async readStoredDocuments(): Promise<StoredDocument[]> {
    await fs.mkdir(path.dirname(this.storagePath), { recursive: true });

    try {
      const content = await fs.readFile(this.storagePath, "utf8");
      return JSON.parse(content) as StoredDocument[];
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code === "ENOENT") {
        await this.writeStoredDocuments([]);
        return [];
      }

      throw error;
    }
  }

  private async writeStoredDocuments(documents: StoredDocument[]): Promise<void> {
    await fs.mkdir(path.dirname(this.storagePath), { recursive: true });
    await fs.writeFile(this.storagePath, JSON.stringify(documents, null, 2), "utf8");
  }

  private async rebuildIndex(documents: StoredDocument[]): Promise<VectorStoreIndex> {
    this.cachedIndex = null;
    await fs.rm(this.indexPersistPath, { recursive: true, force: true });

    const buildPromise = this.createAndPersistIndex(documents);
    this.indexPromise = buildPromise;

    try {
      this.cachedIndex = await buildPromise;
      return this.cachedIndex;
    } finally {
      if (this.indexPromise === buildPromise) {
        this.indexPromise = null;
      }
    }
  }

  private async loadOrCreateIndex(storedDocuments?: StoredDocument[]): Promise<VectorStoreIndex> {
    const documents = storedDocuments ?? (await this.readStoredDocuments());

    if (documents.length === 0) {
      throw new Error("Cannot build an index without stored documents");
    }

    if (await this.hasPersistedIndex()) {
      const storageContext = await storageContextFromDefaults({
        persistDir: this.indexPersistPath
      });

      return VectorStoreIndex.init({
        storageContext
      });
    }

    return this.createAndPersistIndex(documents);
  }

  private async createAndPersistIndex(storedDocuments: StoredDocument[]): Promise<VectorStoreIndex> {
    const storageContext = await storageContextFromDefaults({
      persistDir: this.indexPersistPath
    });
    const documents = storedDocuments.map(
      (document) =>
        new Document({
          id_: document.id,
          text: document.text,
          metadata: document.metadata
        })
    );
    const index = await VectorStoreIndex.fromDocuments(documents, {
      storageContext
    });

    await this.persistIndex(index);

    return index;
  }

  private async persistIndex(index: VectorStoreIndex): Promise<void> {
    const docStorePath = path.join(this.indexPersistPath, DOC_STORE_FILENAME);
    const indexStorePath = path.join(this.indexPersistPath, INDEX_STORE_FILENAME);
    const vectorStorePath = path.join(this.indexPersistPath, VECTOR_STORE_FILENAME);
    const textVectorStore = Object.values(index.storageContext.vectorStores)[0];

    await fs.mkdir(this.indexPersistPath, { recursive: true });
    await Promise.resolve(index.storageContext.docStore.persist(docStorePath));
    await Promise.resolve(index.storageContext.indexStore.persist(indexStorePath));

    if (textVectorStore && "persist" in textVectorStore && typeof textVectorStore.persist === "function") {
      await textVectorStore.persist(vectorStorePath);
    }
  }

  private async hasPersistedIndex(): Promise<boolean> {
    const requiredFiles = [
      path.join(this.indexPersistPath, DOC_STORE_FILENAME),
      path.join(this.indexPersistPath, INDEX_STORE_FILENAME),
      path.join(this.indexPersistPath, VECTOR_STORE_FILENAME)
    ];

    const existence = await Promise.all(requiredFiles.map((filePath) => fileExists(filePath)));
    return existence.every(Boolean);
  }
}

function buildPrompt(query: string, matches: NodeWithScore[]): string {
  const context = matches
    .map((match, index) => {
      const metadataEntries = Object.entries(match.node.metadata || {})
        .filter(([, value]) => value !== undefined && value !== null && value !== "")
        .map(([key, value]) => `${key}: ${String(value)}`)
        .join(", ");

      const metadataBlock = metadataEntries ? `Metadata: ${metadataEntries}\n` : "";
      const scoreBlock = typeof match.score === "number" ? `Score: ${match.score.toFixed(4)}\n` : "";

      return [
        `[${index + 1}]`,
        scoreBlock.trimEnd(),
        metadataBlock.trimEnd(),
        "Content:",
        match.node.getContent(MetadataMode.NONE)
      ]
        .filter(Boolean)
        .join("\n");
    })
    .join("\n\n");

  return [
    "ענה על השאלה רק על בסיס ה-context הבא.",
    "אם אין ב-context תשובה מספקת, אמור שאין מספיק מידע במקורות שסופקו.",
    "אם יש כמה שיטות או כמה שיעורים, הצג אותם בנפרד ואל תאחד ביניהם.",
    "אם יש מספר מדויק, העדף אותו על פני ניסוח כללי.",
    "",
    "Context:",
    context || "No relevant context found.",
    "",
    `Question: ${query}`,
    "",
    "Answer format:",
    "1. תשובה ישירה במשפט הראשון.",
    "2. אם צריך, שורת הבהרה קצרה עם הבחנה בין שיטות או מקורות.",
    "3. אם אין מספיק מידע, כתוב במפורש שאין מספיק מידע במקורות שסופקו."
  ].join("\n");
}

function extractTextFromMessageContent(content: string | Array<{ type: string; text?: string }>): string {
  if (typeof content === "string") {
    return content;
  }

  const text = content
    .filter((part) => part.type === "text" && typeof part.text === "string")
    .map((part) => part.text)
    .join("\n")
    .trim();

  return text || "אין לי מספיק מידע במקורות שסופקו.";
}

function normalizeInputDocument(
  document: DocumentInput,
  index: number,
  chunkSize: number,
  chunkOverlap: number
): StoredDocument[] {
  if (!document || typeof document.text !== "string" || document.text.trim().length === 0) {
    const error = new Error(`Document at index ${index} is missing a valid text field`) as Error & {
      statusCode?: number;
    };
    error.statusCode = 400;
    throw error;
  }

  return buildStructuredDocuments({
    baseId: document.id || `doc-${Date.now()}-${index}-${crypto.randomUUID()}`,
    text: document.text,
    metadata: document.metadata || {},
    chunkSize,
    chunkOverlap
  });
}

function normalizeDirectoryDocument({
  baseId,
  text,
  metadata,
  chunkSize,
  chunkOverlap
}: {
  baseId: string;
  text: string;
  metadata: Record<string, unknown>;
  chunkSize: number;
  chunkOverlap: number;
}): StoredDocument[] {
  if (!isUsefulDocumentText(text)) {
    return [];
  }

  return buildStructuredDocuments({
    baseId,
    text,
    metadata,
    chunkSize,
    chunkOverlap
  });
}

function mergeDocuments(current: StoredDocument[], next: StoredDocument[]): StoredDocument[] {
  const nextSourceIds = new Set(next.map(getDocumentSourceId).filter((value): value is string => Boolean(value)));
  const mergedCurrent = current.filter((document) => {
    const sourceId = getDocumentSourceId(document);
    return !sourceId || !nextSourceIds.has(sourceId);
  });
  const documentsById = new Map(mergedCurrent.map((document) => [document.id, document]));

  for (const document of next) {
    documentsById.set(document.id, document);
  }

  return [...documentsById.values()];
}

function getDocumentSourceId(document: StoredDocument): string | null {
  const metadataSourceId = document.metadata?.sourceId;

  if (typeof metadataSourceId === "string" && metadataSourceId.trim()) {
    return metadataSourceId;
  }

  const legacyMatch = document.id.match(/^(.*)-chunk-\d+(?:-[0-9a-f-]+)?$/i);
  return legacyMatch?.[1] || null;
}

function isDocumentInsideDirectory(document: StoredDocument, directoryPath: string): boolean {
  const filePath = document.metadata?.file_path;

  if (typeof filePath !== "string" || !filePath.trim()) {
    return false;
  }

  return path.resolve(filePath).startsWith(directoryPath);
}

function isUsefulDocumentText(text: string): boolean {
  const normalized = String(text || "").trim();

  if (!normalized) {
    return false;
  }

  const replacementChars = (normalized.match(/\uFFFD/g) || []).length;
  const controlChars = (normalized.match(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g) || []).length;
  const readableChars = (normalized.match(/[\p{L}\p{N}\p{P}\p{Zs}\n]/gu) || []).length;
  const totalLength = normalized.length;
  const unreadableRatio = (replacementChars + controlChars) / totalLength;
  const readableRatio = readableChars / totalLength;

  return unreadableRatio < 0.08 && readableRatio > 0.7;
}

async function fileExists(filePath: string): Promise<boolean> {
  try {
    await fs.access(filePath);
    return true;
  } catch {
    return false;
  }
}

export const ragService = new RagService({
  storagePath: appConfig.storagePath,
  indexPersistPath: appConfig.indexPersistPath,
  importDirectoryPath: appConfig.importDirectoryPath,
  openAIEmbeddingModel: appConfig.openAIEmbeddingModel,
  openAIChatModel: appConfig.openAIChatModel,
  chunkSize: appConfig.chunkSize,
  chunkOverlap: appConfig.chunkOverlap
});
