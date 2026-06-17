import { Outlet } from "react-router-dom";
import { useEffect, useState } from "react";
import Header from "../Header/Header";
import Menu from "../Menu/Menu";
import Routing from "../Routing/Routing";
import { HealthResponse } from "../../../models/RagModel";
import ragService from "../../../Services/RagService";
import { appConfig } from "../../../Utils/appConfig";
import "./Layout.css";

function Layout(): JSX.Element {
  const [health, setHealth] = useState<HealthResponse | null>(null);
  const [indexing, setIndexing] = useState(false);

  useEffect(() => {
    void refreshHealth();
  }, []);

  async function refreshHealth() {
    const data = await ragService.getHealth();
    setHealth(data);
  }

  async function handleIngestDirectory() {
    setIndexing(true);

    try {
      await ragService.ingestDirectory(appConfig.defaultDirectoryPath);
      await refreshHealth();
    } finally {
      setIndexing(false);
    }
  }

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <Header />
        <Menu
          health={health}
          topK={appConfig.defaultTopK}
          indexing={indexing}
          onIngestDirectory={() => void handleIngestDirectory()}
        />
      </aside>

      <main className="content">
        <Routing />
        <Outlet />
      </main>
    </div>
  );
}

export default Layout;
