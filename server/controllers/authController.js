/**
 * ORCA — Auth Controller
 * Login, logout, recuperação de senha
 */

const bcrypt    = require('bcryptjs');
const { v4: uuidv4 } = require('uuid');
const nodemailer = require('nodemailer');
const { getDb } = require('../config/db');

/* ─── Helpers ─────────────────────────────────────────────────── */

function registrarLog(db, usuario_id, acao, detalhe, ip) {
  try {
    db.prepare(`
      INSERT INTO logs (usuario_id, acao, detalhe, ip)
      VALUES (?, ?, ?, ?)
    `).run(usuario_id ?? null, acao, detalhe ?? null, ip ?? null);
  } catch (_) { /* logs nunca devem derrubar a requisição */ }
}

function criarTransporter() {
  return nodemailer.createTransport({
    host:   process.env.MAIL_HOST,
    port:   Number(process.env.MAIL_PORT) || 587,
    secure: false,
    auth: {
      user: process.env.MAIL_USER,
      pass: process.env.MAIL_PASS,
    },
  });
}

/* ─── POST /api/auth/login ────────────────────────────────────── */

async function login(req, res) {
  const { username, password } = req.body;
  const ip = req.ip;

  if (!username || !password) {
    return res.status(400).json({ error: 'Usuário e senha são obrigatórios.' });
  }

  const db = getDb();

  try {
    const usuario = db.prepare(`
      SELECT id, username, password_hash, nome_completo, email, role, ativo
      FROM usuarios
      WHERE username = ?
    `).get(username.trim().toLowerCase());

    // Usuário não encontrado — mensagem genérica (evita enumeração)
    if (!usuario) {
      registrarLog(db, null, 'login_falha', `username não encontrado: ${username}`, ip);
      return res.status(401).json({ error: 'Usuário ou senha incorretos.' });
    }

    // Conta desativada
    if (!usuario.ativo) {
      registrarLog(db, usuario.id, 'login_falha', 'conta desativada', ip);
      return res.status(403).json({ error: 'Conta desativada. Contate o administrador.' });
    }

    // Verifica senha
    const senhaCorreta = await bcrypt.compare(password, usuario.password_hash);
    if (!senhaCorreta) {
      registrarLog(db, usuario.id, 'login_falha', 'senha incorreta', ip);
      return res.status(401).json({ error: 'Usuário ou senha incorretos.' });
    }

    // Regenera sessão antes de gravar dados (proteção contra fixação de sessão)
    req.session.regenerate((err) => {
      if (err) return res.status(500).json({ error: 'Erro ao criar sessão.' });

      req.session.usuario = {
        id:            usuario.id,
        username:      usuario.username,
        nome_completo: usuario.nome_completo,
        email:         usuario.email,
        role:          usuario.role,
      };

      registrarLog(db, usuario.id, 'login', null, ip);

      return res.json({
        ok:      true,
        usuario: req.session.usuario,
        redirect: usuario.role === 'admin' ? '/admin' : '/editor',
      });
    });

  } catch (err) {
    console.error('[login]', err);
    return res.status(500).json({ error: 'Erro interno.' });
  }
}

/* ─── POST /api/auth/logout ───────────────────────────────────── */

function logout(req, res) {
  const id = req.session.usuario?.id;
  const db = getDb();

  req.session.destroy((err) => {
    if (err) console.error('[logout]', err);
    registrarLog(db, id, 'logout', null, req.ip);
    res.clearCookie('connect.sid');
    return res.json({ ok: true });
  });
}

/* ─── GET /api/auth/me ────────────────────────────────────────── */

function me(req, res) {
  if (req.session?.usuario) {
    return res.json({ autenticado: true, usuario: req.session.usuario });
  }
  return res.json({ autenticado: false });
}

/* ─── POST /api/auth/recuperar ───────────────────────────────── */

async function solicitarRecuperacao(req, res) {
  const { email } = req.body;
  if (!email) return res.status(400).json({ error: 'E-mail obrigatório.' });

  const db = getDb();

  try {
    const usuario = db.prepare('SELECT id FROM usuarios WHERE email = ? AND ativo = 1').get(email.trim().toLowerCase());

    // Resposta genérica — não revela se o e-mail existe
    if (!usuario) {
      return res.json({ ok: true, mensagem: 'Se esse e-mail estiver cadastrado, você receberá o link em breve.' });
    }

    const token     = uuidv4();
    const expiraEm  = new Date(Date.now() + 30 * 60 * 1000).toISOString(); // 30 min

    db.prepare(`
      UPDATE usuarios
      SET token_recuperacao = ?, token_recuperacao_expira = ?
      WHERE id = ?
    `).run(token, expiraEm, usuario.id);

    // Tenta enviar e-mail (falha silenciosa em dev se não configurado)
    try {
      const transporter = criarTransporter();
      const link = `${process.env.APP_URL || 'http://localhost:3000'}/redefinir-senha?token=${token}`;

      await transporter.sendMail({
        from:    process.env.MAIL_FROM,
        to:      email,
        subject: 'ORCA — Redefinição de senha',
        html: `
          <p>Você solicitou a redefinição de senha.</p>
          <p><a href="${link}">Clique aqui para redefinir sua senha</a></p>
          <p>Este link expira em 30 minutos.</p>
          <p>Se não foi você, ignore este e-mail.</p>
        `,
      });
    } catch (mailErr) {
      console.warn('[recuperar] falha ao enviar e-mail:', mailErr.message);
    }

    registrarLog(db, usuario.id, 'recuperacao_solicitada', null, req.ip);
    return res.json({ ok: true, mensagem: 'Se esse e-mail estiver cadastrado, você receberá o link em breve.' });

  } catch (err) {
    console.error('[recuperar]', err);
    return res.status(500).json({ error: 'Erro interno.' });
  }
}

/* ─── POST /api/auth/redefinir ───────────────────────────────── */

async function redefinirSenha(req, res) {
  const { token, novaSenha } = req.body;
  if (!token || !novaSenha) {
    return res.status(400).json({ error: 'Token e nova senha são obrigatórios.' });
  }
  if (novaSenha.length < 8) {
    return res.status(400).json({ error: 'A senha deve ter pelo menos 8 caracteres.' });
  }

  const db = getDb();

  try {
    const usuario = db.prepare(`
      SELECT id, token_recuperacao_expira
      FROM usuarios
      WHERE token_recuperacao = ?
    `).get(token);

    if (!usuario) {
      return res.status(400).json({ error: 'Token inválido ou já utilizado.' });
    }

    if (new Date(usuario.token_recuperacao_expira) < new Date()) {
      return res.status(400).json({ error: 'Token expirado. Solicite um novo link.' });
    }

    const hash = await bcrypt.hash(novaSenha, 12);

    db.prepare(`
      UPDATE usuarios
      SET password_hash = ?, token_recuperacao = NULL, token_recuperacao_expira = NULL
      WHERE id = ?
    `).run(hash, usuario.id);

    registrarLog(db, usuario.id, 'senha_redefinida', null, req.ip);
    return res.json({ ok: true, mensagem: 'Senha redefinida com sucesso.' });

  } catch (err) {
    console.error('[redefinir]', err);
    return res.status(500).json({ error: 'Erro interno.' });
  }
}

module.exports = { login, logout, me, solicitarRecuperacao, redefinirSenha };
