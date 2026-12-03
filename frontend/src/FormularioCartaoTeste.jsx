import { useState } from "react";

const estiloCampo = {
    width: "100%",
    padding: "10px 12px",
    marginTop: "4px",
    marginBottom: "12px",
    borderRadius: "8px",
    border: "1px solid #cbd5e1",
    boxSizing: "border-box",
};

function formatarNumero(valor) {
    return valor
        .replace(/\D/g, "")
        .slice(0, 19)
        .replace(/(\d{4})(?=\d)/g, "$1 ");
}

function formatarValidade(valor) {
    const digitos = valor.replace(/\D/g, "").slice(0, 4);
    return digitos.length > 2
        ? `${digitos.slice(0, 2)}/${digitos.slice(2)}`
        : digitos;
}

export default function FormularioCartaoTeste({ onSubmit, enviando }) {
    const [numero, setNumero] = useState("");
    const [titular, setTitular] = useState("");
    const [validade, setValidade] = useState("");
    const [cvv, setCvv] = useState("");

    function preencherTeste() {
        setNumero("4509 9535 6623 3704");
        setTitular("APRO");
        setValidade("11/30");
        setCvv("123");
    }

    function enviar(evento) {
        evento.preventDefault();
        onSubmit({
            cardNumber: numero,
            cardHolderName: titular,
            expirationDate: validade,
            securityCode: cvv,
        });
    }

    return (
        <form onSubmit={enviar} autoComplete="off">
            <p
                role="note"
                style={{
                    background: "#fef3c7",
                    color: "#92400e",
                    padding: "10px 12px",
                    borderRadius: "8px",
                    fontSize: "0.9rem",
                }}
            >
                Ambiente de teste: nenhuma cobrança real é feita. Não informe
                dados de cartões reais.
            </p>

            <label>
                Número do cartão
                <input
                    style={estiloCampo}
                    inputMode="numeric"
                    placeholder="0000 0000 0000 0000"
                    value={numero}
                    onChange={(e) => setNumero(formatarNumero(e.target.value))}
                    required
                />
            </label>

            <label>
                Nome do titular
                <input
                    style={estiloCampo}
                    placeholder="Como está no cartão"
                    value={titular}
                    onChange={(e) => setTitular(e.target.value)}
                    required
                />
            </label>

            <div style={{ display: "flex", gap: "12px" }}>
                <label style={{ flex: 1 }}>
                    Validade
                    <input
                        style={estiloCampo}
                        inputMode="numeric"
                        placeholder="MM/AA"
                        value={validade}
                        onChange={(e) =>
                            setValidade(formatarValidade(e.target.value))
                        }
                        required
                    />
                </label>

                <label style={{ flex: 1 }}>
                    CVV
                    <input
                        style={estiloCampo}
                        inputMode="numeric"
                        placeholder="123"
                        maxLength={4}
                        value={cvv}
                        onChange={(e) =>
                            setCvv(e.target.value.replace(/\D/g, "").slice(0, 4))
                        }
                        required
                    />
                </label>
            </div>

            <div style={{ display: "flex", gap: "12px", flexWrap: "wrap" }}>
                <button
                    type="submit"
                    className="botao-adicionar"
                    disabled={enviando}
                >
                    {enviando ? "Processando..." : "Pagar"}
                </button>

                <button
                    type="button"
                    onClick={preencherTeste}
                    disabled={enviando}
                    style={{
                        background: "transparent",
                        border: "1px solid #94a3b8",
                        borderRadius: "8px",
                        padding: "10px 14px",
                    }}
                >
                    Preencher cartão de teste
                </button>
            </div>
        </form>
    );
}
