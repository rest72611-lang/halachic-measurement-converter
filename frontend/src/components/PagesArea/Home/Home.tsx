import { FormEvent, useState } from "react";
import { QueryResponse } from "../../../models/RagModel";
import ragService from "../../../Services/RagService";
import { appConfig } from "../../../Utils/appConfig";
import AnswerResult from "./AnswerResult";
import QueryForm from "./QueryForm";
import "./Home.css";

function Home(): JSX.Element {
  const [question, setQuestion] = useState("");
  const [topK, setTopK] = useState(appConfig.defaultTopK);
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<QueryResponse | null>(null);
  const [error, setError] = useState<string | null>(null);

  async function handleAsk(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setLoading(true);
    setError(null);

    try {
      const data = await ragService.askQuestion(question, topK);
      setResult(data);
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : "Query failed");
    } finally {
      setLoading(false);
    }
  }

  return (
    <>
      <QueryForm
        question={question}
        topK={topK}
        loading={loading}
        onQuestionChange={setQuestion}
        onTopKChange={setTopK}
        onSubmit={handleAsk}
      />

      {error ? <div className="error-banner">{error}</div> : null}

      <AnswerResult result={result} />
    </>
  );
}

export default Home;
