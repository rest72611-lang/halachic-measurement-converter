import { HealthResponse, QueryResponse } from "../models/RagModel";

class RagService {
  public async getHealth(): Promise<HealthResponse> {
    const response = await fetch("/health");
    return response.json() as Promise<HealthResponse>;
  }

  public async askQuestion(query: string, topK: number): Promise<QueryResponse> {
    const response = await fetch("/query", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ query, topK })
    });

    const data = (await response.json()) as QueryResponse | { error: string };

    if (!response.ok) {
      throw new Error("error" in data ? data.error : "Query failed");
    }

    return data as QueryResponse;
  }

  public async ingestDirectory(directoryPath: string): Promise<void> {
    const response = await fetch("/documents/directory", {
      method: "POST",
      headers: {
        "Content-Type": "application/json"
      },
      body: JSON.stringify({ directoryPath })
    });

    const data = (await response.json()) as { error?: string };

    if (!response.ok) {
      throw new Error(data.error || "Directory ingest failed");
    }
  }
}

const ragService = new RagService();

export default ragService;
