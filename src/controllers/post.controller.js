/*require('../models'): importa o conteúdo exportado pelo diretório de models.
{ Post, User }: utiliza desestruturação para extrair especificamente os models Post e User.
Post: representa as publicações no banco de dados. Vamos utilizá-lo para criar, consultar, editar e excluir posts.
User: representa os usuários. Vamos utilizá-lo para buscar informações do autor de cada publicação.
Like: para contar curtidas e descobrir se o usuário curtiu.
Comment: para contar comentários.*/
const { Post, User, Like, Comment } = require('../models');

// Dados do autor que podem aparecer junto com o post (nunca o password_hash)
const authorInclude = {
    model: User,
    as: 'author',
    attributes: ['id', 'name', 'avatar_url'],
};
/*model: User: informa ao Sequelize qual model queremos relacionar à consulta.
as: 'author': informa o apelido (alias) desse relacionamento. Ele precisa corresponder ao alias definido na associação dos Models.
attributes: determina quais colunas queremos buscar do usuário.

Por que usar attributes? Não queremos retornar todas as informações de uma tabela quando alguém consultar uma publicação. Principalmente o password_hash, que nunca deve ser exposto na API.*/

async function withCounters(posts, userId) {
    const ids = posts.map((p) => p.id); // Identificar os posts extraindo os IDs de todas as publicações.

    if (ids.length === 0) return [];

    const [likes, comments, mine] = await Promise.all([
        /*Promise.all() Executa três consultas ao banco em paralelo:
        likes: conta as curtidas de cada publicação.
        comments: conta os comentários de cada publicação.
        mine: descobre quais publicações foram curtidas pelo usuário atual.
        Isso evita executar as consultas uma por uma. */
        Like.findAll({
            where: { post_id: ids },
            attributes: ['post_id', [Like.sequelize.fn('COUNT', '*'), 'total']],
            group: ['post_id'],
            raw: true,
        }),

        Comment.findAll({
            where: { post_id: ids },
            attributes: ['post_id', [Comment.sequelize.fn('COUNT', '*'), 'total']],
            group: ['post_id'],
            raw: true,
        }),

        Like.findAll({
            where: { post_id: ids, user_id: userId },
            attributes: ['post_id'],
            raw: true,
        }),
    ]);

    // Map e Set são estruturas do JavaScript para organizar e consultar informações rapidamente.
    const likesMap = new Map(likes.map((l) => [l.post_id, Number(l.total)]));// likesMap: guarda a quantidade de curtidas por publicação.
    const commentsMap = new Map(comments.map((c) => [c.post_id, Number(c.total)])); // commentsMap: guarda a quantidade de comentários.
    const likedSet = new Set(mine.map((l) => l.post_id)); // likedSet: guarda os IDs das publicações que o usuário já curtiu.

    return posts.map((p) => ({
        ...p.toJSON(),
        // Cada publicação recebe três propriedades novas \/
        likes_count: likesMap.get(p.id) || 0,
        comments_count: commentsMap.get(p.id) || 0,
        liked_by_me: likedSet.has(p.id),
    }));
}


/*O que essa função faz? Ela recebe o conteúdo de uma publicação e verifica se ele é válido.
1) O conteúdo precisa ser uma string. 2) Não pode estar vazio. 3) Não pode ultrapassar 1000 caracteres.*/
function validateContent(content) {

    //O typeof verifica o tipo de dado de uma variável. (string / number / boolean / undefined)
    //O !== significa diferente, considerando também o tipo. Portanto, se content não for uma string, a validação falha.
    if (typeof content !== 'string' || content.trim().length < 1 || content.trim().length > 1000) { //.trim() remove espaços em branco do começo e do final da string  .length retorna a quantidade de caracteres. Isso impede que alguém crie uma publicação contendo somente espaços. E a última condição impede publicações com mais de 1000 caracteres.

        return [{ field: 'content', message: 'O conteúdo deve ter de 1 a 1000 caracteres.' }];
    } /*Retornamos um array contendo um objeto com duas informações: field: indica qual campo apresentou erro, message: explica o problema. */

    return []; //Retornamos um array vazio, indicando que não existem erros de validação.
    //Por que um array? Porque futuramente poderíamos validar vários campos ao mesmo tempo, retornando vários erros em uma única resposta.
}

// Converte o id da URL em número. Devolve null se for inválido. Não queremos enviar IDs inválidos para o banco de dados. É justamente isso que parseId() resolve
function parseId(value) {
    const id = Number(value); // O Number() converte um valor para o tipo numérico quando possível.
    return Number.isInteger(id) && id > 0 ? id : null; // Verifica se o valor é um número inteiro. Garante que o ID seja positivo pois não faria sentido procurar uma publicação com ID zero ou negativo
    /*Operador ternário ? ::
    É uma forma compacta de escrever um if/else.
    A estrutura é:  condição ? valor_se_verdadeiro : valor_se_falso;  
    ID válido: retorna o próprio número. ID inválido: retorna null.*/
}

// Busca o post e responde 404 se não existir
async function findPostOr404(req, res) {
    /*A palavra async indica que essa função trabalha de maneira assíncrona. Isso é necessário porque vamos consultar o banco de dados, e essa consulta pode levar algum tempo.
    O await ele permite aguardar o resultado de uma Promise antes de continuar a execução daquela função. */

    const id = parseId(req.params.id); /*Aqui estamos reutilizando a função que acabamos de criar no bloco de cima. Isso é importante porque evita repetir a lógica de validação de IDs em vários lugares.*/

    const post = id ? await Post.findByPk(id, { include: authorInclude }) : null;
    /*Post.findByPk(id) É um método do Sequelize que procura um registro pela sua Primary Key (chave primária).
    include: authorInclude
    Estamos reutilizando aquela configuração para buscar também os dados do autor da publicação.
    Isso faz com que o Sequelize realize o JOIN entre posts e users, usando o relacionamento configurado nos Models.
    O ternário evita executar uma consulta com um ID inválido, atribui null a post, um ID válido consulta o banco. */

    if (!post) { // Se o Sequelize não encontrar uma publicação, findByPk() retorna null.
        res.status(404).json({ // enviando uma resposta HTTP 404. O .json() envia um objeto JavaScript convertido para JSON.
            success: false,
            error: { message: 'Publicação não encontrada.' },
        });
        return null; // Além de enviar a resposta 404, precisamos avisar a função que chamou findPostOr404() que não existe uma publicação para trabalhar.
    }
    return post;
}

// Responde 403 se o usuário logado não for o dono do post
function ensureOwner(req, res, post) {
    /*req: contém informações da requisição e do usuário autenticado. res: permite enviar uma resposta HTTP. post: representa a publicação que queremos verificar. */
    if (post.user_id !== req.user.id) {
        res.status(403).json({ // O status 403 significa Forbidden (proibido). Diferentemente do 401, aqui sabemos quem está fazendo a requisição, mas essa pessoa não tem autorização para executar a operação.
            success: false,
            error: { message: 'Você não tem permissão para alterar esta publicação.' },
        });
        return false; // Significa que o usuário não é o proprietário.
    }
    return true; // Significa que ele é o proprietário e pode continuar.
}

// POST /api/posts
async function create(req, res) {
    try {
        /*O try/catch serve para tratar erros que podem acontecer durante a execução.
        try: tenta executar o código.
        catch: captura um erro caso alguma operação falhe.
        Por exemplo, imagine que o banco de dados esteja indisponível quando tentamos criar uma publicação.
        Em vez de deixar a execução falhar sem tratamento, podemos capturar o erro e responder adequadamente. */

        const { content, image_url } = req.body || {}; // Aqui temos novamente a desestruturação de objetos.
        /*A desestruturação permite extrair diretamente: content: texto da publicação. image_url: endereço da imagem.
        Mas por que || {}?
        O operador || significa OU.
        Se req.body for um valor falsy, utilizamos um objeto vazio como alternativa. Isso evita tentar desestruturar propriedades de null ou undefined. */

        const details = validateContent(content); // Lembra da função que criamos anteriormente? ela retorna: quando o conteúdo é válido. Um array com informações dos erros quando é inválido.

        if (details.length > 0) { // Se o tamanho do array for maior que zero, significa que encontramos erros.
            return res.status(400).json({ // O status 400 significa Bad Request. Ou seja, o cliente enviou dados que não atendem às regras da API.
                success: false,
                error: { message: 'Dados inválidos.', details },
            });
        }

        const post = await Post.create({
            content: content.trim(), // Salvamos o conteúdo sem espaços extras no início e no final.
            image_url: typeof image_url === 'string' ? image_url : null, /*Aqui usamos novamente o operador ternário.
            Se image_url for uma string, salvamos seu valor. Caso contrário, salvamos null. Isso é interessante porque a imagem é opcional.*/
            user_id: req.user.id, // Essa é provavelmente a linha mais importante dessa função. Estamos definindo o dono da publicação com base no usuário autenticado. Isso evita uma vulnerabilidade chamada Mass Assignment ou atribuição indevida de propriedades, dependendo de como os dados são tratados.
        });

        const created = await Post.findByPk(post.id, { include: authorInclude }); /*Você pode estar se perguntando: se acabamos de criar a publicação, por que consultar novamente?
        Porque queremos retornar a publicação acompanhada das informações do autor.
        Quando utilizamos Post.create(), recebemos o registro criado, mas não necessariamente com o relacionamento author carregado.
        Então fazemos uma nova consulta utilizando:
        post.id: ID da publicação que acabamos de criar.
        include: authorInclude: busca também os dados do autor. */

        return res.status(201).json({ // O status 201 significa Created (criado). É o status HTTP apropriado quando um recurso novo é criado com sucesso.
            success: true,
            message: 'Publicação criada com sucesso.',
            data: { post: created },
        });

    } catch (error) {
        /*Se acontecer um erro inesperado, ele será registrado no terminal através de console.error().
        O cliente receberá um HTTP 500 (Internal Server Error).
        Isso evita expor detalhes internos do erro na resposta da API. */
        console.error(error);
        return res.status(500).json({
            success: false,
            error: { message: 'Erro interno do servidor.' },
        });
    }
}

// GET /api/posts?page=1&limit=10
async function list(req, res) {
    /*Por que precisamos de paginação?
    Imagine que nossa rede social tenha 10 mil publicações. Se alguém fizer:
    GET /api/posts
    E nossa API tentar retornar os 10 mil posts de uma vez, teremos alguns problemas:
    Respostas muito grandes. Maior consumo de memória. Mais tempo para carregar os dados. Maior trabalho para o banco de dados.
    A paginação resolve isso dividindo os resultados em páginas menores. */
    try {
        const page = Math.max(parseInt(req.query.page, 10) || 1, 1); // Primeiro, req.query.page pega o parâmetro page da URL.
        // parseInt() Converte uma string para número inteiro. E o || 1? Se o usuário não informar uma página ou o valor resultar em um valor falsy, utilizamos 1 como padrão.
        // E o Math.max()? Retorna o maior entre os valores informados. Assim, impedimos que a página seja menor que 1.

        const limit = Math.min(Math.max(parseInt(req.query.limit, 10) || 10, 1), 50); /*Aqui temos uma lógica parecida, mas com uma diferença. Padrão: 10 publicações. Mínimo: 1 publicação. Máximo: 50 publicações.
        Por que Math.min()? Porque queremos garantir que o valor nunca ultrapasse 50. Isso evita que alguém solicite milhares de registros de uma vez.*/

        const { rows, count } = await Post.findAndCountAll({ /*Esse método do Sequelize faz duas coisas: 1)Busca os registros que correspondem à consulta. 2)Conta quantos registros existem no total, considerando os filtros da consulta.
        Ele retorna um objeto com duas propriedades principais:
        rows: contém as publicações encontradas para aquela página.
        count: contém a quantidade total de registros.
        Estamos usando desestruturação novamente para extrair essas duas propriedades.*/

            include: authorInclude, // Busca também as informações do autor, assim como fizemos anteriormente.
            order: [['created_at', 'DESC'], ['id', 'DESC']], /*Define a ordem dos resultados.
            created_at: ordena pela data de criação. DESC: ordem decrescente, ou seja, mais recentes primeiro.
            id: serve como critério adicional de ordenação quando duas publicações têm a mesma data. Isso ajuda a manter a ordem dos resultados consistente. */

            // Essa é a parte mais importante da paginação:
            limit, // limit determina quantos registros queremos buscar.
            offset: (page - 1) * limit, // offset determina quantos registros devem ser ignorados antes de começar a busca.
        });

        //Entendendo a resposta da API. Depois da consulta, retornamos:
        return res.status(200).json({
            success: true,
            data: {
                posts: await withCounters(rows, req.user.id), // antes de retornar, chamamos withCounters() para acrescentar os três campos:
                // likes_count
                // comments_count
                // liked_by_me
                // O req.user.id identifica quem está consultando o feed.
                pagination: { // pagination: informações sobre a paginação.
                    page,
                    limit,
                    total: count,
                    total_pages: Math.ceil(count / limit), // Math.ceil() arredonda um número para cima.
                },
            },
        });

    } catch (error) { // O restante do código, o try/catch e o status 500, segue a mesma lógica que aprendemos na função create().
        console.error(error);
        return res.status(500).json({
            success: false,
            error: { message: 'Erro interno do servidor.' },
        });
    }
}


// GET /api/posts/:id
async function getOne(req, res) { // Essa função será responsável por buscar uma publicação específica pelo ID.
    try {
        const post = await findPostOr404(req, res); // Reaproveitando findPostOr404()
        /*Ela já faz todo o trabalho de: Extrair o ID da URL. Validar se ele é um número inteiro positivo.
        Consultar a publicação no banco. Carregar os dados do autor. Retornar 404 caso não encontre.
    
        Então, por que escrever tudo novamente? Não precisamos!
        Isso é chamado de reutilização de código: criamos uma função com uma responsabilidade específica e podemos utilizá-la em diferentes partes do sistema. */

        if (!post) return; /*Se findPostOr404() não encontrar a publicação, ela retorna null.
        O !post identifica essa situação e o return interrompe a execução do controller.
        Assim, não tentamos retornar uma publicação inexistente. */

        const [withData] = await withCounters([post], req.user.id);
        /*withCounters([post], req.user.id): envia a publicação e o ID do usuário para nossa função auxiliar.
        [withData]: pega a publicação já enriquecida com os contadores.*/
        return res.status(200).json({
            success: true,
            data: { post: withData }, // post: withData: retorna a publicação com os novos campos.
        });

    } catch (error) { // O restante do código é o try/catch que já conhecemos.
        console.error(error);
        return res.status(500).json({
            success: false,
            error: { message: 'Erro interno do servidor.' },
        });
    }
}


// PUT /api/posts/:id
async function update(req, res) {
    try {
        const post = await findPostOr404(req, res); // Primeiro buscamos a publicação pelo ID.
        if (!post) return; // Se ela não existir, a função auxiliar responde com 404 e interrompemos a execução.

        if (!ensureOwner(req, res, post)) return; // Aqui reutilizamos nossa função ensureOwner(). Ela compara: Se os IDs forem diferentes, retorna 403 e interrompemos a operação.

        const { content, image_url } = req.body || {}; // Aqui fazemos exatamente o que fizemos na função create():
        const details = validateContent(content); // Extraímos o conteúdo e a imagem. Validamos o conteúdo. Verificamos se existem erros.

        if (details.length > 0) { // Se houver erros:
            return res.status(400).json({ // Retornamos 400 Bad Request.
                success: false,
                error: { message: 'Dados inválidos.', details },
            });
        }

        post.content = content.trim(); // Lembra que post contém o registro encontrado no banco? Quando fazemos essa atribuição, estamos modificando o atributo content daquele objeto do Sequelize.

        if (image_url !== undefined) { // Por que verificar !== undefined?
            post.image_url = typeof image_url === 'string' ? image_url : null; // Porque queremos diferenciar duas situações:
            // O cliente não enviou image_url: mantemos a imagem anterior.
            // O cliente enviou image_url: atualizamos a imagem.
        }
        await post.save(); /*Até agora, modificamos os atributos do objeto em memória.
        O método .save() persiste essas alterações no banco de dados. Sem ele, as mudanças feitas no objeto não seriam salvas no banco.
        O Sequelize também atualiza automaticamente o campo updated_at, caso seu model esteja configurado para utilizar timestamps.*/

        return res.status(200).json({ // Se tudo deu certo, retornamos HTTP 200 e a publicação atualizada.
            success: true,
            message: 'Publicação atualizada com sucesso.',
            data: { post },
        }); // Uma observação: se o conteúdo for inválido, retornamos 400. A validação acontece depois da verificação de propriedade, conforme a ordem definida pelo Claudio.


    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            error: { message: 'Erro interno do servidor.' },
        });
    }
}


// DELETE /api/posts/:id
async function remove(req, res) {
    try {

        const post = await findPostOr404(req, res); // Novamente, reutilizamos nossa função auxiliar.    
        if (!post) return; // Ela verifica se o ID é válido e se a publicação existe.
        // Se não existir, retornamos 404.

        if (!ensureOwner(req, res, post)) return; /*Aqui verificamos se o usuário autenticado é o dono da publicação.
        Se não for, retornamos 403 e interrompemos a execução.
        Essa verificação é fundamental: não queremos que qualquer usuário consiga excluir publicações de outras pessoas. */

        await post.destroy(); // O método .destroy() do Sequelize exclui o registro correspondente do banco de dados. É importante lembrar que estamos utilizando await porque a exclusão também é uma operação assíncrona.

        return res.status(200).json({ // Se tudo ocorrer corretamente, retornamos HTTP 200.
            success: true,
            message: 'Publicação removida com sucesso.',
        }); // Uma observação: depois de excluir a publicação, não precisamos retornar o objeto inteiro. Basta informar que a operação foi concluída.


    } catch (error) {
        // O try/catch segue o mesmo padrão das funções anteriores. Se acontecer um erro inesperado durante a exclusão, retornamos HTTP 500.
        console.error(error);
        return res.status(500).json({
            success: false,
            error: { message: 'Erro interno do servidor.' },
        });
    }
}

module.exports = { create, list, getOne, update, remove }; // Exportando para que outros arquivos possam importá-lo. É o mesmo princípio de exportação que utilizamos nos outros controllers e models.
