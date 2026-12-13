import React from "react";
import { createRoot } from "react-dom/client";
import App from "./App.tsx";
import "./index.css";
import { registraServiceWorker } from "./lib/notifiche/canale";
import { avviaDiagnosi } from "./lib/diagnosiAvvio";
import { avviaFotoMorbide } from "./lib/fotoMorbide";

// Le notifiche push e, dal 14 dicembre, la copia della pagina per la rete
// lenta (public/sw.js).
registraServiceWorker();
// Il registro di avvii e ritorni (solo sul telefono) e le foto che entrano
// quando sono pronte: prima di React, così vedono tutto dall'inizio.
avviaDiagnosi();
avviaFotoMorbide();

createRoot(document.getElementById("root")!).render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
