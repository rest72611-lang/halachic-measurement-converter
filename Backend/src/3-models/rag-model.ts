export interface DocumentInput {
  id?: string;
  text: string;
  metadata?: Record<string, unknown>;
}

export interface StoredDocument {
  id: string;
  text: string;
  metadata: Record<string, unknown>;
}

export interface QueryMatch {
  id: string;
  score: number;
  content: string;
  metadata: Record<string, unknown>;
}

export interface QueryResponse {
  query: string;
  topK: number;
  answer: string;
  matches: QueryMatch[];
  prompt: string;
  responseMode?: "direct" | "rag";
}

export interface RagStats {
  documents: number;
  storagePath: string;
  importDirectoryPath: string;
}
