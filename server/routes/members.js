const express  = require('express');
const router   = express.Router();
const path     = require('path');
const multer   = require('multer');
const { getDb }                     = require('../config/db');
const { requireAuth, requireAdmin } = require('../middleware/auth');

/* ── Multer: upload de foto ──────────────────────────── */
const storage = multer.diskStorage({
  destination: (req, file, cb) => cb(null, path.join(__dirname, '../../uploads')),
  filename:    (req, file, cb) => {
    const ext  = path.extname(file.originalname).toLowerCase();
    const nome = `membro_${Date.now()}_${Math.random().toString(36).slice(2)}${ext}`;
    cb(null, nome);
  },
});
const uploadFoto = multer({
  storage,
  limits:     { fileSize: 5 * 1024 * 1024 },
  fileFilter: (req, file, cb) => {
    cb(null, ['image/jpeg','image/png','image/webp'].includes(file.mimetype));
  },
});

/* ────────────────────────────────────────────────────────
   ATENÇÃO: /upload-foto DEVE vir antes de /:id e de POST /
   pelo mesmo motivo do posts.js — segmentos literais primeiro.
──────────────────────────────────────────────────────── */

/* POST /api/members/upload-foto */
router.post(
  '/upload-foto',
  requireAuth, requireAdmin,
  uploadFoto.single('foto'),
  (req, res) => {
    if (!req.file) return res.status(400).json({ error: 'Nenhuma imagem enviada.' });
    res.json({ ok: true, arquivo: req.file.filename });
  }
);

/* GET /api/members — público, todos os membros ativos */
router.get('/', (req, res) => {
  try {
    // Inclui ativo=0 apenas se query ?todos=1 (uso interno futuro)
    const somenteAtivos = req.query.todos !== '1';
    const sql = `
      SELECT id, nome, foto, curso, area_principal, outras_areas,
             cargo_producao, cargo_gestao, redes_sociais, ordem, ativo
      FROM   membros
      ${somenteAtivos ? 'WHERE ativo = 1' : ''}
      ORDER BY
        CASE cargo_gestao
          WHEN 'Presidente'      THEN 0
          WHEN 'Vice-Presidente' THEN 1
          WHEN 'Líder de Área'   THEN 2
          ELSE 3
        END,
        area_principal, ordem, nome
    `;
    const rows = getDb().prepare(sql).all();

    const membros = rows.map(m => ({
      ...m,
      outras_areas:  m.outras_areas  ? JSON.parse(m.outras_areas)  : [],
      redes_sociais: m.redes_sociais ? JSON.parse(m.redes_sociais) : {},
    }));

    res.json(membros);
  } catch (err) { res.status(500).json({ error: err.message }); }
});

/* POST /api/members — cria membro (admin) */
router.post('/', requireAuth, requireAdmin, (req, res) => {
  const { nome, foto, curso, area_principal, outras_areas,
          cargo_producao, cargo_gestao, redes_sociais, ordem } = req.body;

  if (!nome || !area_principal) {
    return res.status(400).json({ error: 'Nome e área principal são obrigatórios.' });
  }

  try {
    const result = getDb().prepare(`
      INSERT INTO membros
        (nome, foto, curso, area_principal, outras_areas,
         cargo_producao, cargo_gestao, redes_sociais, ordem, ativo)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1)
    `).run(
      nome.trim(),
      foto           || null,
      curso          || null,
      area_principal.trim(),
      outras_areas   ? JSON.stringify(outras_areas)  : null,
      cargo_producao || null,
      cargo_gestao   || null,
      redes_sociais  ? JSON.stringify(redes_sociais) : null,
      ordem ?? 0
    );
    res.status(201).json({ ok: true, id: result.lastInsertRowid });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

/* PATCH /api/members/:id — atualiza membro (admin) */
router.patch('/:id', requireAuth, requireAdmin, (req, res) => {
  const campos  = ['nome','foto','curso','area_principal','outras_areas',
                   'cargo_producao','cargo_gestao','redes_sociais','ordem','ativo'];
  const updates = [];
  const params  = [];

  campos.forEach(c => {
    if (req.body[c] !== undefined) {
      updates.push(`${c} = ?`);
      const val = (c === 'outras_areas' || c === 'redes_sociais') && typeof req.body[c] !== 'string'
        ? JSON.stringify(req.body[c])
        : req.body[c];
      params.push(val);
    }
  });

  if (!updates.length) return res.status(400).json({ error: 'Nenhum campo enviado.' });
  params.push(req.params.id);

  try {
    getDb().prepare(`UPDATE membros SET ${updates.join(', ')} WHERE id = ?`).run(...params);
    res.json({ ok: true });
  } catch (err) { res.status(500).json({ error: err.message }); }
});

module.exports = router;
