// Mensagens prontas para "Avisar no WhatsApp" (abre o wa.me do cliente)
(() => {
  const { rotuloLongo } = window.Ilu;
  const primeiro = n => String(n || '').trim().split(' ')[0];

  const textos = {
    confirmado: (a, c) =>
`Fala, ${primeiro(a.cliente_nome)}! Aqui é da Iluminada 81 💈

Teu horário tá *confirmado* ✅
✂️ ${a.servico_nome} com ${a.barbeiro_nome}
📅 ${rotuloLongo(a.data)} às ${a.hora}${c.endereco ? `\n📍 ${c.endereco}` : ''}

Atendimento só com hora marcada. Se precisar remarcar, avisa com antecedência. Tamo junto!`,

    recusado: (a) =>
`Fala, ${primeiro(a.cliente_nome)}! Aqui é da Iluminada 81 💈

Infelizmente não vai dar pra te atender ${rotuloLongo(a.data)} às ${a.hora} com ${a.barbeiro_nome} 😕
Escolhe outro horário aqui: ${location.origin}/agendar
Ou responde essa mensagem que a gente tenta um encaixe.`,

    cancelado: (a) =>
`Fala, ${primeiro(a.cliente_nome)}! Aqui é da Iluminada 81 💈

Teu horário de ${rotuloLongo(a.data)} às ${a.hora} (${a.servico_nome}) foi *cancelado*.
Pra marcar de novo: ${location.origin}/agendar`,

    remarcado: (a, c) =>
`Fala, ${primeiro(a.cliente_nome)}! Aqui é da Iluminada 81 💈

Teu horário foi *remarcado* 🔁
✂️ ${a.servico_nome} com ${a.barbeiro_nome}
📅 ${rotuloLongo(a.data)} às ${a.hora}${c.endereco ? `\n📍 ${c.endereco}` : ''}

Se não puder nesse horário, responde aqui.`,
  };

  // tipo: confirmado | recusado | cancelado | remarcado
  function linkWhatsApp(ag, tipo, config = {}) {
    const t = textos[tipo];
    return `https://wa.me/${ag.cliente_whatsapp}` + (t ? `?text=${encodeURIComponent(t(ag, config))}` : '');
  }

  window.IluMsg = { linkWhatsApp };
})();
