
const express = require('express');
const routes = require('./routes');

const app = express();

// Permite receber requisições com JSON
app.use(express.json());

// Rota principal para verificar se a API está funcionando
app.get('/api', (req, res) => {
  res.json({
    success: true,
    data: {
      name: 'Fitinity Community API',
    },
  });
});

// Registra as demais rotas da aplicação
app.use('/api', routes);

module.exports = app;
