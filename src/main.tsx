import { StrictMode } from "react";
import { createRoot } from "react-dom/client";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <main style={{ padding: "2rem", fontFamily: "sans-serif" }}>
      <h1>Popote</h1>
      <p>Initialisation en cours…</p>
    </main>
  </StrictMode>
);
