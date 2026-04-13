/* =====================================================
   ORCA — Navbar & Footer Interactivity
   ===================================================== */

document.addEventListener('DOMContentLoaded', () => {

  /* ----- Topbar + Navbar scroll sticky shadow ----- */
  const navbar = document.querySelector('.navbar');
  if (navbar) {
    const onScroll = () => {
      navbar.classList.toggle('scrolled', window.scrollY > 20);
    };
    window.addEventListener('scroll', onScroll, { passive: true });
  }

  /* ----- Mobile menu toggle ----- */
  const toggle = document.querySelector('.navbar__toggle');
  const mobileMenu = document.querySelector('.navbar__mobile');

  if (toggle && mobileMenu) {
    toggle.addEventListener('click', () => {
      const isOpen = toggle.classList.toggle('open');
      mobileMenu.classList.toggle('open', isOpen);
      document.body.style.overflow = isOpen ? 'hidden' : '';
    });

    // Fecha ao clicar em link
    mobileMenu.querySelectorAll('a').forEach(link => {
      link.addEventListener('click', () => {
        toggle.classList.remove('open');
        mobileMenu.classList.remove('open');
        document.body.style.overflow = '';
      });
    });
  }

  /* ----- Mobile: toggle sub-menu de publicações ----- */
  const mobileDropdownBtn = document.querySelector('.navbar__mobile-link[data-dropdown]');
  const mobileDropdownSub = document.querySelector('.navbar__mobile-sub');

  if (mobileDropdownBtn && mobileDropdownSub) {
    mobileDropdownSub.style.display = 'none';

    mobileDropdownBtn.addEventListener('click', (e) => {
      e.preventDefault();
      const isOpen = mobileDropdownSub.style.display !== 'none';
      mobileDropdownSub.style.display = isOpen ? 'none' : 'flex';

      // Rotaciona a seta
      const arrow = mobileDropdownBtn.querySelector('.navbar__mobile-arrow');
      if (arrow) arrow.style.transform = isOpen ? '' : 'rotate(180deg)';
    });
  }

  /* ----- Marca link ativo baseado na URL atual ----- */
  const currentPath = window.location.pathname.split('/').filter(Boolean)[0] || '';

  document.querySelectorAll('.navbar__link, .navbar__mobile-link').forEach(link => {
    const href = link.getAttribute('href') || '';
    const linkPath = href.replace(/^\//, '').split('/')[0];

    if (
      (currentPath === '' && (linkPath === '' || linkPath === 'index.html')) ||
      (currentPath !== '' && linkPath === currentPath)
    ) {
      link.classList.add('active');
    }
  });

});
