
import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { initMercadoPago } from "@mercadopago/sdk-react";

import "./index.css";
import App from "./App.jsx";

const publicKey = import.meta.env.VITE_MERCADOPAGO_PUBLIC_KEY;

if (!publicKey) {
    console.error("A Public Key do Mercado Pago não foi configurada.");
} else {
    initMercadoPago(publicKey, {
        locale: "pt-BR",
    });
}

createRoot(document.getElementById("root")).render(
    <StrictMode>
        <App />
    </StrictMode>
);
