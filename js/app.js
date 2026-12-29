/**
 * app.js - Telas e fluxo do app Contas:
 * 1. Autenticação e Vínculo de Casal (com opção de desvincular).
 * 2. Aba Compartilhada (gastos divididos 50/50, parcelas, acerto do cartão).
 * 3. Aba Minhas Contas (privada: salário, rendas extras, contas fixas, variáveis e parceladas).
 * 4. Configurações (estabelecimentos, perfil, titular do cartão e casal).
 */
import {
  configurado, auth, db, onAuthStateChanged, createUserWithEmailAndPassword,
  signInWithEmailAndPassword, signOut, updateProfile,
  GoogleAuthProvider, signInWithPopup,
  doc, setDoc, getDoc, updateDoc, deleteDoc, addDoc, collection, onSnapshot, arrayUnion
} from "./firebase.js";
import {
  mesRefAtual, mesRefDe, somaMeses, nomeMes, paraCentavos, formatarCentavos,
  resumoCompartilhado, resumoPrivado
} from "./calc.js";
import { ICONES, CORES, PADRAO, todasCategorias, acharCategoria, bolhaCategoria } from "./categorias.js";

const $app = document.getElementById("app");
const $menu = document.getElementById("menu");
const $modal = document.getElementById("modal");
const $toast = document.getElementById("toast");

const estado = {
  user: null, casalId: null, casal: null,
  estabelecimentos: [], gastos: [], acertos: {}, categorias: [],
  entradas: [], contas: [], pagamentos: [],
  aba: "inicio", mes: mesRefAtual(), unsubs: []
};
const cat = (id) => acharCategoria(id, estado.categorias);

let promptInstalacao = null;
window.addEventListener("beforeinstallprompt", (e) => {
  e.preventDefault();
  promptInstalacao = e;
});

const esc = (s) => String(s ?? "").replace(/[&<>"']/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));

function toast(msg) {
  $toast.textContent = msg; $toast.hidden = false;
  clearTimeout(toast.t); toast.t = setTimeout(() => ($toast.hidden = true), 2500);
}
function fecharModal() { $modal.hidden = true; $modal.innerHTML = ""; }
function abrirModal(html) {
  $modal.innerHTML = `<div>${html}</div>`; $modal.hidden = false;
  $modal.onclick = (e) => { if (e.target === $modal) fecharModal(); };
}
function erroAmigavel(e) {
  const c = e.code || "";
  if (c.includes("popup-closed-by-user")) return "";
  if (c.includes("unauthorized-domain")) return "Domínio não autorizado. Adicione este site em Firebase > Authentication > Configurações > Domínios autorizados.";
  if (c.includes("operation-not-allowed")) return "Login com Google ainda não ativado no console do Firebase. Ative em Authentication > Sign-in method.";
  if (c.includes("invalid-credential") || c.includes("wrong-password") || c.includes("user-not-found")) return "E-mail ou senha incorretos.";
  if (c.includes("email-already-in-use")) return "Este e-mail já está cadastrado.";
  if (c.includes("weak-password")) return "A senha precisa ter ao menos 6 caracteres.";
  if (c.includes("invalid-email")) return "E-mail inválido.";
  if (c.includes("permission-denied")) return "Sem permissão. Atualize as regras no Firebase.";
  if (c.includes("network")) return "Sem conexão com a internet.";
  return e.message || "Algo deu errado.";
}

/* ---------------- Inicialização ---------------- */
function esconderSplash() {
  const s = document.getElementById("splash");
  if (s && !s.classList.contains("splash-oculto")) {
    setTimeout(() => s.classList.add("splash-oculto"), 200);
    setTimeout(() => s.remove(), 850);
  }
}
setTimeout(esconderSplash, 3500);

if (!configurado) {
  $app.innerHTML = `<div class="centro"><div class="card"><h1>Falta configurar</h1>
    <p>Preencha <b>js/firebase-config.js</b> com os dados do seu projeto Firebase. Veja o arquivo <b>SETUP.md</b>.</p></div></div>`;
  esconderSplash();
} else {
  if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js").catch(() => {});
  onAuthStateChanged(auth, async (user) => {
    pararEscutas();
    estado.user = user;
    if (!user) {
      $menu.hidden = true;
      telaLogin();
      esconderSplash();
      return;
    }
    try {
      const snap = await getDoc(doc(db, "usuarios", user.uid));
      estado.casalId = snap.exists() ? snap.data().casalId : null;
    } catch (e) { estado.casalId = null; }
    if (!estado.casalId) {
      $menu.hidden = true;
      telaCasal();
      esconderSplash();
      return;
    }
    iniciarEscutas();
    $menu.hidden = false;
    $app.classList.add("animar-aba");
    renderAba();
    esconderSplash();
  });
}

function pararEscutas() { estado.unsubs.forEach(u => u()); estado.unsubs = []; }

function iniciarEscutas() {
  const ouvir = (ref, fn) => estado.unsubs.push(onSnapshot(ref, fn, (e) => toast(erroAmigavel(e))));

  // Dados do Casal (compartilhados)
  const base = ["casais", estado.casalId];
  ouvir(doc(db, ...base), (s) => { estado.casal = s.data(); renderAba(); });
  ouvir(collection(db, ...base, "estabelecimentos"), (s) => {
    estado.estabelecimentos = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.nome.localeCompare(b.nome));
    renderAba();
  });
  ouvir(collection(db, ...base, "gastos"), (s) => {
    estado.gastos = s.docs.map(d => ({ id: d.id, ...d.data() }));
    renderAba();
  });
  ouvir(collection(db, ...base, "acertos"), (s) => {
    estado.acertos = {}; s.docs.forEach(d => (estado.acertos[d.id] = d.data()));
    renderAba();
  });
  ouvir(collection(db, ...base, "categorias"), (s) => {
    estado.categorias = s.docs.map(d => ({ id: d.id, ...d.data() })).sort((a, b) => a.nome.localeCompare(b.nome));
    renderAba();
  });

  // Dados Privados (somente o próprio usuário tem acesso)
  const uBase = ["usuarios", estado.user.uid];
  ouvir(collection(db, ...uBase, "entradas"), (s) => {
    estado.entradas = s.docs.map(d => ({ id: d.id, ...d.data() }));
    renderAba();
  });
  ouvir(collection(db, ...uBase, "contas"), (s) => {
    estado.contas = s.docs.map(d => ({ id: d.id, ...d.data() }));
    renderAba();
  });
  ouvir(collection(db, ...uBase, "pagamentos"), (s) => {
    estado.pagamentos = s.docs.map(d => ({ id: d.id, ...d.data() }));
    renderAba();
  });
}

function irAba(aba) {
  if (estado.aba === aba) return;
  estado.aba = aba;
  $menu.querySelectorAll("button[data-aba]").forEach(x => x.classList.toggle("ativo", x.dataset.aba === aba));
  window.scrollTo(0, 0);

  // Efeito de transição suave entre abas
  $app.classList.remove("animar-aba");
  void $app.offsetWidth; // Força reflow
  $app.classList.add("animar-aba");

  renderAba();
}

$menu.addEventListener("click", (e) => {
  const b = e.target.closest("button[data-aba]"); if (!b) return;
  irAba(b.dataset.aba);
});
document.getElementById("btnMais").onclick = () => escolhaRapida();

/* Ícones SVG reutilizáveis */
const ICO = {
  pessoa: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="8" r="4"/><path d="M4 21c0-4.4 3.6-7 8-7s8 2.6 8 7"/></svg>`,
  casal: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c0-3.6 2.9-6 6.5-6s6.5 2.4 6.5 6"/><circle cx="17" cy="9" r="2.5"/><path d="M16 14.2c3 .2 5.5 2.3 5.5 5.3"/></svg>`,
  seta: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"><path d="m9 6 6 6-6 6"/></svg>`,
  carteira: `<svg width="26" height="26" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M19 7V5a2 2 0 0 0-2-2H5a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2v-3"/><path d="M21 9h-6a3 3 0 0 0 0 6h6z"/></svg>`,
  engrenagem: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/></svg>`,
  saida: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 5v14M6 13l6 6 6-6"/></svg>`,
  entrada: `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"><path d="M12 19V5M6 11l6-6 6 6"/></svg>`,
  lampada: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M9 18h6M10 21h4"/><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z"/></svg>`,
  alerta: `<svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M12 9v4M12 17h.01"/><path d="M10.3 3.9 1.8 18a2 2 0 0 0 1.7 3h17a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/></svg>`,
  calendario: `<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M16 3v4M8 3v4M3 11h18"/></svg>`,
  cartao: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><rect x="2" y="5" width="20" height="14" rx="2"/><path d="M2 10h20"/></svg>`,
  voltar: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M19 12H5M11 18l-6-6 6-6"/></svg>`,
  mais: `<svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>`,
  grafico: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"><path d="M5 20v-7M10 20V9M15 20v-5M20 20V4"/></svg>`,
  sair: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4M16 17l5-5-5-5M21 12H9"/></svg>`
};

function escolhaRapida() {
  abrirModal(`<h1>O que deseja lançar?</h1>
    <div class="opcoes">
      <button class="opcao" data-op="gasto"><span class="ico grande azul">${ICO.casal}</span>
        <div><b>Gasto dividido</b><small>Compra no cartão, dividida 50/50</small></div></button>
      <button class="opcao" data-op="conta"><span class="ico grande vermelho">${ICO.saida}</span>
        <div><b>Conta pessoal</b><small>Fixa, variável ou parcelada</small></div></button>
      <button class="opcao" data-op="entrada"><span class="ico grande verde">${ICO.entrada}</span>
        <div><b>Entrada</b><small>Salário, freelance, extras</small></div></button>
    </div>
    <button class="btn sec" id="fecharOp" style="margin-top:14px">Cancelar</button>`);
  document.getElementById("fecharOp").onclick = fecharModal;
  $modal.querySelectorAll("[data-op]").forEach(b => (b.onclick = () => {
    const op = b.dataset.op; fecharModal();
    if (op === "gasto") formGasto();
    else if (op === "conta") formConta();
    else formEntrada();
  }));
}

function renderAba() {
  if (!estado.casalId || !estado.casal) return;
  if (estado.aba === "inicio") return telaInicio();
  if (estado.aba === "compartilhado") return telaCompartilhado();
  if (estado.aba === "privado") return telaPrivado();
  if (estado.aba === "relatorios") return telaRelatorios();
  return telaConfig();
}

/* ---------------- Categorias: campo, seletor e cadastro ---------------- */
function htmlCampoCat(id) {
  const c = cat(id);
  return `<label>Categoria</label>
    <button type="button" class="campo-cat" id="campoCat" data-cat="${c.id}">${bolhaCategoria(c, 34)}<span>${esc(c.nome)}</span>${ICO.seta}</button>`;
}
function ligarCampoCat() {
  const b = document.getElementById("campoCat");
  b.onclick = async () => {
    const id = await escolherCategoria(b.dataset.cat);
    if (!id) return;
    const c = cat(id);
    b.dataset.cat = c.id;
    b.innerHTML = `${bolhaCategoria(c, 34)}<span>${esc(c.nome)}</span>${ICO.seta}`;
  };
}
const valorCampoCat = () => document.getElementById("campoCat")?.dataset.cat || "outros";

function abrirSeletor(html) {
  const el = document.createElement("div");
  el.className = "seletor";
  el.innerHTML = `<div class="seletor-in">${html}</div>`;
  document.body.appendChild(el);
  return el;
}

/** Abre a grade de categorias e devolve o id escolhido (ou null). */
function escolherCategoria(atual) {
  return new Promise((resolve) => {
    const lista = todasCategorias(estado.categorias);
    const el = abrirSeletor(`
      <div class="cab-voltar"><button class="voltar" data-fechar aria-label="Voltar">${ICO.voltar}</button><h1>Selecionar categoria</h1></div>
      <div class="grade-cat">
        ${lista.map(c => {
          const ehCustom = !PADRAO.some(p => p.id === c.id);
          return `<button class="tile ${c.id === atual ? "sel" : ""}" data-id="${c.id}">
            ${ehCustom ? `<span class="btn-del-cat" data-delcat="${c.id}" aria-label="Excluir">✖</span>` : ''}
            ${bolhaCategoria(c, 46)}<span>${esc(c.nome)}</span>
          </button>`;
        }).join("")}
        <button class="tile nova" data-nova><span class="ico" style="width:46px;height:46px;background:rgba(45,212,160,.12);color:var(--cor)">${ICO.mais}</span><span>Nova</span></button>
      </div>`);
    const fechar = (v) => { el.remove(); resolve(v); };
    el.querySelector("[data-fechar]").onclick = () => fechar(null);
    el.querySelectorAll("[data-delcat]").forEach(b => {
      b.onclick = async (ev) => {
        ev.stopPropagation(); // Evitar de selecionar
        if (confirm("Excluir esta categoria?")) {
          await deleteDoc(doc(db, "casais", estado.casalId, "categorias", b.dataset.delcat));
          el.remove();
          resolve(await escolherCategoria(atual)); // Reabre para atualizar a lista
        }
      };
    });
    el.querySelectorAll("[data-id]").forEach(b => (b.onclick = () => fechar(b.dataset.id)));
    el.querySelector("[data-nova]").onclick = async () => {
      el.remove();
      const novoId = await formCategoria();
      resolve(novoId || (await escolherCategoria(atual)));
    };
  });
}

/** Cadastro de categoria personalizada. Devolve o id criado (ou null). */
function formCategoria() {
  return new Promise((resolve) => {
    let icone = "carrinho", cor = CORES[0];
    const el = abrirSeletor(`
      <div class="cab-voltar"><button class="voltar" data-fechar aria-label="Voltar">${ICO.voltar}</button><h1>Nova categoria</h1></div>
      <div style="display:flex;justify-content:center;margin:6px 0 4px" id="previa"></div>
      <label>Nome</label><input id="nomeCat" maxlength="20" placeholder="Ex: Mercado, Pet, Academia">
      <label>Ícone</label>
      <div class="grade-icones">${Object.keys(ICONES).map(k => `<button class="ic" data-ic="${k}">${ICONES[k]}</button>`).join("")}</div>
      <label>Cor</label>
      <div class="grade-cores">${CORES.map(c => `<button class="cor" data-cor="${c}" style="background:${c}"></button>`).join("")}</div>
      <p class="erro" id="erroCat"></p>
      <button class="btn" id="salvarCat">Criar categoria</button>`);
    const atualizar = () => {
      el.querySelector("#previa").innerHTML = bolhaCategoria({ icone, cor }, 64);
      el.querySelectorAll("[data-ic]").forEach(b => b.classList.toggle("sel", b.dataset.ic === icone));
      el.querySelectorAll("[data-cor]").forEach(b => b.classList.toggle("sel", b.dataset.cor === cor));
    };
    atualizar();
    el.querySelectorAll("[data-ic]").forEach(b => (b.onclick = () => { icone = b.dataset.ic; atualizar(); }));
    el.querySelectorAll("[data-cor]").forEach(b => (b.onclick = () => { cor = b.dataset.cor; atualizar(); }));
    el.querySelector("[data-fechar]").onclick = () => { el.remove(); resolve(null); };
    el.querySelector("#salvarCat").onclick = async () => {
      const nome = el.querySelector("#nomeCat").value.trim();
      if (!nome) return (el.querySelector("#erroCat").textContent = "Dê um nome para a categoria.");
      try {
        const ref = await addDoc(collection(db, "casais", estado.casalId, "categorias"), { nome, icone, cor });
        estado.categorias.push({ id: ref.id, nome, icone, cor });
        toast("Categoria criada!");
        el.remove(); resolve(ref.id);
      } catch (e) { el.querySelector("#erroCat").textContent = erroAmigavel(e); }
    };
  });
}

/* ---------------- Aba Relatórios ---------------- */
const MESES_CURTOS = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

function gastosPorCategoria(mes) {
  const t = totaisDoMes(mes);
  const porCat = {};
  const somar = (id, v) => { const c = cat(id); porCat[c.id] = (porCat[c.id] || 0) + v; };
  t.p.itens.filter(i => i.valor > 0).forEach(i => somar(i.conta.categoriaId, i.valor));
  t.c.itens.forEach(g => somar(g.categoriaId, Math.round(g.parcela.valor / 2)));
  return { ...t, porCat };
}

function telaRelatorios() {
  const r = gastosPorCategoria(estado.mes);
  const meses = Array.from({ length: 6 }, (_, i) => somaMeses(estado.mes, i - 5));
  const valores = meses.map(m => totaisDoMes(m).gastos);
  const max = Math.max(...valores, 1);
  const somaCat = Object.values(r.porCat).reduce((a, b) => a + b, 0) || 1;
  const cats = Object.entries(r.porCat).sort((a, b) => b[1] - a[1]);
  const sobra = r.receitas - r.gastos;
  const pctMinhas = r.gastos ? Math.round(r.p.totalContas / r.gastos * 100) : 0;

  $app.innerHTML = `<div class="cab-voltar" style="margin-bottom:14px"><span class="ico verde" style="width:38px;height:38px">${ICO.grafico}</span><h1>Relatórios</h1></div>
    ${seletorMes()}
    <div class="card">
      <small class="sub">Meus gastos em ${nomeMes(estado.mes).split(" ")[0].toLowerCase()}</small>
      <div style="font-size:1.8rem;font-weight:800;margin:2px 0 14px">${formatarCentavos(r.gastos)}</div>
      <div class="grafico">
        ${meses.map((m, i) => `<button class="barra ${m === estado.mes ? "sel" : ""}" data-ir="${m}">
          <em>${valores[i] ? formatarCentavos(valores[i]).replace(",00", "").replace("R$", "").trim() : ""}</em>
          <i style="height:${Math.max(4, Math.round(valores[i] / max * 100))}%"></i>
          <span>${MESES_CURTOS[Number(m.slice(5)) - 1]}</span></button>`).join("")}
      </div>
    </div>

    <div class="minis">
      <div class="mini"><span class="ico verde">${ICO.entrada}</span><div><small>Entradas</small><b>${formatarCentavos(r.receitas)}</b></div></div>
      <div class="mini"><span class="ico ${sobra >= 0 ? "azul" : "vermelho"}">${ICO.carteira}</span><div><small>${sobra >= 0 ? "Sobrou" : "Faltou"}</small><b>${formatarCentavos(Math.abs(sobra))}</b></div></div>
    </div>

    <div class="card" style="margin-top:12px">
      <div class="linha"><small class="sub">Minhas contas</small><small class="sub">Divididas (sua metade)</small></div>
      <div class="linha" style="margin:4px 0 10px"><b>${formatarCentavos(r.p.totalContas)}</b><b style="color:#8db8ff">${formatarCentavos(r.c.metadeDevida)}</b></div>
      <div class="divisao"><i style="width:${pctMinhas}%"></i></div>
    </div>

    <div class="cab-secao"><h2>Categorias</h2></div>
    <div class="card" style="padding:4px 16px">${cats.length ? cats.map(([id, v]) => {
      const c = cat(id); const pct = Math.round(v / somaCat * 100);
      return `<div class="item">
        <div class="esq" style="flex:1">${bolhaCategoria(c, 38)}
          <div style="flex:1"><div class="linha"><span>${esc(c.nome)}</span><span class="sub" style="font-size:.85rem">${pct}%</span></div>
          <div class="progresso"><i style="width:${pct}%;background:${c.cor}"></i></div></div></div>
        <span class="valor" style="min-width:92px;text-align:right">${formatarCentavos(v)}</span>
      </div>`;
    }).join("") : `<div class="vazio">Sem gastos neste mês.</div>`}</div>`;

  ligarSeletorMes();
  $app.querySelectorAll("[data-ir]").forEach(b => (b.onclick = () => { estado.mes = b.dataset.ir; renderAba(); }));
}

/* ---------------- Login ---------------- */
function telaLogin() {
  $app.innerHTML = `<div class="centro"><h1>Contas</h1>
    <div class="card">
      <button class="btn sec" id="btnGoogle" style="display:flex;align-items:center;justify-content:center;gap:10px;font-weight:600;margin-bottom:14px;background:var(--card)">
        <svg width="20" height="20" viewBox="0 0 48 48"><path fill="#FFC107" d="M43.611,20.083H42V20H24v8h11.303c-1.649,4.657-6.08,8-11.303,8c-6.627,0-12-5.373-12-12c0-6.627,5.373-12,12-12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C12.955,4,4,12.955,4,24c0,11.045,8.955,20,20,20c11.045,0,20-8.955,20-20C44,22.659,43.862,21.35,43.611,20.083z"/><path fill="#FF3D00" d="M6.306,14.691l6.571,4.819C14.655,15.108,18.961,12,24,12c3.059,0,5.842,1.154,7.961,3.039l5.657-5.657C34.046,6.053,29.268,4,24,4C16.318,4,9.656,8.337,6.306,14.691z"/><path fill="#4CAF50" d="M24,44c5.166,0,9.86-1.977,13.409-5.192l-6.19-5.238C29.211,35.091,26.715,36,24,36c-5.202,0-9.619-3.317-11.283-7.946l-6.522,5.025C9.505,39.556,16.227,44,24,44z"/><path fill="#1976D2" d="M43.611,20.083H42V20H24v8h11.303c-0.792,2.237-2.231,4.166-4.087,5.571c0.001-0.001,0.002-0.001,0.003-0.002l6.19,5.238C36.971,39.205,44,34,44,24C44,22.659,43.862,21.35,43.611,20.083z"/></svg>
        <span>Entrar com o Google</span>
      </button>

      <div style="display:flex;align-items:center;gap:10px;margin:16px 0;color:var(--suave);font-size:0.8rem">
        <div style="flex:1;height:1px;background:var(--borda)"></div>
        <span>ou com e-mail e senha</span>
        <div style="flex:1;height:1px;background:var(--borda)"></div>
      </div>

      <label>Seu nome (só no primeiro cadastro)</label><input id="nome" autocomplete="name" placeholder="Ex: Patrick">
      <label>E-mail</label><input id="email" type="email" autocomplete="email">
      <label>Senha</label><input id="senha" type="password" autocomplete="current-password">
      <p class="erro" id="erro"></p>
      <button class="btn" id="entrar">Entrar</button>
      <button class="btn sec" id="criar" style="margin-top:8px">Criar conta</button>
    </div></div>`;

  const v = (id) => document.getElementById(id).value.trim();
  const falha = (e) => (document.getElementById("erro").textContent = erroAmigavel(e));

  document.getElementById("btnGoogle").onclick = async () => {
    try {
      const provider = new GoogleAuthProvider();
      const res = await signInWithPopup(auth, provider);
      if (res.user) {
        const uRef = doc(db, "usuarios", res.user.uid);
        const uSnap = await getDoc(uRef);
        if (!uSnap.exists() || !uSnap.data().nome) {
          await setDoc(uRef, { nome: res.user.displayName || "Usuário" }, { merge: true });
        }
      }
    } catch (e) { falha(e); }
  };

  document.getElementById("entrar").onclick = () =>
    signInWithEmailAndPassword(auth, v("email"), v("senha")).catch(falha);
  document.getElementById("criar").onclick = async () => {
    const nomeDigitado = v("nome");
    if (!nomeDigitado) return (document.getElementById("erro").textContent = "Informe seu nome.");
    try {
      const c = await createUserWithEmailAndPassword(auth, v("email"), v("senha"));
      await updateProfile(c.user, { displayName: nomeDigitado });
      await setDoc(doc(db, "usuarios", c.user.uid), { nome: nomeDigitado }, { merge: true });
    } catch (e) { falha(e); }
  };
}

/* ---------------- Vínculo do casal ---------------- */
function gerarCodigo() {
  const letras = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
  return Array.from({ length: 6 }, () => letras[Math.floor(Math.random() * letras.length)]).join("");
}

async function telaCasal() {
  let nome = estado.user.displayName || "";
  if (!nome) {
    try {
      const uDoc = await getDoc(doc(db, "usuarios", estado.user.uid));
      nome = uDoc.data()?.nome || "";
    } catch (e) {}
  }
  nome = nome || "Eu";

  $app.innerHTML = `<div class="centro"><h1>Vincular casal</h1>
    <div class="card">
      <label>Seu nome</label>
      <input id="nomeCasal" value="${esc(nome)}">
      <div style="margin-top:16px"><b>Primeira pessoa:</b>
        <p class="sub">Crie o grupo e passe o código gerado para seu parceiro(a).</p>
        <button class="btn" id="criar">Criar casal</button>
      </div>
    </div>
    <div class="card"><b>Segunda pessoa:</b>
      <p class="sub">Se seu parceiro(a) já criou o grupo, digite o código aqui:</p>
      <input id="codigo" maxlength="6" placeholder="Ex: ABC123" style="text-transform:uppercase">
      <p class="erro" id="erro"></p>
      <button class="btn sec" id="entrar">Entrar no casal</button>
    </div>
    <button class="btn sec" id="sair">Sair da conta</button></div>`;

  document.getElementById("sair").onclick = () => { pararEscutas(); signOut(auth); };
  const falha = (e) => (document.getElementById("erro").textContent = erroAmigavel(e));
  const obterNome = () => document.getElementById("nomeCasal").value.trim() || "Eu";

  document.getElementById("criar").onclick = async () => {
    try {
      const meuNome = obterNome();
      const uid = estado.user.uid, codigo = gerarCodigo();
      const casalRef = doc(collection(db, "casais"));
      await setDoc(casalRef, { membros: [uid], nomes: { [uid]: meuNome }, codigoConvite: codigo, titularCartao: null });
      await setDoc(doc(db, "convites", codigo), { casalId: casalRef.id, criadoPor: uid });
      await setDoc(doc(db, "usuarios", uid), { casalId: casalRef.id, nome: meuNome }, { merge: true });
      location.reload();
    } catch (e) { falha(e); }
  };
  document.getElementById("entrar").onclick = async () => {
    try {
      const meuNome = obterNome();
      const codigo = document.getElementById("codigo").value.trim().toUpperCase();
      if (!codigo) throw new Error("Informe o código do casal.");
      const conv = await getDoc(doc(db, "convites", codigo));
      if (!conv.exists()) throw new Error("Código não encontrado. Verifique se digitou corretamente.");
      const uid = estado.user.uid, casalId = conv.data().casalId;
      await updateDoc(doc(db, "casais", casalId), { membros: arrayUnion(uid), [`nomes.${uid}`]: meuNome });
      await setDoc(doc(db, "usuarios", uid), { casalId, nome: meuNome }, { merge: true });
      location.reload();
    } catch (e) {
      if ((e.code || "").includes("permission-denied")) {
        document.getElementById("erro").textContent = "Este código já está em uso por um casal completo.";
      } else {
        falha(e);
      }
    }
  };
}

/* ---------------- Seletor de Mês Comum ---------------- */
function seletorMes() {
  return `<div class="mes"><button data-mes="-1" aria-label="Mês anterior">‹</button>
    <strong>${nomeMes(estado.mes)}</strong>
    <button data-mes="1" aria-label="Próximo mês">›</button></div>`;
}
function ligarSeletorMes() {
  $app.querySelectorAll("[data-mes]").forEach(b => (b.onclick = () => {
    estado.mes = somaMeses(estado.mes, Number(b.dataset.mes)); renderAba();
  }));
}

/* ---------------- Aba Início (painel) ---------------- */
function totaisDoMes(mes) {
  const p = resumoPrivado(estado.entradas, estado.contas, estado.pagamentos, mes);
  const c = resumoCompartilhado(estado.gastos, mes);
  return { p, c, gastos: p.totalContas + c.metadeDevida, receitas: p.totalEntradas };
}

function telaInicio() {
  const atual = totaisDoMes(estado.mes);
  const anterior = totaisDoMes(somaMeses(estado.mes, -1));
  const saldo = atual.receitas - atual.gastos;
  const nome = (estado.casal.nomes || {})[estado.user.uid] || estado.user.displayName || "";

  let variacao = "";
  if (anterior.gastos > 0) {
    const pct = Math.round(Math.abs(atual.gastos - anterior.gastos) / anterior.gastos * 100);
    variacao = atual.gastos <= anterior.gastos ? `Seus gastos estão ${pct}% menores que o mês passado.` : `Seus gastos estão ${pct}% maiores que o mês passado.`;
  }
  const dentro = saldo >= 0;
  const aviso = atual.receitas === 0
    ? { ico: "amarelo", svg: ICO.lampada, titulo: "Lance sua entrada do mês", texto: "Adicione seu salário para acompanhar seu limite." }
    : dentro
      ? { ico: "amarelo", svg: ICO.lampada, titulo: "Você está dentro do seu limite!", texto: variacao || `Ainda sobram ${formatarCentavos(saldo)} este mês.` }
      : { ico: "vermelho", svg: ICO.alerta, titulo: "Atenção: gastos acima das entradas", texto: `Faltam ${formatarCentavos(-saldo)} para fechar o mês.` };

  // Últimas movimentações do mês
  const movs = [
    ...atual.c.itens.map(g => ({ titulo: g.estabelecimentoNome, origem: "Contas divididas", valor: -g.parcela.valor, data: g.data || "", bolha: bolhaCategoria(cat(g.categoriaId)) })),
    ...estado.entradas.filter(e => e.mesRef === estado.mes).map(e => ({ titulo: e.descricao, origem: "Entrada", valor: e.valor, data: (e.criadoEm || "").slice(0, 10), bolha: `<span class="ico grande verde">${ICO.entrada}</span>` })),
    ...atual.p.itens.filter(i => i.valor > 0).map(i => ({ titulo: i.conta.nome, origem: "Minhas contas", valor: -i.valor, data: "", bolha: bolhaCategoria(cat(i.conta.categoriaId)) }))
  ].sort((a, b) => b.data.localeCompare(a.data)).slice(0, 6);

  const quando = (d) => {
    if (!d) return "Este mês";
    const hoje = new Date().toISOString().slice(0, 10);
    const ontem = new Date(Date.now() - 864e5).toISOString().slice(0, 10);
    return d === hoje ? "Hoje" : d === ontem ? "Ontem" : new Date(d + "T12:00").toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  };

  $app.innerHTML = `
    <div class="topo">
      <div class="logo">${ICO.carteira}</div>
      <div><h1>${nome ? `Olá, ${esc(nome.split(" ")[0])}` : "Minhas Contas"}</h1><p>Organize seu dinheiro, viva melhor.</p></div>
      <button class="engrenagem" id="irConfig" aria-label="Configurações">${ICO.engrenagem}</button>
    </div>

    <div class="atalhos">
      <button class="atalho verde" id="irPrivado">
        <span class="bolha">${ICO.pessoa}</span>
        <b>Minhas contas</b><small>Pessoais</small>
        <div class="linha"><span class="num">${formatarCentavos(atual.p.totalContas)}</span>${ICO.seta}</div>
      </button>
      <button class="atalho azul" id="irDivididas">
        <span class="bolha">${ICO.casal}</span>
        <b>Contas divididas</b><small>Sua metade</small>
        <div class="linha"><span class="num">${formatarCentavos(atual.c.metadeDevida)}</span>${ICO.seta}</div>
      </button>
    </div>

    <div class="cab-secao">
      <h2>Resumo do mês</h2>
      <div class="acoes">
        <button class="icone" data-mes="-1" aria-label="Mês anterior">‹</button>
        <span class="chip" style="cursor:default">${ICO.calendario}<span style="text-transform:capitalize">${nomeMes(estado.mes)}</span></span>
        <button class="icone" data-mes="1" aria-label="Próximo mês">›</button>
      </div>
    </div>
    <div class="minis">
      <div class="mini"><span class="ico vermelho">${ICO.saida}</span><div><small>Total de gastos</small><b>${formatarCentavos(atual.gastos)}</b></div></div>
      <div class="mini"><span class="ico verde">${ICO.entrada}</span><div><small>Total de receitas</small><b>${formatarCentavos(atual.receitas)}</b></div></div>
    </div>
    <div class="card aviso">
      <span class="ico grande ${aviso.ico}">${aviso.svg}</span>
      <div><b>${aviso.titulo}</b><p>${aviso.texto}</p></div>
    </div>

    <div class="cab-secao"><h2>Últimas movimentações</h2>
      <button class="chip" id="verTodos">Ver todos ${ICO.seta}</button></div>
    <div class="card" style="padding:4px 16px">${movs.length ? movs.map(m => `
      <div class="item">
        <div class="esq">${m.bolha}
          <div><div>${esc(m.titulo)}</div><div class="sub">${m.origem}</div></div></div>
        <div class="dir"><div class="valor ${m.valor < 0 ? "neg" : "pos"}">${m.valor < 0 ? "- " : "+ "}${formatarCentavos(Math.abs(m.valor))}</div>
          <div class="sub">${quando(m.data)}</div></div>
      </div>`).join("") : `<div class="vazio">Nada lançado neste mês ainda.<br>Toque no + para começar.</div>`}</div>`;

  ligarSeletorMes();
  document.getElementById("irConfig").onclick = () => irAba("config");
  document.getElementById("irPrivado").onclick = () => irAba("privado");
  document.getElementById("irDivididas").onclick = () => irAba("compartilhado");
  document.getElementById("verTodos").onclick = () => irAba("compartilhado");
}

/* ---------------- Aba Compartilhado ---------------- */
function textoDevedor(metade) {
  const titular = estado.casal.titularCartao;
  if (!titular) return { rotulo: "Defina quem é o titular do cartão em Config.", valor: formatarCentavos(0) };
  const souTitular = titular === estado.user.uid;
  const nomeOutro = Object.entries(estado.casal.nomes || {}).find(([u]) => u !== estado.user.uid)?.[1] || "Seu parceiro(a)";
  return souTitular
    ? { rotulo: `${nomeOutro} deve a você`, valor: formatarCentavos(metade) }
    : { rotulo: "Você deve", valor: formatarCentavos(metade) };
}

function telaCompartilhado() {
  const r = resumoCompartilhado(estado.gastos, estado.mes);
  const d = textoDevedor(r.metadeDevida);
  const acerto = estado.acertos[estado.mes];
  const itens = r.itens.sort((a, b) => (b.data || "").localeCompare(a.data || ""));

  $app.innerHTML = `<h1>Contas divididas</h1>${seletorMes()}
    <div class="card resumo azul">
      <small>${esc(d.rotulo)}</small>
      <div class="grande">${d.valor}</div>
      <div class="linha"><small>Total do mês: ${formatarCentavos(r.bruto)}</small>
      <small>Metade: ${formatarCentavos(r.metadeDevida)}</small></div>
      ${r.bruto > 0 ? `<button class="btn mini ${acerto?.pago ? "pago" : ""}" id="acerto" style="margin-top:10px">
        ${acerto?.pago ? "✓ Acerto pago (desfazer)" : "Marcar acerto como pago"}</button>` : ""}
    </div>
    <div class="cab-secao"><h2>Gastos do mês</h2><button class="btn mini" id="novo">+ Gasto</button></div>
    <div class="card" style="padding:4px 16px">${itens.length ? itens.map(g => `
      <div class="item">
        <div class="esq">
          <button class="icone-cat" data-mudarcatgasto="${g.id}" data-atual="${g.categoriaId || 'outros'}" style="background:none;border:none;padding:0;cursor:pointer">
            ${bolhaCategoria(cat(g.categoriaId))}
          </button>
          <div><div>${esc(g.estabelecimentoNome)}${g.descricao ? " · " + esc(g.descricao) : ""}</div>
          <div class="sub">${g.parcela.total > 1 ? `<span class="tag">Parcela ${g.parcela.numero}/${g.parcela.total}</span> ` : ""}${g.data ? new Date(g.data + "T12:00").toLocaleDateString("pt-BR") : ""}</div></div>
        </div>
        <div class="acoes"><span class="valor">${formatarCentavos(g.parcela.valor)}</span>
          <button class="icone" data-edit="${g.id}" aria-label="Editar">✏️</button>
          <button class="icone" data-del="${g.id}" aria-label="Excluir">🗑️</button></div>
      </div>`).join("") : `<div class="vazio">Nenhum gasto neste mês.<br>Toque no + para lançar.</div>`}</div>`;

  ligarSeletorMes();
  document.getElementById("novo").onclick = () => formGasto();
  $app.querySelectorAll("[data-edit]").forEach(b => (b.onclick = () => formGasto(estado.gastos.find(g => g.id === b.dataset.edit))));
  $app.querySelectorAll("[data-del]").forEach(b => (b.onclick = () => excluirGasto(b.dataset.del)));
  $app.querySelectorAll("[data-mudarcatgasto]").forEach(b => (b.onclick = async () => {
    const novoId = await escolherCategoria(b.dataset.atual);
    if (novoId) await updateDoc(doc(db, "casais", estado.casalId, "gastos", b.dataset.mudarcatgasto), { categoriaId: novoId });
  }));
  const btnAcerto = document.getElementById("acerto");
  if (btnAcerto) btnAcerto.onclick = () => alternarAcerto(r.metadeDevida, acerto);
}

async function alternarAcerto(valor, atual) {
  try {
    const ref = doc(db, "casais", estado.casalId, "acertos", estado.mes);
    const pago = !(atual && atual.pago);
    await setDoc(ref, { pago, valor, dataPagamento: pago ? new Date().toISOString() : null, marcadoPor: estado.user.uid });
    toast(pago ? "Acerto marcado como pago" : "Acerto reaberto");
  } catch (e) { toast(erroAmigavel(e)); }
}

async function excluirGasto(id) {
  const g = estado.gastos.find(x => x.id === id);
  const msg = g.parcelasTotal > 1 ? "Excluir esta compra parcelada? Todas as parcelas, de todos os meses, serão removidas." : "Excluir este gasto?";
  if (!confirm(msg)) return;
  try { await deleteDoc(doc(db, "casais", estado.casalId, "gastos", id)); toast("Gasto excluído"); }
  catch (e) { toast(erroAmigavel(e)); }
}

function formGasto(g) {
  if (!estado.estabelecimentos.length) {
    abrirModal(`<h1>Cadastre um estabelecimento</h1><p>Antes de lançar gastos, cadastre ao menos um estabelecimento nas configurações (engrenagem ⚙️ no Início).</p>
      <button class="btn" id="ok">Entendi</button>`);
    return (document.getElementById("ok").onclick = fecharModal);
  }
  const hoje = new Date().toISOString().slice(0, 10);
  const valor = g ? (g.valorParcela / 100).toFixed(2) : "";
  const parcelas = g?.parcelasTotal || 1;
  const ultimaCatDoEst = (estId) => estado.gastos.filter(x => x.estabelecimentoId === estId && x.categoriaId)
    .sort((a, b) => (b.data || "").localeCompare(a.data || ""))[0]?.categoriaId;
  const catInicial = g?.categoriaId || ultimaCatDoEst(g?.estabelecimentoId || estado.estabelecimentos[0].id) || "outros";
  abrirModal(`<h1>${g ? "Editar gasto" : "Novo gasto dividido"}</h1>
    <label>Estabelecimento</label>
    <select id="est">${estado.estabelecimentos.map(e => `<option value="${e.id}" ${g?.estabelecimentoId === e.id ? "selected" : ""}>${esc(e.nome)}</option>`).join("")}</select>
    ${htmlCampoCat(catInicial)}
    <div class="dois">
      <div><label>Valor (R$) <span id="rotuloValor">${parcelas > 1 ? "da parcela" : ""}</span></label>
        <input id="valor" type="number" inputmode="decimal" step="0.01" min="0" value="${valor}"></div>
      <div><label>Data</label><input id="data" type="date" value="${g?.data || hoje}"></div>
    </div>
    <div class="dois">
      <div><label>Nº de parcelas (1 = à vista)</label>
        <input id="parcelas" type="number" inputmode="numeric" min="1" max="60" value="${parcelas}"></div>
      <div><label>Mês da 1ª parcela</label><input id="mesInicio" type="month" value="${g?.mesInicio || estado.mes}"></div>
    </div>
    <label>Observação (opcional)</label><input id="desc" value="${esc(g?.descricao || "")}">
    <p class="erro" id="erro"></p>
    <button class="btn" id="salvar">Salvar</button>
    <button class="btn sec" id="cancelar" style="margin-top:8px">Cancelar</button>`);

  const $ = (id) => document.getElementById(id);
  ligarCampoCat();
  $("est").onchange = () => {
    const sugerida = ultimaCatDoEst($("est").value);
    if (sugerida) { const c = cat(sugerida); $("campoCat").dataset.cat = c.id; $("campoCat").innerHTML = `${bolhaCategoria(c, 34)}<span>${esc(c.nome)}</span>${ICO.seta}`; }
  };
  $("cancelar").onclick = fecharModal;
  $("data").onchange = () => { if (Number($("parcelas").value) <= 1) $("mesInicio").value = mesRefDe($("data").value); };
  $("parcelas").oninput = () => ($("rotuloValor").textContent = Number($("parcelas").value) > 1 ? "da parcela" : "");
  $("salvar").onclick = async () => {
    const valorParcela = paraCentavos($("valor").value);
    const parcelasTotal = Math.max(1, Math.floor(Number($("parcelas").value) || 1));
    if (!(valorParcela > 0)) return ($("erro").textContent = "Informe um valor maior que zero.");
    if (!$("data").value || !$("mesInicio").value) return ($("erro").textContent = "Informe data e mês.");
    const est = estado.estabelecimentos.find(e => e.id === $("est").value);
    const dados = {
      estabelecimentoId: est.id, estabelecimentoNome: est.nome, descricao: $("desc").value.trim(),
      categoriaId: valorCampoCat(),
      valorParcela, parcelasTotal, mesInicio: $("mesInicio").value, data: $("data").value,
      criadoPor: g?.criadoPor || estado.user.uid, atualizadoEm: new Date().toISOString()
    };
    try {
      const col = collection(db, "casais", estado.casalId, "gastos");
      if (g) await setDoc(doc(col, g.id), dados); else await addDoc(col, dados);
      fecharModal(); toast("Gasto salvo");
    } catch (e) { $("erro").textContent = erroAmigavel(e); }
  };
}

/* ---------------- Aba Privada (Minhas Contas) ---------------- */
function telaPrivado() {
  const r = resumoPrivado(estado.entradas, estado.contas, estado.pagamentos, estado.mes);
  const entradasMes = estado.entradas.filter(e => e.mesRef === estado.mes);

  $app.innerHTML = `<h1>Minhas contas</h1>${seletorMes()}
    <div class="card resumo ${r.sobra >= 0 ? "" : "negativo"}">
      <small>Sobra líquida do mês</small>
      <div class="grande">${formatarCentavos(r.sobra)}</div>
      <div class="linha">
        <small>Entradas: ${formatarCentavos(r.totalEntradas)}</small>
        <small>Contas: ${formatarCentavos(r.totalContas)}</small>
      </div>
    </div>

    <div class="linha" style="margin-top:20px;margin-bottom:8px">
      <h2 style="margin:0;font-size:0.85rem;font-weight:600;letter-spacing:0.04em">Entradas (Salário & Extras)</h2>
      <button class="btn mini" id="novaEntrada">+ Entrada</button>
    </div>
    <div class="card">
      ${entradasMes.length ? entradasMes.map(e => `
        <div class="item">
          <div>
            <div>${esc(e.descricao)}</div>
            <div class="sub">Recebido no mês</div>
          </div>
          <div class="acoes">
            <span class="valor" style="color:var(--ok)">+${formatarCentavos(e.valor)}</span>
            <button class="icone" data-editentrada="${e.id}" aria-label="Editar">✏️</button>
            <button class="icone" data-delentrada="${e.id}" aria-label="Excluir">🗑️</button>
          </div>
        </div>
      `).join("") : `<div class="vazio">Nenhum salário ou renda lançado neste mês.</div>`}
    </div>

    <div class="linha" style="margin-top:20px;margin-bottom:8px">
      <h2 style="margin:0;font-size:0.85rem;font-weight:600;letter-spacing:0.04em">Minhas Contas</h2>
      <button class="btn mini" id="novaConta">+ Conta</button>
    </div>
    <div class="card" style="padding:4px 16px">
      ${r.itens.length ? r.itens.map(item => {
        const c = item.conta;
        const tag = c.tipo === "parcelada" ? `<span class="tag">Parcela ${item.parcela.numero}/${item.parcela.total}</span>`
          : (c.tipo === "fixa" ? `<span class="tag">Fixa</span>` : `<span class="tag">Variável</span>`);
        return `
          <div class="item">
            <div class="esq">
              <button class="icone" data-togglepago="${c.id}" title="${item.pago ? "Paga (clique para reabrir)" : "Pendente (clique para marcar como paga)"}" style="font-size:1.4rem;padding:0;color:${item.pago ? 'var(--ok)' : 'var(--borda)'}">
                ${item.pago ? "✅" : "⭕"}
              </button>
              <button class="icone-cat" data-mudarcat="${c.id}" data-atual="${c.categoriaId || 'outros'}" style="background:none;border:none;padding:0;cursor:pointer">
                ${bolhaCategoria(cat(c.categoriaId))}
              </button>
              <div>
                <div style="${item.pago ? "text-decoration:line-through;opacity:0.65" : ""}">${esc(c.nome)}</div>
                <div class="sub">${tag}</div>
              </div>
            </div>
            <div class="acoes">
              ${c.tipo === "variavel" ? (
                !item.definido ? `
                  <button class="btn mini sec" data-lancarvar="${c.id}">Lançar valor</button>
                ` : `
                  <button data-lancarvar="${c.id}" title="Alterar valor de ${nomeMes(estado.mes)}" style="background:none;border:none;padding:0;cursor:pointer;color:inherit">
                    <span class="valor" style="${item.pago ? "opacity:0.65" : ""}">${formatarCentavos(item.valor)}</span>
                  </button>
                `
              ) : `
                <span class="valor" style="${item.pago ? "opacity:0.65" : ""}">${formatarCentavos(item.valor)}</span>
              `}
              <button class="icone" data-editconta="${c.id}" aria-label="Editar">✏️</button>
              <button class="icone" data-delconta="${c.id}" aria-label="Excluir">🗑️</button>
            </div>
          </div>
        `;
      }).join("") : `<div class="vazio">Nenhuma conta pessoal para este mês.</div>`}
    </div>
  `;

  ligarSeletorMes();

  document.getElementById("novaEntrada").onclick = () => formEntrada();
  $app.querySelectorAll("[data-editentrada]").forEach(b => (b.onclick = () => formEntrada(estado.entradas.find(e => e.id === b.dataset.editentrada))));
  $app.querySelectorAll("[data-delentrada]").forEach(b => (b.onclick = () => excluirEntrada(b.dataset.delentrada)));

  document.getElementById("novaConta").onclick = () => formConta();
  $app.querySelectorAll("[data-editconta]").forEach(b => (b.onclick = () => formConta(estado.contas.find(c => c.id === b.dataset.editconta))));
  $app.querySelectorAll("[data-delconta]").forEach(b => (b.onclick = () => excluirConta(b.dataset.delconta)));

  $app.querySelectorAll("[data-togglepago]").forEach(b => (b.onclick = () => alternarPagamentoConta(b.dataset.togglepago)));
  $app.querySelectorAll("[data-lancarvar]").forEach(b => (b.onclick = () => formValorVariavel(b.dataset.lancarvar)));
  $app.querySelectorAll("[data-mudarcat]").forEach(b => (b.onclick = async () => {
    const novoId = await escolherCategoria(b.dataset.atual);
    if (novoId) {
      await updateDoc(doc(db, "usuarios", estado.user.uid, "contas", b.dataset.mudarcat), { categoriaId: novoId });
    }
  }));
}

function formEntrada(entrada = null) {
  abrirModal(`<h1>${entrada ? "Editar Entrada" : "Nova Entrada"}</h1>
    <label>Descrição</label><input id="descEntrada" value="${esc(entrada?.descricao || "")}" placeholder="Ex: Salário, Freelance, Bônus">
    <div class="dois">
      <div><label>Valor (R$)</label><input id="valorEntrada" type="number" inputmode="decimal" step="0.01" min="0" value="${entrada ? (entrada.valor / 100).toFixed(2) : ""}" placeholder="0,00"></div>
      <div><label>Mês de referência</label><input id="mesEntrada" type="month" value="${entrada ? entrada.mesRef : estado.mes}"></div>
    </div>
    <p class="erro" id="erroEntrada"></p>
    <button class="btn" id="salvarEntrada">Salvar</button>
    <button class="btn sec" id="cancelarEntrada" style="margin-top:8px">Cancelar</button>`);

  const $ = (id) => document.getElementById(id);
  $("cancelarEntrada").onclick = fecharModal;
  $("salvarEntrada").onclick = async () => {
    const desc = $("descEntrada").value.trim();
    const valor = paraCentavos($("valorEntrada").value);
    const mesRef = $("mesEntrada").value;
    if (!desc) return ($("erroEntrada").textContent = "Informe a descrição.");
    if (!(valor > 0)) return ($("erroEntrada").textContent = "Informe um valor maior que zero.");
    try {
      if (entrada) {
        await updateDoc(doc(db, "usuarios", estado.user.uid, "entradas", entrada.id), {
          descricao: desc, valor, mesRef, atualizadoEm: new Date().toISOString()
        });
        fecharModal(); toast("Entrada atualizada!");
      } else {
        await addDoc(collection(db, "usuarios", estado.user.uid, "entradas"), {
          descricao: desc, valor, mesRef, criadoEm: new Date().toISOString()
        });
        fecharModal(); toast("Entrada adicionada!");
      }
    } catch (e) { $("erroEntrada").textContent = erroAmigavel(e); }
  };
}

async function excluirEntrada(id) {
  if (!confirm("Excluir esta entrada?")) return;
  try {
    await deleteDoc(doc(db, "usuarios", estado.user.uid, "entradas", id));
    toast("Entrada excluída");
  } catch (e) { toast(erroAmigavel(e)); }
}

function formConta(conta = null) {
  const isEdit = !!conta;
  const tipoInicial = conta?.tipo || "fixa";
  const valorInicial = conta && conta.tipo !== "variavel" ? (conta.valor / 100).toFixed(2) : "";
  const parcelasInicial = conta?.parcelasTotal || 10;
  const mesInicioInicial = conta?.mesInicio || estado.mes;
  const catInicial = conta?.categoriaId || "moradia";

  let valorVarAtual = "";
  if (isEdit && conta.tipo === "variavel") {
    const pg = estado.pagamentos.find(p => p.id === `${conta.id}_${estado.mes}`);
    if (pg && pg.valorReal != null) valorVarAtual = (pg.valorReal / 100).toFixed(2);
  }

  abrirModal(`<h1>${isEdit ? "Editar Conta" : "Nova Conta Pessoal"}</h1>
    <label>Nome da conta</label><input id="nomeConta" value="${esc(conta?.nome || "")}" placeholder="Ex: Aluguel, Luz, Notebook parcelado">
    ${htmlCampoCat(catInicial)}
    <label>Tipo da conta</label>
    <select id="tipoConta">
      <option value="fixa" ${tipoInicial === "fixa" ? "selected" : ""}>Fixa (mesmo valor todo mês)</option>
      <option value="variavel" ${tipoInicial === "variavel" ? "selected" : ""}>Variável (valor muda todo mês, ex: luz/água)</option>
      <option value="parcelada" ${tipoInicial === "parcelada" ? "selected" : ""}>Parcelada (compra dividida em X vezes)</option>
    </select>
    <div id="campoValor" ${tipoInicial === "variavel" ? "hidden" : ""}>
      <label id="rotuloValorConta">${tipoInicial === "parcelada" ? "Valor de cada parcela (R$)" : "Valor mensal (R$)"}</label>
      <input id="valorConta" type="number" inputmode="decimal" step="0.01" min="0" value="${valorInicial}" placeholder="0,00">
    </div>
    <div id="campoValorVar" ${tipoInicial !== "variavel" ? "hidden" : ""}>
      <label>Valor deste mês (${nomeMes(estado.mes)}) (R$)</label>
      <input id="valorContaVar" type="number" inputmode="decimal" step="0.01" min="0" value="${valorVarAtual}" placeholder="0,00 (opcional)">
      <p class="sub" style="margin:4px 0 0;font-size:0.8rem">Você também pode definir ou alterar o valor a qualquer momento tocando na lista.</p>
    </div>
    <div id="camposParcela" class="dois" ${tipoInicial !== "parcelada" ? "hidden" : ""}>
      <div><label>Nº de parcelas</label><input id="parcelasConta" type="number" min="1" max="120" value="${parcelasInicial}"></div>
      <div><label>Mês da 1ª parcela</label><input id="mesInicioParcela" type="month" value="${mesInicioInicial}"></div>
    </div>
    <div id="campoInicioFixa" ${tipoInicial === "parcelada" ? "hidden" : ""}>
      <label>Mês de início</label><input id="mesInicioConta" type="month" value="${mesInicioInicial}">
    </div>
    <p class="erro" id="erroConta"></p>
    <button class="btn" id="salvarConta">Salvar</button>
    <button class="btn sec" id="cancelarConta" style="margin-top:8px">Cancelar</button>`);

  const $ = (id) => document.getElementById(id);
  $("cancelarConta").onclick = fecharModal;
  ligarCampoCat();

  $("tipoConta").onchange = () => {
    const t = $("tipoConta").value;
    if (t === "parcelada") {
      $("campoValor").hidden = false;
      $("campoValorVar").hidden = true;
      $("rotuloValorConta").textContent = "Valor de cada parcela (R$)";
      $("camposParcela").hidden = false;
      $("campoInicioFixa").hidden = true;
    } else if (t === "variavel") {
      $("campoValor").hidden = true;
      $("campoValorVar").hidden = false;
      $("camposParcela").hidden = true;
      $("campoInicioFixa").hidden = false;
    } else {
      $("campoValor").hidden = false;
      $("campoValorVar").hidden = true;
      $("rotuloValorConta").textContent = "Valor mensal (R$)";
      $("camposParcela").hidden = true;
      $("campoInicioFixa").hidden = false;
    }
  };

  $("salvarConta").onclick = async () => {
    const nome = $("nomeConta").value.trim();
    const tipo = $("tipoConta").value;
    if (!nome) return ($("erroConta").textContent = "Informe o nome da conta.");

    let valor = 0;
    let parcelasTotal = 1;
    let mesInicio = $("mesInicioConta").value;

    if (tipo === "parcelada") {
      valor = paraCentavos($("valorConta").value);
      parcelasTotal = Math.max(1, Math.floor(Number($("parcelasConta").value) || 1));
      mesInicio = $("mesInicioParcela").value;
      if (!(valor > 0)) return ($("erroConta").textContent = "Informe o valor da parcela.");
    } else if (tipo === "fixa") {
      valor = paraCentavos($("valorConta").value);
      if (!(valor > 0)) return ($("erroConta").textContent = "Informe o valor mensal.");
    }

    if (!mesInicio) return ($("erroConta").textContent = "Informe o mês de início.");

    try {
      const dados = {
        nome, tipo, valor, parcelasTotal, mesInicio,
        categoriaId: valorCampoCat(),
        ativa: true,
        atualizadoEm: new Date().toISOString()
      };

      let contaId = conta?.id;
      if (isEdit) {
        await updateDoc(doc(db, "usuarios", estado.user.uid, "contas", contaId), dados);
      } else {
        dados.criadoEm = new Date().toISOString();
        const ref = await addDoc(collection(db, "usuarios", estado.user.uid, "contas"), dados);
        contaId = ref.id;
      }

      if (tipo === "variavel" && $("valorContaVar") && $("valorContaVar").value !== "") {
        const vVar = paraCentavos($("valorContaVar").value);
        await setDoc(doc(db, "usuarios", estado.user.uid, "pagamentos", `${contaId}_${estado.mes}`), {
          contaId, mesRef: estado.mes, valorReal: vVar
        }, { merge: true });
      }

      fecharModal();
      toast(isEdit ? "Conta atualizada!" : "Conta cadastrada!");
    } catch (e) { $("erroConta").textContent = erroAmigavel(e); }
  };
}

async function excluirConta(id) {
  if (!confirm("Excluir esta conta? Ela será removida de todos os meses.")) return;
  try {
    await deleteDoc(doc(db, "usuarios", estado.user.uid, "contas", id));
    toast("Conta excluída");
  } catch (e) { toast(erroAmigavel(e)); }
}

async function alternarPagamentoConta(contaId) {
  const pgId = `${contaId}_${estado.mes}`;
  const pgAtual = estado.pagamentos.find(p => p.id === pgId);
  const novoPago = !(pgAtual && pgAtual.pago);
  try {
    await setDoc(doc(db, "usuarios", estado.user.uid, "pagamentos", pgId), {
      contaId, mesRef: estado.mes, pago: novoPago
    }, { merge: true });
    toast(novoPago ? "Conta marcada como paga ✓" : "Conta reaberta");
  } catch (e) { toast(erroAmigavel(e)); }
}

function formValorVariavel(contaId) {
  const conta = estado.contas.find(c => c.id === contaId);
  const pgId = `${contaId}_${estado.mes}`;
  const pgAtual = estado.pagamentos.find(p => p.id === pgId);
  const valorAtual = pgAtual && pgAtual.valorReal != null ? (pgAtual.valorReal / 100).toFixed(2) : "";

  abrirModal(`<h1>Lançar valor: ${esc(conta?.nome || "Conta")}</h1>
    <p class="sub">Valor específico para ${nomeMes(estado.mes)}</p>
    <label>Valor real deste mês (R$)</label>
    <input id="valorVar" type="number" inputmode="decimal" step="0.01" min="0" value="${valorAtual}" placeholder="0,00">
    <p class="erro" id="erroVar"></p>
    <button class="btn" id="salvarVar">Salvar</button>
    <button class="btn sec" id="cancelarVar" style="margin-top:8px">Cancelar</button>`);

  const $ = (id) => document.getElementById(id);
  $("cancelarVar").onclick = fecharModal;
  $("salvarVar").onclick = async () => {
    const valorReal = paraCentavos($("valorVar").value);
    if (!(valorReal >= 0)) return ($("erroVar").textContent = "Informe um valor válido.");
    try {
      await setDoc(doc(db, "usuarios", estado.user.uid, "pagamentos", pgId), {
        contaId, mesRef: estado.mes, valorReal
      }, { merge: true });
      fecharModal(); toast("Valor lançado!");
    } catch (e) { $("erroVar").textContent = erroAmigavel(e); }
  };
}

/* ---------------- Configurações ---------------- */
function telaConfig() {
  const nomes = estado.casal.nomes || {};
  const membros = estado.casal.membros || [];
  const meuNomeAtual = nomes[estado.user.uid] || estado.user.displayName || "";

  $app.innerHTML = `<h1>Configurações</h1>
    <h2>Meu Perfil</h2>
    <div class="card">
      <label>Seu nome exibido no app</label>
      <div class="dois" style="grid-template-columns:1fr auto;margin-top:6px">
        <input id="meuNome" value="${esc(meuNomeAtual)}" placeholder="Seu nome">
        <button class="btn mini" id="salvarNome">Salvar</button>
      </div>
    </div>

    <h2>Cartão de crédito</h2>
    <div class="card">
      <label>Quem é o titular do cartão?</label>
      <p class="sub" style="margin:4px 0 10px;font-size:0.82rem">De quem é o cartão usado nas compras compartilhadas? O app usará isso para saber quem transfere a metade para quem.</p>
      <select id="titular"><option value="">Selecione quem paga o cartão</option>
        ${membros.map(u => `<option value="${u}" ${estado.casal.titularCartao === u ? "selected" : ""}>${esc(nomes[u] || "Membro")}${u === estado.user.uid ? " (você)" : ""}</option>`).join("")}
      </select>
    </div>

    <h2>Estabelecimentos</h2>
    <div class="card">
      ${estado.estabelecimentos.map(e => `<div class="item"><span>${esc(e.nome)}</span>
        <button class="icone" data-delest="${e.id}" aria-label="Excluir">🗑️</button></div>`).join("") || `<div class="vazio">Nenhum cadastrado.</div>`}
      <label>Novo estabelecimento</label>
      <div class="dois" style="grid-template-columns:1fr auto"><input id="novoEst" placeholder="Ex.: Mercado Zaffari">
      <button class="btn mini" id="addEst">Adicionar</button></div>
    </div>

    <h2>Aplicativo</h2>
    <div class="card">
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:16px;padding-bottom:16px;border-bottom:1px solid var(--borda)">
        <div>
          <b style="font-size:0.95rem">Versão do App</b>
          <p class="sub" style="margin:2px 0 0">Animações, Transições e Design Fluido</p>
        </div>
        <span style="font-weight:700;color:var(--cor);background:rgba(45,212,160,0.1);padding:4px 12px;border-radius:12px;font-size:0.9rem">1.6.1</span>
      </div>
      <div style="display:flex;align-items:center;justify-content:space-between;gap:12px">
        <div>
          <b style="font-size:0.95rem">Instalar no celular</b>
          <p class="sub" style="margin:2px 0 0">Abrir em tela cheia como aplicativo separado</p>
        </div>
        <button class="btn mini" id="btnInstalar">Instalar</button>
      </div>
    </div>

    <h2>Casal</h2>
    <div class="card">
      ${membros.length < 2 ? `<p>Código de convite para seu parceiro(a):</p><div class="grande" style="font-size:1.8rem;font-weight:700;letter-spacing:.2em">${esc(estado.casal.codigoConvite)}</div>` : `<p>Casal vinculado ✓ (${membros.map(u => esc(nomes[u] || "Membro")).join(" e ")})</p>`}
      <button class="btn perigo" id="desvincular" style="margin-top:12px">Desvincular do casal</button>
      <p class="sub" style="margin-top:16px">Logado como ${esc(estado.user.email)}</p>
      <button class="btn sec" id="sair">Sair da conta</button>
    </div>`;

  document.getElementById("sair").onclick = () => { pararEscutas(); signOut(auth); };

  const btnInstalar = document.getElementById("btnInstalar");
  if (btnInstalar) {
    btnInstalar.onclick = async () => {
      if (promptInstalacao) {
        promptInstalacao.prompt();
        const { outcome } = await promptInstalacao.userChoice;
        if (outcome === "accepted") {
          toast("Instalando aplicativo...");
          promptInstalacao = null;
          btnInstalar.textContent = "Instalado ✓";
          btnInstalar.disabled = true;
        }
      } else {
        toast("No Android: toque nos 3 pontinhos do Chrome e escolha 'Instalar aplicativo'. No iPhone: toque em Compartilhar e 'Adicionar à Tela de Início'.");
      }
    };
  }

  document.getElementById("salvarNome").onclick = async () => {
    const novoNome = document.getElementById("meuNome").value.trim();
    if (!novoNome) return toast("Informe seu nome.");
    try {
      await updateDoc(doc(db, "casais", estado.casalId), { [`nomes.${estado.user.uid}`]: novoNome });
      await setDoc(doc(db, "usuarios", estado.user.uid), { nome: novoNome }, { merge: true });
      await updateProfile(estado.user, { displayName: novoNome }).catch(() => {});
      toast("Nome salvo!");
    } catch (e) { toast(erroAmigavel(e)); }
  };

  document.getElementById("addEst").onclick = async () => {
    const nome = document.getElementById("novoEst").value.trim(); if (!nome) return;
    try { await addDoc(collection(db, "casais", estado.casalId, "estabelecimentos"), { nome }); toast("Adicionado"); }
    catch (e) { toast(erroAmigavel(e)); }
  };

  $app.querySelectorAll("[data-delest]").forEach(b => (b.onclick = async () => {
    if (!confirm("Excluir este estabelecimento? Os gastos já lançados continuam com o nome dele.")) return;
    try { await deleteDoc(doc(db, "casais", estado.casalId, "estabelecimentos", b.dataset.delest)); }
    catch (e) { toast(erroAmigavel(e)); }
  }));

  document.getElementById("titular").onchange = async (e) => {
    try { await updateDoc(doc(db, "casais", estado.casalId), { titularCartao: e.target.value || null }); toast("Titular atualizado"); }
    catch (err) { toast(erroAmigavel(err)); }
  };

  document.getElementById("desvincular").onclick = async () => {
    if (!confirm("Tem certeza que deseja desvincular do casal atual? Você sairá deste grupo e poderá criar um novo casal ou entrar com outro código.")) return;
    try {
      const uid = estado.user.uid;
      const casalId = estado.casalId;
      const casalAtual = estado.casal || {};
      const novosMembros = (casalAtual.membros || []).filter(m => m !== uid);
      pararEscutas();
      if (novosMembros.length === 0) {
        if (casalAtual.codigoConvite) {
          const convRef = doc(db, "convites", casalAtual.codigoConvite);
          const convSnap = await getDoc(convRef).catch(() => null);
          if (convSnap && convSnap.exists() && convSnap.data().criadoPor === uid) {
            await deleteDoc(convRef).catch(() => {});
          }
        }
        await deleteDoc(doc(db, "casais", casalId)).catch(() => {});
      } else {
        const patch = { membros: novosMembros };
        if (casalAtual.titularCartao === uid) patch.titularCartao = null;
        await updateDoc(doc(db, "casais", casalId), patch).catch(() => {});
      }
      await updateDoc(doc(db, "usuarios", uid), { casalId: null });
      location.reload();
    } catch (e) {
      iniciarEscutas();
      toast(erroAmigavel(e));
    }
  };
}
