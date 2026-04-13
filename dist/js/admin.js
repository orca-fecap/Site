/* =====================================================
   ORCA — admin.js
   ===================================================== */

/* ── Estado global ────────────────────────────────── */
let filtroStatusAtual = '';
let publicacaoEmRevisao = null;
let usuarioEmEdicao = null;

/* ── Init ─────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', async () => {
  await verificarAuth();
  iniciarNav();
  iniciarModais();
  iniciarLogout();
  iniciarSidebarMobile();
  carregarPublicacoes();
});

/* ── Auth ─────────────────────────────────────────── */
async function verificarAuth() {
  try {
    const res  = await fetch('/api/auth/me');
    const data = await res.json();
    if (!data.autenticado || data.usuario.role !== 'admin') {
      window.location.href = '/login';
      return;
    }
    document.getElementById('admin-user-info')
      .querySelector('.admin-sidebar__user-name').textContent = data.usuario.nome_completo;
  } catch (_) {
    window.location.href = '/login';
  }
}

/* ── Navegação ────────────────────────────────────── */
function iniciarNav() {
  document.querySelectorAll('.admin-nav__item').forEach(btn => {
    btn.addEventListener('click', () => {
      const sec = btn.dataset.section;
      document.querySelectorAll('.admin-nav__item').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      document.querySelectorAll('.admin-section').forEach(s => s.classList.remove('active'));
      document.getElementById(`section-${sec}`).classList.add('active');
      document.getElementById('admin-page-title').textContent =
        btn.textContent.trim().replace(/\d+$/, '').trim();
      if (sec === 'publicacoes') carregarPublicacoes();
      if (sec === 'usuarios')    carregarUsuarios();
      if (sec === 'logs')        carregarLogs();
      if (sec === 'membros')     carregarMembros();
      document.getElementById('admin-sidebar').classList.remove('open');
    });
  });
}

/* ── Filtros ──────────────────────────────────────── */
document.querySelectorAll('.admin-filter').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.admin-filter').forEach(b => b.classList.remove('active'));
    btn.classList.add('active');
    filtroStatusAtual = btn.dataset.status;
    carregarPublicacoes();
  });
});

/* ── Helpers ──────────────────────────────────────── */
function formatarData(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('pt-BR', { day:'2-digit', month:'short', year:'numeric' });
}

function statusBadge(status) {
  const labels = { publicado:'Publicada', enviado:'Aguardando', rascunho:'Rascunho', aprovado:'Aprovado', rejeitado:'Rejeitado' };
  return `<span class="status-badge status-badge--${status}">${labels[status] || status}</span>`;
}

function truncar(texto, n = 200) {
  if (!texto) return '—';
  const limpo = texto.replace(/<[^>]+>/g, '');
  return limpo.length > n ? limpo.slice(0, n) + '…' : limpo;
}

/* ── Publicações ──────────────────────────────────── */
async function carregarPublicacoes() {
  const tbody = document.getElementById('tbody-publicacoes');
  tbody.innerHTML = '<tr><td colspan="7" class="admin-table__empty">Carregando...</td></tr>';

  try {
    const url = filtroStatusAtual
      ? `/api/admin/publicacoes?status=${filtroStatusAtual}`
      : '/api/admin/publicacoes';
    const res  = await fetch(url);
    const rows = await res.json();

    const pendentes = rows.filter(r => r.status === 'enviado').length;
    const badge = document.getElementById('badge-pendentes');
    badge.textContent = pendentes;
    badge.style.display = pendentes > 0 ? 'inline' : 'none';

    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="admin-table__empty">Nenhuma publicação encontrada.</td></tr>';
      return;
    }

    tbody.innerHTML = rows.map(p => `
      <tr>
        <td><strong>${p.titulo}</strong></td>
        <td>${p.tipo_editorial}</td>
        <td>${p.area_tematica}</td>
        <td>${p.autor_nome || '—'}</td>
        <td>${statusBadge(p.status)}</td>
        <td>${formatarData(p.updated_at)}</td>
        <td>
          <div class="admin-table__actions">
            <button class="btn btn--outline btn--sm" data-action="revisar" data-id="${p.id}">Revisar</button>
            ${p.status === 'enviado' ? `<button class="btn btn--primary btn--sm" data-action="aprovar" data-id="${p.id}">Aprovar</button>` : ''}
          </div>
        </td>
      </tr>
    `).join('');

    // Eventos via addEventListener — sem onclick inline
    tbody.querySelectorAll('[data-action="revisar"]').forEach(btn => {
      btn.addEventListener('click', () => abrirModalPublicacao(Number(btn.dataset.id)));
    });
    tbody.querySelectorAll('[data-action="aprovar"]').forEach(btn => {
      btn.addEventListener('click', () => aprovarPublicacao(Number(btn.dataset.id)));
    });

  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" class="admin-table__empty">Erro: ${err.message}</td></tr>`;
  }
}

async function abrirModalPublicacao(id) {
  try {
    const res = await fetch(`/api/admin/publicacoes/${id}`);
    const pub = await res.json();
    publicacaoEmRevisao = pub;

    document.getElementById('modal-pub-titulo').textContent = pub.titulo;
    document.getElementById('modal-pub-meta').innerHTML = [
      { label: 'Tipo',   value: pub.tipo_editorial },
      { label: 'Área',   value: pub.area_tematica },
      { label: 'Autor',  value: pub.autor_nome || '—' },
      { label: 'Status', value: statusBadge(pub.status) },
      { label: 'Criado', value: formatarData(pub.created_at) },
    ].map(i => `
      <div class="modal-pub-meta__item">
        <span class="modal-pub-meta__label">${i.label}</span>
        <span class="modal-pub-meta__value">${i.value}</span>
      </div>
    `).join('');

    document.getElementById('modal-pub-preview').innerHTML =
      pub.conteudo_html || pub.resumo_html
        ? (pub.conteudo_html || pub.resumo_html)
        : '<p><em>Sem prévia disponível.</em></p>';

    const footer = document.getElementById('modal-pub-acoes');
    footer.innerHTML = '';

    if (pub.status === 'enviado') {
      const btnRejeitar = document.createElement('button');
      btnRejeitar.className = 'btn btn--outline btn--sm';
      btnRejeitar.textContent = 'Rejeitar';
      btnRejeitar.addEventListener('click', abrirModalRejeitar);

      const btnAprovar = document.createElement('button');
      btnAprovar.className = 'btn btn--primary btn--sm';
      btnAprovar.textContent = 'Aprovar e publicar';
      btnAprovar.addEventListener('click', () => aprovarPublicacao(pub.id, true));

      footer.appendChild(btnRejeitar);
      footer.appendChild(btnAprovar);

    } else if (pub.status === 'publicado') {
      [
        { label: pub.destaque         ? 'Remover destaque'         : 'Marcar como destaque',         campo: 'destaque' },
        { label: pub.destaque_especial ? 'Remover destaque especial' : 'Marcar destaque especial',    campo: 'destaque_especial' },
        { label: pub.trending          ? 'Remover de Em Alta'        : 'Marcar como Em Alta',         campo: 'trending' },
      ].forEach(({ label, campo }) => {
        const btn = document.createElement('button');
        btn.className = 'btn btn--outline btn--sm';
        btn.textContent = label;
        btn.addEventListener('click', () => toggleDestaque(pub.id, campo));
        footer.appendChild(btn);
      });
    }

    abrirModal('modal-publicacao');
  } catch (err) {
    alert('Erro ao carregar publicação: ' + err.message);
  }
}

async function aprovarPublicacao(id, fechar = false) {
  try {
    const res  = await fetch(`/api/admin/publicacoes/${id}/aprovar`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    if (fechar) fecharModalId('modal-publicacao');
    carregarPublicacoes();
  } catch (err) {
    alert('Erro: ' + err.message);
  }
}

function abrirModalRejeitar() {
  document.getElementById('textarea-rejeicao').value = '';
  abrirModal('modal-rejeitar');
}

document.getElementById('btn-confirmar-rejeicao').addEventListener('click', async () => {
  if (!publicacaoEmRevisao) return;
  const comentario = document.getElementById('textarea-rejeicao').value.trim();
  try {
    const res  = await fetch(`/api/admin/publicacoes/${publicacaoEmRevisao.id}/rejeitar`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ comentario }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    fecharModalId('modal-rejeitar');
    fecharModalId('modal-publicacao');
    carregarPublicacoes();
  } catch (err) {
    alert('Erro: ' + err.message);
  }
});

async function toggleDestaque(id, campo) {
  const pub = publicacaoEmRevisao;
  const novoValor = pub[campo] ? 0 : 1;
  try {
    const res  = await fetch(`/api/admin/publicacoes/${id}/destaque`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ campo, valor: novoValor }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    fecharModalId('modal-publicacao');
    carregarPublicacoes();
  } catch (err) {
    alert('Erro: ' + err.message);
  }
}

/* ── Usuários ─────────────────────────────────────── */
async function carregarUsuarios() {
  const tbody = document.getElementById('tbody-usuarios');
  tbody.innerHTML = '<tr><td colspan="7" class="admin-table__empty">Carregando...</td></tr>';
  try {
    const res  = await fetch('/api/admin/usuarios');
    const rows = await res.json();
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="admin-table__empty">Nenhum usuário.</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(u => `
      <tr>
        <td><strong>${u.nome_completo}</strong></td>
        <td>${u.username}</td>
        <td>${u.email}</td>
        <td><span class="status-badge status-badge--${u.role === 'admin' ? 'aprovado' : 'rascunho'}">${u.role}</span></td>
        <td><span class="status-badge status-badge--${u.ativo ? 'publicado' : 'rejeitado'}">${u.ativo ? 'Ativo' : 'Inativo'}</span></td>
        <td>${formatarData(u.created_at)}</td>
        <td>
          <div class="admin-table__actions">
            <button class="btn btn--outline btn--sm" data-action="editar" data-id="${u.id}">Editar</button>
            <button class="btn btn--outline btn--sm" data-action="toggle" data-id="${u.id}" data-ativo="${u.ativo}">
              ${u.ativo ? 'Desativar' : 'Ativar'}
            </button>
          </div>
        </td>
      </tr>
    `).join('');

    // Guarda dados dos usuários para o modal de edição
    const usuariosMap = {};
    rows.forEach(u => usuariosMap[u.id] = u);

    tbody.querySelectorAll('[data-action="editar"]').forEach(btn => {
      btn.addEventListener('click', () => abrirModalUsuario(usuariosMap[Number(btn.dataset.id)]));
    });
    tbody.querySelectorAll('[data-action="toggle"]').forEach(btn => {
      btn.addEventListener('click', () => toggleUsuario(Number(btn.dataset.id), Number(btn.dataset.ativo)));
    });

  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" class="admin-table__empty">Erro: ${err.message}</td></tr>`;
  }
}

document.getElementById('btn-novo-usuario').addEventListener('click', () => {
  usuarioEmEdicao = null;
  document.getElementById('modal-user-titulo').textContent = 'Novo usuário';
  document.getElementById('user-nome').value     = '';
  document.getElementById('user-username').value = '';
  document.getElementById('user-email').value    = '';
  document.getElementById('user-senha').value    = '';
  document.getElementById('user-role').value     = 'autor';
  document.getElementById('user-username').disabled = false;
  document.getElementById('user-senha-hint').style.display = 'none';
  document.getElementById('modal-user-alert').textContent  = '';
  abrirModal('modal-usuario');
});

function abrirModalUsuario(usuario) {
  usuarioEmEdicao = usuario;
  document.getElementById('modal-user-titulo').textContent  = 'Editar usuário';
  document.getElementById('user-nome').value      = usuario.nome_completo;
  document.getElementById('user-username').value  = usuario.username;
  document.getElementById('user-username').disabled = true;
  document.getElementById('user-email').value     = usuario.email;
  document.getElementById('user-senha').value     = '';
  document.getElementById('user-role').value      = usuario.role;
  document.getElementById('user-senha-hint').style.display = '';
  document.getElementById('modal-user-alert').textContent  = '';
  abrirModal('modal-usuario');
}

document.getElementById('btn-salvar-usuario').addEventListener('click', async () => {
  const alerta = document.getElementById('modal-user-alert');
  alerta.textContent = '';
  const body = {
    nome_completo: document.getElementById('user-nome').value.trim(),
    email:         document.getElementById('user-email').value.trim(),
    role:          document.getElementById('user-role').value,
  };
  const senha = document.getElementById('user-senha').value;
  if (senha) body.password = senha;
  try {
    let res;
    if (usuarioEmEdicao) {
      res = await fetch(`/api/admin/usuarios/${usuarioEmEdicao.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } else {
      body.username = document.getElementById('user-username').value.trim();
      if (!senha) { alerta.textContent = 'Senha obrigatória para novo usuário.'; return; }
      res = await fetch('/api/admin/usuarios', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    }
    const data = await res.json();
    if (!res.ok) { alerta.textContent = data.error; return; }
    fecharModalId('modal-usuario');
    carregarUsuarios();
  } catch (_) {
    alerta.textContent = 'Erro de conexão.';
  }
});

async function toggleUsuario(id, ativoAtual) {
  try {
    const res  = await fetch(`/api/admin/usuarios/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ativo: ativoAtual ? 0 : 1 }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    carregarUsuarios();
  } catch (err) {
    alert('Erro: ' + err.message);
  }
}

/* ── Logs ─────────────────────────────────────────── */
async function carregarLogs() {
  const tbody = document.getElementById('tbody-logs');
  tbody.innerHTML = '<tr><td colspan="5" class="admin-table__empty">Carregando...</td></tr>';
  try {
    const res  = await fetch('/api/admin/logs?limit=100');
    const rows = await res.json();
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="5" class="admin-table__empty">Nenhum log.</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(l => `
      <tr>
        <td><strong>${l.acao}</strong></td>
        <td>${l.username || '—'}</td>
        <td>${l.detalhe || '—'}</td>
        <td>${l.ip || '—'}</td>
        <td>${formatarData(l.created_at)}</td>
      </tr>
    `).join('');
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="5" class="admin-table__empty">Erro: ${err.message}</td></tr>`;
  }
}

document.getElementById('btn-refresh-logs').addEventListener('click', carregarLogs);

/* ── Membros ──────────────────────────────────────── */

let membroEmEdicao = null;
let fotoMembroFile = null;

async function carregarMembros() {
  const tbody = document.getElementById('tbody-membros');
  tbody.innerHTML = '<tr><td colspan="7" class="admin-table__empty">Carregando...</td></tr>';
  try {
    const res  = await fetch('/api/members');
    const rows = await res.json();
    if (!rows.length) {
      tbody.innerHTML = '<tr><td colspan="7" class="admin-table__empty">Nenhum membro cadastrado.</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(m => `
      <tr>
        <td><strong>${m.nome}</strong></td>
        <td>${m.area_principal}</td>
        <td>${m.cargo_gestao || '—'}</td>
        <td>${m.cargo_producao || '—'}</td>
        <td>${m.curso || '—'}</td>
        <td>${m.ordem}</td>
        <td>
          <div class="admin-table__actions">
            <button class="btn btn--outline btn--sm" data-action="editar-membro" data-id="${m.id}">Editar</button>
            <button class="btn btn--outline btn--sm" data-action="toggle-membro" data-id="${m.id}" data-ativo="${m.ativo}">
              ${m.ativo ? 'Desativar' : 'Ativar'}
            </button>
          </div>
        </td>
      </tr>
    `).join('');

    const membrosMap = {};
    rows.forEach(m => membrosMap[m.id] = m);

    tbody.querySelectorAll('[data-action="editar-membro"]').forEach(btn => {
      btn.addEventListener('click', () => abrirModalMembro(membrosMap[Number(btn.dataset.id)]));
    });
    tbody.querySelectorAll('[data-action="toggle-membro"]').forEach(btn => {
      btn.addEventListener('click', () => toggleMembro(Number(btn.dataset.id), Number(btn.dataset.ativo)));
    });
  } catch (err) {
    tbody.innerHTML = `<tr><td colspan="7" class="admin-table__empty">Erro: ${err.message}</td></tr>`;
  }
}

document.getElementById('btn-novo-membro').addEventListener('click', () => {
  membroEmEdicao = null;
  fotoMembroFile = null;
  document.getElementById('modal-membro-titulo').textContent = 'Novo membro';
  document.getElementById('m-nome').value          = '';
  document.getElementById('m-curso').value         = '';
  document.getElementById('m-area').value          = '';
  document.getElementById('m-ordem').value         = '0';
  document.getElementById('m-cargo-gestao').value  = '';
  document.getElementById('m-cargo-producao').value = '';
  document.getElementById('m-linkedin').value      = '';
  document.getElementById('m-instagram').value     = '';
  document.getElementById('m-twitter').value       = '';
  document.getElementById('m-lattes').value        = '';
  document.getElementById('m-email').value         = '';
  document.getElementById('m-foto-nome').textContent = 'Nenhuma foto';
  document.getElementById('m-foto-preview').style.display = 'none';
  document.getElementById('m-foto-placeholder').style.display = 'flex';
  document.querySelectorAll('#m-outras-areas input[type="checkbox"]').forEach(cb => cb.checked = false);
  document.getElementById('modal-membro-alert').textContent = '';
  abrirModal('modal-membro');
});

function abrirModalMembro(m) {
  membroEmEdicao = m;
  fotoMembroFile = null;
  document.getElementById('modal-membro-titulo').textContent = 'Editar membro';
  document.getElementById('m-nome').value           = m.nome || '';
  document.getElementById('m-curso').value          = m.curso || '';
  document.getElementById('m-area').value           = m.area_principal || '';
  document.getElementById('m-ordem').value          = m.ordem ?? 0;
  document.getElementById('m-cargo-gestao').value   = m.cargo_gestao || '';
  document.getElementById('m-cargo-producao').value = m.cargo_producao || '';

  const redes = m.redes_sociais || {};
  document.getElementById('m-linkedin').value   = redes.linkedin  || '';
  document.getElementById('m-instagram').value  = redes.instagram || '';
  document.getElementById('m-twitter').value    = redes.twitter   || '';
  document.getElementById('m-lattes').value     = redes.lattes    || '';
  document.getElementById('m-email').value      = redes.email     || '';

  // Outras áreas
  const outras = m.outras_areas || [];
  document.querySelectorAll('#m-outras-areas input[type="checkbox"]').forEach(cb => {
    cb.checked = outras.includes(cb.value);
  });

  // Foto
  if (m.foto) {
    const prev = document.getElementById('m-foto-preview');
    prev.src = `/uploads/${m.foto}`;
    prev.style.display = 'block';
    document.getElementById('m-foto-placeholder').style.display = 'none';
    document.getElementById('m-foto-nome').textContent = m.foto;
  } else {
    document.getElementById('m-foto-preview').style.display = 'none';
    document.getElementById('m-foto-placeholder').style.display = 'flex';
    document.getElementById('m-foto-nome').textContent = 'Nenhuma foto';
  }

  document.getElementById('modal-membro-alert').textContent = '';
  abrirModal('modal-membro');
}

// Upload de foto
document.getElementById('btn-m-foto').addEventListener('click', () => {
  document.getElementById('m-foto-input').click();
});

document.getElementById('m-foto-input').addEventListener('change', (e) => {
  const file = e.target.files[0];
  if (!file) return;
  fotoMembroFile = file;
  document.getElementById('m-foto-nome').textContent = file.name;
  const prev = document.getElementById('m-foto-preview');
  prev.src = URL.createObjectURL(file);
  prev.style.display = 'block';
  document.getElementById('m-foto-placeholder').style.display = 'none';
});

document.getElementById('btn-salvar-membro').addEventListener('click', async () => {
  const alerta = document.getElementById('modal-membro-alert');
  alerta.textContent = '';

  const nome  = document.getElementById('m-nome').value.trim();
  const area  = document.getElementById('m-area').value;
  if (!nome || !area) { alerta.textContent = 'Nome e área principal são obrigatórios.'; return; }

  const outrasAreas = Array.from(
    document.querySelectorAll('#m-outras-areas input[type="checkbox"]:checked')
  ).map(cb => cb.value);

  const redes = {};
  ['linkedin','instagram','twitter','lattes','email'].forEach(r => {
    const val = document.getElementById(`m-${r}`).value.trim();
    if (val) redes[r] = val;
  });

  try {
    let fotoArquivo = membroEmEdicao?.foto || null;

    // Faz upload da foto primeiro se houver
    if (fotoMembroFile) {
      const form = new FormData();
      form.append('foto', fotoMembroFile);
      const uploadRes  = await fetch('/api/members/upload-foto', { method: 'POST', body: form });
      const uploadData = await uploadRes.json();
      if (!uploadRes.ok) throw new Error(uploadData.error);
      fotoArquivo = uploadData.arquivo;
    }

    const body = {
      nome,
      curso:          document.getElementById('m-curso').value.trim() || null,
      area_principal: area,
      ordem:          Number(document.getElementById('m-ordem').value) || 0,
      cargo_gestao:   document.getElementById('m-cargo-gestao').value  || null,
      cargo_producao: document.getElementById('m-cargo-producao').value || null,
      outras_areas:   outrasAreas,
      redes_sociais:  redes,
      foto:           fotoArquivo,
    };

    let res;
    if (membroEmEdicao) {
      res = await fetch(`/api/members/${membroEmEdicao.id}`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    } else {
      res = await fetch('/api/members', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      });
    }

    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    fecharModalId('modal-membro');
    carregarMembros();
  } catch (err) {
    alerta.textContent = 'Erro: ' + err.message;
  }
});

async function toggleMembro(id, ativoAtual) {
  try {
    const res  = await fetch(`/api/members/${id}`, {
      method: 'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ ativo: ativoAtual ? 0 : 1 }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);
    carregarMembros();
  } catch (err) {
    alert('Erro: ' + err.message);
  }
}

/* ── Logout ───────────────────────────────────────── */
function iniciarLogout() {
  document.getElementById('btn-logout').addEventListener('click', async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  });
}

/* ── Sidebar mobile ───────────────────────────────── */
function iniciarSidebarMobile() {
  document.getElementById('sidebar-toggle').addEventListener('click', () => {
    document.getElementById('admin-sidebar').classList.toggle('open');
  });
}

/* ── Modais ───────────────────────────────────────── */
function iniciarModais() {
  document.querySelectorAll('.admin-modal__close').forEach(el => {
    el.addEventListener('click', () => fecharModalId(el.closest('.admin-modal').id));
  });
  document.querySelectorAll('[data-modal]').forEach(el => {
    el.addEventListener('click', () => fecharModalId(el.dataset.modal));
  });
  document.querySelectorAll('.admin-modal__backdrop').forEach(bd => {
    bd.addEventListener('click', () => fecharModalId(bd.closest('.admin-modal').id));
  });
}

function abrirModal(id) {
  const m = document.getElementById(id);
  m.classList.add('open');
  m.setAttribute('aria-hidden', 'false');
}

function fecharModalId(id) {
  const m = document.getElementById(id);
  if (!m) return;
  m.classList.remove('open');
  m.setAttribute('aria-hidden', 'true');
}
