const LEAF_CHARS = ['\uD83C\uDF43', '\uD83C\uDF3F', '\uD83C\uDF42', '\uD83C\uDF31'];

/**
 * Daun jatuh: elemen statis terbatas + animasi CSS murni.
 * ponytail: versi lama membuat elemen DOM baru tiap 500ms selamanya
 * (churn layout terus-menerus = patah-patah). Sekarang maks 8 daun,
 * animasi GPU-only (transform/opacity), nol interval.
 */
export function initFloatingLeaves(containerId: string) {
  const container = document.getElementById(containerId);
  if (!container) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  for (let i = 0; i < 8; i++) {
    const leaf = document.createElement('div');
    leaf.textContent = LEAF_CHARS[i % LEAF_CHARS.length];
    leaf.style.position = 'absolute';
    leaf.style.left = `${(i * 13) % 100}%`;
    leaf.style.top = '-24px';
    leaf.style.fontSize = '24px';
    leaf.style.opacity = '0';
    leaf.style.pointerEvents = 'none';
    leaf.style.animation = `floatLeaf ${8 + (i % 4)}s linear ${(i * 1.3).toFixed(1)}s infinite`;
    container.appendChild(leaf);
  }

  return () => {
    container.replaceChildren();
  };
}

/**
 * Partikel naik: elemen statis terbatas + animasi CSS murni.
 * ponytail: versi lama membuat 15 elemen/detik lewat interval.
 * Sekarang maks 6 titik, nol interval, hormati reduced-motion.
 */
export function initParticles(containerId: string, particleCount = 6) {
  const container = document.getElementById(containerId);
  if (!container) return;
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;

  const count = Math.min(Math.max(particleCount, 0), 6);
  for (let i = 0; i < count; i++) {
    const particle = document.createElement('div');
    const size = 4 + ((i * 7) % 9);
    particle.style.position = 'absolute';
    particle.style.left = `${(i * 17 + 5) % 100}%`;
    particle.style.bottom = '0';
    particle.style.width = size + 'px';
    particle.style.height = size + 'px';
    particle.style.borderRadius = '50%';
    particle.style.backgroundColor = 'rgba(88, 80, 236, 0.25)';
    particle.style.pointerEvents = 'none';
    particle.style.animation = `particleRise ${3 + (i % 3)}s ease-out ${(i * 0.7).toFixed(1)}s infinite`;
    container.appendChild(particle);
  }

  return () => {
    container.replaceChildren();
  };
}

export function animateCounter(
  element: HTMLElement,
  target: number,
  duration: number = 2000,
  format?: (value: number) => string
) {
  const start = 0;
  const startTime = Date.now();

  const animate = () => {
    const now = Date.now();
    const elapsed = now - startTime;
    const progress = Math.min(elapsed / duration, 1);
    
    const current = Math.floor(start + (target - start) * progress);
    element.textContent = format ? format(current) : current.toString();

    if (progress < 1) {
      requestAnimationFrame(animate);
    }
  };

  animate();
}

export function initCounterAnimations() {
  const counters = document.querySelectorAll('[data-counter]');
  
  const observer = new IntersectionObserver((entries) => {
    entries.forEach((entry) => {
      if (entry.isIntersecting && !entry.target.hasAttribute('data-counter-animated')) {
        const target = entry.target as HTMLElement;
        const targetValue = parseInt(target.getAttribute('data-counter') || '0');
        const format = target.getAttribute('data-counter-format');
        
        animateCounter(
          target,
          targetValue,
          1500,
          format ? (val) => {
            if (format === 'plus') return val + '+';
            if (format === 'dot') return val.toLocaleString('id-ID');
            return val.toString();
          } : undefined
        );
        
        target.setAttribute('data-counter-animated', 'true');
      }
    });
  }, { threshold: 0.1 });

  counters.forEach((counter) => observer.observe(counter));
}
