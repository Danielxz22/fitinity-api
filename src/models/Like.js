
const { DataTypes } = require('sequelize');
const sequelize = require('../config/database');

const Like = sequelize.define(
  'Like',
  {
    id: {
      type: DataTypes.INTEGER,
      primaryKey: true,
      autoIncrement: true,
    },
  },
  /*Uma curtida não precisa de muito conteúdo.
  Precisamos saber:
  - Quem curtiu.
  - Qual publicação recebeu a curtida.
  
  Essas informações serão armazenadas através de user_id e post_id, que serão criadas posteriormente pelos relacionamentos.*/

  {
    tableName: 'likes',
    createdAt: 'created_at',
    updatedAt: false, //Uma curtida não precisa de data de atualização, pois não estamos editando uma curtida existente.
    indexes: [
      {
        unique: true, //Esse índice impede que o mesmo usuário curta a mesma publicação duas vezes.
        name: 'uq_likes_user_post',
        fields: ['user_id', 'post_id'],
      },
    ],
  }
);

module.exports = Like;
