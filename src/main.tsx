import { createRoot } from "react-dom/client";
import { TrustlessWorkConfig, development } from "@trustless-work/escrow";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <TrustlessWorkConfig baseURL={development} apiKey={import.meta.env.VITE_TW_API_KEY ?? ""}>
    <App />
  </TrustlessWorkConfig>,
);
