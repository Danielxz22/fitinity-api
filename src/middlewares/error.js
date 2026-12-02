
// Rota que não existe
function notFound(req, res) {
    res.status(404).json({
        success: false,
        error: { message: 'Rota não encontrada.' },
    });
}

// Tratador global: o Express reconhece pelos 4 parâmetros (err, req, res, next)
function errorHandler(err, req, res, next) {
    if (res.headersSent) return next(err);

    // JSON malformado no body (ex.: vírgula sobrando)
    if (err.type === 'entity.parse.failed') {
        return res.status(400).json({
            success: false,
            error: { message: 'JSON inválido.' },
        });
    }

    // Body maior que o limite
    if (err.type === 'entity.too.large') {
        return res.status(413).json({
            success: false,
            error: { message: 'Requisição muito grande.' },
        });
    }

    // Qualquer outra coisa: loga no servidor, mas NÃO vaza detalhes ao cliente
    console.error(err);
    return res.status(500).json({
        success: false,
        error: { message: 'Erro interno do servidor.' },
    });
}

module.exports = { notFound, errorHandler };