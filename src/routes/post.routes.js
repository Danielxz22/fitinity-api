
const { Router } = require('express'); // O Router é uma funcionalidade do Express que permite criar conjuntos de rotas separados.
const auth = require('../middlewares/auth'); /* Aqui importamos o middleware de autenticação que construímos anteriormente.
Ele verifica o token JWT enviado pelo cliente e identifica qual usuário está fazendo a requisição.
Se o token for inválido ou não existir, a requisição é interrompida com erro 401.*/
const postController = require('../controllers/post.controller'); // Aqui importamos as funções do post.controller. Assim, podemos associar cada rota à função responsável por executar sua lógica.
const likeController = require('../controllers/like.controller');
const commentController = require('../controllers/comment.controller');


const router = Router(); // Criamos uma instância do Router. É através dela que vamos registrar nossas rotas.

// Todas as rotas de posts exigem login
router.use(auth); // Essa é uma das linhas mais importantes desse arquivo. O método .use() registra um middleware no Router.
// Como colocamos auth antes das rotas, todas as rotas registradas abaixo dele passarão pela autenticação.

// Atenção: a ordem importa. Se colocássemos router.use(auth) depois das rotas, aquelas rotas anteriores não receberiam esse middleware.

router.post('/', postController.create);
router.get('/', postController.list);
router.get('/:id', postController.getOne);
router.put('/:id', postController.update);
router.delete('/:id', postController.remove);
/*Vamos relacionar cada rota ao que construímos:
Método          Caminho         Controller
POST            /               create
GET             /               list
GET             /:id            getOne
PUT             /:id            update
DELETE          /:id            remove      */

router.post('/:id/like', likeController.like);
router.delete('/:id/like', likeController.unlike);
router.post('/:id/comments', commentController.create);
router.get('/:id/comments', commentController.list);
/*conectando os métodos HTTP às funções que acabamos de criar.
Método          Rota            Função
POST            /:id/like       Curtir
DELETE          /:id/like       Descurtir
POST            /:id/comments   Criar comentário
GET             /:id/comments   Listar comentários    */

module.exports = router; // Exportamos o Router para que outro arquivo possa importá-lo. É o mesmo princípio de exportação que utilizamos nos controllers e models.

