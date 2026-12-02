
# Fitinity Community API

API REST de uma comunidade fitness: cadastro e login com JWT, avatar, publicações, curtidas e comentários.

## Autores

- **Nome:** Daniel Gomes de Almeida
- **RA do aluno:** 1430482321008
- **Curso:** Análise e Desenvolvimento de Sistemas, FATEC
- **Disciplina / Professor:** Samuel Luis dos Santos

## Tecnologias

Node.js, Express 5, MySQL 8, Sequelize, JWT (jsonwebtoken), bcryptjs, multer, helmet, cors, express-rate-limit, Swagger UI. Testes com `node:test` e supertest.

## Pré-requisitos

- Node.js 20 ou superior
- MySQL 8 em execução

## Como rodar

```bash
git clone https://github.com/Danielxz22/fitinity-api.git
cd fitinity-api
npm install
cp .env.example .env     # no Windows: copy .env.example .env
```

Edite o `.env` com os dados do seu MySQL e defina um `JWT_SECRET` longo e aleatório:

```env
PORT=3000
DB_HOST=localhost
DB_PORT=3306
DB_NAME=fitinity
DB_USER=root
DB_PASSWORD=sua_senha
JWT_SECRET=uma-frase-longa-e-aleatoria
JWT_EXPIRES_IN=1d
CORS_ORIGIN=
```

Inicie:

```bash
npm run dev      # desenvolvimento (reinicia ao salvar)
npm start        # produção
```

Ao iniciar, a API cria o banco e as tabelas automaticamente. Ela fica em `http://localhost:3000/api`.

## Documentação interativa (Swagger)

Com a API rodando, abra **http://localhost:3000/api/docs**. Para testar as rotas protegidas, faça login em `POST /auth/login`, copie o `token`, clique em **Authorize** e cole.

## Endpoints

| Método | Rota | Descrição | Acesso |
|---|---|---|---|
| POST | `/api/auth/register` | Cadastrar usuário | público |
| POST | `/api/auth/login` | Login, retorna o token JWT | público |
| GET | `/api/users/me` | Dados do usuário logado | logado |
| PUT | `/api/users/me/avatar` | Enviar avatar (multipart, campo `avatar`) | logado |
| POST | `/api/posts` | Criar publicação | logado |
| GET | `/api/posts?page=&limit=` | Listar publicações | logado |
| GET | `/api/posts/:id` | Ver uma publicação | logado |
| PUT | `/api/posts/:id` | Editar publicação | só o dono |
| DELETE | `/api/posts/:id` | Apagar publicação | só o dono |
| POST | `/api/posts/:id/like` | Curtir | logado |
| DELETE | `/api/posts/:id/like` | Remover a própria curtida | logado |
| POST | `/api/posts/:id/comments` | Comentar | logado |
| GET | `/api/posts/:id/comments` | Listar comentários | logado |
| DELETE | `/api/comments/:id` | Apagar comentário | só o dono |

Rotas protegidas exigem o header `Authorization: Bearer <token>`.

## Formato das respostas

Sucesso:

```json
{ "success": true, "message": "...", "data": { } }
```

Erro:

```json
{ "success": false, "error": { "message": "Dados inválidos.", "details": [{ "field": "email", "message": "..." }] } }
```

| Código | Quando |
|---|---|
| 400 | Dados inválidos, JSON malformado, arquivo inválido |
| 401 | Token ausente, inválido ou expirado; login incorreto |
| 403 | Usuário logado tentando alterar recurso de outro |
| 404 | Recurso ou rota inexistente |
| 409 | E-mail já cadastrado; publicação já curtida |
| 413 | Corpo da requisição acima de 10 KB |
| 429 | Limite de requisições excedido |
| 500 | Erro interno (detalhes só no log do servidor) |

## Segurança

- Senhas com hash **bcrypt** (custo 10); o hash nunca é retornado.
- **JWT** com algoritmo fixo (HS256) e expiração configurável; o middleware confere se o usuário ainda existe.
- Login com mensagem genérica e tempo de resposta igualado, para não revelar quais e-mails existem.
- **Rate limit** geral (300 req/15 min) e rígido em login/cadastro (20 req/15 min).
- **helmet** (cabeçalhos de segurança), **CORS** configurável e limite de 10 KB no JSON.
- Upload: apenas JPG/PNG/WEBP, até 2 MB, com nome aleatório gerado pelo servidor.
- Autorização por dono: `user_id` sempre vem do token, nunca do corpo da requisição.
- Curtida única por usuário garantida por índice único no banco.

## Testes

Usam um banco separado (`fitinity_test`, criado automaticamente), sem tocar nos dados reais.

As evidências dos testes (prints e resultados) estão em [docs/EVIDENCIAS.md](docs/EVIDENCIAS.md).

```bash
npm test
```

## Estrutura

```
src/
  app.js              configuração do Express
  server.js           inicialização (banco + servidor)
  config/database.js  conexão Sequelize
  models/             User, Post, Like, Comment e relacionamentos
  controllers/        regras de cada funcionalidade
  routes/             rotas
  middlewares/        auth, upload, rate limit, erros
  docs/openapi.js     documentação Swagger
tests/api.test.js     testes automatizados
uploads/              imagens enviadas (não versionadas)
```

## Limitações conhecidas

- O tipo do arquivo enviado é validado pelo `Content-Type` informado pelo cliente; uma melhoria seria checar os bytes iniciais do arquivo.
- O banco é criado com `sequelize.sync()`; em produção o ideal seria usar migrations.
- O campo `image_url` dos posts é apenas um texto; o upload de imagem nos posts não foi implementado.