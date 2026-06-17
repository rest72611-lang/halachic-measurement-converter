import "./Header.css";

function Header(): JSX.Element {
  return (
    <header className="Header">
      <span className="eyebrow">Converter + RAG</span>
      <h1>ממיר מידות הלכתיות</h1>
      <p>חישוב מדויק לשאלות המרה, ושכבת RAG להסברים ממקורות.</p>
    </header>
  );
}

export default Header;
