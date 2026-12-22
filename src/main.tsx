import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./styles/fonts.css";
import "./styles/tokens.css";
import "./styles/base.css";
import { registerSW } from "virtual:pwa-register";
import { App } from "./app/App";
import { initPwaAutoUpdate } from "./app/pwaUpdate";

initPwaAutoUpdate(registerSW);

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);
