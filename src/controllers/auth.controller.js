/*O controller é responsável pela lógica de funcionamento de uma funcionalidade.

Nesse caso, ele recebe os dados do cadastro, valida, verifica a existência do e-mail, gera o hash e salva o usuário.*/
const bcrypt = require('bcryptjs');
const { User } = require('../models');

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// Valida os dados recebidos no cadastro
function validateRegister({ name, email, password }) {
    /*Essa função verifica se os dados estão dentro das regras que definimos. Por exemplo:
    Nome precisa ter entre 2 e 100 caracteres.
    E-mail precisa ter formato válido.
    Senha precisa ter pelo menos 8 caracteres.
    Também verificamos o limite de 72 bytes do bcrypt, pois ele não considera corretamente o restante de senhas maiores que esse limite*/

  const details = [];

  if (
    typeof name !== 'string' ||
    name.trim().length < 2 ||
    name.trim().length > 100
  ) {
    details.push({
      field: 'name',
      message: 'Informe um nome com 2 a 100 caracteres.',
    });
  }

  if (
    typeof email !== 'string' ||
    !EMAIL_REGEX.test(email.trim()) ||
    email.trim().length > 150
  ) {
    details.push({
      field: 'email',
      message: 'Informe um e-mail válido.',
    });
  }

  if (
    typeof password !== 'string' ||
    password.length < 8 ||
    Buffer.byteLength(password, 'utf8') > 72
  ) {
    details.push({
      field: 'password',
      message: 'A senha deve ter no mínimo 8 caracteres e no máximo 72 bytes.',
    });
  }

  return details;
}

// Controller responsável pelo cadastro
async function register(req, res) {
  try {
    const details = validateRegister(req.body || {});

    if (details.length > 0) {
      return res.status(400).json({
        success: false,
        error: {
          message: 'Dados inválidos.',
          details,
        },
      });
    }
    //req.body É onde ficam os dados enviados pelo cliente na requisição HTTP.
    const name = req.body.name.trim();
    const email = req.body.email.trim().toLowerCase();

    // Verifica se o e-mail já está cadastrado
    const existing = await User.findOne({
      where: { email },
    });

    if (existing) {
      return res.status(409).json({
        success: false,
        error: {
          message: 'E-mail já cadastrado.',
        },
      });
    }

    // Gera o hash da senha
    const password_hash = await bcrypt.hash(req.body.password, 10); //O número 10 representa o custo computacional utilizado na geração do hash. Quanto maior esse custo, mais trabalho computacional será necessário para gerar e verificar o hash.

    // Cria o usuário no banco   
    // Aqui utilizamos o Model User que criamos anteriormente. O Sequelize transforma esses dados em uma operação SQL de inserção no banco. 
    const user = await User.create({
      name,
      email,
      password_hash,
    });

    // Retorna os dados públicos do usuário
    return res.status(201).json({
      success: true,
      message: 'Usuário cadastrado com sucesso.',
      data: {
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          avatar_url: user.avatar_url,
          // Por que não retornamos password_hash?
          // Não incluímos a senha nem o hash na resposta. Mesmo o hash sendo protegido, não existe motivo para expô-lo ao cliente.
        },
      },
    });

  } catch (error) {
    console.error(error);

    // Proteção contra e-mails duplicados mesmo em requisições simultâneas
    if (error.name === 'SequelizeUniqueConstraintError') {
      return res.status(409).json({
        success: false,
        error: {
          message: 'E-mail já cadastrado.',
        },
      });
    }

    return res.status(500).json({
      success: false,
      error: {
        message: 'Erro interno do servidor.',
      },
    });
  }
}

module.exports = { register };
