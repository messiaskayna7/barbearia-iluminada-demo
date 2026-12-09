// Coloca o WhatsApp real da barbearia no link
Ilu.api('/api/config').then(c => {
  if (c.whatsapp) document.querySelectorAll('[data-zap]').forEach(a => { a.href = 'https://wa.me/' + c.whatsapp; });
}).catch(() => {});
