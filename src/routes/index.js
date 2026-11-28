/*Esse arquivo centraliza nossas rotas.
Isso será útil quando adicionarmos outras funcionalidades, como usuários, publicações, curtidas e comentários. */
const { Router } = require('express');
const authRoutes = require('./auth.routes');

const router = Router();

router.use('/auth', authRoutes);

module.exports = router;
