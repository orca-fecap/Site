require('dotenv').config();

const express     = require('express');
const session     = require('express-session');
const path        = require('path');
const SQLiteStore = require('connect-sqlite3')(session);
const { getDb }   = require('./config/db');

const app  = express();
const PORT = process.env.PORT || 3000;

// ─── Middlewares globais ───────────────────────────────────────────────────────

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

if (process.env.NODE_ENV === 'production') {
  app.set('trust proxy', 1);
}

// ─── Sessões ──────────────────────────────────────────────────────────────────

app.use(session({
  store: new SQLiteStore({
    db: 'sessions.db',
    dir: path.join(__dirname, '../database'),
  }),
  secret: process.env.SESSION_SECRET || 'dev-secret-troque-em-producao',
  resave: false,
  saveUninitialized: false,
  name: 'orca.sid',
  cookie: {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    maxAge: 30 * 60 * 1000, // 30 minutos
  },
}));

// ─── Arquivos estáticos ────────────────────────────────────────────────────────

app.use(express.static(path.join(__dirname, '../client')));
app.use('/uploads', express.static(path.join(__dirname, '../uploads')));

// ─── Rotas de páginas (URLs limpas) ───────────────────────────────────────────

app.get('/login',           (req, res) => res.sendFile(path.join(__dirname, '../client/login.html')));
app.get('/publicacoes',     (req, res) => res.sendFile(path.join(__dirname, '../client/publicacoes.html')));
app.get('/publicacoes/*',   (req, res) => res.sendFile(path.join(__dirname, '../client/publicacoes.html')));
app.get('/membros',         (req, res) => res.sendFile(path.join(__dirname, '../client/membros.html')));
app.get('/editor',          (req, res) => res.sendFile(path.join(__dirname, '../client/editor.html')));
app.get('/admin',           (req, res) => res.sendFile(path.join(__dirname, '../client/admin.html')));
app.get('/sobre-nos',           (req, res) => res.sendFile(path.join(__dirname, '../client/sobre-nos.html')));
app.get('/sobre-nos/*',   (req, res) => res.sendFile(path.join(__dirname, '../client/sobre-nos.html')));


// ─── Rotas da API ─────────────────────────────────────────────────────────────

app.use('/api/auth',    require('./routes/auth'));
app.use('/api/posts',   require('./routes/posts'));
app.use('/api/members', require('./routes/members'));
app.use('/api/admin',   require('./routes/admin'));

// ─── Fallback SPA ─────────────────────────────────────────────────────────────

app.get('*', (req, res) => {
  res.sendFile(path.join(__dirname, '../client/index.html'));
});

// ─── Inicialização ────────────────────────────────────────────────────────────

app.listen(PORT, () => {
  const db = getDb();

  if (process.env.NODE_ENV !== 'production') {
    const bcrypt = require('bcryptjs');
    const existe = db.prepare("SELECT id FROM usuarios WHERE username = 'admin'").get();
    if (!existe) {
      const hash = bcrypt.hashSync('orca@2025', 12);
      db.prepare(`
        INSERT INTO usuarios (username, password_hash, nome_completo, email, role)
        VALUES ('admin', ?, 'Administrador ORCA', 'admin@orca.com', 'admin')
      `).run(hash);
      console.log('  👤 Admin criado → user: admin | senha: orca@2025');
      console.log('  ⚠️  Troque a senha antes de ir para produção.');
    }
  }

  console.log(`\n🐋 ORCA rodando em http://localhost:${PORT}`);
  console.log(`   Ambiente: ${process.env.NODE_ENV || 'development'}\n`);
});