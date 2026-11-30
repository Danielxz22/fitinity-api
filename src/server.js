
require('dotenv').config();

const app = require('./app');
const { sequelize } = require('./models');
const { ensureDatabase } = require('./config/database');

const PORT = process.env.PORT || 3000;
//Entendendo a inicialização
//A ordem dessas operações é importante:

async function bootstrap() {
  try { 
    /*process.env.JWT_SECRET
    O Node.js utiliza process.env para acessar variáveis de ambiente.
    Quando escrevemos isso, estamos buscando o valor configurado no .env.
    !process.env.JWT_SECRET
    O ! significa negação. Estamos perguntando: "Não existe um valor configurado para JWT_SECRET?"
    throw new Error(...) = O throw lança um erro e interrompe a execução normal da função.
    Assim, a API não continuará inicializando sem a configuração necessária.*/   
    if (!process.env.JWT_SECRET) {
        throw new Error('JWT_SECRET não definido no .env');
    }

    // 1. Criar o banco caso não exista
    await ensureDatabase(); //ensureDatabase(): garante que o banco exista.

    // 2. Testar a conexão com o MySQL
    await sequelize.authenticate(); //sequelize.authenticate(): verifica se conseguimos conectar.

    // 3. Criar as tabelas conforme os Models
    await sequelize.sync(); //sequelize.sync(): cria as tabelas que ainda não existem.

    console.log('Banco conectado e tabelas sincronizadas.');

    // 4. Iniciar a API
    app.listen(PORT, () => { //app.listen(): inicia o servidor HTTP.
      console.log(`API rodando em http://localhost:${PORT}`);
    });

  } catch (error) {
    console.error('Não foi possível iniciar a API:', error.message);
    process.exit(1);
  }
}
/*Por que usamos async/await?
Porque essas operações dependem de comunicação com o banco. Precisamos esperar uma terminar antes de iniciar a próxima.

Se alguma falhar, o catch captura o erro e impede que a API inicie como se estivesse tudo funcionando.

Uma observação: sequelize.sync() sem opções destrutivas cria as tabelas ausentes, mas não deve ser confundido com uma ferramenta de migração para futuras alterações de estrutura.*/

bootstrap();
