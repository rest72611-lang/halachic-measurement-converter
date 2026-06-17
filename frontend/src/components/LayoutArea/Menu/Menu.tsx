import { HealthResponse } from "../../../models/RagModel";
import "./Menu.css";

interface MenuProps {
  health: HealthResponse | null;
  topK: number;
  indexing: boolean;
  onIngestDirectory: () => void;
}

function Menu({ health, topK, indexing, onIngestDirectory }: MenuProps): JSX.Element {
  return (
    <>
      <div className="status-card">
        <h2>מצב מערכת</h2>
        <div className="status-grid">
          <div>
            <span>מסמכים מאונדקסים</span>
            <strong>{health?.stats.documents ?? "-"}</strong>
          </div>
          <div>
            <span>Top K</span>
            <strong>{topK}</strong>
          </div>
        </div>
        <button className="secondary-button" onClick={onIngestDirectory} disabled={indexing}>
          {indexing ? "מאנדקס..." : "אינדוקס מסמכי הסבר"}
        </button>
      </div>

      <div className="status-card muted">
        <h2>איך זה עובד</h2>
        <p>שאלת המרה נענית בחישוב ישיר. שאלת הסבר יכולה להשתמש ב־RAG אחרי אינדוקס.</p>
      </div>
    </>
  );
}

export default Menu;
