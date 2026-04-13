/* =====================================================
   ORCA — membros.js
   ===================================================== */

document.addEventListener('DOMContentLoaded', carregarMembros);

const AREAS_LINHA = [
  'Economia e Finanças',
  'Economia Internacional e Relações Exteriores',
  'Saúde Pública',
  'Trabalho e Emprego',
  'Política, Administração Pública e Transparência',
  'Infraestrutura, Transportes e Tecnologia',
  'Sociedade, Consumo e Inovação',
];

const AREAS_STAFF = [
  'Marketing, Mídia e Presença Digital',
  'Relações Institucionais',
  'Gestão Administrativa',
  'Gestão de Pessoas',
  'Financeiro',
];

const CARGOS_LIDERANCA = ['Presidente', 'Vice-Presidente', 'Líder de Área'];

async function carregarMembros() {
  const container = document.getElementById('membros-content');

  try {
    const res     = await fetch('/api/members');
    const membros = await res.json();

    if (!membros.length) {
      container.innerHTML = '<p class="membros-loading">Nenhum membro cadastrado ainda.</p>';
      return;
    }

    let html = '';

    // ── Presidência ──────────────────────────────────
    const presidencia = membros.filter(m =>
      m.cargo_gestao === 'Presidente' || m.cargo_gestao === 'Vice-Presidente'
    );

    if (presidencia.length) {
      html += `
        <div class="membros-lideranca">
          <h2 class="membros-lideranca__title">Presidência</h2>
          <div class="membros-lideranca__grid">
            ${presidencia.map(m => cardMembro(m, true)).join('')}
          </div>
        </div>
      `;
    }

    // ── Coordenação Editorial ────────────────────────
    const coordEditorial = membros.filter(m => m.cargo_gestao === 'Líder de Área');

    if (coordEditorial.length) {
      html += `
        <div class="membros-lideranca">
          <h2 class="membros-lideranca__title">Coordenação Editorial</h2>
          <div class="membros-lideranca__grid">
            ${coordEditorial.map(m => cardMembro(m, true)).join('')}
          </div>
        </div>
      `;
    }

    // ── Áreas de linha ───────────────────────────────
    AREAS_LINHA.forEach(area => {
      const grupo = membros.filter(m =>
        m.area_principal === area &&
        !CARGOS_LIDERANCA.includes(m.cargo_gestao)
      );
      if (!grupo.length) return;

      html += `
        <div class="membros-area">
          <div class="membros-area__header">
            <h2 class="membros-area__title">${area}</h2>
            <span class="membros-area__count">${grupo.length} membro${grupo.length !== 1 ? 's' : ''}</span>
          </div>
          <div class="membros-area__grid">
            ${grupo.map(m => cardMembro(m)).join('')}
          </div>
        </div>
      `;
    });

    // ── Áreas de staff ───────────────────────────────
    AREAS_STAFF.forEach(area => {
      const grupo = membros.filter(m => m.area_principal === area);
      if (!grupo.length) return;

      html += `
        <div class="membros-area">
          <div class="membros-area__header">
            <h2 class="membros-area__title">${area}</h2>
            <span class="membros-area__count">${grupo.length} membro${grupo.length !== 1 ? 's' : ''}</span>
          </div>
          <div class="membros-area__grid">
            ${grupo.map(m => cardMembro(m)).join('')}
          </div>
        </div>
      `;
    });

    container.innerHTML = html;

  } catch (err) {
    container.innerHTML = `<p class="membros-loading">Erro ao carregar membros.</p>`;
    console.error(err);
  }
}

/* ── Gera HTML de um card ─────────────────────────── */
function cardMembro(m, destaque = false) {
  const fotoHtml = m.foto
    ? `<img class="membro-card__foto" src="/uploads/${m.foto}" alt="${m.nome}" loading="lazy">`
    : `<div class="membro-card__foto-placeholder"><span>ORCA</span></div>`;

  const cargoHtml = m.cargo_gestao
    ? `<span class="membro-card__cargo">${m.cargo_gestao}</span>`
    : m.cargo_producao
      ? `<span class="membro-card__cargo">${m.cargo_producao}</span>`
      : '';

  const cursoHtml = m.curso
    ? `<span class="membro-card__curso">${m.curso}</span>`
    : '';

  const outrasAreasHtml = m.outras_areas && m.outras_areas.length
    ? `<span class="membro-card__outras-areas">Também em: ${m.outras_areas.join(', ')}</span>`
    : '';

  const redesHtml = m.redes_sociais && Object.keys(m.redes_sociais).length
    ? `<div class="membro-card__redes">${redesSociaisHtml(m.redes_sociais)}</div>`
    : '';

  return `
    <div class="membro-card${destaque ? ' membro-card--destaque' : ''}">
      <div class="membro-card__foto-wrap">${fotoHtml}</div>
      <div class="membro-card__body">
        <span class="membro-card__nome">${m.nome}</span>
        ${cargoHtml}
        ${cursoHtml}
        ${outrasAreasHtml}
        ${redesHtml}
      </div>
    </div>
  `;
}

/* ── Ícones de redes sociais ──────────────────────── */
function redesSociaisHtml(redes) {
  const icones = {
    linkedin: `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M16 8a6 6 0 016 6v7h-4v-7a2 2 0 00-2-2 2 2 0 00-2 2v7h-4v-7a6 6 0 016-6zM2 9h4v12H2z"/><circle cx="4" cy="4" r="2"/></svg>`,
    instagram: `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2" width="20" height="20" rx="5" ry="5"/><circle cx="12" cy="12" r="4"/><circle cx="17.5" cy="6.5" r="0.5" fill="currentColor" stroke="none"/></svg>`,
    twitter:   `<svg viewBox="0 0 24 24" fill="currentColor"><path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z"/></svg>`,
    lattes:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2L2 7l10 5 10-5-10-5zM2 17l10 5 10-5M2 12l10 5 10-5"/></svg>`,
    email:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M4 4h16c1.1 0 2 .9 2 2v12c0 1.1-.9 2-2 2H4c-1.1 0-2-.9-2-2V6c0-1.1.9-2 2-2z"/><polyline points="22,6 12,13 2,6"/></svg>`,
  };

  return Object.entries(redes)
    .filter(([, url]) => url)
    .map(([rede, url]) => {
      const icone = icones[rede] || icones.email;
      const href  = rede === 'email' ? `mailto:${url}` : url;
      return `
        <a class="membro-card__rede" href="${href}" target="_blank" rel="noopener" aria-label="${rede}">
          ${icone}
        </a>
      `;
    }).join('');
}
