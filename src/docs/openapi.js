
// Documentação OpenAPI 3 da API. Aparece em http://localhost:3000/api/docs
const ref = (name) => ({ $ref: `#/components/schemas/${name}` });
const json = (schema) => ({ 'application/json': { schema } });
const body = (schema) => ({ required: true, content: json(schema) });
const fail = (description) => ({ description, content: json(ref('Error')) });
const success = (description, props = {}) => ({
    description,
    content: json({
        type: 'object',
        properties: {
            success: { type: 'boolean', example: true },
            message: { type: 'string' },
            data: { type: 'object', properties: props },
        },
    }),
});

const secured = [{ bearerAuth: [] }];
const idParam = { name: 'id', in: 'path', required: true, schema: { type: 'integer', minimum: 1 } };
const pageParams = [
    { name: 'page', in: 'query', schema: { type: 'integer', default: 1, minimum: 1 } },
    { name: 'limit', in: 'query', schema: { type: 'integer', default: 10, minimum: 1, maximum: 50 } },
];

const R400 = fail('Dados inválidos');
const R401 = fail('Token ausente, inválido ou expirado');
const R403 = fail('Sem permissão (não é o dono do recurso)');
const R404 = fail('Recurso não encontrado');
const R409 = fail('Conflito (já existe)');
const R429 = fail('Muitas requisições');

module.exports = {
    openapi: '3.0.3',
    info: {
        title: 'Fitinity Community API',
        version: '1.0.0',
        description:
            'API de uma comunidade fitness: cadastro, login com JWT, avatar, publicações, curtidas e comentários.\n\n' +
            'Para testar rotas protegidas: faça login em **POST /auth/login**, copie o `token`, clique em **Authorize** e cole o token.',
    },
    servers: [{ url: '/api' }],
    tags: [
        { name: 'Auth' }, { name: 'Usuários' }, { name: 'Posts' },
        { name: 'Curtidas' }, { name: 'Comentários' },
    ],
    components: {
        securitySchemes: { bearerAuth: { type: 'http', scheme: 'bearer', bearerFormat: 'JWT' } },
        schemas: {
            Error: {
                type: 'object',
                properties: {
                    success: { type: 'boolean', example: false },
                    error: {
                        type: 'object',
                        properties: {
                            message: { type: 'string', example: 'Dados inválidos.' },
                            details: {
                                type: 'array',
                                items: {
                                    type: 'object',
                                    properties: { field: { type: 'string' }, message: { type: 'string' } },
                                },
                            },
                        },
                    },
                },
            },
            User: {
                type: 'object',
                properties: {
                    id: { type: 'integer', example: 1 },
                    name: { type: 'string', example: 'Maria Silva' },
                    email: { type: 'string', example: 'maria@email.com' },
                    avatar_url: { type: 'string', nullable: true, example: '/uploads/abc123.png' },
                },
            },
            Author: {
                type: 'object',
                properties: {
                    id: { type: 'integer' },
                    name: { type: 'string' },
                    avatar_url: { type: 'string', nullable: true },
                },
            },
            Post: {
                type: 'object',
                properties: {
                    id: { type: 'integer' },
                    content: { type: 'string' },
                    image_url: { type: 'string', nullable: true },
                    user_id: { type: 'integer' },
                    created_at: { type: 'string', format: 'date-time' },
                    updated_at: { type: 'string', format: 'date-time' },
                    author: ref('Author'),
                    likes_count: { type: 'integer' },
                    comments_count: { type: 'integer' },
                    liked_by_me: { type: 'boolean' },
                },
            },
            Comment: {
                type: 'object',
                properties: {
                    id: { type: 'integer' },
                    content: { type: 'string' },
                    user_id: { type: 'integer' },
                    post_id: { type: 'integer' },
                    created_at: { type: 'string', format: 'date-time' },
                    author: ref('Author'),
                },
            },
            Pagination: {
                type: 'object',
                properties: {
                    page: { type: 'integer' }, limit: { type: 'integer' },
                    total: { type: 'integer' }, total_pages: { type: 'integer' },
                },
            },
        },
    },
    paths: {
        '/auth/register': {
            post: {
                tags: ['Auth'], summary: 'Cadastrar usuário',
                requestBody: body({
                    type: 'object', required: ['name', 'email', 'password'],
                    properties: {
                        name: { type: 'string', minLength: 2, maxLength: 100 },
                        email: { type: 'string', format: 'email' },
                        password: { type: 'string', minLength: 8, description: 'Mínimo 8 caracteres, máximo 72 bytes' },
                    },
                }),
                responses: { 201: success('Usuário criado', { user: ref('User') }), 400: R400, 409: R409, 429: R429 },
            },
        },
        '/auth/login': {
            post: {
                tags: ['Auth'], summary: 'Fazer login e receber o token JWT',
                requestBody: body({
                    type: 'object', required: ['email', 'password'],
                    properties: { email: { type: 'string' }, password: { type: 'string' } },
                }),
                responses: {
                    200: success('Login realizado', { token: { type: 'string' }, user: ref('User') }),
                    400: R400, 401: fail('E-mail ou senha inválidos'), 429: R429,
                },
            },
        },
        '/users/me': {
            get: {
                tags: ['Usuários'], summary: 'Dados do usuário logado', security: secured,
                responses: { 200: success('Usuário', { user: ref('User') }), 401: R401 },
            },
        },
        '/users/me/avatar': {
            put: {
                tags: ['Usuários'], summary: 'Enviar/trocar avatar (JPG, PNG ou WEBP, até 2 MB)', security: secured,
                requestBody: {
                    required: true,
                    content: {
                        'multipart/form-data': {
                            schema: {
                                type: 'object', required: ['avatar'],
                                properties: { avatar: { type: 'string', format: 'binary' } },
                            },
                        },
                    },
                },
                responses: {
                    200: success('Avatar atualizado', { avatar_url: { type: 'string' } }),
                    400: R400, 401: R401,
                },
            },
        },
        '/posts': {
            post: {
                tags: ['Posts'], summary: 'Criar publicação', security: secured,
                requestBody: body({
                    type: 'object', required: ['content'],
                    properties: { content: { type: 'string', maxLength: 1000 }, image_url: { type: 'string' } },
                }),
                responses: { 201: success('Publicação criada', { post: ref('Post') }), 400: R400, 401: R401 },
            },
            get: {
                tags: ['Posts'], summary: 'Listar publicações (paginado, mais novas primeiro)', security: secured,
                parameters: pageParams,
                responses: {
                    200: success('Lista', { posts: { type: 'array', items: ref('Post') }, pagination: ref('Pagination') }),
                    401: R401,
                },
            },
        },
        '/posts/{id}': {
            parameters: [idParam],
            get: {
                tags: ['Posts'], summary: 'Ver uma publicação', security: secured,
                responses: { 200: success('Publicação', { post: ref('Post') }), 401: R401, 404: R404 },
            },
            put: {
                tags: ['Posts'], summary: 'Editar publicação (só o dono)', security: secured,
                requestBody: body({
                    type: 'object', required: ['content'],
                    properties: { content: { type: 'string' }, image_url: { type: 'string' } },
                }),
                responses: { 200: success('Atualizada', { post: ref('Post') }), 400: R400, 401: R401, 403: R403, 404: R404 },
            },
            delete: {
                tags: ['Posts'], summary: 'Apagar publicação (só o dono)', security: secured,
                responses: { 200: success('Removida'), 401: R401, 403: R403, 404: R404 },
            },
        },
        '/posts/{id}/like': {
            parameters: [idParam],
            post: {
                tags: ['Curtidas'], summary: 'Curtir publicação', security: secured,
                responses: { 201: success('Curtida', { likes_count: { type: 'integer' } }), 401: R401, 404: R404, 409: R409 },
            },
            delete: {
                tags: ['Curtidas'], summary: 'Remover a própria curtida', security: secured,
                responses: { 200: success('Removida', { likes_count: { type: 'integer' } }), 401: R401, 404: R404 },
            },
        },
        '/posts/{id}/comments': {
            parameters: [idParam],
            post: {
                tags: ['Comentários'], summary: 'Comentar publicação', security: secured,
                requestBody: body({
                    type: 'object', required: ['content'],
                    properties: { content: { type: 'string', maxLength: 500 } },
                }),
                responses: { 201: success('Comentário criado', { comment: ref('Comment') }), 400: R400, 401: R401, 404: R404 },
            },
            get: {
                tags: ['Comentários'], summary: 'Listar comentários (paginado, mais antigos primeiro)', security: secured,
                parameters: pageParams,
                responses: {
                    200: success('Lista', { comments: { type: 'array', items: ref('Comment') }, pagination: ref('Pagination') }),
                    401: R401, 404: R404,
                },
            },
        },
        '/comments/{id}': {
            parameters: [idParam],
            delete: {
                tags: ['Comentários'], summary: 'Apagar comentário (só o dono)', security: secured,
                responses: { 200: success('Removido'), 401: R401, 403: R403, 404: R404 },
            },
        },
    },
};