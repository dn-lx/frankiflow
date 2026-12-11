// Lightweight homepage depth and scroll interactions. No business or form state is touched.
(() => {
  const hero = document.querySelector('.ff-homepage .hero');
  const header = document.querySelector('.ff-homepage .site-header');
  const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
  const finePointer = window.matchMedia?.('(hover: hover) and (pointer: fine)').matches;

  if (hero && finePointer && !reduceMotion) {
    let frame = 0;
    let pointer = null;

    const renderPointer = () => {
      frame = 0;
      if (!pointer) return;
      const bounds = hero.getBoundingClientRect();
      const x = (pointer.x - bounds.left) / bounds.width;
      const y = (pointer.y - bounds.top) / bounds.height;
      hero.style.setProperty('--ff-pointer-x', `${Math.round(x * 100)}%`);
      hero.style.setProperty('--ff-pointer-y', `${Math.round(y * 100)}%`);

      const visual = hero.querySelector('.hero-visual');
      const dashboard = hero.querySelector('.hero-dashboard');
      if (visual && dashboard) {
        const tiltX = (0.5 - y) * 3.2;
        const tiltY = (x - 0.5) * 4.2;
        dashboard.style.transform = `perspective(1100px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) translate3d(${(x - .5) * 5}px, ${(y - .5) * 5}px, 0)`;
      }
    };

    hero.addEventListener('pointermove', (event) => {
      pointer = { x: event.clientX, y: event.clientY };
      if (!frame) frame = requestAnimationFrame(renderPointer);
    }, { passive: true });

    hero.addEventListener('pointerleave', () => {
      pointer = null;
      hero.style.setProperty('--ff-pointer-x', '50%');
      hero.style.setProperty('--ff-pointer-y', '50%');
      const dashboard = hero.querySelector('.hero-dashboard');
      if (dashboard) dashboard.style.transform = '';
    }, { passive: true });

    document.querySelectorAll('.ff-homepage .service-card, .ff-homepage .calculator-preview').forEach((item) => {
      item.addEventListener('pointermove', (event) => {
        const bounds = item.getBoundingClientRect();
        const x = (event.clientX - bounds.left) / bounds.width;
        const y = (event.clientY - bounds.top) / bounds.height;
        item.style.setProperty('--ff-card-x', `${Math.round(x * 100)}%`);
        item.style.setProperty('--ff-card-y', `${Math.round(y * 100)}%`);
        const tiltX = (0.5 - y) * 3.6;
        const tiltY = (x - 0.5) * 4.6;
        item.style.setProperty('--ff-tilt-x', `${tiltX.toFixed(2)}deg`);
        item.style.setProperty('--ff-tilt-y', `${tiltY.toFixed(2)}deg`);
        item.style.setProperty('--ff-preview-x', `${tiltX.toFixed(2)}deg`);
        item.style.setProperty('--ff-preview-y', `${tiltY.toFixed(2)}deg`);
      }, { passive: true });

      item.addEventListener('pointerleave', () => {
        item.style.setProperty('--ff-tilt-x', '0deg');
        item.style.setProperty('--ff-tilt-y', '0deg');
        item.style.setProperty('--ff-preview-x', '0deg');
        item.style.setProperty('--ff-preview-y', '0deg');
      }, { passive: true });
    });
  }

  if (header) {
    let frame = 0;
    const updateProgress = () => {
      frame = 0;
      const maxScroll = document.documentElement.scrollHeight - window.innerHeight;
      const progress = maxScroll > 0 ? Math.min(100, Math.max(0, (window.scrollY / maxScroll) * 100)) : 0;
      header.style.setProperty('--ff-scroll-progress', `${progress}%`);
    };
    window.addEventListener('scroll', () => {
      if (!frame) frame = requestAnimationFrame(updateProgress);
    }, { passive: true });
    updateProgress();
  }
})();
