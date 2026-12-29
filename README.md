# Contas — Finanças a Dois

Aplicativo web progressivo (**PWA**) para controle financeiro de casais, separando **contas divididas (50/50)** de **finanças pessoais privadas** — tudo sincronizado em tempo real com Firebase.

> **Versão atual:** `1.6.1` · **Acesse o app:** https://projeto-contas-ebon.vercel.app

---

## Como Acessar e Instalar no Celular (Passo a Passo)

Qualquer pessoa pode começar a usar o app em menos de 1 minuto seguindo estes passos:

1. **Abra o link pelo navegador do celular:**
   - Acesse **https://projeto-contas-ebon.vercel.app** (no **Chrome** se estiver no Android, ou no **Safari** se estiver no iPhone).
2. **Faça login com sua conta Google:**
   - Toque em **"Entrar com o Google"** e escolha sua conta (também é possível criar conta com e-mail e senha).
3. **Crie ou entre em um casal:**
   - **Primeira pessoa:** confira seu nome e toque em **"Criar casal"**. O app gera um **código de convite de 6 caracteres** (que fica sempre visível na engrenagem de Configurações ⚙️).
   - **Segunda pessoa:** após logar com a própria conta Google, vá na seção **"Segunda pessoa"**, digite o código recebido e toque em **"Entrar no casal"**.
   - *(Dica: quem quiser usar apenas o controle individual também pode clicar em **"Criar casal"** normalmente.)*
4. **Instale o aplicativo na tela inicial (modo app):**
   - Na tela inicial (**Início**), toque no ícone da **engrenagem ⚙️** no canto superior direito para abrir as **Configurações**.
   - Role até a seção **Aplicativo → Instalar no celular** e toque no botão **"Instalar"**.
   - O app será instalado na tela inicial do celular para abrir em tela cheia, como um aplicativo normal.
   - *(No **iPhone/Safari**, caso o botão mostre as instruções em vez do pop-up automático, toque no ícone de **Compartilhar** na barra inferior do Safari e escolha **"Adicionar à Tela de Início"**; no **Android/Chrome**, também é possível instalar pelo menu `⋮` → **"Instalar aplicativo"**.)*
5. **Configure o cartão e estabelecimentos (para contas divididas):**
   - Ainda em **Configurações ⚙️**, selecione **Quem é o titular do cartão?** (para o app calcular automaticamente quem deve transferir a metade para quem) e cadastre os estabelecimentos onde vocês costumam comprar.

---

## Funcionalidades

### Contas Divididas (Casal)
- Vínculo do casal por **código de convite de 6 caracteres**.
- Lançamento de gastos à vista ou **parcelados** (com projeção automática de cada parcela nos meses seguintes).
- Cálculo automático da **metade devida (50/50)** em centavos (sem erros de arredondamento) e controle de **acerto mensal** com indicação de quem transfere para quem conforme o titular do cartão.
- Cadastro de **estabelecimentos** com sugestão automática da última categoria usada.

### Minhas Contas (Privado)
- Área 100% privada por usuário (isolada no servidor via regras do Firestore).
- Controle de **Entradas** (salário e rendas extras) com criação, edição e exclusão.
- Controle de **Contas Pessoais** nos formatos **Fixa**, **Variável** (valor mensal editável) e **Parcelada**, com marcação de paga/pendente e edição completa.

### Categorias e Relatórios
- **9 categorias padrão** (Moradia, Alimentação, Transporte, Lazer, Saúde, Educação, Vestuário, Beleza e Outros) + criação e exclusão de **categorias personalizadas** com 20 ícones e 12 cores.
- Alteração rápida de categoria tocando diretamente no ícone de qualquer conta ou gasto.
- Aba de **Relatórios** com evolução dos últimos 6 meses, proporção entre contas particulares vs. divididas e distribuição percentual por categoria.

### Experiência Mobile (PWA)
- Tema escuro moderno, tela de abertura (splash screen), transições suaves entre abas e menu inferior com efeito glassmorphism.
- Instalável na tela inicial do **Android** e **iPhone** como aplicativo separado, com suporte a Service Worker.
- Autenticação com **Google** ou **E-mail e senha**.

---

## Tecnologias

- **Front-end:** HTML5, CSS3 e JavaScript ES Modules (sem frameworks ou build step)
- **Back-end / Banco em tempo real:** Firebase Authentication + Cloud Firestore
- **PWA:** Web App Manifest (`manifest.json` / `manifest.webmanifest`) + Service Worker (`sw.js`)
- **Hospedagem:** Vercel

---

## Estrutura do Projeto

```text
PROJETO CONTAS/
├── index.html             # Estrutura principal, splash screen e menu inferior
├── manifest.json          # Manifesto PWA
├── manifest.webmanifest   # Manifesto PWA (compatibilidade)
├── sw.js                  # Service Worker (network-first com fallback em cache)
├── firestore.rules        # Regras de segurança e privacidade do Cloud Firestore
├── SETUP.md               # Guia rápido de configuração inicial
├── ABRIR_APP.bat          # Atalho para abrir o servidor local no Windows
├── css/
│   └── style.css          # Tema escuro, layout responsivo e animações
├── img/
│   ├── icon-192.png
│   ├── icon-512.png
│   └── apple-touch-icon.png
├── js/
│   ├── app.js             # Interface, autenticação, vínculo do casal e CRUD
│   ├── calc.js            # Cálculos em centavos, parcelas e resumos mensais
│   ├── categorias.js      # Ícones SVG, paleta de cores e categorias padrão
│   ├── firebase.js        # Inicialização do Firebase Auth e Firestore
│   └── firebase-config.js # Credenciais públicas do projeto Web do Firebase
└── tests/
    └── calc.test.mjs      # Testes unitários das regras de cálculo
```

---

## Segurança e Privacidade (Firestore)

As regras em [`firestore.rules`](./firestore.rules) garantem no servidor que:
- `usuarios/{uid}/**` (`entradas`, `contas`, `pagamentos`) só pode ser lido e escrito pelo próprio usuário autenticado.
- `casais/{casalId}/**` (`gastos`, `estabelecimentos`, `categorias`, `acertos`) só pode ser acessado pelos membros vinculados ao casal (limite de 2 pessoas por casal).
- `convites/{codigo}` só permite leitura por usuários autenticados e exclusão pelo criador.

---

## Como Rodar Localmente

### 1. Configurar o Firebase
1. Crie um projeto no [Console do Firebase](https://console.firebase.google.com).
2. Ative **Authentication** com os provedores **Google** e **E-mail/senha**.
3. Crie o banco **Cloud Firestore** em modo produção (região recomendada: `southamerica-east1`).
4. Na aba **Regras** do Firestore, publique o conteúdo de [`firestore.rules`](./firestore.rules).
5. Registre um app Web nas configurações do projeto e preencha [`js/firebase-config.js`](./js/firebase-config.js).

### 2. Iniciar o servidor local
Usando Node.js:
```bash
npx serve .
```
Ou usando Python:
```bash
python -m http.server 3000
```
Depois acesse `http://localhost:3000` no navegador.

### 3. Executar os testes
```bash
node tests/calc.test.mjs
```

---

## Deploy na Vercel

1. Conecte o repositório no [Vercel](https://vercel.com) ou faça deploy via CLI:
   ```bash
   npx vercel --prod
   ```
2. Adicione o domínio gerado pela Vercel em **Firebase Console > Authentication > Configurações > Domínios autorizados** para habilitar o login com Google em produção.
