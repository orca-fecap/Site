const express = require('express');
const router  = express.Router();
const { getDb }                     = require('../config/db');
const { requireAuth, requireAdmin } = require('../middleware/auth');
const bcrypt = require('bcryptjs');

router.use(requireAuth, requireAdmin);

/* ── Publicações ──────────────────────────────────── */

// GET /api/admin/publicacoes?status=enviado
router.get('/publicacoes', (req, res) => {
  try {
    const { status } = req.query;
    let sql = `
      SELECT p.id, p.titulo, p.tipo_editorial, p.area_tematica,
             p.status, p.destaque, p.destaque_especial, p.trending,
             p.created_at, p.updated_at, p.published_at,
             u.nome_completo AS autor_nome
      FROM   publicacoes p
      LEFT JOIN usuarios u ON u.id = p.autor_id
    `;
    const params = [];
    if (status) { sql += ' WHERE p.status = ?'; params.push(status); }
    sql += ' ORDER BY p.updated_at DESC';
    const rows = getDb().prepare(sql).all(...params);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/admin/publicacoes/:id
router.get('/publicacoes/:id', (req, res) => {
  try {
    const row = getDb().prepare(`
      SELECT p.*, u.nome_completo AS autor_nome
      FROM   publicacoes p
      LEFT JOIN usuarios u ON u.id = p.autor_id
      WHERE  p.id = ?
    `).get(req.params.id);
    if (!row) return res.status(404).json({ error: 'Não encontrada.' });
    res.json(row);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/admin/publicacoes/:id/aprovar
router.post('/publicacoes/:id/aprovar', (req, res) => {
  try {
    const db  = getDb();
    const pub = db.prepare('SELECT id, status FROM publicacoes WHERE id=?').get(req.params.id);
    if (!pub) return res.status(404).json({ error: 'Não encontrada.' });
    if (pub.status !== 'enviado')
      return res.status(400).json({ error: 'Publicação não está aguardando aprovação.' });

    db.prepare(`
      UPDATE publicacoes
      SET status='publicado', published_at=datetime('now')
      WHERE id=?
    `).run(pub.id);
    db.prepare(`INSERT INTO logs (usuario_id, acao, detalhe, ip) VALUES (?,?,?,?)`)
      .run(req.session.usuario.id, 'publicacao_aprovada', `id=${pub.id}`, req.ip);

    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/admin/publicacoes/:id/rejeitar
router.post('/publicacoes/:id/rejeitar', (req, res) => {
  try {
    const db  = getDb();
    const pub = db.prepare('SELECT id, status FROM publicacoes WHERE id=?').get(req.params.id);
    if (!pub) return res.status(404).json({ error: 'Não encontrada.' });
    if (pub.status !== 'enviado')
      return res.status(400).json({ error: 'Publicação não está aguardando aprovação.' });

    const { comentario } = req.body;
    db.prepare(`
      UPDATE publicacoes
      SET status='rejeitado', comentario_rejeicao=?
      WHERE id=?
    `).run(comentario || null, pub.id);
    db.prepare(`INSERT INTO logs (usuario_id, acao, detalhe, ip) VALUES (?,?,?,?)`)
      .run(req.session.usuario.id, 'publicacao_rejeitada', `id=${pub.id}`, req.ip);

    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PATCH /api/admin/publicacoes/:id/destaque
router.patch('/publicacoes/:id/destaque', (req, res) => {
  const { campo, valor } = req.body;
  const camposPermitidos = ['destaque', 'destaque_especial', 'trending'];
  if (!camposPermitidos.includes(campo))
    return res.status(400).json({ error: 'Campo inválido.' });
  try {
    getDb().prepare(`UPDATE publicacoes SET ${campo}=? WHERE id=?`)
      .run(valor ? 1 : 0, req.params.id);
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

/* ── Usuários ─────────────────────────────────────── */

router.get('/usuarios', (req, res) => {
  try {
    const rows = getDb().prepare(`
      SELECT id, username, nome_completo, email, role, ativo, created_at
      FROM   usuarios ORDER BY created_at DESC
    `).all();
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.post('/usuarios', async (req, res) => {
  const { username, password, nome_completo, email, role } = req.body;
  if (!username || !password || !nome_completo || !email)
    return res.status(400).json({ error: 'Todos os campos são obrigatórios.' });
  if (password.length < 8)
    return res.status(400).json({ error: 'Senha deve ter pelo menos 8 caracteres.' });

  try {
    const db = getDb();
    const existe = db.prepare('SELECT id FROM usuarios WHERE username=? OR email=?')
                     .get(username.trim().toLowerCase(), email.trim().toLowerCase());
    if (existe) return res.status(409).json({ error: 'Username ou e-mail já cadastrado.' });

    const hash = await bcrypt.hash(password, 12);
    const result = db.prepare(`
      INSERT INTO usuarios (username, password_hash, nome_completo, email, role)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      username.trim().toLowerCase(), hash,
      nome_completo.trim(), email.trim().toLowerCase(),
      role || 'autor'
    );
    db.prepare(`INSERT INTO logs (usuario_id, acao, detalhe, ip) VALUES (?,?,?,?)`)
      .run(req.session.usuario.id, 'usuario_criado', `id=${result.lastInsertRowid}`, req.ip);
    res.status(201).json({ ok: true, id: result.lastInsertRowid });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

router.patch('/usuarios/:id', async (req, res) => {
  const { nome_completo, email, role, ativo, password } = req.body;
  const db  = getDb();
  const id  = Number(req.params.id);

  if (String(id) === String(req.session.usuario.id) && ativo === 0)
    return res.status(400).json({ error: 'Você não pode desativar sua própria conta.' });

  try {
    const updates = [];
    const params  = [];

    if (nome_completo) { updates.push('nome_completo=?'); params.push(nome_completo.trim()); }
    if (email)         { updates.push('email=?');         params.push(email.trim().toLowerCase()); }
    if (role && ['autor','admin'].includes(role)) { updates.push('role=?'); params.push(role); }
    if (ativo !== undefined) { updates.push('ativo=?'); params.push(ativo ? 1 : 0); }
    if (password) {
      if (password.length < 8)
        return res.status(400).json({ error: 'Senha deve ter pelo menos 8 caracteres.' });
      const hash = await bcrypt.hash(password, 12);
      updates.push('password_hash=?');
      params.push(hash);
    }

    if (!updates.length) return res.status(400).json({ error: 'Nenhum campo para atualizar.' });
    params.push(id);
    db.prepare(`UPDATE usuarios SET ${updates.join(',')} WHERE id=?`).run(...params);

    db.prepare(`INSERT INTO logs (usuario_id, acao, detalhe, ip) VALUES (?,?,?,?)`)
      .run(req.session.usuario.id, 'usuario_atualizado', `id=${id}`, req.ip);
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

/* ── Logs ─────────────────────────────────────────── */

router.get('/logs', (req, res) => {
  try {
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const rows  = getDb().prepare(`
      SELECT l.id, l.acao, l.detalhe, l.ip, l.created_at,
             u.username, u.nome_completo
      FROM   logs l
      LEFT JOIN usuarios u ON u.id = l.usuario_id
      ORDER  BY l.created_at DESC LIMIT ?
    `).all(limit);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
