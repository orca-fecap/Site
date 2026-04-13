const express = require('express');
const router  = express.Router();
const { login, logout, me, solicitarRecuperacao, redefinirSenha } = require('../controllers/authController');

router.post('/login',     login);
router.post('/logout',    logout);
router.get('/me',         me);
router.post('/recuperar', solicitarRecuperacao);
router.post('/redefinir', redefinirSenha);

// Rota de teste (remover em produção)
router.get('/usuarios-teste', (req, res) => {
  const { getDb } = require('../config/db');
  try {
    const rows = require('../config/db').getDb()
      .prepare('SELECT id, username, nome_completo, email, role FROM usuarios').all();
    res.json(rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
