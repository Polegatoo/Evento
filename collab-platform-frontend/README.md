
# Plataforma de Inovação Colaborativa - Frontend

MVP estático pronto para Netlify. Sem backend. Dados ficam no localStorage.

## Rodar local
1. Abra a pasta no VS Code.
2. Use a extensão Live Server ou rode um servidor simples:
   - Python: `python -m http.server 5500`
   - Node: `npx serve`
3. Acesse http://localhost:5500 ou a porta indicada.

## Deploy na Netlify
1. Crie um novo site a partir de **Import an existing project**.
2. Suba esta pasta. A Netlify detecta site estático. Campo **Publish directory** deve ser `.`.
3. O arquivo `_redirects` e `netlify.toml` já garantem SPA funcionando.

## Onde plugar IA depois
- `app.js` nas funções `enrichSkillsFromBio`, `matchForProject`, `feedbackForProposal`.
- Troque pela sua chamada de API favorita e mantenha o mesmo contrato de retorno.
