/* =====================================================
   ORCA — editor.js
   Reescrito: sem onclick inline, sem dependência de
   window.abrirPublicacao, erro de rota corrigido.
===================================================== */

let quill         = null;
let pubAtual      = null;
let autoSaveTimer = null;

/* ── Init ─────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', async () => {
  await verificarAuth();
  iniciarQuill();
  iniciarModais();
  iniciarSidebarMobile();
  iniciarLogout();
  iniciarUploadCapa();
  iniciarBotoes();
  await carregarMinhasPublicacoes();
});

/* ── Auth ─────────────────────────────────────────── */
async function verificarAuth() {
  try {
    const res  = await fetch('/api/auth/me');
    if (!res.ok) { window.location.href = '/login'; return; }
    const data = await res.json();
    if (!data.autenticado) { window.location.href = '/login'; return; }
    const nome = document.getElementById('editor-user-name');
    const role = document.getElementById('editor-user-role');
    if (nome) nome.textContent = data.usuario.nome_completo;
    if (role) role.textContent = data.usuario.role === 'admin' ? 'Administrador' : 'Autor';
  } catch (_) {
    window.location.href = '/login';
  }
}

/* ── Quill ─────────────────────────────────────────── */
function iniciarQuill() {
  quill = new Quill('#quill-editor', {
    theme: 'snow',
    placeholder: 'Comece a escrever sua publicação aqui...',
    modules: {
      toolbar: {
        container: [
          [{ header: [1, 2, 3, false] }],
          ['bold', 'italic', 'underline'],
          ['blockquote'],
          [{ list: 'ordered' }, { list: 'bullet' }],
          ['link', 'image'],
          ['clean'],
        ],
        handlers: {
          image: handleImageUpload,
        },
      },
    },
  });

  // Auto-save 30 s após última alteração
  quill.on('text-change', () => {
    if (!pubAtual || pubAtual.status !== 'rascunho') return;
    clearTimeout(autoSaveTimer);
    autoSaveTimer = setTimeout(() => salvarRascunho(true), 30_000);
  });
}

async function handleImageUpload() {
  if (!pubAtual) {
    mostrarAlerta('Salve a publicação antes de inserir imagens.');
    return;
  }
  const input  = Object.assign(document.createElement('input'), {
    type: 'file', accept: 'image/jpeg,image/png,image/webp,image/svg+xml',
  });
  input.click();
  input.addEventListener('change', async () => {
    const file = input.files[0];
    if (!file) return;
    const form = new FormData();
    form.append('imagem', file);
    form.append('publicacao_id', pubAtual.id);
    try {
      const res  = await fetch('/api/posts/upload-imagem', { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const range = quill.getSelection(true);
      quill.insertEmbed(range.index, 'image', `/uploads/${data.arquivo}`);
    } catch (err) {
      mostrarAlerta('Erro ao enviar imagem: ' + err.message);
    }
  });
}

/* ── Lista de publicações ─────────────────────────── */
async function carregarMinhasPublicacoes() {
  const lista = document.getElementById('editor-pub-list');
  lista.innerHTML = '<li class="editor-pub-list__empty">Carregando...</li>';

  try {
    const res = await fetch('/api/posts/meus');
    if (!res.ok) throw new Error('Falha ao buscar publicações.');
    const pubs = await res.json();

    if (!Array.isArray(pubs) || !pubs.length) {
      lista.innerHTML = '<li class="editor-pub-list__empty">Nenhuma publicação ainda.</li>';
      return;
    }

    lista.innerHTML = '';
    pubs.forEach(p => {
      const li = document.createElement('li');
      li.className  = 'editor-pub-item';
      li.dataset.id = p.id;
      li.innerHTML  = `
        <div class="editor-pub-item__row">
          <span class="editor-pub-item__title">${escHtml(p.titulo)}</span>
          ${p.status === 'rascunho' ? `<button class="editor-pub-item__del" title="Excluir rascunho" aria-label="Excluir">
            <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round">
              <polyline points="2 4 14 4"/><path d="M5 4V3h6v1"/><path d="M6 7v5M10 7v5"/><rect x="3" y="4" width="10" height="9" rx="1"/>
            </svg>
          </button>` : ''}
        </div>
        <div class="editor-pub-item__meta">
          <span class="editor-pub-item__status editor-pub-item__status--${p.status}">
            ${statusLabel(p.status)}
          </span>
          <span class="editor-pub-item__date">${formatarData(p.updated_at)}</span>
        </div>`;
      // Abre ao clicar no item (mas não no botão de excluir)
      li.addEventListener('click', (e) => {
        if (e.target.closest('.editor-pub-item__del')) return;
        abrirPublicacao(p.id);
      });
      // Botão excluir
      const btnDel = li.querySelector('.editor-pub-item__del');
      if (btnDel) {
        btnDel.addEventListener('click', (e) => {
          e.stopPropagation();
          confirmarExclusao(p.id, p.titulo);
        });
      }
      lista.appendChild(li);
    });

  } catch (err) {
    lista.innerHTML = `<li class="editor-pub-list__empty">Erro: ${escHtml(err.message)}</li>`;
    console.error('[carregarMinhasPublicacoes]', err);
  }
}

/* ── Abrir publicação ─────────────────────────────── */
async function abrirPublicacao(id) {
  // Feedback imediato: marca item como ativo
  document.querySelectorAll('.editor-pub-item').forEach(el => {
    el.classList.toggle('active', Number(el.dataset.id) === Number(id));
  });

  // Mostra skeleton / esconde workspace durante o fetch
  document.getElementById('editor-empty').style.display     = 'none';
  document.getElementById('editor-workspace').style.display = 'block';
  document.getElementById('editor-loading').style.display   = 'flex';
  document.getElementById('editor-form').style.display      = 'none';

  try {
    const res = await fetch(`/api/posts/meu/${id}`);
    const pub = await res.json();

    if (!res.ok) throw new Error(pub.error || `HTTP ${res.status}`);

    pubAtual = pub;

    // Preenche metadados
    setVal('meta-titulo',    pub.titulo         || '');
    setVal('meta-subtitulo', pub.subtitulo       || '');
    setVal('meta-tipo',      pub.tipo_editorial  || '');
    setVal('meta-subtipo',   pub.subtipo         || '');
    setVal('meta-area',      pub.area_tematica   || '');
    setVal('meta-autores',   pub.autores_texto   || '');

    // Preview de capa
    const prev     = document.getElementById('capa-preview');
    const capaNome = document.getElementById('capa-nome');
    if (pub.imagem_capa) {
      prev.src            = `/uploads/${pub.imagem_capa}`;
      prev.style.display  = 'block';
      capaNome.textContent = pub.imagem_capa;
    } else {
      prev.style.display  = 'none';
      capaNome.textContent = 'Nenhuma imagem';
    }

    // Conteúdo no Quill
    // Usa clipboard.dangerouslyPasteHTML para preservar formatação
    if (pub.conteudo_html && pub.conteudo_html.trim()) {
      quill.clipboard.dangerouslyPasteHTML(pub.conteudo_html);
    } else {
      quill.setContents([]);
    }

    atualizarStatusUI(pub.status);

    // Habilita/desabilita edição
    const editavel = pub.status === 'rascunho';
    quill.enable(editavel);
    ['meta-titulo','meta-subtitulo','meta-tipo','meta-subtipo','meta-area','meta-autores']
      .forEach(id => { const el = document.getElementById(id); if (el) el.disabled = !editavel; });
    document.getElementById('btn-salvar').disabled = !editavel;
    document.getElementById('btn-enviar').disabled = pub.status !== 'rascunho';
    document.getElementById('btn-capa').disabled   = !editavel;

    // Mostra formulário
    document.getElementById('editor-loading').style.display = 'none';
    document.getElementById('editor-form').style.display    = 'block';
    limparAlerta();

    // Em mobile: fecha sidebar
    document.getElementById('editor-sidebar').classList.remove('open');

  } catch (err) {
    console.error('[abrirPublicacao]', err);
    document.getElementById('editor-loading').style.display = 'none';
    document.getElementById('editor-form').style.display    = 'block';
    mostrarAlerta(`Erro ao abrir publicação: ${err.message}`);
  }
}

/* ── Criar publicação ─────────────────────────────── */
document.getElementById('btn-criar-pub').addEventListener('click', async () => {
  const titulo = document.getElementById('nova-titulo').value.trim();
  const tipo   = document.getElementById('nova-tipo').value;
  const area   = document.getElementById('nova-area').value;
  const alerta = document.getElementById('modal-nova-alert');

  alerta.textContent = '';
  if (!titulo || !tipo || !area) {
    alerta.textContent = 'Preencha todos os campos obrigatórios.';
    return;
  }

  const btn = document.getElementById('btn-criar-pub');
  btn.disabled = true;
  btn.textContent = 'Criando...';

  try {
    const res  = await fetch('/api/posts', {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ titulo, tipo_editorial: tipo, area_tematica: area }),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    fecharModal('modal-nova-pub');
    await carregarMinhasPublicacoes();
    await abrirPublicacao(data.id);
  } catch (err) {
    alerta.textContent = 'Erro: ' + err.message;
  } finally {
    btn.disabled    = false;
    btn.textContent = 'Criar rascunho';
  }
});

/* ── Salvar rascunho ──────────────────────────────── */
async function salvarRascunho(silencioso = false) {
  if (!pubAtual) return;

  const body = {
    titulo:         getVal('meta-titulo'),
    subtitulo:      getVal('meta-subtitulo'),
    tipo_editorial: getVal('meta-tipo'),
    subtipo:        getVal('meta-subtipo'),
    area_tematica:  getVal('meta-area'),
    autores_texto:  getVal('meta-autores'),
    conteudo_html:  quill.root.innerHTML === '<p><br></p>' ? '' : quill.root.innerHTML,
  };

  if (!body.titulo || !body.tipo_editorial || !body.area_tematica) {
    if (!silencioso) mostrarAlerta('Preencha título, tipo editorial e área temática.');
    return;
  }

  const btn = document.getElementById('btn-salvar');
  btn.disabled    = true;
  btn.textContent = 'Salvando...';

  try {
    const res  = await fetch(`/api/posts/${pubAtual.id}`, {
      method:  'PATCH',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify(body),
    });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    pubAtual = { ...pubAtual, ...body };
    mostrarAlerta('Rascunho salvo.', 'success');
    await carregarMinhasPublicacoes();
  } catch (err) {
    mostrarAlerta('Erro ao salvar: ' + err.message);
  } finally {
    btn.disabled    = false;
    btn.textContent = 'Salvar rascunho';
  }
}

/* ── Enviar para aprovação ────────────────────────── */
document.getElementById('btn-confirmar-envio').addEventListener('click', async () => {
  if (!pubAtual) return;

  // Salva primeiro
  await salvarRascunho();

  const btn = document.getElementById('btn-confirmar-envio');
  btn.disabled    = true;
  btn.textContent = 'Enviando...';

  try {
    const res  = await fetch(`/api/posts/${pubAtual.id}/enviar`, { method: 'POST' });
    const data = await res.json();
    if (!res.ok) throw new Error(data.error);

    fecharModal('modal-enviar');
    pubAtual.status = 'enviado';
    atualizarStatusUI('enviado');

    // Desabilita tudo
    quill.enable(false);
    ['meta-titulo','meta-subtitulo','meta-tipo','meta-subtipo','meta-area','meta-autores']
      .forEach(id => { const el = document.getElementById(id); if (el) el.disabled = true; });
    document.getElementById('btn-salvar').disabled = true;
    document.getElementById('btn-enviar').disabled = true;
    document.getElementById('btn-capa').disabled   = true;

    mostrarAlerta('Publicação enviada para aprovação!', 'success');
    await carregarMinhasPublicacoes();
  } catch (err) {
    fecharModal('modal-enviar');
    mostrarAlerta('Erro ao enviar: ' + err.message);
  } finally {
    btn.disabled    = false;
    btn.textContent = 'Confirmar envio';
  }
});

/* ── Upload de capa ───────────────────────────────── */
function iniciarUploadCapa() {
  document.getElementById('btn-capa').addEventListener('click', () => {
    document.getElementById('meta-capa').click();
  });
  document.getElementById('meta-capa').addEventListener('change', async (e) => {
    const file = e.target.files[0];
    if (!file || !pubAtual) return;
    const form = new FormData();
    form.append('capa', file);
    try {
      const res  = await fetch(`/api/posts/${pubAtual.id}/capa`, { method: 'POST', body: form });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      const prev = document.getElementById('capa-preview');
      prev.src            = `/uploads/${data.arquivo}`;
      prev.style.display  = 'block';
      document.getElementById('capa-nome').textContent = file.name;
      pubAtual.imagem_capa = data.arquivo;
    } catch (err) {
      mostrarAlerta('Erro no upload da capa: ' + err.message);
    }
  });
}

/* ── Botões principais ────────────────────────────── */
function iniciarBotoes() {
  document.getElementById('btn-salvar').addEventListener('click', () => salvarRascunho());

  document.getElementById('btn-enviar').addEventListener('click', () => {
    if (!pubAtual) return;
    if (!getVal('meta-titulo') || !getVal('meta-tipo') || !getVal('meta-area')) {
      mostrarAlerta('Preencha título, tipo editorial e área antes de enviar.');
      return;
    }
    const texto = quill.getText().trim();
    if (texto.length < 50) {
      mostrarAlerta('O texto é muito curto (mínimo 50 caracteres).');
      return;
    }
    abrirModal('modal-enviar');
  });

  document.getElementById('btn-nova-pub').addEventListener('click',   abrirModalNova);
  document.getElementById('btn-nova-pub-2').addEventListener('click', abrirModalNova);
}

function abrirModalNova() {
  document.getElementById('modal-nova-alert').textContent = '';
  ['nova-titulo','nova-tipo','nova-area'].forEach(id => setVal(id, ''));
  abrirModal('modal-nova-pub');
}

/* ── Helpers de UI ────────────────────────────────── */
function atualizarStatusUI(status) {
  const dot  = document.querySelector('.editor-status-dot');
  const text = document.getElementById('editor-status-text');
  const labels = {
    rascunho:  'Rascunho',
    enviado:   'Aguardando aprovação',
    aprovado:  'Aprovado',
    publicado: 'Publicado',
    rejeitado: 'Rejeitado',
  };
  if (dot)  dot.className    = `editor-status-dot editor-status-dot--${status}`;
  if (text) text.textContent = labels[status] || status;
}

function mostrarAlerta(msg, tipo = 'error') {
  const el = document.getElementById('meta-alert');
  if (!el) return;
  el.textContent = msg;
  el.className   = `editor-meta__alert${tipo === 'success' ? ' editor-meta__alert--success' : ''}`;
  if (tipo === 'success') setTimeout(() => { el.textContent = ''; }, 3500);
}

function limparAlerta() {
  const el = document.getElementById('meta-alert');
  if (el) el.textContent = '';
}

function statusLabel(s) {
  return { rascunho:'Rascunho', enviado:'Enviado', publicado:'Publicado',
           rejeitado:'Rejeitado', aprovado:'Aprovado' }[s] || s;
}

function formatarData(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short' });
}

function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}

function getVal(id) { const el = document.getElementById(id); return el ? el.value.trim() : ''; }
function setVal(id, v) { const el = document.getElementById(id); if (el) el.value = v; }

/* ── Sidebar mobile ───────────────────────────────── */
function iniciarSidebarMobile() {
  document.getElementById('sidebar-toggle').addEventListener('click', () => {
    document.getElementById('editor-sidebar').classList.toggle('open');
  });
}

/* ── Logout ───────────────────────────────────────── */
function iniciarLogout() {
  document.getElementById('btn-logout').addEventListener('click', async () => {
    await fetch('/api/auth/logout', { method: 'POST' });
    window.location.href = '/login';
  });
}

/* ── Modais ───────────────────────────────────────── */
function iniciarModais() {
  document.querySelectorAll('[data-modal-close]').forEach(el => {
    el.addEventListener('click', () => fecharModal(el.dataset.modalClose));
  });
  document.querySelectorAll('.admin-modal__backdrop').forEach(bd => {
    bd.addEventListener('click', () => {
      const modal = bd.closest('.admin-modal');
      if (modal) fecharModal(modal.id);
    });
  });
}

function abrirModal(id) {
  const m = document.getElementById(id);
  if (m) { m.classList.add('open'); m.setAttribute('aria-hidden','false'); }
}

function fecharModal(id) {
  const m = document.getElementById(id);
  if (m) { m.classList.remove('open'); m.setAttribute('aria-hidden','true'); }
}

/* ── Excluir rascunho ─────────────────────────────── */
let excluirId = null;

function confirmarExclusao(id, titulo) {
  excluirId = id;
  const el = document.getElementById('excluir-titulo');
  if (el) el.textContent = `"${titulo}"`;
  abrirModal('modal-excluir');
}

document.addEventListener('DOMContentLoaded', () => {
  const btn = document.getElementById('btn-confirmar-excluir');
  if (!btn) return;
  btn.addEventListener('click', async () => {
    if (!excluirId) return;
    btn.disabled    = true;
    btn.textContent = 'Excluindo...';
    try {
      const res  = await fetch(`/api/posts/${excluirId}`, { method: 'DELETE' });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      fecharModal('modal-excluir');
      // Se a publicação excluída estava aberta, volta para o estado vazio
      if (pubAtual && pubAtual.id === excluirId) {
        pubAtual = null;
        document.getElementById('editor-workspace').style.display = 'none';
        document.getElementById('editor-empty').style.display     = '';
        atualizarStatusUI('rascunho');
      }
      excluirId = null;
      await carregarMinhasPublicacoes();
    } catch (err) {
      fecharModal('modal-excluir');
      mostrarAlerta('Erro ao excluir: ' + err.message);
    } finally {
      btn.disabled    = false;
      btn.textContent = 'Excluir';
    }
  });
});
