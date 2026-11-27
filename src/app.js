
const express = require('express');

const app = express();

// Permite ler o corpo das requisições em JSON (req.body)
app.use(express.json());

// Rota de teste: confirma que a API está no ar
app.get('/api', (req, res) => {
  res.json({ success: true, data: { name: 'Fitinity Community API' } });
});

module.exports = app;
