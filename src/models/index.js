
const sequelize = require('../config/database');

const User = require('./User');
const Post = require('./Post');
const Like = require('./Like');
const Comment = require('./Comment');

// Configuração das chaves estrangeiras
const fk = (name) => ({
  name,
  allowNull: false,
});
/*Evita repetir a mesma configuração em todos os relacionamentos.
O allowNull: false significa que uma publicação, curtida ou comentário não poderá existir sem o respectivo usuário ou publicação.*/

// USUÁRIO 1 --- N PUBLICAÇÕES
User.hasMany(Post, { //hasMany: um usuário pode possuir várias publicações.
  foreignKey: fk('user_id'),
  as: 'posts',
  onDelete: 'CASCADE',
});
    //Esses dois métodos representam os lados de um relacionamento. /\ \/
Post.belongsTo(User, { //belongsTo: cada publicação pertence a um usuário.
  foreignKey: fk('user_id'), //Estamos definindo a chave estrangeira que conecta as tabelas.
  as: 'author', /*É um apelido para o relacionamento.
            Isso será muito útil futuramente, quando quisermos buscar uma publicação junto com os dados do autor usando Sequelize.*/
});
//O Sequelize utiliza essas 2 definições para criar a coluna user_id na tabela posts.

// USUÁRIO 1 --- N CURTIDAS
User.hasMany(Like, {
  foreignKey: fk('user_id'),
  as: 'likes',
  onDelete: 'CASCADE', /*Significa que, quando um registro relacionado for excluído, seus registros dependentes também serão excluídos.
  Exemplo: se um usuário for excluído, suas publicações, curtidas e comentários também serão removidos.
  Isso é feito pelo próprio banco de dados através das chaves estrangeiras.*/
});

Like.belongsTo(User, {
  foreignKey: fk('user_id'),
  as: 'user',
});

// PUBLICAÇÃO 1 --- N CURTIDAS
Post.hasMany(Like, {
  foreignKey: fk('post_id'),
  as: 'likes',
  onDelete: 'CASCADE',
});

Like.belongsTo(Post, {
  foreignKey: fk('post_id'),
  as: 'post',
});

// USUÁRIO 1 --- N COMENTÁRIOS
User.hasMany(Comment, {
  foreignKey: fk('user_id'),
  as: 'comments',
  onDelete: 'CASCADE',
});

Comment.belongsTo(User, {
  foreignKey: fk('user_id'),
  as: 'author',
});

// PUBLICAÇÃO 1 --- N COMENTÁRIOS
Post.hasMany(Comment, {
  foreignKey: fk('post_id'),
  as: 'comments',
  onDelete: 'CASCADE',
});

Comment.belongsTo(Post, {
  foreignKey: fk('post_id'),
  as: 'post',
});

// Exportação dos modelos e da conexão
module.exports = {
  sequelize,
  User,
  Post,
  Like,
  Comment,
};

/*Como ficará o banco?
Tabela      Novas chaves estrangeiras
users       Nenhuma
posts       user_id
likes       user_id, post_id
comments    user_id, post_id

Agora as quatro tabelas estão conectadas.*/
