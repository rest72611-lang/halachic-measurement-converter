import { FormEvent } from "react";

interface QueryFormProps {
  question: string;
  topK: number;
  loading: boolean;
  onQuestionChange: (value: string) => void;
  onTopKChange: (value: number) => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
}

function QueryForm({
  question,
  topK,
  loading,
  onQuestionChange,
  onTopKChange,
  onSubmit
}: QueryFormProps): JSX.Element {
  return (
    <section className="query-panel">
      <form className="query-form" onSubmit={onSubmit}>
        <label className="field">
          <span>השאלה שלך</span>
          <textarea
            value={question}
            onChange={(event) => onQuestionChange(event.target.value)}
            placeholder="למשל: כמה זה 3 אמות לפי חזון איש?"
            rows={4}
          />
        </label>

        <label className="field compact">
          <span>כמה מקורות לשלוף ב־RAG</span>
          <input
            type="number"
            min={1}
            max={10}
            value={topK}
            onChange={(event) => onTopKChange(Number(event.target.value))}
          />
        </label>

        <div className="actions">
          <button className="primary-button" type="submit" disabled={loading || !question.trim()}>
            {loading ? "מחשב / מחפש..." : "שאל עכשיו"}
          </button>
        </div>
      </form>
    </section>
  );
}

export default QueryForm;
