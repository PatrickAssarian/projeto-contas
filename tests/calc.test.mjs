// Testes das regras de cálculo. Rodar com: node tests/calc.test.mjs
import assert from "node:assert/strict";
import {
  somaMeses, diffMeses, parcelaDoMes, resumoCompartilhado, contaNoMes, resumoPrivado, paraCentavos
} from "../js/calc.js";

// Meses
assert.equal(somaMeses("2026-11", 2), "2027-01");
assert.equal(somaMeses("2026-01", -1), "2025-12");
assert.equal(diffMeses("2026-10", "2027-02"), 4);

// Dinheiro em centavos
assert.equal(paraCentavos("19.99"), 1999);
assert.equal(paraCentavos(0.1 + 0.2), 30);

// Parcelas: 3x a partir de out/2026 aparece em out, nov, dez; não em set nem jan.
const compra = { mesInicio: "2026-10", parcelasTotal: 3, valorParcela: 10000 };
assert.equal(parcelaDoMes(compra, "2026-09"), null);
assert.deepEqual(parcelaDoMes(compra, "2026-10"), { numero: 1, total: 3, valor: 10000 });
assert.equal(parcelaDoMes(compra, "2026-12").numero, 3);
assert.equal(parcelaDoMes(compra, "2027-01"), null);

// À vista (1 parcela) aparece só no próprio mês
const avista = { mesInicio: "2026-10", parcelasTotal: 1, valorParcela: 5050 };
assert.equal(parcelaDoMes(avista, "2026-11"), null);

// Resumo compartilhado: bruto soma parcelas + à vista; divide por 2
let r = resumoCompartilhado([compra, avista], "2026-10");
assert.equal(r.bruto, 15050);
assert.equal(r.metadeDevida, 7525);
assert.equal(r.metadeDevida + r.metadePagador, r.bruto);
// Valor ímpar em centavos: nenhuma perda
r = resumoCompartilhado([{ mesInicio: "2026-10", parcelasTotal: 1, valorParcela: 101 }], "2026-10");
assert.equal(r.metadeDevida + r.metadePagador, 101);
// Mês sem gastos
assert.equal(resumoCompartilhado([compra], "2026-08").bruto, 0);

// Contas privadas
const aluguel = { id: "a", tipo: "fixa", valor: 100000, mesInicio: "2026-01" };
const luz = { id: "l", tipo: "variavel", valor: 0, mesInicio: "2026-01" };
const tv = { id: "t", tipo: "parcelada", valor: 30000, parcelasTotal: 2, mesInicio: "2026-10" };
const encerrada = { id: "e", tipo: "fixa", valor: 5000, mesInicio: "2026-01", mesFim: "2026-09" };
const pagamentos = [{ contaId: "l", mesRef: "2026-10", valorReal: 18000, pago: true }];

assert.equal(contaNoMes(aluguel, "2025-12"), null);
assert.equal(contaNoMes(aluguel, "2030-01").valor, 100000);
assert.equal(contaNoMes(luz, "2026-11", pagamentos).definido, false);
assert.equal(contaNoMes(luz, "2026-10", pagamentos).valor, 18000);
assert.equal(contaNoMes(luz, "2026-10", pagamentos).pago, true);
assert.equal(contaNoMes(tv, "2026-12"), null);
assert.equal(contaNoMes(encerrada, "2026-10"), null);
assert.equal(contaNoMes(encerrada, "2026-09").valor, 5000);

const priv = resumoPrivado(
  [{ mesRef: "2026-10", valor: 400000 }, { mesRef: "2026-09", valor: 999 }],
  [aluguel, luz, tv, encerrada], pagamentos, "2026-10"
);
assert.equal(priv.totalEntradas, 400000);
assert.equal(priv.totalContas, 100000 + 18000 + 30000);
assert.equal(priv.sobra, 400000 - 148000);

console.log("Todos os testes passaram.");
