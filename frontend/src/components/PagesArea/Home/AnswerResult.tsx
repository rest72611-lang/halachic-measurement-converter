import { QueryResponse } from "../../../models/RagModel";

interface AnswerResultProps {
  result: QueryResponse | null;
}

function AnswerResult({ result }: AnswerResultProps): JSX.Element {
  return (
    <section className="answer-panel">
      <div className="panel-header">
        <span className="eyebrow">תשובה</span>
        <h2>מנוע ההמרה</h2>
      </div>

      {result ? (
        <>
          <article className="answer-card">
            {result.responseMode === "direct" ? <span className="eyebrow">חישוב ישיר</span> : <span className="eyebrow">RAG</span>}
            <p>{result.answer}</p>
          </article>

          {result.matches.length > 0 ? (
            <div className="sources-grid">
              {result.matches.map((match, index) => (
                <article className="source-card" key={match.id}>
                  <div className="source-meta">
                    <span>מקור {index + 1}</span>
                    <strong>{match.score.toFixed(4)}</strong>
                  </div>
                  <p className="source-content">{match.content}</p>
                  {Object.keys(match.metadata).length > 0 ? (
                    <dl className="metadata-list">
                      {Object.entries(match.metadata).map(([key, value]) => (
                        <div key={key}>
                          <dt>{key}</dt>
                          <dd>{String(value)}</dd>
                        </div>
                      ))}
                    </dl>
                  ) : null}
                </article>
              ))}
            </div>
          ) : null}
        </>
      ) : (
        <article className="empty-state">
          <h3>מוכן לשאלה הראשונה</h3>
          <p>נסה: כמה זה 3 אמות לפי חזון איש? או: כמה קבים יש בסאה?</p>
        </article>
      )}
    </section>
  );
}

export default AnswerResult;
