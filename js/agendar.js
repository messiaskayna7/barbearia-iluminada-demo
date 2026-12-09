// /agendar: fluxo em 4 passos com horários calculados no servidor
(() => {
  const { api, esc, dm, rotuloDia, rotuloLongo, mascaraFone } = window.Ilu;
  const form = document.getElementById('agenda');
  const g = n => form.querySelector(`[data-grupo="${n}"]`);
  const R = n => form.querySelector(`[data-r="${n}"]`);
  const btn = document.getElementById('confirmar');
  const er = document.getElementById('erro');
  const celular = matchMedia('(max-width: 860px)');
  const PLANOS = { bronze: 'Bronze', prata: 'Prata', ouro: 'Ouro' };

  const st = { barbeiro: null, servico: null, estilo: null, plano: '', dia: null, hora: null };
  let barbeiros = [], servicos = [], dias = [], hoje = null, pedidoDias = 0, pedidoHoras = 0, config = {};

  // Dados do cliente guardados só neste aparelho, pra próxima vez
  const CHAVE = 'ilu-cliente';
  const lembrado = () => { try { return JSON.parse(localStorage.getItem(CHAVE)) || {}; } catch { return {}; } };
  const lembrar = d => { try { localStorage.setItem(CHAVE, JSON.stringify(d)); } catch {} };

  const nomeBarbeiro = v => v === 'tanto' ? 'Tanto faz' : (barbeiros.find(b => String(b.id) === v)?.nome || '—');
  const servicoSel = () => servicos.find(s => String(s.id) === st.servico);
  const estiloSel = () => servicoSel()?.estilos?.find(e => String(e.id) === st.estilo);
  const reais = c => c == null ? '' : 'R$ ' + (c / 100).toLocaleString('pt-BR', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const nomeServico = s => s.nome + (estiloSel() ? ` · ${estiloSel().nome}` : '');
  const comPreco = s => nomeServico(s) + (s.preco_centavos != null ? ` · ${reais(s.preco_centavos)}` : '');

  function botao(html, val, grupo, { sub, desabilitado, rotulo } = {}) {
    const b = document.createElement('button');
    b.type = 'button'; b.className = 'op'; b.dataset.v = val;
    b.setAttribute('aria-pressed', String(st[grupo] === val));
    b.innerHTML = html + (sub ? `<small>${sub}</small>` : '');
    if (desabilitado) b.disabled = true;
    if (rotulo) b.setAttribute('aria-label', rotulo);
    b.addEventListener('click', () => escolher(grupo, val));
    return b;
  }
  // Cartão do serviço: foto + nome + preço + duração (+ lupa para ver a foto grande)
  function cartaoServico(s) {
    const caixa = document.createElement('div');
    caixa.className = 'srv-caixa';
    caixa.append(botaoServico(s));
    if (s.foto) {
      const lupa = document.createElement('button');
      lupa.type = 'button'; lupa.className = 'lupa';
      lupa.setAttribute('aria-label', `Ver foto maior: ${s.nome}`);
      lupa.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="M15.5 15.5 21 21M10.5 7.5v6M7.5 10.5h6"/></svg>';
      lupa.addEventListener('click', () => {
        const img = caixa.querySelector('.op img');
        const doEstilo = String(s.id) === st.servico && estiloSel();
        abrirZoom(img ? img.getAttribute('src') : s.foto, (doEstilo ? `${s.nome} · ${doEstilo.nome}` : s.nome) + (s.preco_centavos != null ? ` · ${reais(s.preco_centavos)}` : ''));
      });
      caixa.append(lupa);
    }
    return caixa;
  }
  const zoom = document.getElementById('zoom');
  function abrirZoom(src, legenda) {
    document.getElementById('zoom-img').src = src;
    document.getElementById('zoom-leg').textContent = legenda;
    if (zoom.showModal) zoom.showModal(); else zoom.setAttribute('open', '');
  }
  zoom.addEventListener('click', e => { if (e.target === zoom) zoom.close(); }); // toque fora da foto fecha
  function botaoServico(s) {
    const b = botao('', String(s.id), 'servico', { rotulo: `${s.nome}${s.preco_centavos != null ? ', ' + reais(s.preco_centavos) : ''}, ${s.duracao_min} minutos` });
    b.classList.add('srv');
    b.innerHTML = (s.foto ? `<img src="${esc(s.foto)}" alt="" loading="lazy" decoding="async">` : '<span class="srv-sem-foto" aria-hidden="true"></span>')
      + `<span class="srv-txt"><span class="srv-nome">${esc(s.nome)}</span>`
      + (s.preco_centavos != null ? `<span class="srv-preco">${reais(s.preco_centavos)}</span>` : '')
      + `<small>${s.duracao_min} min${s.estilos?.length ? ` · ${s.estilos.length} estilos` : ''}</small></span>`;
    return b;
  }

  // Estilos do serviço escolhido (ex.: Corte → Degradê limpo, Jaca, Americano)
  const caixaEstilos = document.getElementById('estilos');
  function mostrarEstilos() {
    const s = servicoSel(), el = g('estilo');
    el.innerHTML = '';
    caixaEstilos.hidden = !s?.estilos?.length;
    if (caixaEstilos.hidden) return;
    s.estilos.forEach(e => {
      const b = botao((e.foto ? `<img src="${esc(e.foto)}" alt="" loading="lazy" decoding="async">` : '') + `<span>${esc(e.nome)}</span>`, String(e.id), 'estilo');
      if (e.foto) b.classList.add('com-foto');
      el.append(b);
    });
    el.append(botao('Não sei, decido lá', '', 'estilo'));
  }
  // A foto do cartão acompanha o estilo escolhido
  function fotoDoCartao() {
    const s = servicoSel();
    if (!s) return;
    const img = g('servico').querySelector(`.op[data-v="${s.id}"] img`);
    if (img) img.src = estiloSel()?.foto || s.foto;
  }

  const marcar = grupo => g(grupo).querySelectorAll('.op').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.v === st[grupo])));
  const rolarPara = id => { if (celular.matches) document.getElementById(id).scrollIntoView({ behavior: 'smooth', block: 'start' }); };
  function mostrarErro(msg) { er.textContent = msg; er.hidden = !msg; }

  async function carregarDias() {
    const el = g('dia'), hs = g('hora');
    if (!st.barbeiro || !st.servico) { el.innerHTML = '<p class="vazio">Escolhe o barbeiro e o serviço primeiro.</p>'; hs.innerHTML = ''; return; }
    const meu = ++pedidoDias;
    el.classList.add('carregando');
    try {
      const r = await api(`/api/disponibilidade?barbeiro=${encodeURIComponent(st.barbeiro)}&servico=${encodeURIComponent(st.servico)}`);
      if (meu !== pedidoDias) return;
      dias = r.dias; hoje = r.hoje;
      el.innerHTML = '';
      dias.forEach(d => el.append(botao(rotuloDia(d.data, hoje), d.data, 'dia', {
        sub: d.livres ? dm(d.data) : 'sem vaga', desabilitado: !d.livres,
        rotulo: `${rotuloLongo(d.data, hoje)}${d.livres ? '' : ', sem vaga'}`,
      })));
      if (st.dia && !dias.find(d => d.data === st.dia && d.livres)) { st.dia = null; st.hora = null; }
      if (!dias.some(d => d.livres)) el.innerHTML = '<p class="vazio">Sem vaga nos próximos 14 dias. Chama no WhatsApp que a gente vê um encaixe.</p>';
      marcar('dia');
      await carregarHoras();
    } catch (e) {
      if (meu === pedidoDias) el.innerHTML = `<p class="vazio">${esc(e.message)}</p>`;
    } finally { if (meu === pedidoDias) el.classList.remove('carregando'); }
  }

  async function carregarHoras() {
    const el = g('hora');
    if (!st.dia) { el.innerHTML = st.barbeiro && st.servico && dias.some(d => d.livres) ? '<p class="vazio">Escolhe o dia.</p>' : ''; resumo(); return; }
    const meu = ++pedidoHoras;
    el.classList.add('carregando');
    try {
      const r = await api(`/api/disponibilidade?barbeiro=${encodeURIComponent(st.barbeiro)}&servico=${encodeURIComponent(st.servico)}&data=${st.dia}`);
      if (meu !== pedidoHoras) return;
      el.innerHTML = '';
      r.horarios.forEach(h => el.append(botao(h, h, 'hora')));
      if (st.hora && !r.horarios.includes(st.hora)) st.hora = null;
      if (!r.horarios.length) el.innerHTML = '<p class="vazio">Esse dia já tá lotado. Tenta outro.</p>';
      marcar('hora');
    } catch (e) {
      if (meu === pedidoHoras) el.innerHTML = `<p class="vazio">${esc(e.message)}</p>`;
    } finally { if (meu === pedidoHoras) el.classList.remove('carregando'); resumo(); }
  }

  function escolher(grupo, val) {
    st[grupo] = val;
    marcar(grupo);
    mostrarErro('');
    if (grupo === 'barbeiro' || grupo === 'servico') { st.hora = null; carregarDias(); rolarPara(st.servico ? 'p3' : 'p2'); }
    if (grupo === 'servico') {
      g('servico').querySelectorAll('.op img').forEach(i => { const sv = servicos.find(x => String(x.id) === i.closest('.op').dataset.v); if (sv?.foto) i.src = sv.foto; });
      st.estilo = null; mostrarEstilos();
      if (servicoSel()?.estilos?.length) rolarPara('p2');
    }
    if (grupo === 'estilo') fotoDoCartao();
    if (grupo === 'servico' && !st.barbeiro) rolarPara('p1');
    if (grupo === 'dia') { st.hora = null; carregarHoras(); }
    if (grupo === 'hora') rolarPara('p4');
    resumo();
  }

  function resumo() {
    const s = servicoSel();
    R('barbeiro').textContent = st.barbeiro ? nomeBarbeiro(st.barbeiro) : '—';
    R('servico').textContent = s ? comPreco(s) + (st.plano ? ` · plano ${PLANOS[st.plano]}` : '') : '—';
    const quando = st.dia ? rotuloLongo(st.dia, hoje || undefined).replace(/^./, c => c.toUpperCase()) + (st.hora ? ' às ' + st.hora : '') : '—';
    R('quando').textContent = quando;
    const partes = [st.barbeiro && nomeBarbeiro(st.barbeiro), s && comPreco(s), st.dia && quando].filter(Boolean);
    R('linha').textContent = partes.length ? partes.join(' · ') : 'Escolhe barbeiro, serviço e horário';
    btn.disabled = !(st.barbeiro && st.servico && st.dia && st.hora);
  }

  // Plano (informativo)
  g('plano').querySelectorAll('.op').forEach(b => b.addEventListener('click', () => { st.plano = b.dataset.v; marcar('plano'); resumo(); }));

  // Campos
  const nome = document.getElementById('nome'), fone = document.getElementById('fone'), obs = document.getElementById('obs');
  mascaraFone(fone);
  obs.addEventListener('input', () => { document.getElementById('contador').textContent = `${obs.value.length}/300`; });
  [nome, fone].forEach(i => i.addEventListener('input', () => i.removeAttribute('aria-invalid')));
  const salvo = lembrado(), esquecer = document.getElementById('esquecer');
  if (salvo.nome) nome.value = salvo.nome;
  if (salvo.fone) fone.value = salvo.fone;
  esquecer.hidden = !(salvo.nome || salvo.fone);
  esquecer.addEventListener('click', () => {
    try { localStorage.removeItem(CHAVE); } catch {}
    nome.value = ''; fone.value = ''; esquecer.hidden = true; nome.focus();
  });

  // Cancelar pedido (código + WhatsApp)
  const caixaCancelar = document.getElementById('cancelar'), fc = document.getElementById('form-cancelar');
  const cxCodigo = document.getElementById('cx-codigo'), cxFone = document.getElementById('cx-fone');
  const cxErro = document.getElementById('cx-erro'), cxOk = document.getElementById('cx-ok'), cxBotao = document.getElementById('cx-botao');
  mascaraFone(cxFone);
  if (salvo.fone) cxFone.value = salvo.fone;
  const codigoUrl = new URLSearchParams(location.search).get('cancelar');
  if (codigoUrl) { caixaCancelar.open = true; cxCodigo.value = codigoUrl.toUpperCase(); setTimeout(() => caixaCancelar.scrollIntoView({ block: 'center' }), 300); }
  cxCodigo.addEventListener('input', () => { cxCodigo.value = cxCodigo.value.toUpperCase(); });
  fc.addEventListener('submit', async e => {
    e.preventDefault();
    cxErro.hidden = true; cxOk.hidden = true;
    cxBotao.disabled = true; cxBotao.textContent = 'Cancelando…';
    try {
      const r = await api('/api/cancelar', { metodo: 'POST', corpo: { codigo: cxCodigo.value, whatsapp: cxFone.value } });
      const zap = linkZap(`Fala! Cancelei meu horário pelo site:\n✂️ ${r.servico}\n💈 ${r.barbeiro}\n📅 ${rotuloLongo(r.data)} às ${r.hora}\nCódigo: ${r.codigo}`);
      cxOk.innerHTML = `<p><b>Pedido cancelado.</b> ${esc(r.servico)} com ${esc(r.barbeiro)}, ${esc(rotuloLongo(r.data))} às ${esc(r.hora)}. O horário ficou livre de novo.</p>`
        + (zap ? `<a class="zap zap-verde" href="${esc(zap)}" target="_blank" rel="noopener">Avisar o barbeiro no WhatsApp</a>` : '');
      cxOk.hidden = false; cxCodigo.value = '';
      if (st.barbeiro && st.servico) carregarDias();
    } catch (err) {
      cxErro.textContent = err.message; cxErro.hidden = false;
    } finally { cxBotao.disabled = false; cxBotao.textContent = 'Cancelar pedido'; }
  });

  form.addEventListener('submit', async e => {
    e.preventDefault();
    if (btn.disabled) return;
    const n = nome.value.trim(), digitos = fone.value.replace(/\D/g, '');
    if (n.length < 2) { mostrarErro('Coloca teu nome pra ele saber quem é.'); nome.setAttribute('aria-invalid', 'true'); nome.focus(); return; }
    if (!/^\d{10,11}$/.test(digitos) || (digitos.length === 11 && digitos[2] !== '9')) {
      mostrarErro('Coloca um WhatsApp com DDD pra receber a confirmação.'); fone.setAttribute('aria-invalid', 'true'); fone.focus(); return;
    }
    mostrarErro('');
    btn.disabled = true; btn.setAttribute('aria-busy', 'true'); btn.textContent = 'Enviando…';
    try {
      const r = await api('/api/agendamentos', {
        metodo: 'POST',
        corpo: {
          barbeiro: st.barbeiro === 'tanto' ? 'tanto' : Number(st.barbeiro),
          servico: Number(st.servico), estilo: st.estilo ? Number(st.estilo) : null, plano: st.plano || null,
          data: st.dia, hora: st.hora,
          nome: n, whatsapp: digitos, observacao: obs.value.trim(),
          site: document.getElementById('site').value,
        },
      });
      lembrar({ nome: n, fone: fone.value });
      document.getElementById('esquecer').hidden = false;
      sucesso(r, n);
    } catch (err) {
      mostrarErro(err.message);
      if (err.status === 409) { st.hora = null; await carregarDias(); }
    } finally {
      btn.removeAttribute('aria-busy'); btn.textContent = 'Pedir horário'; resumo();
    }
  });

  // Links úteis depois do pedido
  const numeroZap = () => String(config.whatsapp || '').replace(/\D/g, '');
  const linkZap = texto => numeroZap() ? `https://wa.me/${numeroZap()}?text=${encodeURIComponent(texto)}` : '';
  const utc = (data, hora, mais = 0) => new Date(new Date(`${data}T${hora}:00-03:00`).getTime() + mais * 60000)
    .toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
  function linksAgenda(r, duracao) {
    const titulo = `${r.servico} · Iluminada 81`, local = config.endereco || 'Barbearia Iluminada 81, Recife – PE';
    const detalhes = `Com ${r.barbeiro || 'o barbeiro'}. Código do pedido: ${r.codigo}`;
    const ini = utc(r.data, r.hora), fim = utc(r.data, r.hora, duracao);
    const google = 'https://calendar.google.com/calendar/render?action=TEMPLATE'
      + `&text=${encodeURIComponent(titulo)}&dates=${ini}/${fim}&details=${encodeURIComponent(detalhes)}&location=${encodeURIComponent(local)}`;
    const limpa = t => t.replace(/[\\;,]/g, c => '\\' + c);
    const ics = ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Iluminada 81//Agenda//PT', 'BEGIN:VEVENT',
      `UID:${r.codigo}@iluminada81`, `DTSTAMP:${new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '')}`,
      `DTSTART:${ini}`, `DTEND:${fim}`, `SUMMARY:${limpa(titulo)}`, `DESCRIPTION:${limpa(detalhes)}`, `LOCATION:${limpa(local)}`,
      'BEGIN:VALARM', 'TRIGGER:-PT1H', 'ACTION:DISPLAY', `DESCRIPTION:${limpa(titulo)}`, 'END:VALARM',
      'END:VEVENT', 'END:VCALENDAR'].join('\r\n');
    return { google, ics: URL.createObjectURL(new Blob([ics], { type: 'text/calendar;charset=utf-8' })) };
  }

  function sucesso(r, n) {
    const s = servicoSel();
    const servicoTxt = r.servico || nomeServico(s);
    const quando = `${rotuloLongo(r.data, hoje || undefined)} às ${r.hora}`;
    const zap = linkZap(`Fala! Acabei de pedir um horário pelo site:\n✂️ ${servicoTxt}${s?.preco_centavos != null ? ' (' + reais(s.preco_centavos) + ')' : ''}\n💈 ${r.barbeiro || 'Tanto faz'}\n📅 ${quando}\n🙋 ${n}\nCódigo: ${r.codigo}`);
    const ag = linksAgenda({ ...r, servico: servicoTxt }, s?.duracao_min || 40);
    [...form.children].forEach(c => c.hidden = true);
    const quem = r.barbeiro ? 'O ' + r.barbeiro : 'O barbeiro';
    form.insertAdjacentHTML('beforeend', `
      <div class="feito" tabindex="-1">
        <h3 class="anton">Pedido enviado!</h3>
        <p>${esc(n.split(' ')[0])}, teu pedido de ${esc(servicoTxt.toLowerCase())} pra ${esc(quando)} chegou.
           ${esc(quem)} confirma e tu recebe a resposta no WhatsApp.</p>
        <p class="codigo">Código do pedido: <b>${esc(r.codigo)}</b><br><small>Guarda esse código: com ele tu cancela pelo site se precisar.</small></p>
        ${zap ? `<a class="zap zap-verde" href="${esc(zap)}" target="_blank" rel="noopener">Avisar no WhatsApp</a>` : ''}
        <div class="agenda-cel">
          <span>Salvar na agenda do celular:</span>
          <a class="zap ghost" href="${esc(ag.google)}" target="_blank" rel="noopener">Google Agenda</a>
          <a class="zap ghost" href="${esc(ag.ics)}" download="horario-iluminada81.ics">iPhone / outros</a>
        </div>
        <div class="acoes">
          <button class="zap" type="button" id="denovo">Fazer outro agendamento</button>
          <a class="zap ghost" href="./">Voltar pro início</a>
        </div>
      </div>`);
    const f = form.querySelector('.feito'); f.focus(); f.scrollIntoView({ block: 'center' });
    document.getElementById('denovo').onclick = () => {
      f.remove(); [...form.children].forEach(c => c.hidden = false);
      Object.assign(st, { dia: null, hora: null });
      nome.value = n; obs.value = '';
      carregarDias(); window.scrollTo({ top: 0 });
    };
  }

  // Início: carrega barbeiros e serviços
  (async () => {
    try {
      [barbeiros, servicos, config] = await Promise.all([api('/api/barbeiros'), api('/api/servicos'), api('/api/config').catch(() => ({}))]);
    } catch (e) {
      g('barbeiro').innerHTML = `<p class="vazio">Não deu pra carregar a agenda agora. ${esc(e.message)}</p>`;
      g('servico').innerHTML = '';
      return;
    }
    const gb = g('barbeiro'); gb.innerHTML = '';
    barbeiros.forEach(b => gb.append(botao(esc(b.nome), String(b.id), 'barbeiro')));
    if (barbeiros.length > 1) gb.append(botao('Tanto faz', 'tanto', 'barbeiro', { sub: 'quem tiver livre' }));
    const gs = g('servico'); gs.innerHTML = '';
    gs.classList.add('servicos');
    servicos.forEach(s => gs.append(cartaoServico(s)));

    const pre = new URLSearchParams(location.search).get('barbeiro');
    if (pre && barbeiros.some(b => String(b.id) === pre)) { st.barbeiro = pre; marcar('barbeiro'); }
    resumo();
  })();
})();
