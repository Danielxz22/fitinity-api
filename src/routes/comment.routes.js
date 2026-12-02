/*Aqui estamos criando um router separado para trabalhar com comentários.
Router: permite criar um conjunto de rotas independente.
auth: middleware que verifica se o usuário está autenticado.
commentController.remove: função responsável por excluir o comentário.*/
const { Router } = require('express');
const auth = require('../middlewares/auth');
const commentController = require('../controllers/comment.controller');

const router = Router();

router.delete('/:id', auth, commentController.remove);

module.exports = router;

