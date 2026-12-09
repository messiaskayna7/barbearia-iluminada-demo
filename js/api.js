// Utilitários comuns: chamadas à API e formatação
(() => {
  async function api(caminho, { metodo = 'GET', corpo, bruto, tipo } = {}) {
    const opcoes = { method: metodo, headers: {}, credentials: 'same-origin' };
    if (bruto) { opcoes.body = bruto; opcoes.headers['content-type'] = tipo; }
    else if (corpo !== undefined) { opcoes.body = JSON.stringify(corpo); opcoes.headers['content-type'] = 'application/json'; }
    let r;
    try { r = await fetch(caminho, opcoes); }
    catch { throw Object.assign(new Error('Sem conexão. Confere tua internet e tenta de novo.'), { status: 0 }); }
    let dados = null;
    try { dados = await r.json(); } catch {}
    if (!r.ok) throw Object.assign(new Error(dados?.erro || 'Algo deu errado. Tenta de novo.'), { status: r.status, dados });
    return dados;
  }

  const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const SEMANA = ['Dom', 'Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'];
  const SEMANA_LONGA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const dataUTC = d => new Date(d + 'T12:00:00Z');
  const dm = d => d.slice(8, 10) + '/' + d.slice(5, 7);
  const diaSemana = d => dataUTC(d).getUTCDay();
  const somarDias = (d, n) => new Date(dataUTC(d).getTime() + n * 864e5).toISOString().slice(0, 10);

  // Data de hoje em Recife
  function hojeRecife() {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Recife', year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date()).map(x => [x.type, x.value]));
    return `${p.year}-${p.month}-${p.day}`;
  }

  function rotuloDia(d, hoje = hojeRecife()) {
    if (d === hoje) return 'Hoje';
    if (d === somarDias(hoje, 1)) return 'Amanhã';
    return SEMANA[diaSemana(d)];
  }
  const rotuloLongo = (d, hoje = hojeRecife()) => {
    const r = rotuloDia(d, hoje);
    return (r === 'Hoje' || r === 'Amanhã' ? r.toLowerCase() : SEMANA_LONGA[diaSemana(d)]) + ', ' + dm(d);
  };

  function foneBonito(f) {
    const d = String(f || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
    if (d.length === 11) return `(${d.slice(0, 2)}) ${d[2]} ${d.slice(3, 7)}-${d.slice(7)}`;
    if (d.length === 10) return `(${d.slice(0, 2)}) ${d.slice(2, 6)}-${d.slice(6)}`;
    return f;
  }

  // Máscara enquanto digita: (81) 9 9999-9999
  function mascaraFone(input) {
    input.addEventListener('input', () => {
      const d = input.value.replace(/\D/g, '').slice(0, 11);
      let s = d;
      if (d.length > 2) s = `(${d.slice(0, 2)}) ` + (d.length === 11 ? `${d[2]} ${d.slice(3, 7)}${d.length > 7 ? '-' + d.slice(7) : ''}` : `${d.slice(2, 6)}${d.length > 6 ? '-' + d.slice(6) : ''}`);
      else if (d.length) s = `(${d}`;
      input.value = s;
    });
  }

  window.Ilu = { api, esc, dm, diaSemana, somarDias, hojeRecife, rotuloDia, rotuloLongo, foneBonito, mascaraFone, SEMANA, SEMANA_LONGA };
})();
