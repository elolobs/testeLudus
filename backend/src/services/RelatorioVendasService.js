import { pool } from "../config/database.js";

export async function obterRelatorioVendas(eventoId, usuario) {
  const acessoEvento = usuario.cargo === "ADMIN"
    ? "id = ?"
    : "id = ? AND organizador_id = ?";
  const valoresAcesso = usuario.cargo === "ADMIN"
    ? [eventoId]
    : [eventoId, usuario.id];

  const [eventos] = await pool.query(
    `SELECT id, titulo FROM eventos WHERE ${acessoEvento} LIMIT 1`,
    valoresAcesso,
  );
  const evento = eventos[0];
  if (!evento) return null;

  const [[resumo]] = await pool.query(
    `SELECT
       COALESCE((
         SELECT SUM(p.valor_total)
         FROM pedidos p
         WHERE p.status = 'pago'
           AND EXISTS (
             SELECT 1
             FROM itens_pedido ip
             JOIN tipo_ingresso ti ON ti.id = ip.tipo_ingresso_id
             WHERE ip.pedido_id = p.id AND ti.evento_id = ?
           )
       ), 0) AS total,
       COALESCE((
         SELECT SUM(ip.quantidade)
         FROM itens_pedido ip
         JOIN pedidos p ON p.id = ip.pedido_id
         JOIN tipo_ingresso ti ON ti.id = ip.tipo_ingresso_id
         WHERE ti.evento_id = ? AND p.status = 'pago'
       ), 0) AS vendidos,
       (
         SELECT COUNT(*)
         FROM pedidos p
         WHERE p.status = 'pendente'
           AND EXISTS (
             SELECT 1
             FROM itens_pedido ip
             JOIN tipo_ingresso ti ON ti.id = ip.tipo_ingresso_id
             WHERE ip.pedido_id = p.id AND ti.evento_id = ?
           )
       ) AS pendentes`,
    [eventoId, eventoId, eventoId],
  );

  const [setores] = await pool.query(
    `SELECT ti.id, ti.nome,
       COALESCE(SUM(CASE
         WHEN p.status = 'pago' AND ip.categoria = 'inteira' THEN ip.quantidade
         ELSE 0
       END), 0) AS vendidasInteira,
       COALESCE(SUM(CASE
         WHEN p.status = 'pago' AND ip.categoria = 'meia' THEN ip.quantidade
         ELSE 0
       END), 0) AS vendidasMeia,
       COALESCE(SUM(CASE
         WHEN p.status = 'pago' THEN ip.quantidade * ip.preco_unitario
         ELSE 0
       END), 0) AS receita
     FROM tipo_ingresso ti
     LEFT JOIN itens_pedido ip ON ip.tipo_ingresso_id = ti.id
     LEFT JOIN pedidos p ON p.id = ip.pedido_id
     WHERE ti.evento_id = ?
     GROUP BY ti.id, ti.nome
     ORDER BY ti.id`,
    [eventoId],
  );

  const [pedidos] = await pool.query(
    `SELECT p.id, u.nome_completo AS cliente,
       GROUP_CONCAT(DISTINCT ti.nome ORDER BY ti.nome SEPARATOR ', ') AS setor,
       GROUP_CONCAT(DISTINCT CASE ip.categoria
         WHEN 'meia' THEN 'Meia'
         ELSE 'Inteira'
       END ORDER BY ip.categoria SEPARATOR ', ') AS tipo,
       COALESCE(SUM(ip.quantidade), 0) AS qtd,
       p.valor_total AS total, p.criado_em AS data, p.status
     FROM pedidos p
     JOIN usuarios u ON u.id = p.usuario_id
     JOIN itens_pedido ip ON ip.pedido_id = p.id
     JOIN tipo_ingresso ti ON ti.id = ip.tipo_ingresso_id
     WHERE ti.evento_id = ?
     GROUP BY p.id, u.nome_completo, p.valor_total, p.criado_em, p.status
     ORDER BY p.criado_em DESC, p.id DESC
     LIMIT 50`,
    [eventoId],
  );

  return {
    evento,
    resumo: {
      total: Number(resumo.total),
      vendidos: Number(resumo.vendidos),
      pendentes: Number(resumo.pendentes),
    },
    setores: setores.map((setor) => ({
      ...setor,
      vendidasInteira: Number(setor.vendidasInteira),
      vendidasMeia: Number(setor.vendidasMeia),
      receita: Number(setor.receita),
    })),
    pedidos: pedidos.map((pedido) => ({
      ...pedido,
      qtd: Number(pedido.qtd),
      total: Number(pedido.total),
    })),
  };
}
