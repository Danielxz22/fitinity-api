
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Comment = sequelize.define(
  'Comment',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
    content: {
      type: DataTypes.TEXT,
      allowNull: false,
    },
  },
  /*Aqui temos:
  id: identificador do comentário.
  content: texto escrito pelo usuário.
  
  Assim como nas curtidas, os campos user_id e post_id serão adicionados pelos relacionamentos.*/

  {
    tableName: 'comments',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  }
);

module.exports = Comment;
