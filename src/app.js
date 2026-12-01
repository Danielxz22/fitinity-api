
const express = require('express');
const routes = require('./routes');
const path = require('path');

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

app.use('/uploads', express.static(path.join(__dirname, '..', 'uploads')));
/*app.use(): registra um middleware no Express.
'/uploads': define o endereço pelo qual acessaremos as imagens.
express.static(): disponibiliza arquivos estáticos, como imagens, CSS e outros arquivos.
path.join(__dirname, '..', 'uploads'): localiza fisicamente nossa pasta.*/

module.exports = app;
