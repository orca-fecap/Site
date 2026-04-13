const express = require('express');
const router  = express.Router();
const path    = require('path');
const multer  = require('multer');
const { getDb }      = require('../config/db');
const { requireAuth } = require('../middleware/auth');

/* ── Multer: upload de imagens ───────────────────────────────────────────────*/

const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '../../uploads')),
  filename: (req, file, cb) => {
    const ext  = path.extname(file.originalname).toLowerCase();
    const nome = `img_${Date.now()}_${Math.random().toString(36).slice(2)}${ext}`;
    cb(null, nome);
  },
});

const uploadImg = multer({
  storage,
  limits: { fileSize: (Number(process.env.UPLOAD_MAX_MB) || 20) * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    const permitidos = ['image/jpeg','image/png','image/webp','image/svg+xml'];
    cb(null, permitidos.includes(file.mimetype));
  },
});

/* ── Rotas públicas ──────────────────────────────────────────────────────────*/

// GET /api/posts/destaque
router.get('/destaque', (req, res) => {
  try {
    const rows = getDb().prepare(`
      SELECT id, titulo, slug, tipo_editorial, area_tematica,
             imagem_capa, resumo_html, conteudo_html, published_at
      FROM   publicacoes
      WHERE  status = 'publicado' AND destaque = 1
      ORDER  BY published_at DESC LIMIT 6
    `).all();
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/posts/trending
router.get('/trending', (req, res) => {
  try {
    const rows = getDb().prepare(`
      SELECT id, titulo, slug, area_tematica, visualizacoes
      FROM   publicacoes
      WHERE  status = 'publicado' AND trending = 1
      ORDER  BY visualizacoes DESC, published_at DESC LIMIT 5
    `).all();
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/posts/spotlight
router.get('/spotlight', (req, res) => {
  try {
    const row = getDb().prepare(`
      SELECT id, titulo, slug, tipo_editorial, area_tematica,
             imagem_capa, resumo_html, conteudo_html, published_at
      FROM   publicacoes
      WHERE  status = 'publicado' AND destaque_especial = 1
      ORDER  BY published_at DESC LIMIT 1
    `).get();
    res.json(row || {});
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/posts/area/:area
router.get('/area/:area', (req, res) => {
  try {
    const { area } = req.params;
    const { tipo, page = 1 } = req.query;
    const limit  = 12;
    const offset = (Number(page) - 1) * limit;
    let sql    = `SELECT id, titulo, slug, tipo_editorial, subtipo, area_tematica,
                         imagem_capa, resumo_html, conteudo_html, autores_texto, published_at
                  FROM   publicacoes
                  WHERE  status = 'publicado' AND area_tematica = ?`;
    const params = [area];
    if (tipo) { sql += ' AND tipo_editorial = ?'; params.push(tipo); }
    sql += ' ORDER BY published_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);
    const rows  = getDb().prepare(sql).all(...params);
    const total = getDb().prepare(
      `SELECT COUNT(*) as n FROM publicacoes WHERE status='publicado' AND area_tematica=?`
    ).get(area).n;
    res.json({ rows, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

/* ── Rotas protegidas (editor) ───────────────────────────────────────────────*/

// GET /api/posts/meus — publicações do usuário logado
router.get('/meus', requireAuth, (req, res) => {
  try {
    const rows = getDb().prepare(`
      SELECT id, titulo, slug, tipo_editorial, area_tematica, status, created_at, updated_at
      FROM   publicacoes
      WHERE  autor_id = ?
      ORDER  BY updated_at DESC
    `).all(req.session.usuario.id);
    res.json(rows);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/posts/meu/:id — uma publicação do usuário logado (para o editor)
router.get('/meu/:id', requireAuth, (req, res) => {
  try {
    const row = getDb().prepare(`
      SELECT * FROM publicacoes WHERE id = ? AND autor_id = ?
    `).get(req.params.id, req.session.usuario.id);
    if (!row) return res.status(404).json({ error: 'Publicação não encontrada.' });
    res.json(row);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/posts — cria rascunho
router.post('/', requireAuth, (req, res) => {
  const { titulo, tipo_editorial, area_tematica } = req.body;
  if (!titulo || !tipo_editorial || !area_tematica) {
    return res.status(400).json({ error: 'Título, tipo editorial e área são obrigatórios.' });
  }

  // Gera slug único a partir do título
  const slugBase = titulo.toLowerCase()
    .normalize('NFD').replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9\s-]/g, '').trim().replace(/\s+/g, '-');
  const slug = `${slugBase}-${Date.now()}`;

  // Formato A para os três tipos do editor
  const formato = 'A';

  try {
    const result = getDb().prepare(`
      INSERT INTO publicacoes (titulo, slug, tipo_editorial, formato, area_tematica, autor_id)
      VALUES (?, ?, ?, ?, ?, ?)
    `).run(titulo.trim(), slug, tipo_editorial, formato, area_tematica, req.session.usuario.id);
    res.status(201).json({ ok: true, id: result.lastInsertRowid, slug });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// PATCH /api/posts/:id — salva rascunho
router.patch('/:id', requireAuth, (req, res) => {
  try {
    const db  = getDb();
    const pub = db.prepare('SELECT id, status, autor_id FROM publicacoes WHERE id = ?').get(req.params.id);
    if (!pub) return res.status(404).json({ error: 'Publicação não encontrada.' });
    if (pub.autor_id !== req.session.usuario.id) return res.status(403).json({ error: 'Sem permissão.' });
    if (pub.status !== 'rascunho') return res.status(400).json({ error: 'Só é possível editar rascunhos.' });

    const { titulo, subtitulo, tipo_editorial, subtipo, area_tematica, autores_texto, conteudo_html } = req.body;
    db.prepare(`
      UPDATE publicacoes
      SET titulo=?, subtitulo=?, tipo_editorial=?, subtipo=?, area_tematica=?,
          autores_texto=?, conteudo_html=?
      WHERE id=?
    `).run(titulo, subtitulo||null, tipo_editorial, subtipo||null, area_tematica,
           autores_texto||null, conteudo_html||null, req.params.id);
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/posts/:id/enviar — envia para aprovação
router.post('/:id/enviar', requireAuth, (req, res) => {
  try {
    const db  = getDb();
    const pub = db.prepare('SELECT id, status, autor_id, titulo, conteudo_html FROM publicacoes WHERE id = ?').get(req.params.id);
    if (!pub) return res.status(404).json({ error: 'Publicação não encontrada.' });
    if (pub.autor_id !== req.session.usuario.id) return res.status(403).json({ error: 'Sem permissão.' });
    if (pub.status !== 'rascunho') return res.status(400).json({ error: 'Publicação já enviada ou publicada.' });
    if (!pub.conteudo_html || pub.conteudo_html.replace(/<[^>]+>/g,'').trim().length < 50) {
      return res.status(400).json({ error: 'Conteúdo muito curto para envio.' });
    }

    db.prepare(`UPDATE publicacoes SET status='enviado' WHERE id=?`).run(pub.id);
    db.prepare(`INSERT INTO logs (usuario_id, acao, detalhe, ip) VALUES (?,?,?,?)`)
      .run(req.session.usuario.id, 'publicacao_enviada', `id=${pub.id}`, req.ip);

    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/posts/upload-imagem — imagem dentro do conteúdo
router.post('/upload-imagem', requireAuth, uploadImg.single('imagem'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Nenhuma imagem enviada.' });
  // Vincula imagem à publicação na tabela imagens
  try {
    if (req.body.publicacao_id) {
      getDb().prepare(`INSERT INTO imagens (publicacao_id, arquivo) VALUES (?,?)`)
        .run(req.body.publicacao_id, req.file.filename);
    }
    res.json({ ok: true, arquivo: req.file.filename });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// POST /api/posts/:id/capa — imagem de capa
router.post('/:id/capa', requireAuth, uploadImg.single('capa'), (req, res) => {
  if (!req.file) return res.status(400).json({ error: 'Nenhuma imagem enviada.' });
  try {
    const db  = getDb();
    const pub = db.prepare('SELECT id, autor_id FROM publicacoes WHERE id=?').get(req.params.id);
    if (!pub || pub.autor_id !== req.session.usuario.id) return res.status(403).json({ error: 'Sem permissão.' });
    db.prepare(`UPDATE publicacoes SET imagem_capa=? WHERE id=?`).run(req.file.filename, pub.id);
    res.json({ ok: true, arquivo: req.file.filename });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/posts/todas — listagem pública com filtros opcionais
router.get('/todas', (req, res) => {
  try {
    const { tipo, page = 1 } = req.query;
    const limit  = 12;
    const offset = (Number(page) - 1) * limit;
    let sql    = `SELECT id, titulo, slug, tipo_editorial, subtipo, area_tematica,
                         imagem_capa, resumo_html, conteudo_html, autores_texto, published_at
                  FROM   publicacoes
                  WHERE  status = 'publicado'`;
    const params = [];
    if (tipo) { sql += ' AND tipo_editorial = ?'; params.push(tipo); }
    sql += ' ORDER BY published_at DESC LIMIT ? OFFSET ?';
    params.push(limit, offset);
    const rows  = getDb().prepare(sql).all(...params);
    let countSql = `SELECT COUNT(*) as n FROM publicacoes WHERE status='publicado'`;
    const countParams = [];
    if (tipo) { countSql += ' AND tipo_editorial = ?'; countParams.push(tipo); }
    const total = getDb().prepare(countSql).get(...countParams).n;
    res.json({ rows, total, page: Number(page), pages: Math.ceil(total / limit) });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

// GET /api/posts/:slug — publicação pública (incrementa visualizações)
router.get('/:slug', (req, res) => {
  try {
    const db  = getDb();
    const row = db.prepare(`SELECT * FROM publicacoes WHERE slug=? AND status='publicado'`).get(req.params.slug);
    if (!row) return res.status(404).json({ error: 'Publicação não encontrada.' });
    db.prepare(`UPDATE publicacoes SET visualizacoes=visualizacoes+1 WHERE id=?`).run(row.id);
    res.json(row);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
