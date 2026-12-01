
const fs = require('fs/promises'); // É um módulo nativo do Node.js que permite trabalhar com arquivos utilizando Promises e async/await. Vamos utilizá-lo para apagar a foto antiga do usuário.
const path = require('path'); // Vamos utilizá-lo para trabalhar com caminhos de arquivos.
const { UPLOAD_DIR } = require('../middlewares/upload'); // Estamos importando a constante que criamos no middleware. Assim conseguimos localizar a pasta onde as imagens estão armazenadas.

// Retorna os dados do usuário autenticado
async function me(req, res) {


    /*req.user = user; É justamente por causa dela que conseguimos fazer \/ */
    const { id, name, email, avatar_url } = req.user;
    /*Aqui estamos utilizando a desestruturação para retirar os dados do usuário autenticado.
    esse controller não precisa consultar o banco novamente. O middleware já fez isso
    Isso é uma das vantagens de separar responsabilidades no Express*/

    return res.status(200).json({
        success: true,
        data: {
            user: { id, name, email, avatar_url },
        },
    });
}

async function updateAvatar(req, res) {
    try {

        /*No Multer quando ele recebe um arquivo corretamente, disponibiliza suas informações através de: req.file.filename ou mimetype ou size
        Se o usuário não enviar nenhuma imagem, req.file ficará indefinido. Por isso fazemos \/ */
        if (!req.file) { // Se não existir arquivo, retornamos HTTP 400 (Bad Request).
            return res.status(400).json({
                success: false,
                error: { message: 'Envie uma imagem no campo "avatar".' },
            });
        }

        /*Se o usuário já tiver uma foto de perfil e ele enviar uma nova imagem.
        Precisamos guardar o endereço antigo antes de substituí-lo, pois depois vamos utilizá-lo para apagar o arquivo anterior */
        const oldUrl = req.user.avatar_url;

        req.user.avatar_url = `/uploads/${req.file.filename}`; // Estamos alterando o campo avatar_url do usuário autenticado.
        await req.user.save(); // O método .save() persiste as alterações feitas na instância do modelo no banco de dados.
        /*Alteramos o avatar_url na instância do usuário.
        O Sequelize identifica a alteração.
        O .save() executa a atualização no MySQL.
        O banco passa a armazenar o novo endereço.
        O await garante que a execução espere a conclusão dessa operação.*/
    

        if (oldUrl) { // Verifica se o usuário já possuía uma foto.
            await fs
            .unlink(path.join(UPLOAD_DIR, path.basename(oldUrl)))
            // path.basename(oldUrl) Essa função extrai somente o nome do arquivo.
            // path.join(UPLOAD_DIR, path.basename(oldUrl)) Monta o caminho completo até o arquivo antigo.
            // fs.unlink(...) Exclui o arquivo do disco.
            .catch(() => {});
            /*E por que usamos: .catch(() => {});
            Porque pode acontecer de o arquivo antigo já não existir.
            Nesse caso, não queremos que a exclusão de um arquivo inexistente gere uma falha na operação inteira. */
        } 
        
        return res.status(200).json({
            success: true,
            message: 'Avatar atualizado com sucesso.',
            data: { avatar_url: req.user.avatar_url },
        });
        /*200: indica que a operação foi realizada com sucesso.
        success: true: informa que a requisição funcionou.
        message: mensagem para o usuário.
        data: devolve o endereço da nova foto. */


     /*E por que utilizamos try/catch?
     Porque nossa função vai trabalhar com operações assíncronas, como salvar informações no banco e excluir arquivos.
     Se alguma dessas operações falhar, o catch poderá tratar o erro. */
    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            error: { message: 'Erro interno do servidor.' },
        });
    }
}

module.exports = { me, updateAvatar }; // uma função criada dentro de um arquivo não fica automaticamente disponível para os outros arquivos.
// É aí que entra o module.exports. Está basicamente dizendo: "Quero disponibilizar a função  { me, updateAvatar }  para que outros arquivos possam utilizá-la."
