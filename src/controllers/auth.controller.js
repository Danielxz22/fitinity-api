/*O controller é responsável pela lógica de funcionamento de uma funcionalidade.

Nesse caso, ele recebe os dados do cadastro, valida, verifica a existência do e-mail, gera o hash e salva o usuário.*/
const bcrypt = require('bcryptjs');
const { User } = require('../models');
const jwt = require('jsonwebtoken');

// correção de segurança: Brecha de timing no login
// Hash "de mentirinha" para gastar o mesmo tempo quando o e-mail não existe
const DUMMY_HASH = bcrypt.hashSync('senha-falsa-para-igualar-tempo', 10);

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

// Controller responsável pelo login
async function login(req, res) {
  try {
    const { email, password } = req.body || {};

    if (typeof email !== 'string' || typeof password !== 'string') {
      return res.status(400).json({
        success: false,
        error: { message: 'Informe e-mail e senha.' },
      });
    }

    /*Aqui usamos o Sequelize para procurar um usuário pelo e-mail.
    findOne(): procura um único registro.
    where: define a condição da busca.
    trim(): remove espaços no começo e no final.
    toLowerCase(): transforma o e-mail em letras minúsculas.
    O await espera a consulta ao banco terminar */
    const user = await User.findOne({
      where: { email: email.trim().toLowerCase() },
    });


    // bcrypt.compare confere a senha digitada com o hash salvo
    // Roda o bcrypt SEMPRE, existindo o usuário ou não
    const passwordOk = await bcrypt.compare( //*Correções pequenas de segurança: Proteção contra ataque de tempo (Timing Attack) no Login
      password,
      user ? user.password_hash : DUMMY_HASH
    );
    /*no cadastro não salvamos a senha original! Salvamos um hash gerado pelo bcrypt.
    O bcrypt.compare() recebe: - A senha digitada pelo usuário. - O hash armazenado no banco.
    Ele verifica se correspondem.
    Não precisamos descriptografar o hash. O bcrypt faz a comparação de maneira apropriada.*/


    // Mesma mensagem para "e-mail não existe" e "senha errada"
    if (!user || !passwordOk) { //*Correção de segurança (o if que já existia, agora com !user ||).      
      //Sem isso, "e-mail inexistente" respondia mais rápido que "senha errada", e dava para descobrir quais e-mails têm conta medindo o tempo.
      return res.status(401).json({
        success: false,
        error: { message: 'E-mail ou senha inválidos.' },
      });
    }
    /*O status HTTP 401 significa que a autenticação não foi realizada.
    Perceba que utilizamos a mesma mensagem tanto para e-mail inexistente quanto para senha incorreta.
    Isso evita revelar quais e-mails possuem cadastro na aplicação. */


    // *Correção de segurança: Travar o algoritmo do Token JWT para aceitar apenas esse algoritmo: HS256
    // Impede falhas graves onde invasores tentam forjar tokens alterando o cabeçalho do JWT para alg: none ou trocando o tipo de criptografia.
    const token = jwt.sign({ sub: user.id }, process.env.JWT_SECRET, {
      algorithm: 'HS256',
      expiresIn: process.env.JWT_EXPIRES_IN || '1d',
    });
    /*Essa é a parte mais importante da implementação.
    { sub: user.id }: informação que será colocada no payload. sub identifica o usuário dono do token.
     process.env.JWT_SECRET: chave utilizada para assinar o token.
     expiresIn: tempo de validade.*/


    return res.status(200).json({
      success: true,
      message: 'Login realizado com sucesso.',
      data: {
        token,
        user: {
          id: user.id,
          name: user.name,
          email: user.email,
          avatar_url: user.avatar_url,
        },
      },
    });

  } catch (error) {
    console.error(error);
    return res.status(500).json({
      success: false,
      error: { message: 'Erro interno do servidor.' },
    });
  }
}

module.exports = { register, login };
