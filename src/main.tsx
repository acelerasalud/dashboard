import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./app/App";
import { createContainer } from "./composition/container";
import "./presentation/styles/evo.css";

const root = document.getElementById("root");
if (!root) {
  throw new Error("No se encontró el nodo #root");
}

const container = createContainer();
createRoot(root).render(
  <StrictMode>
    {container.ok ? (
      <App container={container.value} />
    ) : (
      <div className="auth-shell">
        <div className="state-card">
          <h1>Configuración incompleta</h1>
          <p>{container.error.message}</p>
        </div>
      </div>
    )}
  </StrictMode>,
);
