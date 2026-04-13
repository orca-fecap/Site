/**
 * ORCA — Admin Controller
 * Gestão de usuários (criar, listar, ativar/desativar)
 */

const bcrypt    = require('bcryptjs');
const { getDb } = require('../config/db');

/* ─── GET /api/admin/usuarios ────────────────────────────────── */

function listarUsuarios(req, res) {
  try {
    const db = getDb();
    const rows = db.prepare(`
      SELECT id, username, nome_completo, email, role, ativo, created_at
      FROM usuarios
      ORDER BY created_at DESC
    `).all();
    return res.json(rows);
  } catch (err) {
    console.error('[listarUsuarios]', err);
    return res.status(500).json({ error: 'Erro interno.' });
  }
}

/* ─── POST /api/admin/usuarios ───────────────────────────────── */

async function criarUsuario(req, res) {
  const { username, password, nome_completo, email, role } = req.body;

  // Validação básica
  const erros = [];
  if (!username || username.trim().length < 3)       erros.push('Username deve ter pelo menos 3 caracteres.');
  if (!password || password.length < 8)              erros.push('Senha deve ter pelo menos 8 caracteres.');
  if (!nome_completo || !nome_completo.trim())       erros.push('Nome completo é obrigatório.');
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) erros.push('E-mail inválido.');
  if (role && !['autor', 'admin'].includes(role))    erros.push('Role inválida.');

  if (erros.length) return res.status(400).json({ error: erros.join(' ') });

  const db = getDb();

  try {
    // Verifica duplicidade
    const existente = db.prepare('SELECT id FROM usuarios WHERE username = ? OR email = ?')
                        .get(username.trim().toLowerCase(), email.trim().toLowerCase());
    if (existente) {
      return res.status(409).json({ error: 'Username ou e-mail já cadastrado.' });
    }

    const hash = await bcrypt.hash(password, 12);

    const result = db.prepare(`
      INSERT INTO usuarios (username, password_hash, nome_completo, email, role)
      VALUES (?, ?, ?, ?, ?)
    `).run(
      username.trim().toLowerCase(),
      hash,
      nome_completo.trim(),
      email.trim().toLowerCase(),
      role || 'autor'
    );

    // Log
    db.prepare(`INSERT INTO logs (usuario_id, acao, detalhe, ip) VALUES (?, ?, ?, ?)`)
      .run(req.session.usuario.id, 'usuario_criado', `id=${result.lastInsertRowid}`, req.ip);

    return res.status(201).json({ ok: true, id: result.lastInsertRowid });

  } catch (err) {
    console.error('[criarUsuario]', err);
    return res.status(500).json({ error: 'Erro interno.' });
  }
}

/* ─── PATCH /api/admin/usuarios/:id ─────────────────────────── */

async function atualizarUsuario(req, res) {
  const { id } = req.params;
  const { nome_completo, email, role, ativo, password } = req.body;
  const db = getDb();

  try {
    const usuario = db.prepare('SELECT id FROM usuarios WHERE id = ?').get(id);
    if (!usuario) return res.status(404).json({ error: 'Usuário não encontrado.' });

    // Impede admin de se auto-desativar
    if (String(id) === String(req.session.usuario.id) && ativo === 0) {
      return res.status(400).json({ error: 'Você não pode desativar sua própria conta.' });
    }

    const updates = [];
    const params  = [];

    if (nome_completo) { updates.push('nome_completo = ?'); params.push(nome_completo.trim()); }
    if (email)         { updates.push('email = ?');         params.push(email.trim().toLowerCase()); }
    if (role && ['autor','admin'].includes(role)) { updates.push('role = ?'); params.push(role); }
    if (ativo !== undefined) { updates.push('ativo = ?'); params.push(ativo ? 1 : 0); }

    if (password) {
      if (password.length < 8) return res.status(400).json({ error: 'Senha deve ter pelo menos 8 caracteres.' });
      const hash = await bcrypt.hash(password, 12);
      updates.push('password_hash = ?');
      params.push(hash);
    }

    if (!updates.length) return res.status(400).json({ error: 'Nenhum campo para atualizar.' });

    params.push(id);
    db.prepare(`UPDATE usuarios SET ${updates.join(', ')} WHERE id = ?`).run(...params);

    db.prepare(`INSERT INTO logs (usuario_id, acao, detalhe, ip) VALUES (?, ?, ?, ?)`)
      .run(req.session.usuario.id, 'usuario_atualizado', `id=${id}`, req.ip);

    return res.json({ ok: true });

  } catch (err) {
    console.error('[atualizarUsuario]', err);
    return res.status(500).json({ error: 'Erro interno.' });
  }
}

/* ─── GET /api/admin/logs ────────────────────────────────────── */

function listarLogs(req, res) {
  try {
    const db   = getDb();
    const limit = Math.min(Number(req.query.limit) || 100, 500);
    const rows = db.prepare(`
      SELECT l.id, l.acao, l.detalhe, l.ip, l.created_at,
             u.username, u.nome_completo
      FROM logs l
      LEFT JOIN usuarios u ON u.id = l.usuario_id
      ORDER BY l.created_at DESC
      LIMIT ?
    `).all(limit);
    return res.json(rows);
  } catch (err) {
    console.error('[listarLogs]', err);
    return res.status(500).json({ error: 'Erro interno.' });
  }
}

module.exports = { listarUsuarios, criarUsuario, atualizarUsuario, listarLogs };
