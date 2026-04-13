/* =====================================================
   ORCA — home.js
   ===================================================== */

document.addEventListener('DOMContentLoaded', () => {
  carregarDestaques();
  carregarTrending();
  carregarSpotlight();
});

/* ── Helpers ──────────────────────────────────────── */

function formatarData(iso) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString('pt-BR', { day:'2-digit', month:'short', year:'numeric' });
}

function truncar(texto, limite = 160) {
  if (!texto) return '';
  const limpo = texto.replace(/<[^>]+>/g, '');
  return limpo.length > limite ? limpo.slice(0, limite).trimEnd() + '…' : limpo;
}

function classeArea(area) {
  const mapa = {
    'Economia e Finanças':                                  'economia',
    'Economia Internacional e Relações Exteriores':         'internacional',
    'Saúde Pública':                                        'saude',
    'Trabalho e Emprego':                                   'trabalho',
    'Política, Administração Pública e Transparência':      'politica',
    'Infraestrutura, Transportes e Tecnologia':             'infraestrutura',
    'Sociedade, Consumo e Inovação':                        'sociedade',
  };
  return mapa[area] || 'economia';
}

/* ── Card principal (grande, hero) ───────────────── */
function heroCardHTML(pub) {
  const imgHtml = pub.imagem_capa
    ? `<img src="/uploads/${pub.imagem_capa}" alt="${pub.titulo}" loading="lazy">`
    : `<div class="featured-card__img-placeholder"><span>ORCA</span></div>`;

  const tipoLabel = pub.subtipo ? `${pub.tipo_editorial}: ${pub.subtipo}` : pub.tipo_editorial;

  return `
    <a href="/publicacoes?slug=${pub.slug}" class="featured-card featured-card--hero">
      <div class="featured-card__img-wrap">${imgHtml}</div>
      <div class="featured-card__body">
        <div class="featured-card__badges">
          <span class="badge badge--area-${classeArea(pub.area_tematica)}">${pub.area_tematica}</span>
          <span class="badge badge--tipo">${tipoLabel}</span>
        </div>
        <h2 class="featured-card__title">${pub.titulo}</h2>
        <p class="featured-card__excerpt">${truncar(pub.resumo_html || pub.conteudo_html, 220)}</p>
        <div class="featured-card__footer">
          <span class="featured-card__date">${formatarData(pub.published_at)}</span>
          <span class="featured-card__cta">Ler publicação →</span>
        </div>
      </div>
    </a>
  `;
}

/* ── Card secundário (menor) ──────────────────────── */
function secondaryCardHTML(pub) {
  const imgHtml = pub.imagem_capa
    ? `<img src="/uploads/${pub.imagem_capa}" alt="${pub.titulo}" loading="lazy">`
    : `<div class="featured-card__img-placeholder featured-card__img-placeholder--sm"><span>ORCA</span></div>`;

  const tipoLabel = pub.subtipo ? `${pub.tipo_editorial}: ${pub.subtipo}` : pub.tipo_editorial;

  return `
    <a href="/publicacoes?slug=${pub.slug}" class="featured-card featured-card--secondary">
      <div class="featured-card__img-wrap featured-card__img-wrap--sm">${imgHtml}</div>
      <div class="featured-card__body featured-card__body--sm">
        <div class="featured-card__badges">
          <span class="badge badge--area-${classeArea(pub.area_tematica)}">${pub.area_tematica}</span>
        </div>
        <h3 class="featured-card__title featured-card__title--sm">${pub.titulo}</h3>
        <div class="featured-card__footer">
          <span class="featured-card__date">${formatarData(pub.published_at)}</span>
          <span class="badge badge--tipo">${tipoLabel}</span>
        </div>
      </div>
    </a>
  `;
}

/* ── 1. Grid de destaques ─────────────────────────── */
async function carregarDestaques() {
  const grid = document.getElementById('featured-grid');

  try {
    const res  = await fetch('/api/posts/destaque');
    const data = await res.json();

    grid.innerHTML = '';

    if (!data.length) {
      grid.innerHTML = '<p style="color:var(--text-muted);grid-column:1/-1">Nenhuma publicação em destaque ainda.</p>';
      return;
    }

    // Primeiro card: hero grande
    grid.innerHTML += heroCardHTML(data[0]);

    // Demais cards: secundários empilhados
    if (data.length > 1) {
      const coluna = document.createElement('div');
      coluna.className = 'featured-grid__secondary';
      data.slice(1, 4).forEach(pub => {
        coluna.innerHTML += secondaryCardHTML(pub);
      });
      grid.appendChild(coluna);
    }

  } catch (err) {
    console.error('Erro ao carregar destaques:', err);
    grid.innerHTML = '<p style="color:var(--text-muted);grid-column:1/-1">Não foi possível carregar as publicações.</p>';
  }
}

/* ── 2. Lista Em Alta ─────────────────────────────── */
async function carregarTrending() {
  const lista = document.getElementById('trending-list');

  try {
    const res  = await fetch('/api/posts/trending');
    const data = await res.json();

    lista.innerHTML = '';

    if (!data.length) {
      lista.innerHTML = '<li style="color:var(--text-muted);padding:1rem 0">Nenhum item em alta.</li>';
      return;
    }

    data.forEach(pub => {
      const li = document.createElement('li');
      li.className = 'trending-item';
      li.innerHTML = `
        <div class="trending-item__content">
          <span class="trending-item__area">${pub.area_tematica}</span>
          <span class="trending-item__title">${pub.titulo}</span>
        </div>
      `;
      // CORRIGIDO: usa query param, não barra
      li.addEventListener('click', () => {
        window.location.href = `/publicacoes?slug=${pub.slug}`;
      });
      lista.appendChild(li);
    });

  } catch (err) {
    console.error('Erro ao carregar trending:', err);
    lista.innerHTML = '<li style="color:var(--text-muted);padding:1rem 0">Indisponível.</li>';
  }
}

/* ── 3. Banner destaque especial ──────────────────── */
async function carregarSpotlight() {
  const section  = document.getElementById('home-spotlight');
  const elTitulo = document.getElementById('spotlight-title');
  const elResumo = document.getElementById('spotlight-summary');
  const elMeta   = document.getElementById('spotlight-meta');
  const elCta    = document.getElementById('spotlight-cta');

  try {
    const res = await fetch('/api/posts/spotlight');
    const pub = await res.json();

    if (!pub || !pub.id) {
      section.classList.add('home-spotlight--empty');
      elTitulo.textContent = 'Em breve: publicação em destaque';
      return;
    }

    if (pub.imagem_capa) {
      section.style.backgroundImage = `url('/uploads/${pub.imagem_capa}')`;
    }

    elTitulo.textContent = pub.titulo;
    elResumo.textContent = truncar(pub.resumo_html || pub.conteudo_html, 280);
    elMeta.textContent   = `${pub.tipo_editorial} · ${pub.area_tematica} · ${formatarData(pub.published_at)}`;
    // CORRIGIDO: usa query param
    elCta.href           = `/publicacoes?slug=${pub.slug}`;
    elCta.style.display  = 'inline-flex';

  } catch (err) {
    console.error('Erro ao carregar spotlight:', err);
    section.classList.add('home-spotlight--empty');
    elTitulo.textContent = '—';
  }
}