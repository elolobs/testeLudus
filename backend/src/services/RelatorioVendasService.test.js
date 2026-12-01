import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { pool } from "../config/database.js";
import { obterRelatorioVendas } from "./RelatorioVendasService.js";

const originalQuery = pool.query;

afterEach(() => {
  pool.query = originalQuery;
});

test("retorna o relatório do evento com números normalizados", async () => {
  const consultas = [];
  pool.query = async (sql, valores) => {
    consultas.push({ sql, valores });
    if (sql.includes("SELECT id, titulo FROM eventos")) {
      return [[{ id: 8, titulo: "Festival" }]];
    }
    if (sql.includes("AS pendentes")) {
      return [[{ total: "325.50", vendidos: "7", pendentes: "2" }]];
    }
    if (sql.includes("AS vendidasInteira")) {
      return [[{
        id: 3,
        nome: "Pista",
        vendidasInteira: "5",
        vendidasMeia: "2",
        receita: "325.50",
      }]];
    }
    if (sql.includes("GROUP_CONCAT")) {
      return [[{
        id: 31,
        cliente: "Cliente",
        setor: "Pista",
        tipo: "Inteira",
        qtd: "2",
        total: "100.00",
        data: "2026-11-24 12:00:00",
        status: "pago",
      }]];
    }
    throw new Error("Consulta inesperada.");
  };

  const relatorio = await obterRelatorioVendas(8, { id: 4, cargo: "ORGANIZADOR" });

  assert.equal(consultas[0].sql.includes("organizador_id = ?"), true);
  assert.deepEqual(consultas[0].valores, [8, 4]);
  assert.deepEqual(relatorio.resumo, { total: 325.5, vendidos: 7, pendentes: 2 });
  assert.deepEqual(relatorio.setores[0], {
    id: 3,
    nome: "Pista",
    vendidasInteira: 5,
    vendidasMeia: 2,
    receita: 325.5,
  });
  assert.equal(relatorio.pedidos[0].qtd, 2);
  assert.equal(relatorio.pedidos[0].total, 100);
});

test("permite ao administrador consultar evento sem filtrar organizador", async () => {
  pool.query = async (sql, valores) => {
    assert.match(sql, /SELECT id, titulo FROM eventos/);
    assert.doesNotMatch(sql, /organizador_id/);
    assert.deepEqual(valores, [8]);
    return [[]];
  };

  assert.equal(await obterRelatorioVendas(8, { id: 1, cargo: "ADMIN" }), null);
});
