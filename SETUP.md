# Configuração (uma vez só)

## 1. Criar o projeto Firebase (novo, separado da barbearia)
1. Acesse https://console.firebase.google.com e clique em **Adicionar projeto** (nome sugerido: `contas-casal`).
2. **Build > Authentication > Começar > E-mail/senha > Ativar.**
3. **Build > Firestore Database > Criar banco de dados** (modo produção, região `southamerica-east1`).
4. Na aba **Regras** do Firestore, cole todo o conteúdo de `firestore.rules` e clique em **Publicar**.
5. **Configurações do projeto (engrenagem) > Seus apps > Web (`</>`)**, registre o app e copie o `firebaseConfig`.
6. Cole esses valores em `js/firebase-config.js`.

## 2. Testar no computador
```
cd PROJETO CONTAS
npx serve .
```
Abra o endereço mostrado. Para o login funcionar, o domínio precisa estar em **Authentication > Configurações > Domínios autorizados** (`localhost` já vem incluído).

## 3. Publicar na Vercel
Arraste a pasta `PROJETO CONTAS` na Vercel, como na barbearia. Depois adicione o domínio gerado em **Domínios autorizados** do Firebase.

## 4. Instalar nos celulares
- **iPhone (Safari):** Compartilhar > Adicionar à Tela de Início.
- **Android (Chrome):** menu ⋮ > Instalar app / Adicionar à tela inicial.

## 5. Primeiro uso do casal
1. Você cria a conta e toca em **Criar casal**. O app mostra um código de 6 letras em **Config.**
2. Ela cria a conta dela e usa **Entrar no casal** com esse código.
3. Em **Config.**, cadastre os estabelecimentos e escolha quem é o titular do cartão.

## Testes das regras de cálculo
```
node tests/calc.test.mjs
```
