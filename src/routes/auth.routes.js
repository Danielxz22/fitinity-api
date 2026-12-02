
const { Router } = require('express');
const { authLimiter } = require('../middlewares/rateLimit');
const authController = require('../controllers/auth.controller');

const router = Router();

router.post('/register', authLimiter, authController.register);
/*Isso significa que, quando alguém fizer uma requisição POST para /register, o Express executará a função register do nosso controller.
A rota não precisa conhecer os detalhes de validação, banco de dados ou bcrypt. Ela apenas direciona a requisição.*/
router.post('/login', authLimiter, authController.login);
/*router.post(): define uma rota que aceita requisições HTTP POST.
'/login': endereço da rota.
authController.login: função que será executada quando alguém acessar essa rota.*/

module.exports = router;
