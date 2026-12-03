import { useState, useEffect, useRef, useCallback } from "react";
import "./App.css";
import FormularioCartaoTeste from "./FormularioCartaoTeste.jsx";

const API_BASE = "/api";
const SESSION_KEY = "hecommerce_session";

function formatCurrency(value) {
    return Number(value).toLocaleString("pt-BR", {
        style: "currency",
        currency: "BRL",
    });
}

function chaveDoHistorico(sessao) {
    return `hecommerce_search_history_${sessao?.usuario?.id || "guest"}`;
}

function carregarHistoricoLocal(chave) {
    try {
        const salvo = JSON.parse(localStorage.getItem(chave) || "[]");
        return Array.isArray(salvo) ? salvo : [];
    } catch {
        return [];
    }
}

function StatusPedidoTracker({ orderId }) {
    const [order, setOrder] = useState(null);
    const [loading, setLoading] = useState(true);
    const [erro, setErro] = useState("");

    const buscarStatus = useCallback((signal) => {
        return fetch(`${API_BASE}/orders/${orderId}`, { signal })
            .then(res => {
                if (!res.ok) throw new Error("Falha ao buscar status do pedido.");
                return res.json();
            })
            .then(data => {
                if (signal?.aborted) return;
                setOrder(data);
                setErro("");
            })
            .catch(err => {
                if (!signal?.aborted) setErro(err.message);
            })
            .finally(() => {
                if (!signal?.aborted) setLoading(false);
            });
    }, [orderId]);

    useEffect(() => {
        if (!orderId) return;
        const controller = new AbortController();
        const atualizar = () => buscarStatus(controller.signal);
        atualizar();
        const interval = setInterval(atualizar, 5000);
        return () => {
            clearInterval(interval);
            controller.abort();
        };
    }, [orderId, buscarStatus]);

    const etapas = [
        { chaves: ["PENDING", "PENDENTE"], rotulo: "Pendente" },
        { chaves: ["PAID", "PAGO"], rotulo: "Pago" },
        { chaves: ["PROCESSING", "EM_SEPARACAO", "EM_PROCESSAMENTO"], rotulo: "Em Separação" },
        { chaves: ["SHIPPED", "ENVIADO"], rotulo: "Enviado" },
        { chaves: ["DELIVERED", "ENTREGUE"], rotulo: "Entregue" },
    ];

    const obterEstagioEtapa = (chavesEtapa) => {
        if (!order || !order.status) return "futura";

        const statusAtual = String(order.status).toUpperCase();

        if (statusAtual === "CANCELLED" || statusAtual === "CANCELADO" || statusAtual === "REJECTED" || statusAtual === "RECUSADO") {
            return "cancelado";
        }

        const sequenciaEtapas = [
            ["PENDING", "PENDENTE"],
            ["PAID", "PAGO"],
            ["PROCESSING", "EM_SEPARACAO", "EM_PROCESSAMENTO"],
            ["SHIPPED", "ENVIADO"],
            ["DELIVERED", "ENTREGUE"]
        ];

        const indexAtual = sequenciaEtapas.findIndex(grupo => grupo.includes(statusAtual));
        const indexEtapa = sequenciaEtapas.findIndex(grupo => grupo.some(c => chavesEtapa.includes(c)));

        if (indexAtual === -1) return "futura";
        if (indexEtapa < indexAtual) return "concluida";
        if (indexEtapa === indexAtual) return "atual";
        return "futura";
    };

    return (
        <div style={{
            backgroundColor: "#1e293b",
            color: "#fff",
            borderRadius: "8px",
            padding: "16px",
            marginTop: "16px",
            border: "1px solid #334155"
        }}>
            <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", marginBottom: "12px" }}>
                <strong>Acompanhamento do Pedido #{orderId}</strong>
                <button
                    onClick={() => buscarStatus()}
                    style={{ background: "none", border: "none", color: "#3b82f6", cursor: "pointer", fontSize: "12px" }}
                >
                    ↻ Atualizar agora
                </button>
            </div>

            {loading && <p style={{ fontSize: "14px", opacity: 0.8 }}>Carregando status...</p>}
            {erro && <p style={{ color: "#ef4444", fontSize: "14px" }}>{erro}</p>}

            {order && (
                <div>
                    {String(order.status).toUpperCase() === "CANCELLED" || String(order.status).toUpperCase() === "CANCELADO" ? (
                        <p style={{ color: "#ef4444", fontWeight: "bold", margin: "8px 0" }}>
                            ✖ Pedido Cancelado / Pagamento Recusado
                        </p>
                    ) : (
                        <div style={{ display: "flex", justifyContent: "space-between", alignItems: "center", margin: "16px 0", gap: "8px" }}>
                            {etapas.map((step, idx) => {
                                const estagio = obterEstagioEtapa(step.chaves);
                                let cor = "#64748b";
                                if (estagio === "concluida") cor = "#22c55e";
                                if (estagio === "atual") cor = "#3b82f6";

                                return (
                                    <div key={idx} style={{ textAlign: "center", flex: 1 }}>
                                        <div style={{
                                            width: "14px",
                                            height: "14px",
                                            borderRadius: "50%",
                                            backgroundColor: cor,
                                            margin: "0 auto 6px auto",
                                            boxShadow: estagio === "atual" ? "0 0 8px #3b82f6" : "none"
                                        }} />
                                        <span style={{ fontSize: "11px", color: estagio === "atual" ? "#60a5fa" : "#94a3b8", fontWeight: estagio === "atual" ? "bold" : "normal" }}>
                                            {step.rotulo}
                                        </span>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                    <small style={{ fontSize: "10px", color: "#94a3b8", display: "block", textAlign: "right" }}>
                        Status atual: <strong>{order.status}</strong> (Atualização a cada 5s)
                    </small>
                </div>
            )}
        </div>
    );
}

function App() {
    const [busca, setBusca] = useState("");
    const [buscaAberta, setBuscaAberta] = useState(false);
    const [historicoBusca, setHistoricoBusca] = useState(() => carregarHistoricoLocal(chaveDoHistorico(null)));
    const [historicoCarregando, setHistoricoCarregando] = useState(false);
    const [tela, setTela] = useState("");
    const [carrinho, setCarrinho] = useState([]);
    const [produtos, setProdutos] = useState([]);
    const [notificacoes, setNotificacoes] = useState([]);
    const [meusPedidos, setMeusPedidos] = useState([]);
    const [pedidosCarregando, setPedidosCarregando] = useState(false);
    const [pedidoSelecionadoTracker, setPedidoSelecionadoTracker] = useState(null);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState("");
    const [sessao, setSessao] = useState(null);
    const [authErro, setAuthErro] = useState("");
    const [authCarregando, setAuthCarregando] = useState(false);
    const [carregandoCompra, setCarregandoCompra] = useState(false);

    const buscaRef = useRef(null);

    useEffect(() => {
        function fecharBuscaAoClicarFora(evento) {
            if (buscaRef.current && !buscaRef.current.contains(evento.target)) {
                setBuscaAberta(false);
            }
        }
        document.addEventListener("mousedown", fecharBuscaAoClicarFora);
        return () => document.removeEventListener("mousedown", fecharBuscaAoClicarFora);
    }, []);

    const [pedidoParaPagar, setPedidoParaPagar] = useState(null);
    const [resultadoPagamento, setResultadoPagamento] = useState("");
    const [erroPagamento, setErroPagamento] = useState("");
    const [pagamentoEnviando, setPagamentoEnviando] = useState(false);

    const [produtoEditando, setProdutoEditando] = useState(null);
    const [adminMensagem, setAdminMensagem] = useState("");
    const [adminErro, setAdminErro] = useState("");
    const [adminCarregando, setAdminCarregando] = useState(false);
    const [usuariosAdmin, setUsuariosAdmin] = useState([]);
    const [usuariosAdminErro, setUsuariosAdminErro] = useState("");
    const [usuariosAdminMsg, setUsuariosAdminMsg] = useState("");

    const token = sessao?.token;
    useEffect(() => {
        if (!token) return;
        const controller = new AbortController();

        async function carregarNotificacoes() {
            try {
                const resposta = await fetch(`${API_BASE}/notifications`, {
                    headers: { Authorization: `Bearer ${token}` },
                    signal: controller.signal,
                });
                if (resposta.ok) {
                    const dados = await resposta.json();
                    if (!controller.signal.aborted) setNotificacoes(dados);
                }
            } catch {
                // Falha silenciosa de polling
            }
        }

        carregarNotificacoes();
        const interval = setInterval(carregarNotificacoes, 5000);
        return () => {
            clearInterval(interval);
            controller.abort();
        };
    }, [token]);

    async function carregarMeusPedidos() {
        if (!sessao?.token || !sessao?.usuario?.id) return;
        setPedidosCarregando(true);
        try {
            const resposta = await fetch(`${API_BASE}/orders/user/${sessao.usuario.id}`, {
                headers: { Authorization: `Bearer ${sessao.token}` },
            });
            if (resposta.ok) {
                const dados = await resposta.json();
                setMeusPedidos(dados);
            } else {
                const resGeral = await fetch(`${API_BASE}/orders`, {
                    headers: { Authorization: `Bearer ${sessao.token}` },
                });
                if (resGeral.ok) {
                    const todos = await resGeral.json();
                    setMeusPedidos(todos.filter(p => p.userId === sessao.usuario.id || p.clienteId === sessao.usuario.id));
                }
            }
        } catch {
            setMeusPedidos([]);
        } finally {
            setPedidosCarregando(false);
        }
    }

    const chaveHistoricoLocal = chaveDoHistorico(sessao);

    const carregarHistoricoBusca = useCallback(async (sessaoAtual) => {
        const token = sessaoAtual?.token;
        const chave = chaveDoHistorico(sessaoAtual);
        if (token && sessionStorage.getItem(SESSION_KEY) !== token) return;

        const local = carregarHistoricoLocal(chave);
        setHistoricoBusca(local);

        setHistoricoCarregando(Boolean(token));
        if (!token) return;

        try {
            const resposta = await fetch(`${API_BASE}/products/history`, {
                headers: { Authorization: `Bearer ${token}` },
            });

            if (resposta.ok) {
                const dados = await resposta.json();
                if (sessionStorage.getItem(SESSION_KEY) !== token) return;
                setHistoricoBusca(dados);
                localStorage.setItem(chave, JSON.stringify(dados));
            }
        } catch {
            // Mantém backup local
        } finally {
            if (sessionStorage.getItem(SESSION_KEY) === token) setHistoricoCarregando(false);
        }
    }, []);

    const atualizarSessao = useCallback((novaSessao) => {
        setSessao(novaSessao);
        carregarHistoricoBusca(novaSessao);
    }, [carregarHistoricoBusca]);

    useEffect(() => {
        const token = sessionStorage.getItem(SESSION_KEY);

        if (!token) return;

        fetch(`${API_BASE}/auth/me`, {
            headers: { Authorization: `Bearer ${token}` },
        })
            .then(async (res) => {
                if (!res.ok) throw new Error("Sessão expirada");

                atualizarSessao({
                    token,
                    usuario: await res.json(),
                });
            })
            .catch(() => sessionStorage.removeItem(SESSION_KEY));
    }, [atualizarSessao]);

    async function registrarPesquisa(termo) {
        const texto = (termo || busca).trim();
        if (!texto) return;

        const registroLocal = {
            term: texto,
            searchedAt: new Date().toISOString(),
        };

        const atual = carregarHistoricoLocal(chaveHistoricoLocal).filter(
            (item) => item.term?.toLowerCase() !== texto.toLowerCase()
        );

        const atualizado = [registroLocal, ...atual].slice(0, 30);
        localStorage.setItem(chaveHistoricoLocal, JSON.stringify(atualizado));
        setHistoricoBusca(atualizado);
        setBusca(texto);
        setBuscaAberta(false);

        try {
            const respostaProdutos = await fetch(
                `${API_BASE}/products/search?nome=${encodeURIComponent(texto)}`
            );
            if (respostaProdutos.ok) {
                const encontrados = await respostaProdutos.json();
                setProdutos(encontrados);
            }
        } catch {
            // Preserva estado
        }

        if (sessao?.token) {
            try {
                await fetch(`${API_BASE}/products/history`, {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${sessao.token}`,
                    },
                    body: JSON.stringify({ term: texto }),
                });
                carregarHistoricoBusca(sessao);
            } catch {
                // Preserva estado
            }
        }
    }

    async function limparHistoricoBusca() {
        localStorage.removeItem(chaveHistoricoLocal);
        setHistoricoBusca([]);

        if (sessao?.token) {
            try {
                await fetch(`${API_BASE}/products/history`, {
                    method: "DELETE",
                    headers: { Authorization: `Bearer ${sessao.token}` },
                });
            } catch {
                // Limpeza local concluída
            }
        }
    }

    function selecionarPesquisaHistorica(termo) {
        setTela("");
        setBusca(termo);
        setBuscaAberta(false);
        registrarPesquisa(termo);
    }

    async function carregarProdutos() {
        setCarregando(true);
        setErro("");
        try {
            const resposta = await fetch(`${API_BASE}/products`);
            if (!resposta.ok) throw new Error("Erro ao carregar produtos");
            const dados = await resposta.json();
            setProdutos(dados);
        } catch (err) {
            setErro(err.message);
            setProdutos([]);
        } finally {
            setCarregando(false);
        }
    }

    useEffect(() => {
        let ativo = true;
        async function buscarProdutos() {
            try {
                const resposta = await fetch(`${API_BASE}/products`);
                if (!resposta.ok) throw new Error("Erro ao carregar produtos");
                const dados = await resposta.json();
                if (ativo) {
                    setProdutos(dados);
                    setErro("");
                }
            } catch (err) {
                if (ativo) {
                    setErro(err.message);
                    setProdutos([]);
                }
            } finally {
                if (ativo) setCarregando(false);
            }
        }
        buscarProdutos();
        return () => { ativo = false; };
    }, []);

    const produtosFiltrados = produtos.filter((produto) =>
        produto.nome.toLowerCase().includes(busca.toLowerCase())
    );

    const itensAgrupados = carrinho.reduce((itens, produto) => {
        const itemExistente = itens.find((item) => item.id === produto.id);
        if (itemExistente) {
            itemExistente.quantidade += 1;
        } else {
            itens.push({ ...produto, quantidade: 1 });
        }
        return itens;
    }, []);

    const totalCarrinho = itensAgrupados.reduce(
        (total, item) => total + Number(item.preco) * item.quantidade,
        0
    );

    const notificacoesNaoLidas = notificacoes.filter((n) => !n.lida).length;

    function adicionarCarrinho(produto) {
        setCarrinho((atual) => [...atual, produto]);
    }

    function marcarComoLida(id) {
        fetch(`${API_BASE}/notifications/${id}/read`, {
            method: "PATCH",
            headers: { Authorization: `Bearer ${sessao?.token}` }
        })
            .then(() => {
                setNotificacoes((atuais) =>
                    atuais.map((n) => (n.id === id ? { ...n, lida: true } : n))
                );
            })
            .catch(() => {});
    }

    async function enviarFormulario(evento) {
        evento.preventDefault();
        setAuthErro("");
        setAuthCarregando(true);

        const formulario = new FormData(evento.currentTarget);
        const cadastro = tela === "cadastro";

        const body = {
            email: formulario.get("email"),
            senha: formulario.get("senha"),
            ...(cadastro ? { nome: formulario.get("nome") } : {}),
        };

        try {
            const resposta = await fetch(
                `${API_BASE}/auth/${cadastro ? "register" : "login"}`,
                {
                    method: "POST",
                    headers: { "Content-Type": "application/json" },
                    body: JSON.stringify(body),
                }
            );

            const textoResposta = await resposta.text();
            let dados = {};
            if (textoResposta) {
                try { dados = JSON.parse(textoResposta); }
                catch { dados = { erro: textoResposta }; }
            }

            if (!resposta.ok) {
                throw new Error(dados.erro || dados.mensagem || "Não foi possível realizar a operação.");
            }

            if (dados.token) {
                sessionStorage.setItem(SESSION_KEY, dados.token);
                atualizarSessao(dados);
                setTela("");
            } else if (cadastro) {
                setTela("login");
            }
        } catch (err) {
            setAuthErro(err.message);
        } finally {
            setAuthCarregando(false);
        }
    }

    async function sair() {
        const token = sessao?.token;
        atualizarSessao(null);
        sessionStorage.removeItem(SESSION_KEY);
        setTela("");

        if (token) {
            try {
                await fetch(`${API_BASE}/auth/logout`, {
                    method: "POST",
                    headers: { Authorization: `Bearer ${token}` },
                });
            } catch {
                // Token revogado localmente
            }
        }
    }

    async function finalizarCompra() {
        if (!sessao || !sessao.token) {
            alert("Você precisa estar logado para finalizar a compra.");
            setTela("login");
            return;
        }

        if (carrinho.length === 0) {
            alert("Seu carrinho está vazio!");
            return;
        }

        setCarregandoCompra(true);

        try {
            const payloadPedido = {
                userId: sessao.usuario.id,
                items: itensAgrupados.map((item) => ({
                    productId: item.id,
                    quantity: item.quantidade,
                })),
            };

            const resposta = await fetch(`${API_BASE}/orders`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${sessao.token}`,
                },
                body: JSON.stringify(payloadPedido),
            });

            if (!resposta.ok) {
                const erroDados = await resposta.json().catch(() => ({}));
                throw new Error(erroDados.erro || erroDados.mensagem || "Falha ao processar o pedido.");
            }

            const pedidoCriado = await resposta.json();
            if (!pedidoCriado.id || pedidoCriado.total == null) {
                throw new Error("Resposta inválida do servidor de pedidos.");
            }

            setPedidoParaPagar(pedidoCriado);
            setResultadoPagamento("");
            setErroPagamento("");
            setTela("pagamento");
        } catch (err) {
            alert(`Erro ao finalizar compra: ${err.message}`);
        } finally {
            setCarregandoCompra(false);
        }
    }

    async function enviarPagamento(dadosCartao) {
        if (!pedidoParaPagar?.id) {
            setErroPagamento("Não foi possível identificar o pedido.");
            return;
        }

        if (!sessao?.token) {
            setErroPagamento("Sua sessão expirou. Entre novamente.");
            return;
        }

        setErroPagamento("");
        setResultadoPagamento("");
        setPagamentoEnviando(true);

        try {
            const resposta = await fetch(
                `${API_BASE}/payments/${pedidoParaPagar.id}`,
                {
                    method: "POST",
                    headers: {
                        "Content-Type": "application/json",
                        Authorization: `Bearer ${sessao.token}`,
                    },
                    body: JSON.stringify(dadosCartao),
                }
            );

            const textoResposta = await resposta.text();
            let dados = {};
            if (textoResposta) {
                try { dados = JSON.parse(textoResposta); }
                catch { dados = { mensagem: textoResposta }; }
            }

            if (!resposta.ok) {
                throw new Error(dados.message || dados.mensagem || dados.error || "Erro ao processar pagamento.");
            }

            const statusPagamento = String(dados.status || dados.statusPagamento || "").toLowerCase();

            if (statusPagamento === "approved" || statusPagamento === "aprovado") {
                setResultadoPagamento("approved");
                setCarrinho([]);
            } else if (statusPagamento === "rejected" || statusPagamento === "recusado") {
                setResultadoPagamento("rejected");
            } else {
                setResultadoPagamento("pending");
            }
        } catch (err) {
            setErroPagamento(err.message);
        } finally {
            setPagamentoEnviando(false);
        }
    }

    function encerrarPagamento() {
        setTela("");
        setPedidoParaPagar(null);
        setResultadoPagamento("");
        setErroPagamento("");
    }

    async function salvarProdutoAdmin(evento) {
        evento.preventDefault();
        setAdminErro("");
        setAdminMensagem("");
        setAdminCarregando(true);

        const formulario = new FormData(evento.currentTarget);
        const body = {
            nome: formulario.get("nome"),
            descricao: formulario.get("descricao"),
            preco: parseFloat(formulario.get("preco")),
            estoque: parseInt(formulario.get("estoque"), 10),
            categoria: formulario.get("categoria") || "Geral",
            emoji: formulario.get("emoji") || "📦",
            ativo: true,
        };

        const editando = Boolean(produtoEditando);
        const url = editando ? `${API_BASE}/products/${produtoEditando.id}` : `${API_BASE}/products`;
        const method = editando ? "PUT" : "POST";

        try {
            const resposta = await fetch(url, {
                method,
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${sessao?.token}`,
                },
                body: JSON.stringify(body),
            });

            if (!resposta.ok) throw new Error("Não foi possível salvar o produto.");
            setAdminMensagem(editando ? "Produto atualizado!" : "Produto cadastrado!");
            setProdutoEditando(null);
            carregarProdutos();
        } catch (err) {
            setAdminErro(err.message);
        } finally {
            setAdminCarregando(false);
        }
    }

    async function alternarStatusProduto(produto) {
        setAdminErro("");
        setAdminMensagem("");
        const desativando = produto.ativo;
        const url = desativando ? `${API_BASE}/products/${produto.id}` : `${API_BASE}/products/${produto.id}/restore`;
        const method = desativando ? "DELETE" : "PUT";

        try {
            const resposta = await fetch(url, {
                method,
                headers: { Authorization: `Bearer ${sessao?.token}` },
            });
            if (!resposta.ok) throw new Error("Falha ao alterar status.");
            setAdminMensagem(desativando ? "Produto desativado!" : "Produto restaurado!");
            carregarProdutos();
        } catch (err) {
            setAdminErro(err.message);
        }
    }

    async function carregarUsuariosAdmin() {
        setUsuariosAdminErro("");
        try {
            const resposta = await fetch(`${API_BASE}/auth/users/admin/all`, {
                headers: { Authorization: `Bearer ${sessao?.token}` },
            });
            if (!resposta.ok) throw new Error("Não foi possível carregar os usuários.");
            setUsuariosAdmin(await resposta.json());
        } catch (err) {
            setUsuariosAdminErro(err.message);
        }
    }

    async function promoverUsuario(email) {
        if (!window.confirm(`Tornar ${email} administrador?`)) return;
        setUsuariosAdminErro("");
        setUsuariosAdminMsg("");
        try {
            const resposta = await fetch(`${API_BASE}/auth/users/admin/promote`, {
                method: "POST",
                headers: {
                    "Content-Type": "application/json",
                    Authorization: `Bearer ${sessao?.token}`,
                },
                body: JSON.stringify({ email }),
            });
            if (!resposta.ok) throw new Error("Não foi possível promover o usuário.");
            setUsuariosAdminMsg(`${email} agora é administrador.`);
            carregarUsuariosAdmin();
        } catch (err) {
            setUsuariosAdminErro(err.message);
        }
    }

    return (
        <div className="site">
            <header className="cabecalho">
                <a className="logo" href="#inicio">
                    He<span>Commerce</span>
                </a>

                <div
                    ref={buscaRef}
                    className={`campo-busca ${buscaAberta ? "busca-aberta" : ""}`}
                >
                    <input
                        type="search"
                        placeholder="Buscar produtos..."
                        value={busca}
                        onFocus={() => setBuscaAberta(true)}
                        onChange={(evento) => {
                            const valor = evento.target.value;
                            setBusca(valor);
                            if (!valor.trim()) carregarProdutos();
                        }}
                        onKeyDown={(evento) => {
                            if (evento.key === "Enter") registrarPesquisa(busca);
                            if (evento.key === "Escape") setBuscaAberta(false);
                        }}
                    />

                    <button aria-label="Buscar" onClick={() => registrarPesquisa(busca)}>
                        ⌕
                    </button>

                    {buscaAberta && !busca.trim() && historicoBusca.length > 0 && (
                        <div className="dropdown-historico-busca">
                            <div className="dropdown-historico-titulo">
                                <strong>Pesquisas recentes</strong>
                                <button type="button" onClick={limparHistoricoBusca}>
                                    Limpar
                                </button>
                            </div>

                            {historicoBusca.slice(0, 5).map((item, index) => (
                                <button
                                    type="button"
                                    className="item-historico-busca"
                                    key={`${item.term}-${index}`}
                                    onClick={() => selecionarPesquisaHistorica(item.term)}
                                >
                                    <span aria-hidden="true">↺</span>
                                    <span>{item.term}</span>
                                    <span className="historico-reutilizar">↖</span>
                                </button>
                            ))}

                            {sessao && (
                                <button
                                    type="button"
                                    className="ver-historico-completo"
                                    onClick={() => {
                                        setBuscaAberta(false);
                                        setTela("perfil");
                                        carregarHistoricoBusca(sessao);
                                    }}
                                >
                                    Ver histórico completo
                                </button>
                            )}
                        </div>
                    )}
                </div>

                <nav className="acoes">
                    {sessao ? (
                        <>
                            <button
                                className="botao-entrar"
                                onClick={() => {
                                    setTela("perfil");
                                    carregarHistoricoBusca(sessao);
                                }}
                            >
                                {sessao.usuario.nome}{" "}
                                {sessao.usuario.role === "ADMIN" ? "★" : ""}
                            </button>

                            <button
                                className="botao-conta"
                                onClick={() => {
                                    setTela("pedidos");
                                    carregarMeusPedidos();
                                }}
                            >
                                Meus Pedidos
                            </button>

                            {sessao.usuario.role === "ADMIN" && (
                                <button
                                    className="botao-conta"
                                    onClick={() => {
                                        setAdminErro("");
                                        setAdminMensagem("");
                                        setTela("admin");
                                        carregarUsuariosAdmin();
                                    }}
                                >
                                    Administração
                                </button>
                            )}

                            <button className="botao-sair" onClick={sair}>
                                Sair
                            </button>
                        </>
                    ) : (
                        <>
                            <button
                                className="botao-entrar"
                                onClick={() => {
                                    setAuthErro("");
                                    setTela("login");
                                }}
                            >
                                Entrar
                            </button>

                            <button
                                className="botao-conta"
                                onClick={() => {
                                    setAuthErro("");
                                    setTela("cadastro");
                                }}
                            >
                                Criar conta
                            </button>
                        </>
                    )}

                    <button
                        className="botao-notificacoes"
                        type="button"
                        aria-label="Notificações"
                        title="Notificações"
                        onClick={() => setTela("notificacoes")}
                        style={{ position: "relative" }}
                    >
                        <svg
                            xmlns="http://www.w3.org/2000/svg"
                            width="22"
                            height="22"
                            viewBox="0 0 24 24"
                            fill="none"
                            stroke="currentColor"
                            strokeWidth="2"
                            strokeLinecap="round"
                            strokeLinejoin="round"
                        >
                            <path d="M18 8a6 6 0 0 0-12 0c0 7-3 7-3 9h18c0-2-3-2-3-9" />
                            <path d="M10 21h4" />
                        </svg>

                        {notificacoesNaoLidas > 0 && (
                            <span
                                style={{
                                    position: "absolute",
                                    top: "-4px",
                                    right: "-4px",
                                    backgroundColor: "#ef4444",
                                    color: "#ffffff",
                                    borderRadius: "50%",
                                    padding: "2px 6px",
                                    fontSize: "10px",
                                    fontWeight: "bold",
                                    lineHeight: 1,
                                }}
                            >
                                {notificacoesNaoLidas}
                            </span>
                        )}
                    </button>

                    <button
                        className="botao-carrinho"
                        onClick={() => setTela("carrinho")}
                    >
                        🛒 <span>{carrinho.length}</span>
                    </button>
                </nav>
            </header>

            <main id="inicio">
                <section className="banner">
                    <div className="banner-conteudo">
                        <span className="etiqueta">BEM-VINDO AO HECOMMERCE</span>
                        <h1>Suas compras em um só lugar!</h1>
                        <p>
                            Encontre produtos, compare opções e descubra tudo o que você
                            precisa em um só lugar.
                        </p>
                        <a className="botao-banner" href="#produtos">
                            Explorar produtos <span>→</span>
                        </a>
                    </div>

                    <div className="banner-ilustracao" aria-hidden="true">
                        <div className="circulo circulo-grande"></div>
                        <div className="caixa-produto">💻</div>
                        <div className="caixa-menor">📦</div>
                    </div>
                </section>

                <section className="beneficios">
                    <div>
                        <span>🚚</span>
                        <div>
                            <strong>Entrega prática</strong>
                            <small>Comodidade para comprar</small>
                        </div>
                    </div>

                    <div>
                        <span>🔒</span>
                        <div>
                            <strong>Compra segura</strong>
                            <small>Seus dados protegidos</small>
                        </div>
                    </div>

                    <div>
                        <span>⭐</span>
                        <div>
                            <strong>Produtos selecionados</strong>
                            <small>Opções para você</small>
                        </div>
                    </div>
                </section>

                <section className="vitrine" id="produtos">
                    <div className="vitrine-titulo">
                        <div>
                            <span className="subtitulo">NOSSA SELEÇÃO</span>
                            <h2>Produtos em destaque</h2>
                            <p>Confira alguns dos produtos disponíveis.</p>
                        </div>

                        <span className="contador">
                            {produtosFiltrados.length} produtos
                        </span>
                    </div>

                    {carregando ? (
                        <p className="estado-produtos">Carregando produtos...</p>
                    ) : erro ? (
                        <p className="erro-produtos" role="alert">
                            {erro}
                        </p>
                    ) : (
                        <div className="grade-produtos">
                            {produtosFiltrados.map((produto) => (
                                <article className="produto" key={produto.id}>
                                    <div className="produto-imagem">
                                        <span className="produto-etiqueta">Destaque</span>
                                        <span className="produto-emoji">
                                            {produto.emoji || "📦"}
                                        </span>
                                    </div>

                                    <div className="produto-info">
                                        <span className="produto-categoria">
                                            {produto.categoria || "Geral"}
                                        </span>

                                        <h3>{produto.nome}</h3>

                                        <strong className="preco">
                                            {formatCurrency(produto.preco)}
                                        </strong>

                                        <button
                                            className="botao-adicionar"
                                            onClick={() => adicionarCarrinho(produto)}
                                        >
                                            + Adicionar ao carrinho
                                        </button>
                                    </div>
                                </article>
                            ))}
                        </div>
                    )}

                    {!carregando &&
                        !erro &&
                        produtosFiltrados.length === 0 && (
                            <p className="sem-produtos">
                                Nenhum produto encontrado para "{busca}".
                            </p>
                        )}
                </section>
            </main>

            <footer className="rodape">
                <a className="logo logo-rodape" href="#inicio">
                    He<span>Commerce</span>
                </a>

                <p>Sua experiência de compra, mais simples.</p>

                <small>© 2026 HeCommerce. Projeto em desenvolvimento.</small>
            </footer>

            {tela && (
                <div
                    className="modal-fundo"
                    onClick={() => {
                        if (tela !== "pagamento" && !pagamentoEnviando) {
                            setTela("");
                        }
                    }}
                >
                    <section
                        className="modal"
                        role="dialog"
                        aria-modal="true"
                        onClick={(evento) => evento.stopPropagation()}
                    >
                        <button
                            className="fechar-modal"
                            onClick={() => {
                                if (tela !== "pagamento" && !pagamentoEnviando) {
                                    setTela("");
                                    setProdutoEditando(null);
                                    setPedidoSelecionadoTracker(null);
                                }
                            }}
                            aria-label="Fechar"
                            disabled={tela === "pagamento" || pagamentoEnviando}
                        >
                            ×
                        </button>

                        {tela === "login" && (
                            <>
                                <span className="subtitulo">BEM-VINDO DE VOLTA</span>
                                <h2>Entrar na conta</h2>
                                <p>Acesse sua conta para continuar.</p>

                                <form onSubmit={enviarFormulario}>
                                    <label htmlFor="email-login">E-mail</label>
                                    <input
                                        id="email-login"
                                        name="email"
                                        type="email"
                                        autoComplete="email"
                                        placeholder="seu@email.com"
                                        required
                                    />

                                    <label htmlFor="senha-login">Senha</label>
                                    <input
                                        id="senha-login"
                                        name="senha"
                                        type="password"
                                        autoComplete="current-password"
                                        placeholder="Sua senha"
                                        required
                                    />

                                    {authErro && (
                                        <p className="erro-produtos" role="alert">
                                            {authErro}
                                        </p>
                                    )}

                                    <button
                                        className="botao-adicionar"
                                        type="submit"
                                        disabled={authCarregando}
                                    >
                                        {authCarregando ? "Entrando..." : "Entrar"}
                                    </button>
                                </form>

                                <p className="alternar-tela">
                                    Ainda não tem conta?{" "}
                                    <button onClick={() => setTela("cadastro")}>
                                        Criar conta
                                    </button>
                                </p>
                            </>
                        )}

                        {tela === "cadastro" && (
                            <>
                                <span className="subtitulo">COMECE AGORA</span>
                                <h2>Criar conta</h2>
                                <p>Preencha seus dados para se cadastrar.</p>

                                <form onSubmit={enviarFormulario}>
                                    <label htmlFor="nome-cadastro">Nome completo</label>
                                    <input
                                        id="nome-cadastro"
                                        name="nome"
                                        type="text"
                                        autoComplete="name"
                                        placeholder="Seu nome"
                                        required
                                    />

                                    <label htmlFor="email-cadastro">E-mail</label>
                                    <input
                                        id="email-cadastro"
                                        name="email"
                                        type="email"
                                        autoComplete="email"
                                        placeholder="seu@email.com"
                                        required
                                    />

                                    <label htmlFor="senha-cadastro">Senha</label>
                                    <input
                                        id="senha-cadastro"
                                        name="senha"
                                        type="password"
                                        autoComplete="new-password"
                                        minLength="8"
                                        placeholder="Mínimo de 8 caracteres"
                                        required
                                    />

                                    {authErro && (
                                        <p className="erro-produtos" role="alert">
                                            {authErro}
                                        </p>
                                    )}

                                    <button
                                        className="botao-adicionar"
                                        type="submit"
                                        disabled={authCarregando}
                                    >
                                        {authCarregando ? "Criando..." : "Criar minha conta"}
                                    </button>
                                </form>

                                <p className="alternar-tela">
                                    Já tem conta?{" "}
                                    <button onClick={() => setTela("login")}>Entrar</button>
                                </p>
                            </>
                        )}

                        {tela === "pedidos" && (
                            <>
                                <span className="subtitulo">HISTÓRICO</span>
                                <h2>Meus Pedidos</h2>

                                {pedidosCarregando ? (
                                    <p>Carregando histórico de pedidos...</p>
                                ) : meusPedidos.length === 0 ? (
                                    <p>Você ainda não realizou nenhum pedido.</p>
                                ) : (
                                    <div className="itens-carrinho" style={{ maxHeight: "400px", overflowY: "auto" }}>
                                        {meusPedidos.map((p) => (
                                            <div
                                                key={p.id}
                                                style={{
                                                    backgroundColor: "#0f172a",
                                                    padding: "12px",
                                                    borderRadius: "8px",
                                                    marginBottom: "12px",
                                                    border: "1px solid #334155"
                                                }}
                                            >
                                                <div style={{ display: "flex", justifyContent: "space-between", marginBottom: "6px" }}>
                                                    <strong>Pedido #{p.id}</strong>
                                                    <span style={{ fontSize: "0.85em", color: "#60a5fa" }}>
                                                        {formatCurrency(p.total || 0)}
                                                    </span>
                                                </div>

                                                <p style={{ fontSize: "12px", margin: "4px 0", color: "#94a3b8" }}>
                                                    Status: <strong style={{ color: "#fff" }}>{p.status}</strong>
                                                </p>

                                                <button
                                                    type="button"
                                                    onClick={() => setPedidoSelecionadoTracker(pedidoSelecionadoTracker === p.id ? null : p.id)}
                                                    style={{
                                                        marginTop: "8px",
                                                        padding: "6px 12px",
                                                        fontSize: "12px",
                                                        backgroundColor: "#3b82f6",
                                                        color: "#fff",
                                                        border: "none",
                                                        borderRadius: "4px",
                                                        cursor: "pointer"
                                                    }}
                                                >
                                                    {pedidoSelecionadoTracker === p.id ? "Ocultar Rastreio" : "Acompanhar Status"}
                                                </button>

                                                {pedidoSelecionadoTracker === p.id && (
                                                    <StatusPedidoTracker orderId={p.id} />
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}

                        {tela === "perfil" && sessao && (
                            <>
                                <span className="subtitulo">MINHA CONTA</span>
                                <h2>{sessao.usuario.nome}</h2>
                                <p>{sessao.usuario.email}</p>

                                <p>
                                    Perfil:{" "}
                                    <strong>
                                        {sessao.usuario.role === "ADMIN" ? "Administrador" : "Cliente"}
                                    </strong>
                                </p>

                                <div className="perfil-historico">
                                    <div className="perfil-historico-topo">
                                        <h3>Histórico de pesquisas</h3>
                                        <button type="button" onClick={limparHistoricoBusca}>
                                            Limpar
                                        </button>
                                    </div>

                                    {historicoCarregando ? (
                                        <p>Carregando histórico...</p>
                                    ) : historicoBusca.length === 0 ? (
                                        <p className="historico-vazio">
                                            Você ainda não realizou pesquisas.
                                        </p>
                                    ) : (
                                        <div className="lista-historico-completo">
                                            {historicoBusca.map((item, index) => (
                                                <button
                                                    type="button"
                                                    className="item-historico-perfil"
                                                    key={`${item.term}-${index}`}
                                                    onClick={() => selecionarPesquisaHistorica(item.term)}
                                                >
                                                    <span className="historico-icone">↺</span>
                                                    <span className="historico-termo-data">
                                                        <strong>{item.term}</strong>
                                                        <small>
                                                            {item.searchedAt
                                                                ? new Date(item.searchedAt).toLocaleString("pt-BR")
                                                                : "Pesquisa recente"}
                                                        </small>
                                                    </span>
                                                    <span>↖</span>
                                                </button>
                                            ))}
                                        </div>
                                    )}
                                </div>

                                <button className="botao-adicionar" onClick={sair}>
                                    Sair da conta
                                </button>
                            </>
                        )}

                        {tela === "admin" && sessao?.usuario.role === "ADMIN" && (
                            <>
                                <span className="subtitulo">PAINEL ADMINISTRATIVO</span>

                                <h2>
                                    {produtoEditando ? "Editar Produto" : "Cadastrar Produto"}
                                </h2>

                                <form onSubmit={salvarProdutoAdmin} style={{ marginBottom: "20px" }}>
                                    <label htmlFor="prod-nome">Nome</label>
                                    <input
                                        id="prod-nome"
                                        name="nome"
                                        type="text"
                                        defaultValue={produtoEditando?.nome || ""}
                                        required
                                    />

                                    <label htmlFor="prod-desc">Descrição</label>
                                    <input
                                        id="prod-desc"
                                        name="descricao"
                                        type="text"
                                        defaultValue={produtoEditando?.descricao || ""}
                                        required
                                    />

                                    <div style={{ display: "flex", gap: "10px" }}>
                                        <div style={{ flex: 1 }}>
                                            <label htmlFor="prod-preco">Preço (R$)</label>
                                            <input
                                                id="prod-preco"
                                                name="preco"
                                                type="number"
                                                step="0.01"
                                                defaultValue={produtoEditando?.preco || ""}
                                                required
                                            />
                                        </div>

                                        <div style={{ flex: 1 }}>
                                            <label htmlFor="prod-estoque">Estoque</label>
                                            <input
                                                id="prod-estoque"
                                                name="estoque"
                                                type="number"
                                                defaultValue={produtoEditando?.estoque ?? 10}
                                                required
                                            />
                                        </div>
                                    </div>

                                    <div style={{ display: "flex", gap: "10px" }}>
                                        <div style={{ flex: 2 }}>
                                            <label htmlFor="prod-cat">Categoria</label>
                                            <input
                                                id="prod-cat"
                                                name="categoria"
                                                type="text"
                                                defaultValue={produtoEditando?.categoria || "Geral"}
                                            />
                                        </div>

                                        <div style={{ flex: 1 }}>
                                            <label htmlFor="prod-emoji">Emoji</label>
                                            <input
                                                id="prod-emoji"
                                                name="emoji"
                                                type="text"
                                                defaultValue={produtoEditando?.emoji || "📦"}
                                            />
                                        </div>
                                    </div>

                                    {adminErro && <p className="erro-produtos" role="alert">{adminErro}</p>}
                                    {adminMensagem && (
                                        <p style={{ color: "#22c55e", fontWeight: "bold", margin: "8px 0" }}>
                                            {adminMensagem}
                                        </p>
                                    )}

                                    <div style={{ display: "flex", gap: "8px", marginTop: "12px" }}>
                                        <button className="botao-adicionar" type="submit" disabled={adminCarregando}>
                                            {adminCarregando ? "Salvando..." : produtoEditando ? "Atualizar" : "Salvar"}
                                        </button>

                                        {produtoEditando && (
                                            <button
                                                type="button"
                                                className="limpar-carrinho"
                                                onClick={() => setProdutoEditando(null)}
                                            >
                                                Cancelar Edição
                                            </button>
                                        )}
                                    </div>
                                </form>

                                <h3>Catálogo Atual</h3>
                                <div className="itens-carrinho" style={{ maxHeight: "250px", overflowY: "auto" }}>
                                    {produtos.map((p) => (
                                        <div
                                            key={p.id}
                                            className="item-carrinho"
                                            style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
                                        >
                                            <div>
                                                <strong>{p.emoji || "📦"} {p.nome}</strong>
                                                <span style={{ marginLeft: "8px", fontSize: "0.85em", opacity: 0.8 }}>
                                                    {formatCurrency(p.preco)} ({p.ativo !== false ? "Ativo" : "Inativo"})
                                                </span>
                                            </div>

                                            <div style={{ display: "flex", gap: "6px" }}>
                                                <button type="button" onClick={() => setProdutoEditando(p)} style={{ padding: "4px 8px", fontSize: "12px" }}>
                                                    ✏️ Edit
                                                </button>
                                                <button
                                                    type="button"
                                                    className="limpar-carrinho"
                                                    onClick={() => alternarStatusProduto(p)}
                                                    style={{ padding: "4px 8px", fontSize: "12px" }}
                                                >
                                                    {p.ativo !== false ? "Desativar" : "Restaurar"}
                                                </button>
                                            </div>
                                        </div>
                                    ))}
                                </div>

                                <h3 style={{ marginTop: "24px" }}>Administradores</h3>
                                {usuariosAdminErro && <p className="erro-produtos" role="alert">{usuariosAdminErro}</p>}
                                {usuariosAdminMsg && <p style={{ color: "#22c55e", fontWeight: "bold", margin: "8px 0" }}>{usuariosAdminMsg}</p>}

                                <div className="itens-carrinho" style={{ maxHeight: "220px", overflowY: "auto" }}>
                                    {usuariosAdmin.map((u) => (
                                        <div
                                            key={u.id}
                                            className="item-carrinho"
                                            style={{ display: "flex", justifyContent: "space-between", alignItems: "center" }}
                                        >
                                            <div>
                                                <strong>{u.nome}</strong>
                                                <span style={{ marginLeft: "8px", fontSize: "0.85em", opacity: 0.8 }}>
                                                    {u.email} ({u.role === "ADMIN" ? "Administrador" : "Cliente"})
                                                </span>
                                            </div>

                                            {u.role !== "ADMIN" && (
                                                <button type="button" onClick={() => promoverUsuario(u.email)} style={{ padding: "4px 8px", fontSize: "12px" }}>
                                                    Tornar admin
                                                </button>
                                            )}
                                        </div>
                                    ))}
                                </div>
                            </>
                        )}

                        {tela === "carrinho" && (
                            <>
                                <span className="subtitulo">SUA COMPRA</span>
                                <h2>Meu carrinho</h2>

                                {carrinho.length === 0 ? (
                                    <p>Seu carrinho está vazio.</p>
                                ) : (
                                    <>
                                        <div className="itens-carrinho">
                                            {itensAgrupados.map((item) => (
                                                <div className="item-carrinho" key={item.id}>
                                                    <span>
                                                        {item.emoji || "📦"} {item.nome} × {item.quantidade}
                                                    </span>
                                                    <strong>{formatCurrency(Number(item.preco) * item.quantidade)}</strong>
                                                </div>
                                            ))}
                                        </div>

                                        <div className="total-carrinho">
                                            <strong>Total</strong>
                                            <strong>{formatCurrency(totalCarrinho)}</strong>
                                        </div>

                                        <button
                                            className="botao-adicionar"
                                            onClick={finalizarCompra}
                                            disabled={carregandoCompra}
                                        >
                                            {carregandoCompra ? "Criando pedido..." : "Finalizar Compra"}
                                        </button>

                                        <button
                                            className="limpar-carrinho"
                                            onClick={() => setCarrinho([])}
                                            disabled={carregandoCompra}
                                        >
                                            Limpar carrinho
                                        </button>
                                    </>
                                )}
                            </>
                        )}

                        {tela === "pagamento" && pedidoParaPagar && (
                            <>
                                <span className="subtitulo">FINALIZAÇÃO DA COMPRA</span>
                                <h2>Pagamento do pedido #{pedidoParaPagar.id}</h2>

                                <div className="total-carrinho">
                                    <strong>Total do pedido</strong>
                                    <strong>{formatCurrency(pedidoParaPagar.total)}</strong>
                                </div>

                                <StatusPedidoTracker orderId={pedidoParaPagar.id} />

                                {resultadoPagamento === "approved" ? (
                                    <>
                                        <p role="status" style={{ color: "#16a34a", fontWeight: "bold", marginTop: "16px" }}>
                                            <span>✓ </span>Pagamento aprovado com sucesso!
                                        </p>
                                        <p>Seu pedido foi confirmado e seguirá para o processamento.</p>
                                        <button className="botao-adicionar" onClick={encerrarPagamento}>
                                            Continuar comprando
                                        </button>
                                    </>
                                ) : resultadoPagamento === "rejected" ? (
                                    <>
                                        <p role="alert" style={{ color: "#ef4444", fontWeight: "bold", marginTop: "16px" }}>
                                            Pagamento recusado.
                                        </p>
                                        <p>O pagamento não foi aprovado.</p>
                                        <button className="botao-adicionar" onClick={encerrarPagamento}>
                                            Voltar à loja
                                        </button>
                                    </>
                                ) : resultadoPagamento === "pending" ? (
                                    <>
                                        <p role="status" style={{ color: "#d97706", fontWeight: "bold", marginTop: "16px" }}>
                                            Pagamento aguardando confirmação.
                                        </p>
                                        <button className="botao-adicionar" onClick={encerrarPagamento}>
                                            Fechar
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <p style={{ marginTop: "16px" }}>Preencha os dados do cartão de teste:</p>
                                        <FormularioCartaoTeste
                                            key={pedidoParaPagar.id}
                                            onSubmit={enviarPagamento}
                                            enviando={pagamentoEnviando}
                                        />
                                        {pagamentoEnviando && <p role="status">Enviando pagamento. Aguarde...</p>}
                                        {erroPagamento && <p className="erro-produtos" role="alert">{erroPagamento}</p>}
                                    </>
                                )}
                            </>
                        )}

                        {tela === "notificacoes" && (
                            <>
                                <span className="subtitulo">SUAS ATIVIDADES</span>
                                <h2>Notificações</h2>

                                {notificacoes.length === 0 ? (
                                    <p>Nenhuma notificação recebida até o momento.</p>
                                ) : (
                                    <div className="itens-carrinho">
                                        {notificacoes.map((item) => (
                                            <div
                                                key={item.id}
                                                onClick={() => !item.lida && marcarComoLida(item.id)}
                                                style={{
                                                    display: "flex",
                                                    flexDirection: "column",
                                                    alignItems: "flex-start",
                                                    gap: "4px",
                                                    padding: "12px",
                                                    borderRadius: "8px",
                                                    marginBottom: "8px",
                                                    cursor: item.lida ? "default" : "pointer",
                                                    backgroundColor: item.lida ? "rgba(255, 255, 255, 0.05)" : "rgba(59, 130, 246, 0.15)",
                                                    borderLeft: item.lida ? "3px solid transparent" : "3px solid #3b82f6",
                                                }}
                                            >
                                                <div style={{ display: "flex", justifyContent: "space-between", width: "100%" }}>
                                                    <strong>Pedido #{item.orderId || item.pedidoId}</strong>
                                                    <small style={{ opacity: 0.7 }}>
                                                        {item.timestamp ? new Date(item.timestamp).toLocaleTimeString("pt-BR", { hour: "2-digit", minute: "2-digit" }) : ""}
                                                    </small>
                                                </div>
                                                <span>Status: <strong>{item.status}</strong></span>
                                                {item.valorTotal && (
                                                    <span>Valor: <strong>{formatCurrency(item.valorTotal)}</strong></span>
                                                )}
                                                {!item.lida && (
                                                    <small style={{ color: "#3b82f6", fontWeight: "bold", marginTop: "4px" }}>
                                                        • Clique para marcar como lida
                                                    </small>
                                                )}
                                            </div>
                                        ))}
                                    </div>
                                )}
                            </>
                        )}
                    </section>
                </div>
            )}
        </div>
    );
}

export default App;