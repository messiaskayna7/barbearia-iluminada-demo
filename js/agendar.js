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
  let barbeiros = [], servicos = [], dias = [], hoje = null, pedidoDias = 0, pedidoHoras = 0;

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
  // Cartão do serviço: foto + nome + preço + duração
  function cartaoServico(s) {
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
      sucesso(r, n);
    } catch (err) {
      mostrarErro(err.message);
      if (err.status === 409) { st.hora = null; await carregarDias(); }
    } finally {
      btn.removeAttribute('aria-busy'); btn.textContent = 'Pedir horário'; resumo();
    }
  });

  function sucesso(r, n) {
    const s = servicoSel();
    [...form.children].forEach(c => c.hidden = true);
    const quem = r.barbeiro ? 'O ' + r.barbeiro : 'O barbeiro';
    form.insertAdjacentHTML('beforeend', `
      <div class="feito" tabindex="-1">
        <h3 class="anton">Pedido enviado!</h3>
        <p>${esc(n.split(' ')[0])}, teu pedido de ${esc((r.servico || nomeServico(s)).toLowerCase())} pra ${esc(rotuloLongo(r.data, hoje || undefined))} às ${esc(r.hora)} chegou.
           ${esc(quem)} confirma e tu recebe a resposta no WhatsApp.</p>
        <p class="codigo">Código do pedido: ${esc(r.codigo)}</p>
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
      [barbeiros, servicos] = await Promise.all([api('/api/barbeiros'), api('/api/servicos')]);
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
