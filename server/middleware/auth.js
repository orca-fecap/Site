/**
 * ORCA — Middleware de Autenticação
 */

/**
 * Exige que o usuário esteja logado.
 * Se não estiver, redireciona para /login (HTML) ou retorna 401 (API).
 */
function requireAuth(req, res, next) {
  if (req.session && req.session.usuario) {
    return next();
  }

  // Requisição de API → JSON
  if (req.path.startsWith('/api/') || req.xhr) {
    return res.status(401).json({ error: 'Não autenticado. Faça login.' });
  }

  // Requisição de página → redireciona
  return res.redirect('/login');
}

/**
 * Exige role = 'admin'.
 * Deve ser usado depois de requireAuth.
 */
function requireAdmin(req, res, next) {
  if (req.session.usuario && req.session.usuario.role === 'admin') {
    return next();
  }

  if (req.path.startsWith('/api/') || req.xhr) {
    return res.status(403).json({ error: 'Acesso restrito a administradores.' });
  }

  return res.status(403).sendFile(
    require('path').join(__dirname, '../../client/403.html'),
    // fallback caso o arquivo não exista
    err => err && res.status(403).send('Acesso negado.')
  );
}

module.exports = { requireAuth, requireAdmin };
