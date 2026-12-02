
const path = require('path');
const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const routes = require('./routes');
const { apiLimiter } = require('./middlewares/rateLimit');
const { notFound, errorHandler } = require('./middlewares/error');
const swaggerUi = require('swagger-ui-express');
const openapi = require('./docs/openapi');

const app = express();

// Documentação. Fica ANTES do helmet porque o Swagger UI usa scripts inline,
// que a política de segurança do helmet bloquearia (tela em branco).
app.use('/api/docs', swaggerUi.serve, swaggerUi.setup(openapi, { customSiteTitle: 'Fitinity API' }));

// Cabeçalhos de segurança. O CORP "cross-origin" permite que um front-end
// em outro endereço exiba as imagens de /uploads.
app.use(helmet({ crossOriginResourcePolicy: { policy: 'cross-origin' } }));

// CORS: em produção defina CORS_ORIGIN no .env (ex.: https://meusite.com)
app.use(
  cors({
    origin: process.env.CORS_ORIGIN ? process.env.CORS_ORIGIN.split(',') : true,
  })
);

// Permite receber requisições com JSON
app.use(express.json({ limit: '10kb' }));

// Imagens enviadas
app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));
/*app.use(): registra um middleware no Express.
'/uploads': define o endereço pelo qual acessaremos as imagens.
express.static(): disponibiliza arquivos estáticos, como imagens, CSS e outros arquivos.
path.join(__dirname, '..', 'uploads'): localiza fisicamente nossa pasta.*/

// Rota principal para verificar se a API está funcionando
app.get('/api', (req, res) => {
  res.json({
    success: true,
    data: {
      name: 'Fitinity Community API',
    },
  });
});

// Limite geral + Registra as demais rotas da aplicação
app.use('/api', apiLimiter, routes);

// SEMPRE por último: primeiro o 404, depois o tratador de erros.
// A ordem importa: o notFound só pode vir depois de todas as rotas (senão ele "come" tudo), e o errorHandler fica no fim para pegar os erros de tudo que veio antes.
app.use(notFound);
app.use(errorHandler);

module.exports = app;
