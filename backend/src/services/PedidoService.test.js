import assert from "node:assert/strict";
import { afterEach, test } from "node:test";
import { pool } from "../config/database.js";
import {
  calcularPrecoCentavos,
  criarPedido,
  normalizarItensPedido,
} from "./PedidoService.js";

const originalGetConnection = pool.getConnection;

afterEach(() => {
  pool.getConnection = originalGetConnection;
});

test("normaliza itens válidos de um pedido", () => {
  assert.deepEqual(
    normalizarItensPedido([
      { tipo_ingresso_id: 4, quantidade: 2, preco_unitario: 0 },
      { tipo_ingresso_id: 8, quantidade: 1 },
    ]),
    [
      { tipo_ingresso_id: 4, categoria: "inteira", quantidade: 2 },
      { tipo_ingresso_id: 8, categoria: "inteira", quantidade: 1 },
    ],
  );
});

test("rejeita pedido vazio, quantidades inválidas, categorias inválidas e duplicatas", () => {
  for (const itens of [
    [],
    [{ tipo_ingresso_id: 4, quantidade: 0 }],
    [{ tipo_ingresso_id: 4, quantidade: 1, categoria: "estudante" }],
    [
      { tipo_ingresso_id: 4, quantidade: 1 },
      { tipo_ingresso_id: 4, quantidade: 1 },
    ],
  ]) {
    assert.throws(() => normalizarItensPedido(itens), { status: 422 });
  }
});

test("aceita inteira e meia do mesmo tipo de ingresso", () => {
  assert.deepEqual(
    normalizarItensPedido([
      { tipo_ingresso_id: 4, quantidade: 1, categoria: "inteira" },
      { tipo_ingresso_id: 4, quantidade: 2, categoria: "meia" },
    ]),
    [
      { tipo_ingresso_id: 4, categoria: "inteira", quantidade: 1 },
      { tipo_ingresso_id: 4, categoria: "meia", quantidade: 2 },
    ],
  );
});

test("limita cada pedido a cinco ingressos", () => {
  assert.throws(
    () => normalizarItensPedido([{ tipo_ingresso_id: 4, quantidade: 6 }]),
    { status: 422 },
  );
});

test("calcula meia-entrada pela metade do preço cadastrado", () => {
  assert.equal(calcularPrecoCentavos(100, "meia"), 5000);
  assert.equal(calcularPrecoCentavos(75.01, "meia"), 3751);
  assert.equal(calcularPrecoCentavos(75.01, "inteira"), 7501);
});

test("confirma automaticamente o pedido e emite um ingresso por unidade", async () => {
  const consultas = [];
  pool.getConnection = async () => ({
    beginTransaction: async () => {},
    commit: async () => {},
    rollback: async () => {},
    release: () => {},
    query: async (sql, valores) => {
      consultas.push({ sql, valores });
      if (sql.startsWith("SELECT ti.id")) {
        return [[{
          id: 4,
          evento_id: 8,
          nome: "Ingresso inteiro",
          preco: 100,
          quant_total: 10,
          quant_vendida: 0,
          evento_publicado: 1,
          venda_iniciada: 1,
          venda_aberta: 1,
        }]];
      }
      if (sql.startsWith("INSERT INTO pedidos")) {
        return [{ insertId: 25 }];
      }
      return [{ affectedRows: 1 }];
    },
  });

  const pedido = await criarPedido(42, [
    { tipo_ingresso_id: 4, quantidade: 2 },
  ]);

  assert.equal(pedido.status, "pago");
  assert.deepEqual(
    consultas.find(({ sql }) => sql.startsWith("INSERT INTO pedidos")).valores,
    [42, 200, "pago"],
  );
  const ingressos = consultas.filter(({ sql }) =>
    sql.startsWith("INSERT INTO ingressos"),
  );
  assert.equal(ingressos.length, 2);
  assert.deepEqual(ingressos[0].valores, [25, 4, 42, 100]);
});
