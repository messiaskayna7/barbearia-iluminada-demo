// Demonstração: responde no lugar da API (nada é salvo nem enviado)
(() => {
  const DADOS = {"servicos":[{"id":9,"nome":"Corte social máquina e tesoura","duracao_min":40,"preco_centavos":2500,"foto":"img/corte-social.jpg","estilos":[]},{"id":10,"nome":"Corte","duracao_min":40,"preco_centavos":3000,"foto":"img/corte-jaca.jpg","estilos":[{"id":1,"nome":"Degradê limpo","foto":"img/corte-degrade.jpg"},{"id":2,"nome":"Jaca","foto":"img/corte-jaca.jpg"},{"id":3,"nome":"Americano","foto":null}]},{"id":13,"nome":"Corte + freestyle básico","duracao_min":60,"preco_centavos":3500,"foto":"img/corte-freestyle.jpg","estilos":[]},{"id":2,"nome":"Barba","duracao_min":30,"preco_centavos":1500,"foto":"img/corte-barba.jpg","estilos":[]},{"id":14,"nome":"Degradê + Barba","duracao_min":60,"preco_centavos":4500,"foto":"img/corte-degrade-barba.jpg","estilos":[]},{"id":15,"nome":"Corte + Pigmentação","duracao_min":60,"preco_centavos":5000,"foto":"img/corte-pigmentacao.jpg","estilos":[]},{"id":16,"nome":"Luzes + Corte","duracao_min":120,"preco_centavos":6000,"foto":"img/corte-luzes.jpg","estilos":[]},{"id":17,"nome":"Luzes surfista 🏄🏽‍♂️","duracao_min":120,"preco_centavos":7000,"foto":"img/corte-luzes-surfista.jpg","estilos":[]},{"id":11,"nome":"Platinado","duracao_min":120,"preco_centavos":9000,"foto":"img/corte-platinado.jpg","estilos":[]},{"id":12,"nome":"Reflexo","duracao_min":120,"preco_centavos":9000,"foto":"img/corte-reflexo.jpg","estilos":[]}],"barbeiros":[{"id":1,"slug":"barbeiro-01","nome":"Vitinho","frase":"Mão boa no platinado e no desenho. Se a ideia é chegar diferente, é com ele.","especialidades":["Nevou","Luzes","Desenho"],"foto_url":"img/barbeiro-1.jpg"},{"id":2,"slug":"barbeiro-02","nome":"Barbeiro 02","frase":"Degradê na régua e acabamento na navalha. Corte limpo, todo dia.","especialidades":["Degradê","Barba","Risquinho"],"foto_url":null}],"config":{"whatsapp":"5581900000000","endereco":"Endereço da barbearia, Recife – PE","maps_url":"","horario_texto":"Seg a sáb, 9h às 19h","instagram":"barbeariailuminada"}};
  const PAUSA = 250;
  const hoje = () => {
    const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Recife', year: 'numeric', month: '2-digit', day: '2-digit' })
      .formatToParts(new Date()).map(x => [x.type, x.value]));
    return p.year + '-' + p.month + '-' + p.day;
  };
  const somar = (d, n) => new Date(new Date(d + 'T12:00:00Z').getTime() + n * 864e5).toISOString().slice(0, 10);
  const domingo = d => new Date(d + 'T12:00:00Z').getUTCDay() === 0;
  const agoraMin = () => { const [h, m] = new Intl.DateTimeFormat('pt-BR', { timeZone: 'America/Recife', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }).format(new Date()).split(':').map(Number); return h * 60 + m; };
  // Horários "ocupados" de mentira, sempre os mesmos para o mesmo dia
  const ocupado = (d, min) => ((Number(d.replace(/-/g, '')) + min * 7) % 11) < 3;
  function horarios(d, dur) {
    if (domingo(d)) return [];
    const lista = [];
    for (let m = 9 * 60; m + dur <= 19 * 60; m += 20) {
      if (m < 13 * 60 && m + dur > 12 * 60) continue; // almoço
      if (d === hoje() && m < agoraMin() + 60) continue;
      if (ocupado(d, m)) continue;
      lista.push(String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0'));
    }
    return lista;
  }
  const resp = (dados, status = 200) => new Promise(ok => setTimeout(() => ok(new Response(JSON.stringify(dados), { status, headers: { 'content-type': 'application/json' } })), PAUSA));

  const original = window.fetch.bind(window);
  window.fetch = (entrada, opcoes = {}) => {
    const url = new URL(typeof entrada === 'string' ? entrada : entrada.url, location.href);
    const i = url.pathname.indexOf('/api/');
    if (i < 0) return original(entrada, opcoes);
    const rota = url.pathname.slice(i), q = url.searchParams;
    if (rota === '/api/servicos') return resp(DADOS.servicos);
    if (rota === '/api/barbeiros') return resp(DADOS.barbeiros);
    if (rota === '/api/config') return resp(DADOS.config);
    if (rota === '/api/disponibilidade') {
      const s = DADOS.servicos.find(x => String(x.id) === q.get('servico'));
      const dur = s ? s.duracao_min : 40;
      if (q.get('data')) return resp({ horarios: horarios(q.get('data'), dur) });
      const h = hoje();
      return resp({ hoje: h, dias: Array.from({ length: 14 }, (_, n) => { const d = somar(h, n); return { data: d, livres: horarios(d, dur).length }; }) });
    }
    if (rota === '/api/agendamentos' && (opcoes.method || 'GET') === 'POST') {
      const c = JSON.parse(opcoes.body || '{}');
      const s = DADOS.servicos.find(x => x.id === c.servico);
      const e = s && s.estilos ? s.estilos.find(x => x.id === c.estilo) : null;
      const b = c.barbeiro === 'tanto' ? DADOS.barbeiros[0] : DADOS.barbeiros.find(x => x.id === c.barbeiro);
      return resp({ ok: true, codigo: 'DEMO', barbeiro: b ? b.nome : null, servico: s ? s.nome + (e ? ' · ' + e.nome : '') : '', data: c.data, hora: c.hora });
    }
    return resp({ erro: 'Indisponível na demonstração.' }, 404);
  };

  // Faixa avisando que é demonstração
  document.addEventListener('DOMContentLoaded', () => {
    const f = document.createElement('div');
    f.textContent = 'Versão de demonstração: os pedidos de horário não são enviados.';
    f.style.cssText = 'position:fixed;left:0;right:0;top:0;z-index:9999;background:#E3BC5A;color:#000;font:700 13px/1.3 system-ui,sans-serif;text-align:center;padding:4px 8px;pointer-events:none';
    document.body.append(f);
  });
})();
