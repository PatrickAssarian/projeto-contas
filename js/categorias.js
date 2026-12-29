/**
 * categorias.js - Ícones, cores e categorias padrão.
 * As categorias personalizadas ficam em casais/{casalId}/categorias (compartilhadas entre o casal).
 * Gastos e contas guardam apenas o "categoriaId"; nome/ícone/cor são buscados aqui.
 */

const s = (d, extra = "") => `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" ${extra}>${d}</svg>`;

export const ICONES = {
  casa: s(`<path d="M3 10.5 12 3l9 7.5V20a1 1 0 0 1-1 1h-5v-6H9v6H4a1 1 0 0 1-1-1z"/>`),
  garfo: s(`<path d="M7 2v8a2 2 0 0 0 4 0V2M9 10v12M17 2c-1.7 0-3 2-3 5s1.3 4 3 4v11"/>`),
  carro: s(`<path d="M5 17h14M5 17a2 2 0 1 1-4 0v-5l2.5-6h17L23 12v5a2 2 0 1 1-4 0"/><path d="M3 12h18"/><circle cx="7" cy="17" r="1.5"/><circle cx="17" cy="17" r="1.5"/>`),
  controle: s(`<rect x="2" y="7" width="20" height="11" rx="5"/><path d="M7 11v3M5.5 12.5h3"/><circle cx="16" cy="11.5" r=".8" fill="currentColor"/><circle cx="18" cy="13.5" r=".8" fill="currentColor"/>`),
  coracao: s(`<path d="M20.8 4.6a5.5 5.5 0 0 0-7.8 0L12 5.7l-1-1.1a5.5 5.5 0 0 0-7.8 7.8L12 21l8.8-8.6a5.5 5.5 0 0 0 0-7.8z"/><path d="M3.5 12h4l2-3 3 6 2-3h6"/>`),
  capelo: s(`<path d="M22 10 12 5 2 10l10 5 10-5z"/><path d="M6 12v5c3 2.5 9 2.5 12 0v-5"/>`),
  camiseta: s(`<path d="M8 3 3 6l2 5 2-1v11h10V10l2 1 2-5-5-3a4 4 0 0 1-8 0z"/>`),
  flor: s(`<circle cx="12" cy="12" r="2.5"/><path d="M12 9.5C12 6 10 3 12 3s0 3 0 6.5zM12 14.5c0 3.5 2 6.5 0 6.5s0-3 0-6.5zM9.5 12C6 12 3 14 3 12s3 0 6.5 0zM14.5 12c3.5 0 6.5-2 6.5 0s-3 0-6.5 0z"/>`),
  pontos: s(`<circle cx="5" cy="12" r="1.5" fill="currentColor"/><circle cx="12" cy="12" r="1.5" fill="currentColor"/><circle cx="19" cy="12" r="1.5" fill="currentColor"/>`),
  carrinho: s(`<circle cx="9" cy="20" r="1.5"/><circle cx="18" cy="20" r="1.5"/><path d="M2 3h3l2.7 12.5a2 2 0 0 0 2 1.5h8.6a2 2 0 0 0 2-1.6L22 8H6"/>`),
  pata: s(`<circle cx="5.5" cy="10" r="2"/><circle cx="9.5" cy="5.5" r="2"/><circle cx="14.5" cy="5.5" r="2"/><circle cx="18.5" cy="10" r="2"/><path d="M12 12c-3 0-6 4.5-6 7 0 1.5 1.5 2 3 2 1 0 2-.6 3-.6s2 .6 3 .6c1.5 0 3-.5 3-2 0-2.5-3-7-6-7z"/>`),
  presente: s(`<rect x="3" y="8" width="18" height="4" rx="1"/><path d="M12 8v13M19 12v9H5v-9M7.5 8a2.5 2.5 0 0 1 0-5C11 3 12 8 12 8s1-5 4.5-5a2.5 2.5 0 0 1 0 5"/>`),
  aviao: s(`<path d="M17.8 19.2 16 11l3.5-3.5C21 6 21.5 4 21 3c-1-.5-3 0-4.5 1.5L13 8 4.8 6.2c-.5-.1-.9.1-1.1.5l-.3.5c-.2.5-.1 1 .3 1.3L9 12l-2 3H4l-1 1 3 2 2 3 1-1v-3l3-2 3.5 5.3c.3.4.8.5 1.3.3l.5-.2c.4-.3.6-.7.5-1.2z"/>`),
  celular: s(`<rect x="6" y="2" width="12" height="20" rx="2"/><path d="M11 18h2"/>`),
  bolsa: s(`<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18M16 10a4 4 0 0 1-8 0"/>`),
  haltere: s(`<path d="M6.5 6.5v11M17.5 6.5v11M3 9v6M21 9v6M6.5 12h11"/>`),
  cafe: s(`<path d="M17 8h1a4 4 0 0 1 0 8h-1M3 8h14v9a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4z"/><path d="M6 2v2M10 2v2M14 2v2"/>`),
  dinheiro: s(`<rect x="2" y="6" width="20" height="12" rx="2"/><circle cx="12" cy="12" r="2.5"/><path d="M6 12h.01M18 12h.01"/>`),
  raio: s(`<path d="M13 2 3 14h9l-1 8 10-12h-9z"/>`),
  bebe: s(`<circle cx="12" cy="8" r="5"/><path d="M10 8h.01M14 8h.01M10.5 10.5c.9.7 2.1.7 3 0M5 21c0-3.9 3.1-7 7-7s7 3.1 7 7"/>`)
};

export const CORES = ["#3b82f6", "#f97316", "#22c55e", "#c084fc", "#ef4444", "#38bdf8", "#f43f5e", "#a855f7", "#eab308", "#14b8a6", "#ec4899", "#94a3b8"];

export const PADRAO = [
  { id: "moradia", nome: "Moradia", icone: "casa", cor: "#3b82f6" },
  { id: "alimentacao", nome: "Alimentação", icone: "garfo", cor: "#f97316" },
  { id: "transporte", nome: "Transporte", icone: "carro", cor: "#38bdf8" },
  { id: "lazer", nome: "Lazer", icone: "controle", cor: "#c084fc" },
  { id: "saude", nome: "Saúde", icone: "coracao", cor: "#22c55e" },
  { id: "educacao", nome: "Educação", icone: "capelo", cor: "#60a5fa" },
  { id: "vestuario", nome: "Vestuário", icone: "camiseta", cor: "#fb7185" },
  { id: "beleza", nome: "Beleza", icone: "flor", cor: "#a855f7" },
  { id: "outros", nome: "Outros", icone: "pontos", cor: "#94a3b8" }
];

/** Junta padrão + personalizadas ("Outros" sempre por último). */
export function todasCategorias(personalizadas = []) {
  const semOutros = PADRAO.filter(c => c.id !== "outros");
  return [...semOutros, ...personalizadas, PADRAO.find(c => c.id === "outros")];
}

export function acharCategoria(id, personalizadas = []) {
  return todasCategorias(personalizadas).find(c => c.id === id) || PADRAO.find(c => c.id === "outros");
}

/** Bolinha colorida com o ícone da categoria. */
export function bolhaCategoria(cat, tamanho = 44) {
  return `<span class="ico" style="width:${tamanho}px;height:${tamanho}px;background:${cat.cor}26;color:${cat.cor}">${ICONES[cat.icone] || ICONES.pontos}</span>`;
}
