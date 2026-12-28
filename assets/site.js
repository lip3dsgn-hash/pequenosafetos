(() => {
  const PA = window.PA || {};
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];
  $$('[data-ano]').forEach(n => n.textContent = new Date().getFullYear());

  /* palavra por palavra */
  $$('[data-words]').forEach(el => {
    let k = 0;
    const quebra = node => {
      [...node.childNodes].forEach(n => {
        if (n.nodeType === 3) {
          const frag = document.createDocumentFragment();
          n.textContent.split(/(\s+)/).forEach(t => {
            if (!t) return;
            if (/^\s+$/.test(t)) { frag.append(' '); return; }
            const w = document.createElement('span'); w.className = 'w';
            const i = document.createElement('span'); i.textContent = t; i.style.setProperty('--k', k++);
            w.append(i); frag.append(w);
          });
          n.replaceWith(frag);
        } else if (n.nodeType === 1) quebra(n);
      });
    };
    quebra(el);
  });

  /* revelações */
  const alvos = $$('.rev, [data-words], .personagens');
  if (reduz || !('IntersectionObserver' in window)) alvos.forEach(a => a.classList.add('on'));
  else {
    const io = new IntersectionObserver(es => es.forEach(en => {
      if (en.isIntersecting) { en.target.classList.add('on'); io.unobserve(en.target); }
    }), { rootMargin: '0px 0px -8% 0px', threshold: .08 });
    alvos.forEach(a => io.observe(a));
  }

  /* topo, barra mobile e "pequeno / enorme" */
  const topo = $('#topo'), barra = $('.barra-mobile'), ident = $('.ident-t');
  const rolar = () => {
    const y = scrollY;
    topo && topo.classList.toggle('solto', y > 10);
    barra && barra.classList.toggle('on', y > innerHeight * .6 && innerHeight + y < document.body.scrollHeight - 260);
    if (ident && !reduz) {
      const r = ident.getBoundingClientRect();
      const k = Math.min(1, Math.max(0, (innerHeight * .9 - r.top) / (innerHeight * .6)));
      ident.style.setProperty('--k', k.toFixed(3));
    }
  };
  addEventListener('scroll', rolar, { passive: true }); rolar();
  if (ident && reduz) ident.style.setProperty('--k', 1);

  /* menu mobile */
  const bt = $('.abre-menu'), menu = $('#menu');
  if (bt && menu) {
    const fecha = () => { bt.setAttribute('aria-expanded', 'false'); menu.classList.remove('aberto'); };
    bt.addEventListener('click', () => {
      const ab = bt.getAttribute('aria-expanded') !== 'true';
      bt.setAttribute('aria-expanded', String(ab)); menu.classList.toggle('aberto', ab);
    });
    $$('a', menu).forEach(a => a.addEventListener('click', fecha));
    addEventListener('keydown', e => { if (e.key === 'Escape') fecha(); });
  }

  /* abas de amostras */
  $$('[data-amostras]').forEach(box => {
    const abas = $$('[role=tab]', box);
    const ativa = (a, foco) => {
      abas.forEach(b => {
        const on = b === a;
        b.setAttribute('aria-selected', on); b.tabIndex = on ? 0 : -1;
        $('#' + b.getAttribute('aria-controls')).hidden = !on;
      });
      foco && a.focus();
    };
    abas.forEach((a, i) => {
      a.addEventListener('click', () => ativa(a));
      a.addEventListener('keydown', e => {
        const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0;
        if (d) { e.preventDefault(); ativa(abas[(i + d + abas.length) % abas.length], true); }
      });
    });
  });

  const real = v => 'R$ ' + v.toFixed(2).replace('.', ',');

  /* compra no produto */
  $$('[data-compra]').forEach(f => {
    const qtd = $('.qtd', f), out = $('output', f), total = $('[data-total]', f), ir = $('[data-ir]', f), nota = $('[data-nota]', f);
    let q = 1;
    const atual = () => {
      const r = $('input[type=radio]:checked', f), fmt = r.value, preco = parseFloat(r.dataset.preco);
      const fis = fmt === 'fisico';
      qtd.hidden = !fis; if (!fis) q = 1; out.textContent = q;
      total.textContent = real(preco * q);
      nota.textContent = fis ? 'Frete e prazo informados antes do pagamento.' : 'Acesso digital após a confirmação do pagamento.';
      const base = ir.getAttribute('href').split('?')[0];
      if (PA.fase !== 'venda') ir.href = `${base}?livro=${f.dataset.slug}&formato=${fmt}${fis ? '&qtd=' + q : ''}`;
    };
    $$('input', f).forEach(i => i.addEventListener('change', atual));
    $$('[data-q]', f).forEach(b => b.addEventListener('click', () => { q = Math.min(20, Math.max(1, q + +b.dataset.q)); atual(); }));
    atual();
  });

  /* combo de dois */
  $$('[data-combo]').forEach(f => {
    const a = $('[name=a]', f), b = $('[name=b]', f), erro = $('[data-erro]', f), ir = $('[data-ir]', f);
    const atual = () => {
      const igual = a.value === b.value;
      erro.hidden = !igual; ir.setAttribute('aria-disabled', igual); ir.style.opacity = igual ? .45 : 1;
      const fmt = $('[name=fc]:checked', f).value;
      ir.href = ir.getAttribute('href').split('?')[0] + `?combo=${a.value},${b.value}&formato=${fmt}`;
    };
    $$('select, input', f).forEach(i => i.addEventListener('change', atual));
    ir.addEventListener('click', e => { if (a.value === b.value) e.preventDefault(); });
    atual();
  });

  /* lista de espera */
  const form = $('#espera');
  if (form) {
    const u = new URLSearchParams(location.search);
    const livro = u.get('livro'), fmt = u.get('formato'), combo = u.get('combo');
    const esc = $('[data-escolha]');
    if (livro && $(`option[value="${livro}"]`, form)) form.livro.value = livro;
    if (fmt) { const r = $(`[name=formato][value="${fmt === 'digital' ? 'ebook' : fmt}"]`, form); if (r) r.checked = true; }
    const nomes = PA.livros || {};
    let txt = '';
    if (combo) txt = 'Combo: ' + combo.split(',').map(s => nomes[s] || s).join(' + ');
    else if (livro === 'colecao') txt = 'Coleção completa';
    else if (livro && nomes[livro]) txt = nomes[livro];
    if (txt && esc) { esc.hidden = false; esc.textContent = 'Você escolheu: ' + txt + (fmt ? (fmt === 'fisico' ? ' · livro físico' : ' · e-book') : '') + '. Avisamos você assim que abrir.'; }

    const valida = campo => {
      const ok = campo.checkValidity() && campo.value.trim() !== '';
      campo.setAttribute('aria-invalid', String(!ok));
      const msg = campo.parentElement.querySelector('.erro'); if (msg) msg.hidden = ok;
      return ok;
    };
    $$('[required]', form).forEach(c => c.addEventListener('blur', () => valida(c)));
    form.addEventListener('submit', async e => {
      e.preventDefault();
      const ruins = $$('[required]', form).filter(c => !valida(c));
      if (ruins.length) { ruins[0].focus(); return; }
      const botao = $('button[type=submit]', form); botao.disabled = true; botao.textContent = 'Enviando…';
      const dados = Object.fromEntries(new FormData(form)); if (combo) dados.combo = combo;
      try {
        if (PA.endpoint) {
          const r = await fetch(PA.endpoint, { method: 'POST', headers: { 'Content-Type': 'application/json', Accept: 'application/json' }, body: JSON.stringify(dados) });
          if (!r.ok) throw new Error(r.status);
        } else {
          const lista = JSON.parse(localStorage.getItem('pa-espera') || '[]'); lista.push({ ...dados, em: new Date().toISOString() });
          localStorage.setItem('pa-espera', JSON.stringify(lista));
        }
        $('[data-passo=form]').hidden = true; const ok = $('[data-passo=ok]'); ok.hidden = false; ok.focus();
        scrollTo({ top: 0, behavior: reduz ? 'auto' : 'smooth' });
      } catch (err) {
        botao.disabled = false; botao.textContent = 'Quero entrar na lista';
        alert('Não foi possível enviar agora. Tente de novo em instantes.');
      }
    });
  }
})();
