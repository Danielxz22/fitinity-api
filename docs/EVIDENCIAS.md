
# Evidências dos testes

Este documento reúne as evidências de que a API foi testada, de forma automatizada e manual.

- **Ambiente:** Node.js v26.13.1, MySQL 8, Windows
- **Data dos testes:** 02/12/2026

## 1. Testes automatizados

Executados com `npm test` (node:test + supertest), em um banco separado (`fitinity_test`) para não afetar os dados reais. Cobrem cadastro, login, autenticação, upload de avatar, CRUD de posts, autorização por dono (403), curtidas, comentários e erros gerais.

![Resultado do npm test](evidencias/01-npm-test.png)

## 2. Testes manuais (Swagger / Thunder Client)

| # | Cenário | Resultado esperado | Evidência |
|---|---|---|---|
| 1 | Cadastro com dados válidos | 201 | ![](evidencias/02-cadastro-201.png) |
| 2 | Cadastro com e-mail já existente | 409 | ![](evidencias/03-cadastro-409.png) |
| 3 | Login com credenciais corretas | 200 + token JWT | ![](evidencias/04-login-200.png) |
| 4 | Login com senha errada | 401 | ![](evidencias/05-login-401.png) |
| 5 | `GET /users/me` sem token | 401 | ![](evidencias/06-me-sem-token-401.png) |
| 6 | Upload de avatar (PNG) | 200 + `avatar_url` | ![](evidencias/07-avatar-200.png) |
| 7 | Upload de arquivo que não é imagem | 400 | ![](evidencias/08-avatar-invalido-400.png) |
| 8 | Criar post autenticado | 201 | ![](evidencias/09-post-201.png) |
| 9 | Editar post de outro usuário | 403 | ![](evidencias/10-post-403.png) |
| 10 | Curtir o mesmo post duas vezes | 409 | ![](evidencias/11-like-409.png) |
| 11 | Comentar e listar comentários | 201 / 200 | ![](evidencias/12-comentarios.png) |
| 12 | Rota inexistente | 404 em JSON | ![](evidencias/13-rota-404.png) |
| 13 | JSON malformado | 400 em JSON | ![](evidencias/14-json-400.png) |
| 14 | Excesso de tentativas de login | 429 | ![](evidencias/15-rate-limit-429.png) |

## 3. Verificações no banco de dados

- Senhas armazenadas como hash bcrypt (nunca em texto puro):
![](evidencias/16-hash-no-banco.png)
- Exclusão em cascata: ao apagar um post, suas curtidas e comentários são removidos:
![](evidencias/17-cascade.png)
