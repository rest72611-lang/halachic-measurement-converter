export type QueryMatch = {
  id: string;
  score: number;
  content: string;
  metadata: Record<string, unknown>;
};

export type QueryResponse = {
  query: string;
  topK: number;
  answer: string;
  matches: QueryMatch[];
  prompt: string;
  responseMode?: "direct" | "rag";
};

export type HealthResponse = {
  ok: boolean;
  stats: {
    documents: number;
    storagePath: string;
    importDirectoryPath: string;
  };
};
