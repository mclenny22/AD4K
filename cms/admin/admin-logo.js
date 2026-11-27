// The studio logo animation in the admin's brand spot: plays once on load and again on hover.
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const logo = document.querySelector('.admin-logo');
const brand = logo?.closest('.admin-brand') || logo;
if (logo && window.lottie) {
  const animation = window.lottie.loadAnimation({
    container: logo,
    renderer: 'svg',
    path: '/assets/ad4k-1.json',
    loop: false,
    autoplay: !reducedMotion.matches,
    rendererSettings: { preserveAspectRatio: 'xMinYMid meet' },
  });
  brand.addEventListener('pointerenter', event => {
    if (event.pointerType !== 'touch' && !reducedMotion.matches) animation.goToAndPlay(0, true);
  });
  reducedMotion.addEventListener('change', () => {
    if (reducedMotion.matches) animation.goToAndStop(0, true);
  });
}
