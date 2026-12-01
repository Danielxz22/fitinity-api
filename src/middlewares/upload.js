/*path: módulo nativo do Node.js para trabalhar com caminhos de arquivos e pastas.
crypto: módulo nativo que utilizaremos para gerar nomes aleatórios.
multer: biblioteca que acabamos de instalar.

path e crypto não precisam ser instalados com npm. Eles já fazem parte do Node.js.*/

const path = require('path');
const crypto = require('crypto');
const multer = require('multer');

const UPLOAD_DIR = path.join(__dirname, '..', '..', 'uploads');
/*__dirname: representa o caminho da pasta onde está o arquivo atual.
'..': significa voltar uma pasta.
'uploads': indica a pasta onde queremos armazenar as imagens.
path.join(): junta tudo de maneira compatível com o sistema operacional.
Como nosso arquivo está em src/middlewares/upload.js, precisamos voltar duas pastas para chegar à raiz do projeto.
O resultado será o caminho absoluto da pasta uploads.*/

const ALLOWED = {
  'image/jpeg': '.jpg',
  'image/png': '.png',
  'image/webp': '.webp',
};

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, UPLOAD_DIR), // Essa propriedade informa ao Multer onde o arquivo deverá ser armazenado
  /*req: representa a requisição HTTP.
  file: contém informações sobre o arquivo enviado.
  cb: é uma função de callback utilizada para informar o resultado.
  
  O callback recebe dois argumentos:
  Primeiro argumento: null, indicando que não houve erro.
  Segundo argumento: o caminho onde o arquivo será salvo.*/


  filename: (req, file, cb) => {
    /*Primeiro: crypto.randomBytes(16)  =  Gera 16 bytes aleatórios.
    Depois: .toString('hex')  =  Transforma esses bytes em uma representação hexadecimal.
    O resultado será uma sequência aleatória de 32 caracteres.*/
    const name = crypto.randomBytes(16).toString('hex');
    /*Por último: cb(null, name + ALLOWED[file.mimetype]);  =  Junta o nome aleatório com a extensão correspondente ao tipo MIME.
    O que é MIME?  É uma identificação que informa ao sistema qual é o tipo de conteúdo de um arquivo.
    Por exemplo, quando alguém envia uma imagem PNG, o Multer recebe essa informação em file.mimetype.
    Assim conseguimos rejeitar arquivos de formatos que não queremos aceitar.*/
    cb(null, name + ALLOWED[file.mimetype]);
    /*Mas por que não usar o nome original da imagem?
    Imagine que um usuário envie um arquivo chamado: ../../server.js
    Ou que duas pessoas enviem uma imagem chamada: foto.png
    Usar o nome original pode gerar problemas de segurança e sobrescrita de arquivos.
    Gerar um nome aleatório evita depender do nome fornecido pelo usuário e reduz bastante o risco de colisões.*/
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 2 * 1024 * 1024 }, // Aqui estamos limitando o tamanho dos arquivos a 2 MB.
  /*Mas por que essa multiplicação? 1 KB = 1024 bytes.
  1 MB = 1024 KB. / 2 MB = 2 × 1024 × 1024 bytes.
  Portanto, nosso limite será de 2.097.152 bytes.

  Por que precisamos disso? Imagine que alguém envie uma imagem de 500 MB para nossa API.
  Sem limite, isso poderia consumir muito espaço em disco e prejudicar o funcionamento do servidor.*/

  fileFilter: (req, file, cb) => { // O fileFilter é uma função disponibilizada pelo Multer que permite decidir se determinado arquivo pode ou não ser recebido.
    if (!ALLOWED[file.mimetype]) { // Estamos perguntando: "O tipo MIME desse arquivo existe dentro da nossa lista de formatos permitidos?"

      /*Se não existir, Criamos um erro e atribuímos a ele um código próprio.
      Esse código será útil posteriormente, quando criarmos a rota e precisarmos identificar o motivo da rejeição. */
      const err = new Error('Formato inválido. Envie JPG, PNG ou WEBP.');
      err.code = 'INVALID_FILE_TYPE';
      return cb(err);
    }

    cb(null, true); // Se o arquivo for permitido: Significa que não houve erro e o arquivo está autorizado.
  },
});

module.exports = { upload, UPLOAD_DIR };
/*Estamos exportando duas constantes para que outros arquivos possam utilizá-las.
upload: será utilizado nas rotas para receber as imagens.
UPLOAD_DIR: será utilizado no controller para localizar a pasta onde as imagens estão armazenadas.
Isso é importante porque não precisamos repetir a configuração em vários arquivos.*/
