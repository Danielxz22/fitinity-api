
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Post = sequelize.define(
  'Post',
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
    image_url: {
      type: DataTypes.STRING(255),
      allowNull: true,
    },
  },
  /*Aqui temos três campos:
  id: identificador da publicação.
  content: conteúdo textual.
  image_url: endereço da imagem, caso exista.
  
  Uma diferença importante:
  STRING(255) é utilizado para textos menores, enquanto TEXT permite armazenar conteúdos maiores.
  Só depois aparecerá o user_id. Ele será criado através dos relacionamentos entre modelos.*/

  {
    tableName: 'posts',
    createdAt: 'created_at',
    updatedAt: 'updated_at',
  }
);

module.exports = Post;
