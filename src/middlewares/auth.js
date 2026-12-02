
const jwt = require('jsonwebtoken'); // jsonwebtoken: verifica os tokens.
const { User } = require('../models'); // User: consultar o usuário no banco de dados.

/*A função recebe três parâmetros:
req             Requisição recebida
res             Resposta enviada
next            Permite continuar para a próxima etapa

O next() é especialmente importante.
Quando o middleware termina de verificar o usuário e está tudo certo, chamamos next() para permitir que a requisição continue.
Se não chamarmos next() nem enviarmos uma resposta, a requisição ficará esperando.*/
async function auth(req, res, next) {    
    try {
        // O cliente manda: Authorization: Bearer <token>
        const header = req.headers.authorization || ''; // Aqui pegamos o valor do cabeçalho.
        // O || '' significa que, caso ele não exista, utilizaremos uma string vazia.
        const [scheme, token] = header.split(' '); // Essa linha utiliza algo chamado desestruturação. 
        // O split(' ') divide o texto nos espaços. Ex: "Bearer abc123".split(' ')   Resultado: ["Bearer", "abc123"]
        /*Então: scheme recebe "Bearer". token recebe "abc123".


        Finalmente: if (scheme !== 'Bearer' || !token)
        Estamos verificando se o formato está incorreto ou se o token não foi informado.
        Se estiver errado, retornamos 401 Unauthorized.*/
        if (scheme !== 'Bearer' || !token) {
            return res.status(401).json({
                success: false,
                error: { message: 'Token não informado.' },
            });
        }

        // Se o token for inválido ou estiver expirado, o verify lança um erro
        let payload;
        try {
            /*O que o jwt.verify() faz?
            Ele verifica principalmente duas coisas:
            Assinatura: verifica se o token foi assinado com o segredo correto e não foi adulterado.
            Expiração: verifica se o token ainda está dentro do prazo de validade.
            Se alguma dessas verificações falhar, a função lança um erro.*/

            payload = jwt.verify(token, process.env.JWT_SECRET, { algorithms: ['HS256'] }); /**Correção de segurança: Travar o algoritmo do Token JWT utilizando o algoritmo HS256. Impede falhas graves onde invasores tentam forjar tokens alterando o cabeçalho do JWT para alg: none ou trocando o tipo de criptografia.**/

            /*token: o token recebido no cabeçalho.
            process.env.JWT_SECRET: nosso segredo utilizado para verificar a assinatura.
            payload: recebe os dados que estavam dentro do token, depois que a verificação é aprovada. */            

        } catch (err) {
            return res.status(401).json({                
                success: false,
                error: { message: 'Token inválido ou expirado.' },
            });            
        }

        // Confere se o usuário ainda existe no banco
        const user = await User.findByPk(payload.sub);
        /*User: nosso Model do Sequelize.
        findByPk(): procura um registro pela sua Primary Key (chave primária).
        payload.sub: ID que recuperamos do JWT.
        await: espera a consulta ao banco terminar. */
            
        if (!user) {
            return res.status(401).json({
                success: false,
                error: { message: 'Usuário não encontrado.' },
            });
        } // se a conta tiver sido excluída, o acesso será negado.

        // Guarda o usuário na requisição, uma das partes mais importantes de todo esse middleware:
        req.user = user;
        /*Ele representa a requisição HTTP.
        Quando fazemos isso, estamos adicionando uma propriedade chamada user à requisição.
        Isso permite que os próximos controllers consigam acessar os dados do usuário autenticado, muito útil principalmente quando trabalharmos com publicações, curtidas e comentários.*/

        // Libera a requisição para continuar
        next(); // Esse comando informa ao Express: "Tudo certo! Pode continuar a execução da requisição."

    } catch (error) { // O catch captura uma exceção lançada dentro do try correspondente.
        console.error(error); // Essa linha registra o erro no terminal.

        return res.status(500).json({ // Aqui estamos enviando uma resposta HTTP para o cliente.
            success: false,
            error: { message: 'Erro interno do servidor.' },
        });
        /*Vamos entender o status:
        Código      Significado
        200         Requisição realizada com sucesso
        400         Dados enviados incorretamente
        401         Usuário não autenticado
        404         Recurso não encontrado
        500         Erro interno do servidor
        
        Por que usamos 500?
        Porque, nesse caso, não estamos falando de um token inválido ou de um problema causado pelo usuário.
        Estamos falando de uma falha inesperada na nossa aplicação.*/

    } /*E por que temos dois catch? 
        o catch interno tem uma responsabilidade específica: tratar falhas na validação do token.
        Já o externo funciona como uma proteção geral para os erros inesperados do middleware.*/
}

module.exports = auth; // No middleware estamos exportando diretamente a função auth.
/*Isso permite que outro arquivo importe assim:   const auth = require('../middlewares/auth');

E utilize diretamente:   router.get('/me', auth, userController.me);

O Express receberá a função auth e executará o middleware antes de chamar o controller*/
