
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const User = sequelize.define(
  'User',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    name: {
      type: DataTypes.STRING(100),
      allowNull: false,
    },
    email: {
      type: DataTypes.STRING(150),
      allowNull: false,
      unique: true,
    },
    password_hash: {
      type: DataTypes.STRING(255),
      allowNull: false,
    },
    avatar_url: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
  },
  /*Campo           Função
    id              Identificador único do usuário
    name            Nome
    email           E-mail, sem duplicidade
    password_hash   Senha protegida por hash
    avatar_url      Endereço da foto de perfil
    
    Alguns conceitos importantes:
    primaryKey: define a chave primária.
    autoIncrement: incrementa o ID automaticamente.
    allowNull: false: impede valores vazios (NULL).
    unique: true: impede e-mails duplicados.
    
    Atenção: armazenamos password_hash, nunca a senha original*/

  {
    tableName: 'users',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  }
);

module.exports = User;
