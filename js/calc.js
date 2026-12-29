/**
 * calc.js - Regras de cálculo do app. Funções puras, sem acesso a banco ou tela.
 *
 * Princípio (lição da barbearia): guardamos o dado bruto uma única vez e
 * DERIVAMOS o que aparece em cada mês. Nada é "zerado" ou sobrescrito.
 *
 * mesRef sempre no formato "YYYY-MM".
 */

export function mesRefDe(data) {
  const d = typeof data === 'string' ? new Date(data + 'T12:00:00') : data;
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
}

export function mesRefAtual() {
  return mesRefDe(new Date());
}

/** Quantidade de meses de a até b (positivo se b é depois de a). */
export function diffMeses(a, b) {
  const [ay, am] = a.split('-').map(Number);
  const [by, bm] = b.split('-').map(Number);
  return (by - ay) * 12 + (bm - am);
}

export function somaMeses(mesRef, n) {
  const [y, m] = mesRef.split('-').map(Number);
  const total = y * 12 + (m - 1) + n;
  return `${Math.floor(total / 12)}-${String((total % 12) + 1).padStart(2, '0')}`;
}

export function nomeMes(mesRef) {
  const [y, m] = mesRef.split('-').map(Number);
  const nomes = ['Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
    'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro'];
  return `${nomes[m - 1]} ${y}`;
}

/** Trabalhamos em centavos para evitar erro de ponto flutuante. */
export function paraCentavos(valor) {
  return Math.round(Number(valor) * 100);
}

export function formatarCentavos(centavos) {
  return (centavos / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
}

/**
 * Parcela de um item (gasto ou conta parcelada) em determinado mês.
 * item: { mesInicio, parcelasTotal, valorParcela (centavos) }
 * Retorna null se o item não cai neste mês.
 */
export function parcelaDoMes(item, mesRef) {
  const total = item.parcelasTotal || 1;
  const idx = diffMeses(item.mesInicio, mesRef);
  if (idx < 0 || idx >= total) return null;
  return { numero: idx + 1, total, valor: item.valorParcela };
}

/** Lista os gastos compartilhados que aparecem no mês, já com a parcela correspondente. */
export function gastosDoMes(gastos, mesRef) {
  const out = [];
  for (const g of gastos) {
    const p = parcelaDoMes(g, mesRef);
    if (p) out.push({ ...g, parcela: p });
  }
  return out;
}

/** Resumo do mês compartilhado: bruto, metade de cada um (divisão 50/50). */
export function resumoCompartilhado(gastos, mesRef) {
  const doMes = gastosDoMes(gastos, mesRef);
  const bruto = doMes.reduce((s, g) => s + g.parcela.valor, 0);
  // Metade arredondada para cima fica com quem deve; o resto com quem pagou (cartão dela).
  const metadeDevida = Math.ceil(bruto / 2);
  return { itens: doMes, bruto, metadeDevida, metadePagador: bruto - metadeDevida };
}

/**
 * Valor de uma conta privada em um mês.
 * conta: { tipo: 'fixa'|'variavel'|'parcelada', valor, mesInicio, mesFim?, parcelasTotal? }
 * pagamentos: lista de { contaId, mesRef, valorReal, pago }
 * Retorna null se a conta não existe neste mês.
 */
export function contaNoMes(conta, mesRef, pagamentos = []) {
  if (diffMeses(conta.mesInicio, mesRef) < 0) return null;
  if (conta.mesFim && diffMeses(conta.mesFim, mesRef) > 0) return null;

  const pg = pagamentos.find(p => p.contaId === conta.id && p.mesRef === mesRef);
  const pago = !!(pg && pg.pago);

  if (conta.tipo === 'parcelada') {
    const p = parcelaDoMes({ ...conta, valorParcela: conta.valor }, mesRef);
    if (!p) return null;
    return { conta, valor: p.valor, parcela: p, pago, definido: true };
  }
  if (conta.tipo === 'variavel') {
    const definido = !!(pg && pg.valorReal != null);
    return { conta, valor: definido ? pg.valorReal : 0, pago, definido };
  }
  return { conta, valor: conta.valor, pago, definido: true };
}

export function resumoPrivado(entradas, contas, pagamentos, mesRef) {
  const totalEntradas = entradas
    .filter(e => e.mesRef === mesRef)
    .reduce((s, e) => s + e.valor, 0);
  const itens = contas.map(c => contaNoMes(c, mesRef, pagamentos)).filter(Boolean);
  const totalContas = itens.reduce((s, i) => s + i.valor, 0);
  return { itens, totalEntradas, totalContas, sobra: totalEntradas - totalContas };
}
