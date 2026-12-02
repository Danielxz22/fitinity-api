
const { Post, Like } = require('../models');
/*Post representa as publicações do sistema.
Like representa as curtidas armazenadas no banco.*/

function parseId(value) {
    const id = Number(value); // Number(value) converte o ID recebido pela URL em número.
    return Number.isInteger(id) && id > 0 ? id : null; // Number.isInteger(id) verifica se é um número inteiro.
    // id > 0 impede IDs negativos ou iguais a zero. Se o ID for inválido, retornamos null. 
}


async function like(req, res) { // async: permite utilizar operações assíncronas com await.
    try {
        const postId = parseId(req.params.id); // req.params.id: pega o ID da publicação que veio pela URL.
        // parseId(): valida se esse ID é válido.

        const post = postId ? await Post.findByPk(postId) : null; //Post.findByPk(postId): procura uma publicação pelo seu ID (Primary Key).

        if (!post) { // verifica se a publicação existe.
            return res.status(404).json({ // 404: significa que o recurso solicitado não foi encontrado.
                success: false,
                error: { message: 'Publicação não encontrada.' },
            });
        }


        // Como funciona esse [, created]?
        // findOrCreate() retorna dois valores: Primeiro: o registro encontrado ou criado. Segundo: um booleano indicando se ele foi criado agora.
        // Como não precisamos do primeiro valor, deixamos o espaço vazio e guardamos apenas created.
        const [, created] = await Like.findOrCreate({ // findOrCreate() faz duas coisas: Procura uma curtida que corresponda aos dados informados. Se não encontrar, cria uma nova curtida.
            where: { user_id: req.user.id, post_id: post.id }, /* o where: user_id: req.user.id: identifica o usuário que está logado.
            post_id: post.id: identifica a publicação que ele deseja curtir.
            por que usamos req.user.id?
            Porque o ID do usuário vem do middleware de autenticação, que identifica quem está fazendo a requisição através do token JWT.
            Assim, ninguém consegue escolher outro usuário e curtir em nome dele simplesmente alterando o corpo da requisição.*/
        });

        if (!created) {
            /*variável created? true: uma nova curtida foi criada. false: já existia uma curtida daquele usuário naquela publicação.
            Então usamos if (!created) para identificar quando a curtida já existia. */

            return res.status(409).json({
                /*O código HTTP 409 Conflict representa um conflito com o estado atual do recurso.
                Nesse caso, o usuário está tentando criar uma curtida que já existe.
                Não usamos 200 porque a operação não realizou uma nova criação. */
                success: false,
                error: { message: 'Você já curtiu esta publicação.' },
            });
        }

        const likes_count = await Like.count({ // Like.count(): conta quantas curtidas existem no banco. await: espera o banco retornar a quantidade. 
            where: { post_id: post.id }, // where: filtra apenas as curtidas daquela publicação.
            // post.id: garante que estamos contando as curtidas do post correto.
        });

        return res.status(201).json({ // 201: indica que um novo recurso foi criado.
            success: true,
            message: 'Publicação curtida.',
            data: { likes_count }, // data: contém os dados retornados pela API. likes_count: quantidade atualizada de curtidas.
        });


    } catch (error) {
        if (error.name === 'SequelizeUniqueConstraintError') {
            /*Se duas requisições de curtida chegarem praticamente ao mesmo tempo.
            As duas podem tentar criar a mesma curtida. O índice único do banco impede que isso aconteça.
            Nesse caso, retornamos 409 Conflict.*/
            return res.status(409).json({
                success: false,
                error: { message: 'Você já curtiu esta publicação.' },
            });
        }

        console.error(error);
        /*Se acontecer qualquer outro erro: console.error(error) registra o erro no terminal.
        500 informa que ocorreu um erro interno no servidor.*/
        return res.status(500).json({
            success: false,
            error: { message: 'Erro interno do servidor.' },
        });

        /*Uma observação importante. Percebe como temos duas proteções contra curtidas duplicadas?
        findOrCreate(): evita duplicidade no fluxo normal.
        Índice único do banco: protege contra duplicidade até em operações simultâneas.
        Isso é chamado de proteção em diferentes camadas.*/
    }
}

async function unlike(req, res) {
    try {
        const postId = parseId(req.params.id);
        const post = postId ? await Post.findByPk(postId) : null;
        /*esse começo é praticamente igual ao da função like(). Isso acontece porque as duas operações precisam:
        Receber o ID da publicação pela URL.
        Validar esse ID usando parseId().
        Consultar a publicação no banco.
        Verificar se ela existe.
        
        Se não existir, retornamos 404.*/
        if (!post) {
            return res.status(404).json({
                success: false,
                error: { message: 'Publicação não encontrada.' },
            });
        }

        // removed é a quantidade de registros removidos: 1: uma curtida foi removida. 0: nenhuma curtida foi encontrada para aquele usuário e publicação.
        const removed = await Like.destroy({ // Like.destroy(), que remove registros do banco de dados.
            where: { user_id: req.user.id, post_id: post.id }, /*where possui duas condições:
            user_id: req.user.id: identifica o usuário logado. post_id: post.id: identifica a publicação. 
            Por que precisamos das duas condições? Se utilizássemos apenas post_id, poderíamos apagar todas as curtidas daquela publicação!*/
        });

        if (removed === 0) { // Se o resultado for 0, significa que o usuário não tinha curtido aquela publicação.
            return res.status(404).json({ // 404: não encontramos a curtida que ele tentou remover.
                success: false,
                error: { message: 'Você não curtiu esta publicação.' },
            });
        }

        const likes_count = await Like.count({ //Depois de remover uma curtida, precisamos consultar o banco novamente para saber quantas curtidas ainda existem naquela publicação.
            where: { post_id: post.id },
        });

        return res.status(200).json({ // 200: operação realizada com sucesso.
            success: true,
            message: 'Curtida removida.',
            data: { likes_count },
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({ 
            success: false,
            error: { message: 'Erro interno do servidor.' },
        });
    }

}

module.exports = { like, unlike }; // O module.exports permite que outros arquivos do projeto utilizem nossas funções.









