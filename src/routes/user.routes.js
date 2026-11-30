/*Router: permite criar um conjunto de rotas separado.
auth: nosso middleware de autenticação.
userController: contém a função  me  que acabamos de criar.*/
const { Router } = require('express');
const auth = require('../middlewares/auth');
const userController = require('../controllers/user.controller');

const router = Router(); // cria um roteador que poderá receber nossas rotas

// O auth roda primeiro; só se passar, o controller é chamado
router.get('/me', auth, userController.me);
/*O Express executará as funções na ordem em que aparecem:
router.get('/me'): define uma rota GET.
auth: executa nosso middleware e verifica o token.
userController.me: retorna os dados do usuário autenticado, caso o middleware permita continuar.*/

module.exports = router;


