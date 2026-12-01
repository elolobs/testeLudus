"use client"

import { useState, useEffect } from "react";
import { useParams, useRouter } from "next/navigation";
import "./vendas.css";
import { apiRequest } from "@/lib/api.mjs";
import { obterSessao } from "@/lib/sessao.mjs";

export default function VerVendas() {
    const params = useParams();
    const router = useRouter();
    const idDoEvento = String(params.id);

    const [eventoNome, setEventoNome] = useState("A carregar...");
    const [resumo, setResumo] = useState({ total: 0, vendidos: 0, pendentes: 0 });
    const [vendasSetores, setVendasSetores] = useState([]);
    const [pedidos, setPedidos] = useState([]);
    const [carregando, setCarregando] = useState(true);
    const [erro, setErro] = useState("");

    useEffect(() => {
        let ativo = true;
        const sessao = obterSessao();

        if (!sessao) {
            router.replace(`/login?redirect=${encodeURIComponent(`/organizador/eventos/${idDoEvento}/vendas`)}`);
            return () => {
                ativo = false;
            };
        }

        if (sessao.usuario.cargo !== "ORGANIZADOR" && sessao.usuario.cargo !== "ADMIN") {
            router.replace("/");
            return () => {
                ativo = false;
            };
        }

        apiRequest(`relatorios/eventos/${idDoEvento}/vendas`, { token: sessao.token })
            .then((resposta) => {
                if (!ativo) return;
                const dados = resposta?.dados;
                if (!dados) throw new Error("A API não retornou o relatório de vendas.");
                setEventoNome(dados.evento.titulo);
                setResumo(dados.resumo);
                setVendasSetores(dados.setores);
                setPedidos(dados.pedidos);
                setErro("");
            })
            .catch((err) => {
                if (ativo) setErro(err?.message || "Não foi possível carregar as vendas.");
            })
            .finally(() => {
                if (ativo) setCarregando(false);
            });

        return () => {
            ativo = false;
        };
    }, [idDoEvento, router]);

    const formatarMoeda = (valor) => {
        return new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' }).format(valor);
    };

    return (
        <div className="container-vendas">
            <div className="header-vendas">
                <div>
                    <button onClick={() => router.back()} className="btn-voltar">
                        &larr; Voltar
                    </button>
                    <h1 className="title-admin">Relatório de Vendas</h1>
                    <p className="subtitle-admin">Evento: <strong>{eventoNome}</strong></p>
                </div>
                <button className="btn-exportar">Exportar CSV</button>
            </div>

            {erro && <p role="alert" className="erro-vendas">{erro}</p>}

            <div className="kpi-grid">
                <div className="kpi-card">
                    <span className="kpi-title">Receita Total</span>
                    <span className="kpi-value destaque-verde">{formatarMoeda(resumo.total)}</span>
                </div>
                <div className="kpi-card">
                    <span className="kpi-title">Ingressos Vendidos</span>
                    <span className="kpi-value">{resumo.vendidos}</span>
                </div>
                <div className="kpi-card">
                    <span className="kpi-title">Pedidos Pendentes</span>
                    <span className="kpi-value destaque-amarelo">{resumo.pendentes}</span>
                </div>
            </div>

            <section className="seccao-vendas">
                <h3>Vendas por Setor</h3>
                <div className="setores-grid">
                    {carregando ? (
                        <p>Carregando vendas...</p>
                    ) : vendasSetores.map(setor => (
                        <div key={setor.id} className="setor-card">
                            <h4>{setor.nome}</h4>
                            <div className="setor-stats">
                                <div className="stat-item">
                                    <span>Inteiras:</span>
                                    <strong>{setor.vendidasInteira}</strong>
                                </div>
                                <div className="stat-item">
                                    <span>Meias:</span>
                                    <strong>{setor.vendidasMeia}</strong>
                                </div>
                                <div className="stat-item total-setor">
                                    <span>Receita:</span>
                                    <strong>{formatarMoeda(setor.receita)}</strong>
                                </div>
                            </div>
                        </div>
                    ))}
                </div>
            </section>

            <section className="seccao-vendas">
                <h3>Pedidos Recentes</h3>
                <div className="table-container">
                    <table className="table-pedidos">
                        <thead>
                            <tr>
                                <th>ID Pedido</th>
                                <th>Cliente</th>
                                <th>Setor / Tipo</th>
                                <th>Qtd</th>
                                <th>Data</th>
                                <th>Total</th>
                                <th>Status</th>
                            </tr>
                        </thead>
                        <tbody>
                            {pedidos.map(pedido => (
                                <tr key={pedido.id}>
                                    <td className="fw-bold text-gray">{pedido.id}</td>
                                    <td>{pedido.cliente}</td>
                                    <td>{pedido.setor} <small className="tag-tipo">{pedido.tipo}</small></td>
                                    <td>{pedido.qtd}</td>
                                    <td>{new Date(pedido.data).toLocaleString("pt-BR")}</td>
                                    <td className="fw-bold">{formatarMoeda(pedido.total)}</td>
                                    <td>
                                        <span className={`badge-status status-${pedido.status}`}>
                                            {pedido.status === "pago" ? "Pago"
                                                : pedido.status === "pendente" ? "Pendente"
                                                    : pedido.status === "cancelado" ? "Cancelado"
                                                        : pedido.status}
                                        </span>
                                    </td>
                                </tr>
                            ))}
                            {!carregando && pedidos.length === 0 && (
                                <tr>
                                    <td colSpan="7" className="text-center">
                                        {erro ? "Não foi possível carregar os pedidos." : "Nenhum pedido encontrado."}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </section>
        </div>
    );
}