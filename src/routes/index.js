/*Esse arquivo centraliza nossas rotas.
Isso será útil quando adicionarmos outras funcionalidades, como usuários, publicações, curtidas e comentários. */
const { Router } = require('express');
const authRoutes = require('./auth.routes');
const userRoutes = require('./user.routes');
const postRoutes = require('./post.routes');
const commentRoutes = require('./comment.routes');

const router = Router();

router.use('/auth', authRoutes);
router.use('/users', userRoutes);
router.use('/posts', postRoutes); // Estamos dizendo ao Express: "Todas as requisições que começarem com /posts devem ser encaminhadas para postRoutes."
router.use('/comments', commentRoutes);

module.exports = router;
