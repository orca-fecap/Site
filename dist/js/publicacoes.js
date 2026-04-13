/* =====================================================
   ORCA — publicacoes.js
   Listagem com filtros + página individual de post
   ===================================================== */

/* ── Estado ───────────────────────────────────────── */
let filtroArea  = '';
let filtroTipo  = '';
let paginaAtual = 1;

/* ── Init ─────────────────────────────────────────── */
document.addEventListener('DOMContentLoaded', () => {
  const params   = new URLSearchParams(window.location.search);
  const slug     = params.get('slug');
  const pathname = window.location.pathname;

  if (slug) {
    mostrarPost(slug);
    return;
  }

  const slugParaArea = {
    'economia-financas':           'Economia e Finanças',
    'economia-internacional':      'Economia Internacional e Relações Exteriores',
    'saude-publica':               'Saúde Pública',
    'trabalho-emprego':            'Trabalho e Emprego',
    'politica-administracao':      'Política, Administração Pública e Transparência',
    'infraestrutura-tecnologia':   'Infraestrutura, Transportes e Tecnologia',
    'sociedade-consumo':           'Sociedade, Consumo e Inovação',
  };

  const segmento = pathname.replace('/publicacoes/', '').replace('/publicacoes', '');
  if (segmento && slugParaArea[segmento]) {
    filtroArea = slugParaArea[segmento];
  } else {
    filtroArea = params.get('area') || '';
  }

  filtroTipo  = params.get('tipo') || '';
  sincronizarFiltrosUI();
  carregarPublicacoes();
  iniciarFiltros();
});

/* ── Helpers ──────────────────────────────────────── */

function formatarData(iso) {
  if (!iso) return '—';
  return new Date(iso).toLocaleDateString('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' });
}

function truncar(texto, n = 180) {
  if (!texto) return '';
  const limpo = texto.replace(/<[^>]+>/g, '');
  return limpo.length > n ? limpo.slice(0, n).trimEnd() + '…' : limpo;
}

/**
 * Retorna o sufixo de classe CSS para cada área temática.
 * Usado para montar .badge--area-{sufixo}
 */
function classeArea(area) {
  const mapa = {
    'Economia e Finanças':                                      'economia',
    'Economia Internacional e Relações Exteriores':             'internacional',
    'Saúde Pública':                                            'saude',
    'Trabalho e Emprego':                                       'trabalho',
    'Política, Administração Pública e Transparência':          'politica',
    'Infraestrutura, Transportes e Tecnologia':                 'infraestrutura',
    'Sociedade, Consumo e Inovação':                            'sociedade',
  };
  return mapa[area] || 'economia';
}

/**
 * Monta o HTML interno de um pub-card a partir de um objeto de publicação.
 * Usado tanto na listagem quanto nos destaques da home.
 */
function pubCardHTML(pub, index = 0) {
  const imgHtml = pub.imagem_capa
    ? `<img src="/uploads/${pub.imagem_capa}" alt="${pub.titulo}" loading="lazy">`
    : `<div class="pub-card__img-placeholder"><span>ORCA</span></div>`;

  // Tipo: combina tipo_editorial + subtipo quando houver
  const tipoLabel = pub.subtipo
    ? `${pub.tipo_editorial}: ${pub.subtipo}`
    : pub.tipo_editorial;

  // Excerpt vem do resumo, nunca do conteúdo completo concatenado com subtítulo
  const excerpt = truncar(pub.resumo_html || pub.conteudo_html);

  return `
    <div class="pub-card__img-wrap">${imgHtml}</div>
    <div class="pub-card__body">
      <div class="pub-card__meta-top">
        <span class="badge badge--area-${classeArea(pub.area_tematica)}">${pub.area_tematica}</span>
        <span class="badge badge--tipo">${tipoLabel}</span>
      </div>
      <h3 class="pub-card__title">${pub.titulo}</h3>
      <p class="pub-card__excerpt">${excerpt}</p>
      <div class="pub-card__footer">
        <span class="pub-card__date">${formatarData(pub.published_at)}</span>
        <div class="pub-card__arrow">
          <svg viewBox="0 0 12 12" xmlns="http://www.w3.org/2000/svg">
            <polyline points="2,6 10,6"/>
            <polyline points="6,2 10,6 6,10"/>
          </svg>
        </div>
      </div>
    </div>
  `;
}

/* ── Sincroniza botões de filtro com a URL ─────────── */
function sincronizarFiltrosUI() {
  if (filtroArea) {
    document.querySelectorAll('[data-area]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.area === filtroArea);
    });
    atualizarTituloPagina(filtroArea);
  }
  if (filtroTipo) {
    document.querySelectorAll('[data-tipo]').forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tipo === filtroTipo);
    });
  }
}

function atualizarTituloPagina(area) {
  if (area) {
    document.getElementById('pub-page-title').textContent = area;
    document.getElementById('pub-page-sub').textContent   = 'Publicações da área de ' + area;
    document.title = `ORCA — ${area}`;
  }
}

/* ── Filtros ──────────────────────────────────────── */
function iniciarFiltros() {
  document.querySelectorAll('[data-area]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-area]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      filtroArea  = btn.dataset.area;
      paginaAtual = 1;
      atualizarTituloPagina(filtroArea);
      carregarPublicacoes();
      atualizarURL();
    });
  });

  document.querySelectorAll('[data-tipo]').forEach(btn => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('[data-tipo]').forEach(b => b.classList.remove('active'));
      btn.classList.add('active');
      filtroTipo  = btn.dataset.tipo;
      paginaAtual = 1;
      carregarPublicacoes();
      atualizarURL();
    });
  });

  document.getElementById('btn-limpar-filtros').addEventListener('click', () => {
    filtroArea  = '';
    filtroTipo  = '';
    paginaAtual = 1;
    document.querySelectorAll('[data-area]').forEach(b => b.classList.remove('active'));
    document.querySelectorAll('[data-tipo]').forEach(b => b.classList.remove('active'));
    document.querySelector('[data-area=""]').classList.add('active');
    document.querySelector('[data-tipo=""]').classList.add('active');
    document.getElementById('pub-page-title').textContent = 'Publicações';
    document.getElementById('pub-page-sub').textContent   = 'Toda a produção acadêmica e analítica da ORCA';
    document.title = 'ORCA — Publicações';
    carregarPublicacoes();
    atualizarURL();
  });

  const btnMobile = document.getElementById('btn-filtros-mobile');
  const sidebarEl = document.getElementById('pub-filters');
  if (btnMobile) {
    btnMobile.addEventListener('click', () => sidebarEl.classList.toggle('open'));
    sidebarEl.querySelectorAll('button').forEach(btn => {
      btn.addEventListener('click', () => {
        if (window.innerWidth <= 768) sidebarEl.classList.remove('open');
      });
    });
  }
}

function atualizarURL() {
  const params = new URLSearchParams();
  if (filtroArea) params.set('area', filtroArea);
  if (filtroTipo) params.set('tipo', filtroTipo);
  if (paginaAtual > 1) params.set('page', paginaAtual);
  const query = params.toString();
  history.replaceState({}, '', query ? `/publicacoes?${query}` : '/publicacoes');
}

/* ── Carrega listagem ─────────────────────────────── */
async function carregarPublicacoes() {
  const grid = document.getElementById('pub-grid');
  grid.innerHTML = `
    <div class="pub-grid__skeleton">
      <div class="skeleton-card"></div>
      <div class="skeleton-card"></div>
      <div class="skeleton-card"></div>
      <div class="skeleton-card"></div>
      <div class="skeleton-card"></div>
      <div class="skeleton-card"></div>
    </div>
  `;
  document.getElementById('pub-total').textContent = 'Carregando...';

  try {
    const params = new URLSearchParams();
    if (filtroArea) params.set('area', filtroArea);
    if (filtroTipo) params.set('tipo', filtroTipo);
    params.set('page', paginaAtual);

    const url = filtroArea
      ? `/api/posts/area/${encodeURIComponent(filtroArea)}?${params.toString()}`
      : `/api/posts/todas?${params.toString()}`;

    const res  = await fetch(url);
    const data = await res.json();
    const { rows, total, pages } = data;

    document.getElementById('pub-total').textContent =
      total === 0 ? 'Nenhuma publicação encontrada'
      : total === 1 ? '1 publicação'
      : `${total} publicações`;

    if (!rows || !rows.length) {
      grid.innerHTML = `
        <div class="pub-grid__empty">
          <span class="pub-grid__empty-icon">📭</span>
          <h3 class="pub-grid__empty-title">Nenhuma publicação encontrada</h3>
          <p class="pub-grid__empty-sub">Tente remover alguns filtros.</p>
        </div>
      `;
      document.getElementById('pub-pagination').innerHTML = '';
      return;
    }

    grid.innerHTML = rows.map((p, i) => `
      <a href="/publicacoes?slug=${p.slug}"
         class="pub-card"
         style="animation-delay:${i * 60}ms">
        ${pubCardHTML(p, i)}
      </a>
    `).join('');

    renderizarPaginacao(pages);

  } catch (err) {
    grid.innerHTML = `
      <div class="pub-grid__empty">
        <p class="pub-grid__empty-sub">Erro ao carregar publicações.</p>
      </div>
    `;
    console.error(err);
  }
}

/* ── Paginação ────────────────────────────────────── */
function renderizarPaginacao(totalPages) {
  const el = document.getElementById('pub-pagination');
  if (totalPages <= 1) { el.innerHTML = ''; return; }

  let html = `<button class="pub-page-btn" id="btn-prev" ${paginaAtual === 1 ? 'disabled' : ''}>←</button>`;
  for (let i = 1; i <= totalPages; i++) {
    html += `<button class="pub-page-btn ${i === paginaAtual ? 'active' : ''}" data-page="${i}">${i}</button>`;
  }
  html += `<button class="pub-page-btn" id="btn-next" ${paginaAtual === totalPages ? 'disabled' : ''}>→</button>`;
  el.innerHTML = html;

  el.querySelector('#btn-prev').addEventListener('click', () => { paginaAtual--; carregarPublicacoes(); atualizarURL(); window.scrollTo(0, 0); });
  el.querySelector('#btn-next').addEventListener('click', () => { paginaAtual++; carregarPublicacoes(); atualizarURL(); window.scrollTo(0, 0); });
  el.querySelectorAll('[data-page]').forEach(btn => {
    btn.addEventListener('click', () => { paginaAtual = Number(btn.dataset.page); carregarPublicacoes(); atualizarURL(); window.scrollTo(0, 0); });
  });
}

/* ── Página individual de post ────────────────────── */
async function mostrarPost(slug) {
  const main = document.querySelector('main');
  main.innerHTML = '<div class="container" style="padding-top:3rem;padding-bottom:6rem"><p style="color:var(--text-muted)">Carregando...</p></div>';

  try {
    const res = await fetch(`/api/posts/${slug}`);
    if (!res.ok) throw new Error('Publicação não encontrada.');
    const pub = await res.json();

    document.title = `ORCA — ${pub.titulo}`;

    const capaHtml = pub.imagem_capa
      ? `<img class="post-capa" src="/uploads/${pub.imagem_capa}" alt="${pub.titulo}">`
      : '';

    const subtituloHtml = pub.subtitulo
      ? `<p class="post-header__subtitle">${pub.subtitulo}</p>`
      : '';

    main.innerHTML = `
      <div class="container post-layout">
        <article class="post-article">
          <header class="post-header">
            <p class="post-header__area">${pub.area_tematica}</p>
            <h1 class="post-header__title">${pub.titulo}</h1>
            ${subtituloHtml}
            <div class="post-header__meta">
              ${pub.autores_texto ? `
                <div class="post-header__meta-item">
                  <span class="post-header__meta-label">Autores</span>
                  <span class="post-header__meta-value">${pub.autores_texto}</span>
                </div>` : ''}
              <div class="post-header__meta-item">
                <span class="post-header__meta-label">Tipo</span>
                <span class="post-header__meta-value">
                  ${pub.tipo_editorial}${pub.subtipo ? ': ' + pub.subtipo : ''}
                </span>
              </div>
              <div class="post-header__meta-item">
                <span class="post-header__meta-label">Publicado em</span>
                <span class="post-header__meta-value">${formatarData(pub.published_at)}</span>
              </div>
            </div>
          </header>
          ${capaHtml}
          <div class="post-body">${pub.conteudo_html || ''}</div>
        </article>

        <aside class="post-sidebar">
          <div class="post-sidebar__box">
            <p class="post-sidebar__title">Sobre esta publicação</p>
            <p class="post-sidebar__tipo">${pub.tipo_editorial}</p>
            <p class="post-sidebar__area">${pub.area_tematica}</p>
            <p class="post-sidebar__date">${formatarData(pub.published_at)}</p>
          </div>
          <a href="/publicacoes?area=${encodeURIComponent(pub.area_tematica)}"
             class="btn btn--outline"
             style="width:100%;justify-content:center">
            Mais de ${pub.area_tematica}
          </a>
          <a href="/publicacoes"
             class="btn btn--outline"
             style="width:100%;justify-content:center">
            ← Todas as publicações
          </a>
        </aside>
      </div>
    `;

  } catch (err) {
    main.innerHTML = `
      <div class="container" style="padding:6rem 0;text-align:center">
        <h2 style="font-family:var(--font-display);color:var(--navy);opacity:.4">
          Publicação não encontrada
        </h2>
        <a href="/publicacoes" class="btn btn--primary" style="margin-top:2rem">
          ← Voltar às publicações
        </a>
      </div>
    `;
  }
}