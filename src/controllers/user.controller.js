
// Retorna os dados do usuário autenticado
async function me(req, res) {

  /*req.user = user; É justamente por causa dela que conseguimos fazer \/ */
  const { id, name, email, avatar_url } = req.user;
  /*Aqui estamos utilizando a desestruturação para retirar os dados do usuário autenticado.
  esse controller não precisa consultar o banco novamente. O middleware já fez isso
  Isso é uma das vantagens de separar responsabilidades no Express*/

  return res.status(200).json({
    success: true,
    data: {
      user: { id, name, email, avatar_url },
    },
  });
}

module.exports = { me }; // uma função criada dentro de um arquivo não fica automaticamente disponível para os outros arquivos.
// É aí que entra o module.exports. Está basicamente dizendo: "Quero disponibilizar a função  me  para que outros arquivos possam utilizá-la."
