// Página inicial: portão + música (igual à demo) e dados vindos da API
(() => {
  const gate = document.querySelector('.portao'), au = document.getElementById('trilha'), som = document.querySelector('.som');
  const marca = on => som.setAttribute('aria-pressed', String(on));
  let nivel = .95, rid = 0;
  function rampa(alvo, ms) {
    cancelAnimationFrame(rid); const de = au.volume, t0 = performance.now();
    const passo = t => { const k = Math.min(1, (t - t0) / ms), e = k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; au.volume = de + (alvo - de) * e; if (k < 1) rid = requestAnimationFrame(passo); };
    rid = requestAnimationFrame(passo);
  }
  function tocar() { au.volume = 0; const p = au.play(); if (p) p.then(() => { rampa(nivel, nivel > .5 ? 900 : 1500); marca(true); }).catch(() => marca(false)); else marca(true); }
  function abrir(comSom) {
    if (comSom) tocar();
    document.body.classList.remove('trancado'); som.hidden = false;
    gate.classList.add('abre');
    const fim = () => { gate.remove(); nivel = .45; if (!au.paused) rampa(nivel, 1800); };
    gate.addEventListener('animationend', fim, { once: true });
    if (matchMedia('(prefers-reduced-motion: reduce)').matches) fim();
  }
  gate.querySelector('.abrir').addEventListener('click', () => abrir(true));
  gate.querySelector('.mudo').addEventListener('click', () => abrir(false));
  gate.querySelector('.abrir').focus({ preventScroll: true });
  som.addEventListener('click', () => { if (au.paused) tocar(); else { au.pause(); marca(false); } });
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && !au.paused) { au.pause(); au.dataset.volta = '1'; }
    else if (!document.hidden && au.dataset.volta) { delete au.dataset.volta; au.play().catch(() => {}); }
  });
})();

(async () => {
  const { api, esc } = window.Ilu;

  // Barbeiros (editáveis pelo painel)
  try {
    const barbeiros = await api('/api/barbeiros');
    if (barbeiros.length) {
      document.getElementById('equipe-lista').innerHTML = barbeiros.map((b, i) => `
        <article class="barbeiro">
          <div class="foto">${b.foto_url
            ? `<img src="${esc(b.foto_url)}" alt="Foto de ${esc(b.nome)}" loading="lazy">`
            : `<span class="num anton" aria-hidden="true">${String(i + 1).padStart(2, '0')}</span><span class="tag">foto do barbeiro</span>`}</div>
          <div class="info">
            <h3 class="anton">${esc(b.nome)}</h3>
            ${b.frase ? `<p>${esc(b.frase)}</p>` : ''}
            ${b.especialidades.length ? `<ul class="chips">${b.especialidades.map(e => `<li>${esc(e)}</li>`).join('')}</ul>` : ''}
            <a class="zap" href="agendar.html?barbeiro=${b.id}">Agendar com ele</a>
          </div>
        </article>`).join('');
    }
  } catch { /* mantém os cards padrão do HTML */ }

  // WhatsApp, Instagram, endereço
  try {
    const c = await api('/api/config');
    if (c.whatsapp) document.querySelectorAll('[data-zap]').forEach(a => {
      a.href = `https://wa.me/${c.whatsapp}?text=${encodeURIComponent('Fala! Quero marcar um horário na Iluminada 81.')}`;
    });
    if (c.instagram) document.querySelectorAll('[data-insta]').forEach(a => {
      a.href = `https://instagram.com/${encodeURIComponent(c.instagram)}`; a.textContent = '@' + c.instagram;
    });
    const end = document.querySelector('[data-endereco]'), hor = document.querySelector('[data-horario]');
    if (c.endereco && end) end.innerHTML = ' · ' + (c.maps_url ? `<a href="${esc(c.maps_url)}" target="_blank" rel="noopener">${esc(c.endereco)}</a>` : esc(c.endereco));
    if (c.horario_texto && hor) hor.textContent = ' · ' + c.horario_texto;
  } catch {}

  // Celular: botão fixo aparece quando os botões da abertura e o "Chama no zap" saem da tela
  const fixo = document.querySelector('.fixo-agendar');
  if (fixo && 'IntersectionObserver' in window) {
    const vendo = new Set();
    const obs = new IntersectionObserver(es => {
      es.forEach(e => e.isIntersecting ? vendo.add(e.target) : vendo.delete(e.target));
      const ver = vendo.size === 0;
      fixo.classList.toggle('ver', ver);
      fixo.setAttribute('aria-hidden', String(!ver));
      fixo.tabIndex = ver ? 0 : -1;
    });
    [document.querySelector('.fachada .acoes'), document.getElementById('chama'), document.querySelector('footer')]
      .filter(Boolean).forEach(a => obs.observe(a));
  }

  // Planos: "Quero o X" abre o WhatsApp já com o plano escrito
  document.querySelectorAll('.passe .valor .zap').forEach(a => a.addEventListener('click', e => {
    const zap = document.querySelector('[data-zap]');
    if (!zap || zap.href.includes('5581900000000')) return; // sem número real ainda: só rola até "Chama no zap"
    e.preventDefault();
    const plano = a.textContent.replace('Quero o ', '');
    window.open(zap.href.split('?')[0] + '?text=' + encodeURIComponent(`Fala! Quero assinar o plano ${plano} da Iluminada 81.`), '_blank', 'noopener');
  }));
})();
