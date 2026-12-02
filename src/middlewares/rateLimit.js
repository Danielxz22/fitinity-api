
const rateLimit = require('express-rate-limit');

function createLimiter({ windowMs, limit, message }) {
    return rateLimit({
        windowMs,
        limit,
        skip: () => process.env.NODE_ENV === 'test', // Como o teste vai fazer várias requisições seguidas em milissegundos, essa linha avisa o limitador para não bloquear quando o ambiente for test.        
        standardHeaders: true, // envia RateLimit-* nos headers
        legacyHeaders: false,
        handler: (req, res) => {
            res.status(429).json({
                success: false,
                error: { message },
            });
        },
    });
}

// Geral: 300 requisições por 15 min por IP
const apiLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 300,
    message: 'Muitas requisições. Tente novamente mais tarde.',
});

// Login/cadastro: bem mais rígido, contra tentativa de adivinhar senha
const authLimiter = createLimiter({
    windowMs: 15 * 60 * 1000,
    limit: 20,
    message: 'Muitas tentativas. Aguarde alguns minutos e tente de novo.',
});

module.exports = { apiLimiter, authLimiter };