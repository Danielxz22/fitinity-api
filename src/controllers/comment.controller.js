
const { Post, Comment, User } = require('../models');

const authorInclude = { // Essa configuração será utilizada pelo Sequelize para trazer os dados do autor junto com o comentário.
    model: User,
    as: 'author',
    attributes: ['id', 'name', 'avatar_url'],
};

function parseId(value) {
    const id = Number(value);
    return Number.isInteger(id) && id > 0 ? id : null;
}

// POST /api/posts/:id/comments
async function create(req, res) {
    try {
        const postId = parseId(req.params.id); // valida o ID recebido pela URL.
        const post = postId ? await Post.findByPk(postId) : null;

        if (!post) { // Antes de permitir que alguém comente, verificamos se a publicação existe.
            // Isso evita criar comentários associados a posts inexistentes.
            return res.status(404).json({
                success: false,
                error: { message: 'Publicação não encontrada.' },
            });
        }

        const { content } = req.body || {}; // Pega o conteúdo enviado pelo usuário no corpo da requisição.
        //  || {} evita problemas caso req.body não esteja definido.

        if (
            typeof content !== 'string' || // garante que o comentário seja um texto.
            content.trim().length < 1 || // impede comentários vazios. O trim() remove espaços desnecessários no começo e no final.
            content.trim().length > 500 // impede comentários maiores que 500 caracteres.
        ) {

            return res.status(400).json({
                success: false,
                error: {
                    message: 'Dados inválidos.',
                    details: [
                        {
                            field: 'content',
                            message: 'O comentário deve ter de 1 a 500 caracteres.',
                        },
                    ],
                },
            });
        }

        const comment = await Comment.create({ // Se tudo estiver válido, criamos o comentário no banco.
            content: content.trim(),
            user_id: req.user.id, // identifica quem está autenticado.
            post_id: post.id, // identifica em qual publicação o comentário será registrado.
        }); // É importante não receber o user_id do body, pois alguém poderia tentar comentar usando a identidade de outro usuário.

        const created = await Comment.findByPk(comment.id, { // Busca novamente o comentário pelo ID que acabou de ser criado.
            include: authorInclude, // O Sequelize busca também os dados do usuário associado ao comentário.
        });

        return res.status(201).json({ // Retornamos o comentário completo, incluindo os dados do autor.
            success: true,
            message: 'Comentário criado com sucesso.',
            data: { comment: created },
        });


    } catch (error) { // mesmo padrão de tratamento de erros que usamos anteriormente
        console.error(error);

        return res.status(500).json({
            success: false,
            error: { message: 'Erro interno do servidor.' },
        });
    }
}

// GET /api/posts/:id/comments?page=1&limit=10
async function list(req, res) {
    try {
        const postId = parseId(req.params.id);
        const post = postId ? await Post.findByPk(postId) : null;
        /*Essa primeira parte é parecida com a função create():
        Recebemos o ID da publicação pela URL.
        Validamos usando parseId().
        Procuramos a publicação no banco.
        Se não existir, retornamos 404.
        A diferença é que agora não vamos criar nada. Vamos buscar os comentários associados à publicação.*/
        if (!post) {
            return res.status(404).json({ // 404 Recurso não encontrado
                success: false,
                error: { message: 'Publicação não encontrada.' },
            });
        }

        const page = Math.max(parseInt(req.query.page, 10) || 1, 1);
        /*Entendendo a paginação
        Imagine que uma publicação tenha 100 comentários.
        Em vez de retornar os 100 de uma vez, podemos retornar 10 por página.
        page: indica qual página queremos consultar.
        limit: indica quantos comentários queremos por página.*/

        const limit = Math.min(
            Math.max(parseInt(req.query.limit, 10) || 10, 1), 50);
        /*por que usamos Math.max() e Math.min()? Eles limitam os valores:
        Math.max(..., 1): impede páginas ou limites menores que 1.
        Math.min(..., 50): impede que o usuário solicite mais de 50 comentários por vez.
        Se nenhum valor for informado, usamos página 1 e limite 10.
        Isso também ajuda a evitar consultas exageradamente grandes ao banco.*/


        // rows: contém os comentários encontrados naquela página.
        // count: contém a quantidade total de comentários da publicação.
        // Assim conseguimos montar a paginação sem precisar fazer duas consultas manualmente.
        const { rows, count } = await Comment.findAndCountAll({
            //findAndCountAll(): busca os registros e também calcula quantos existem no total.
            where: { post_id: post.id }, // where: busca somente comentários daquela publicação.
            include: authorInclude, // include: traz os dados do autor junto com cada comentário.
            order: [['created_at', 'ASC'], ['id', 'ASC']], // order: organiza os comentários do mais antigo para o mais novo.
            limit, // limit: define quantos comentários serão retornados.
            offset: (page - 1) * limit, // offset: define quantos registros devem ser ignorados antes de começar a busca.
            // A fórmula (page - 1) * limit calcula automaticamente esse deslocamento.
        });

        return res.status(200).json({
            success: true,
            data: {
                comments: rows,
                pagination: {
                    page,
                    limit,
                    total: count,
                    total_pages: Math.ceil(count / limit), // O Math.ceil() arredonda o resultado para cima.
                },
            },
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            success: false,
            error: { message: 'Erro interno do servidor.' },
        });
    }
}

// DELETE /api/comments/:id
async function remove(req, res) {
    try {
        const id = parseId(req.params.id);
        const comment = id ? await Comment.findByPk(id) : null;

        if (!comment) {
            return res.status(404).json({ // 404 Recurso não encontrado
                success: false,
                error: { message: 'Comentário não encontrado.' },
            });
        }

        if (comment.user_id !== req.user.id) {
            /*Aqui estamos comparando dois IDs:
            comment.user_id: ID do usuário que criou o comentário.
            req.user.id: ID do usuário que está autenticado fazendo a requisição.
            Se forem diferentes, significa que alguém está tentando apagar o comentário de outra pessoa.
            Por isso retornamos 403 Forbidden.*/
            return res.status(403).json({ // 403 Usuário autenticado, mas sem permissão
                success: false,
                error: {
                    message: 'Você não tem permissão para apagar este comentário.',
                },
            });
        }

        await comment.destroy(); // comment.destroy(): exclui o comentário encontrado no banco.
        // await: espera a exclusão terminar.

        return res.status(200).json({ // 200: indica que a operação foi realizada com sucesso.
            success: true,
            message: 'Comentário removido com sucesso.',
        });

    } catch (error) {
        console.error(error);

        return res.status(500).json({
            success: false,
            error: { message: 'Erro interno do servidor.' },
        });
    }
}


module.exports = { create, list, remove }; // Assim, nossas rotas poderão acessar as três funções.
