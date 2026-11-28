
require('dotenv').config();

const { Sequelize } = require('sequelize');
const mysql = require('mysql2/promise');

const {
  DB_HOST,
  DB_PORT,
  DB_NAME,
  DB_USER,
  DB_PASSWORD
} = process.env;

// Configuração da conexão com o MySQL
const sequelize = new Sequelize(DB_NAME, DB_USER, DB_PASSWORD, { //DB_NAME: banco que queremos acessar. DB_USER e DB_PASSWORD: credenciais.
  host: DB_HOST,
  port: Number(DB_PORT), //Usamos Number(DB_PORT) porque variáveis de ambiente são carregadas como texto, enquanto queremos fornecer uma porta numérica.
  dialect: 'mysql', //dialect: 'mysql': informa ao Sequelize qual banco estamos utilizando.
  logging: false,
  define: { //Essas 2 configurações permitem armazenar corretamente caracteres especiais, acentos e emojis.
    charset: 'utf8mb4',
    collate: 'utf8mb4_unicode_ci',
  },
});

// Cria o banco caso ele ainda não exista. O Sequelize consegue conectar a um banco existente, mas não cria automaticamente o próprio banco antes da conexão.
async function ensureDatabase() {
  const connection = await mysql.createConnection({ //Essa conexão temporária acessa o servidor MySQL sem selecionar um banco específico.
    host: DB_HOST,
    port: Number(DB_PORT),
    user: DB_USER,
    password: DB_PASSWORD,
  });

  try { //Isso significa: crie o banco fitinity somente se ele ainda não existir.
    await connection.query( //O async/await permite aguardar operações assíncronas, como a conexão e a execução de comandos SQL.
      `CREATE DATABASE IF NOT EXISTS \`${DB_NAME}\`
       CHARACTER SET utf8mb4
       COLLATE utf8mb4_unicode_ci`
    );
  } finally { //O finally garante que a conexão temporária seja encerrada mesmo se a criação do banco falhar.
    await connection.end();
  }
}

module.exports = sequelize;
module.exports.ensureDatabase = ensureDatabase;
//Estamos disponibilizando duas coisas para outros arquivos:
//sequelize: nossa instância de conexão.
//ensureDatabase: nossa função de criação do banco.
//Isso permite que o server.js utilize essas funcionalidades posteriormente.
