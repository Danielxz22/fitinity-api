/*Router: permite criar um conjunto de rotas separado.
auth: nosso middleware de autenticação.
userController: contém a função  me  que acabamos de criar.
multer: precisamos dele para identificar os erros específicos que podem acontecer durante o upload.
upload: é a configuração que criamos anteriormente no upload.js*/
const { Router } = require('express');
const auth = require('../middlewares/auth');
const userController = require('../controllers/user.controller');
const multer = require('multer');
const { upload } = require('../middlewares/upload');

const router = Router(); // cria um roteador que poderá receber nossas rotas


/*req: requisição.
res: resposta.
next: permite continuar para o próximo middleware. */
function handleAvatarUpload(req, res, next) {
    upload.single('avatar')(req, res, (err) => { // Essa é uma função do Multer que informa que esperamos receber apenas um arquivo, no campo chamado avatar.
        if (!err) return next(); // Se não ocorreu nenhum erro durante o upload, chamamos next() para continuar a execução.       

        let message = 'Erro ao enviar o arquivo.';

        if (err instanceof multer.MulterError && err.code === 'LIMIT_FILE_SIZE') { // Aqui verificamos se o erro foi causado pelo limite de tamanho do arquivo.
            message = 'Arquivo muito grande. O limite é 2 MB.'; // Se foi, retornamos uma mensagem mais amigável.
        } else if (err.code === 'INVALID_FILE_TYPE') { // identificando arquivos com formatos não permitidos.
            message = err.message;
        }

        return res.status(400).json({ // Por último, retornamos HTTP 400 com a mensagem correspondente.
            success: false,
            error: { message },
        });
    });
}

// O auth roda primeiro; só se passar, o controller é chamado
router.get('/me', auth, userController.me);
/*O Express executará as funções na ordem em que aparecem:
router.get('/me'): define uma rota GET.
auth: executa nosso middleware e verifica o token.
userController.me: retorna os dados do usuário autenticado, caso o middleware permita continuar.*/

router.put('/me/avatar', auth, handleAvatarUpload, userController.updateAvatar);
/*PUT /me/avatar - Usuário envia a imagem --->
auth - Verifica se o usuário está autenticado --->
handleAvatarUpload - Recebe e valida o arquivo --->
userController.updateAvatar - Atualiza o avatar no MySQL --->

Por que essa ordem importa?
Imagine que colocássemos o Multer antes do auth.
Uma pessoa sem autenticação poderia enviar arquivos para nosso servidor e ocupar espaço no disco.
Colocando auth primeiro, verificamos a identidade do usuário antes de receber o arquivo.*/

module.exports = router;

