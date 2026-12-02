
// Variáveis de teste ANTES de carregar o app (o dotenv não sobrescreve o que já existe)
process.env.NODE_ENV = 'test';
process.env.DB_NAME = 'fitinity_test';
process.env.JWT_SECRET = 'segredo-somente-para-testes';
process.env.JWT_EXPIRES_IN = '1h';
require('dotenv').config(); // traz DB_HOST, DB_USER, DB_PASSWORD...

const fs = require('fs/promises');
const path = require('path');
const { describe, it, before, after } = require('node:test');
const assert = require('node:assert/strict');
const request = require('supertest');

const app = require('../src/app');
const { sequelize } = require('../src/models');
const { ensureDatabase } = require('../src/config/database');

// PNG válido de 1x1 pixel, para testar o upload
const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==',
  'base64'
);

const PASSWORD = 'senha12345';
const api = () => request(app);
const bearer = (token) => ({ Authorization: `Bearer ${token}` });

async function signup(name, email) {
  await api().post('/api/auth/register').send({ name, email, password: PASSWORD });
  const res = await api().post('/api/auth/login').send({ email, password: PASSWORD });
  return res.body.data.token;
}

describe('Fitinity API', () => {
  let tokenA;
  let tokenB;
  let postId;
  let commentId;

  before(async () => {
    // Trava de segurança: nunca recriar tabelas fora do banco de teste
    assert.ok(process.env.DB_NAME.endsWith('_test'), 'Testes só podem rodar em um banco *_test');
    await ensureDatabase();
    await sequelize.sync({ force: true }); // recria as tabelas do zero
    tokenA = await signup('Usuario A', 'a@teste.com');
    tokenB = await signup('Usuario B', 'b@teste.com');
  });

  after(async () => {
    await sequelize.close();
  });

  describe('Auth', () => {
    it('cadastra usuário sem expor o hash da senha', async () => {
      const res = await api()
        .post('/api/auth/register')
        .send({ name: 'Carlos', email: 'carlos@teste.com', password: PASSWORD });
      assert.equal(res.status, 201);
      assert.equal(res.body.data.user.email, 'carlos@teste.com');
      assert.equal(res.body.data.user.password_hash, undefined);
    });

    it('rejeita e-mail duplicado com 409', async () => {
      const res = await api()
        .post('/api/auth/register')
        .send({ name: 'Outro', email: 'a@teste.com', password: PASSWORD });
      assert.equal(res.status, 409);
    });

    it('rejeita dados inválidos com 400 e detalhes', async () => {
      const res = await api().post('/api/auth/register').send({ name: 'x', email: 'ruim', password: '123' });
      assert.equal(res.status, 400);
      assert.ok(res.body.error.details.length >= 3);
    });

    it('faz login e devolve um token', async () => {
      const res = await api().post('/api/auth/login').send({ email: 'a@teste.com', password: PASSWORD });
      assert.equal(res.status, 200);
      assert.ok(res.body.data.token);
    });

    it('rejeita senha errada e e-mail inexistente com a mesma resposta 401', async () => {
      const wrong = await api().post('/api/auth/login').send({ email: 'a@teste.com', password: 'errada1234' });
      const missing = await api().post('/api/auth/login').send({ email: 'nao@existe.com', password: 'errada1234' });
      assert.equal(wrong.status, 401);
      assert.equal(missing.status, 401);
      assert.equal(wrong.body.error.message, missing.body.error.message);
    });
  });

  describe('Usuários', () => {
    it('bloqueia /users/me sem token (401)', async () => {
      const res = await api().get('/api/users/me');
      assert.equal(res.status, 401);
    });

    it('bloqueia token inválido (401)', async () => {
      const res = await api().get('/api/users/me').set(bearer('token.falso.aqui'));
      assert.equal(res.status, 401);
    });

    it('retorna o usuário logado', async () => {
      const res = await api().get('/api/users/me').set(bearer(tokenA));
      assert.equal(res.status, 200);
      assert.equal(res.body.data.user.email, 'a@teste.com');
    });

    it('envia avatar e rejeita arquivo que não é imagem', async () => {
      const ok = await api()
        .put('/api/users/me/avatar')
        .set(bearer(tokenA))
        .attach('avatar', PNG, { filename: 'a.png', contentType: 'image/png' });
      assert.equal(ok.status, 200);
      assert.match(ok.body.data.avatar_url, /^\/uploads\/.+\.png$/);

      // limpa o arquivo criado pelo teste
      await fs.unlink(path.join(__dirname, '..', 'uploads', path.basename(ok.body.data.avatar_url)));

      const bad = await api()
        .put('/api/users/me/avatar')
        .set(bearer(tokenA))
        .attach('avatar', Buffer.from('texto'), { filename: 'a.txt', contentType: 'text/plain' });
      assert.equal(bad.status, 400);
    });
  });

  describe('Posts', () => {
    it('exige login para criar (401)', async () => {
      const res = await api().post('/api/posts').send({ content: 'oi' });
      assert.equal(res.status, 401);
    });

    it('rejeita conteúdo vazio (400)', async () => {
      const res = await api().post('/api/posts').set(bearer(tokenA)).send({ content: '   ' });
      assert.equal(res.status, 400);
    });

    it('cria post usando o dono do token, ignorando user_id do body', async () => {
      const res = await api()
        .post('/api/posts')
        .set(bearer(tokenA))
        .send({ content: 'Treino de perna feito!', user_id: 999 });
      assert.equal(res.status, 201);
      assert.equal(res.body.data.post.author.name, 'Usuario A');
      postId = res.body.data.post.id;
    });

    it('lista posts com paginação e contadores', async () => {
      const res = await api().get('/api/posts?limit=5').set(bearer(tokenB));
      assert.equal(res.status, 200);
      assert.equal(res.body.data.pagination.limit, 5);
      assert.equal(res.body.data.posts[0].likes_count, 0);
      assert.equal(res.body.data.posts[0].liked_by_me, false);
    });

    it('retorna 404 para post inexistente ou id inválido', async () => {
      assert.equal((await api().get('/api/posts/9999').set(bearer(tokenA))).status, 404);
      assert.equal((await api().get('/api/posts/abc').set(bearer(tokenA))).status, 404);
    });

    it('impede que outro usuário edite ou apague (403)', async () => {
      const put = await api().put(`/api/posts/${postId}`).set(bearer(tokenB)).send({ content: 'invadido' });
      const del = await api().delete(`/api/posts/${postId}`).set(bearer(tokenB));
      assert.equal(put.status, 403);
      assert.equal(del.status, 403);
    });

    it('permite o dono editar', async () => {
      const res = await api().put(`/api/posts/${postId}`).set(bearer(tokenA)).send({ content: 'Editado' });
      assert.equal(res.status, 200);
      assert.equal(res.body.data.post.content, 'Editado');
    });
  });

  describe('Curtidas e comentários', () => {
    it('curte uma vez e rejeita a segunda (409)', async () => {
      const first = await api().post(`/api/posts/${postId}/like`).set(bearer(tokenB));
      const second = await api().post(`/api/posts/${postId}/like`).set(bearer(tokenB));
      assert.equal(first.status, 201);
      assert.equal(first.body.data.likes_count, 1);
      assert.equal(second.status, 409);
    });

    it('mostra liked_by_me conforme quem pergunta', async () => {
      const asB = await api().get(`/api/posts/${postId}`).set(bearer(tokenB));
      const asA = await api().get(`/api/posts/${postId}`).set(bearer(tokenA));
      assert.equal(asB.body.data.post.liked_by_me, true);
      assert.equal(asA.body.data.post.liked_by_me, false);
    });

    it('descurte e depois recebe 404 se repetir', async () => {
      const first = await api().delete(`/api/posts/${postId}/like`).set(bearer(tokenB));
      const second = await api().delete(`/api/posts/${postId}/like`).set(bearer(tokenB));
      assert.equal(first.status, 200);
      assert.equal(second.status, 404);
    });

    it('cria comentário e valida conteúdo', async () => {
      const bad = await api().post(`/api/posts/${postId}/comments`).set(bearer(tokenB)).send({ content: '' });
      assert.equal(bad.status, 400);

      const ok = await api().post(`/api/posts/${postId}/comments`).set(bearer(tokenB)).send({ content: 'Boa!' });
      assert.equal(ok.status, 201);
      commentId = ok.body.data.comment.id;
    });

    it('lista comentários do post', async () => {
      const res = await api().get(`/api/posts/${postId}/comments`).set(bearer(tokenA));
      assert.equal(res.status, 200);
      assert.equal(res.body.data.comments.length, 1);
    });

    it('só o autor apaga o comentário (403 para outro)', async () => {
      const other = await api().delete(`/api/comments/${commentId}`).set(bearer(tokenA));
      const owner = await api().delete(`/api/comments/${commentId}`).set(bearer(tokenB));
      assert.equal(other.status, 403);
      assert.equal(owner.status, 200);
    });
  });

  describe('Erros gerais', () => {
    it('devolve 404 em JSON para rota inexistente', async () => {
      const res = await api().get('/api/nao-existe');
      assert.equal(res.status, 404);
      assert.equal(res.body.success, false);
    });

    it('devolve 400 em JSON para JSON malformado', async () => {
      const res = await api()
        .post('/api/auth/login')
        .set('Content-Type', 'application/json')
        .send('{"email": ,}');
      assert.equal(res.status, 400);
      assert.equal(res.body.error.message, 'JSON inválido.');
    });
  });

  describe('Limpeza', () => {
    it('apaga o post e ele deixa de existir', async () => {
      const del = await api().delete(`/api/posts/${postId}`).set(bearer(tokenA));
      assert.equal(del.status, 200);
      const get = await api().get(`/api/posts/${postId}`).set(bearer(tokenA));
      assert.equal(get.status, 404);
    });
  });
});
