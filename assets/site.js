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

  /* ---------------- carrinho ---------------- */
  const CHAVE = 'pa-carrinho';
  const itens = PA.itens || {};
  let car = []; try { car = JSON.parse(localStorage.getItem(CHAVE) || '[]'); } catch (e) { car = []; }
  let cupom = null;
  const dlg = $('#carrinho');
  const info = k => {
    if (itens[k]) return itens[k];
    const m = /^combo:(.+)\+(.+):(digital|fisico)$/.exec(k);
    if (!m) return null;
    const n = PA.livros || {};
    return { nome: 'Combo: ' + (n[m[1]] || m[1]) + ' + ' + (n[m[2]] || m[2]), fmt: m[3] === 'digital' ? 'Digital' : 'Impresso',
             preco: (PA.combo || {})[m[3]], dig: m[3] === 'digital' ? 1 : 0, capa: (PA.capas || {})[m[1]] };
  };
  const salva = () => localStorage.setItem(CHAVE, JSON.stringify(car));
  const temFis = () => car.some(i => info(i.k) && !info(i.k).dig);
  const temDig = () => car.some(i => info(i.k) && info(i.k).dig);
  const soma = () => car.reduce((t, i) => t + (info(i.k) ? info(i.k).preco * i.q : 0), 0);
  const desconto = () => cupom ? Math.round(soma() * cupom.pct) / 100 : 0;
  const toast = $('[data-toast]'); let tt;
  const avisa = msg => { if (!toast) return; toast.textContent = msg; toast.hidden = false; clearTimeout(tt); tt = setTimeout(() => toast.hidden = true, 2600); };

  const passo = n => { $$('[data-passo-car]', dlg).forEach(d => d.hidden = d.dataset.passoCar !== n);
    $('[data-car-titulo]', dlg).textContent = n === 'dados' ? 'Finalizar compra' : n === 'ok' ? 'Pedido recebido' : 'Seu carrinho'; };

  const desenha = () => {
    car = car.filter(i => info(i.k));
    const n = car.reduce((t, i) => t + i.q, 0);
    $$('[data-cart-n]').forEach(b => { b.textContent = n; b.hidden = !n; });
    if (!dlg) return;
    $('[data-car-vazio]', dlg).hidden = !!car.length;
    $('[data-car-resumo]', dlg).hidden = !car.length;
    $('[data-car-lista]', dlg).innerHTML = car.map((i, x) => {
      const d = info(i.k);
      const q = d.dig ? '<span class="car-unid">Entrega digital</span>'
        : `<span class="car-q"><button type="button" data-cq="-1" data-x="${x}" aria-label="Diminuir">−</button><output>${i.q}</output><button type="button" data-cq="1" data-x="${x}" aria-label="Aumentar">+</button></span>`;
      return `<li class="car-it"><img src="${(PA.p || '') + d.capa}" alt="" width="56" height="79"><div class="car-it-t"><strong>${d.nome}</strong><small>${d.fmt}</small>${q}</div>
        <div class="car-it-v"><span>${real(d.preco * i.q)}</span><button type="button" class="car-rm" data-rm="${x}">Remover</button></div></li>`;
    }).join('');
    $('[data-frete-car]', dlg).hidden = !temFis();
    $('[data-car-frete-l]', dlg).hidden = !temFis();
    const ds = desconto();
    $('[data-car-desc-l]', dlg).hidden = !ds;
    $('[data-car-desc]', dlg).textContent = '− ' + real(ds);
    $('[data-car-sub]', dlg).textContent = real(soma());
    const tot = real(soma() - ds) + (temFis() ? ' + frete' : '');
    $('[data-car-total]', dlg).textContent = tot; $('[data-car-total2]', dlg).textContent = tot;
  };
  const abre = (p = 'itens') => { if (!dlg) return; desenha(); passo(p); if (!dlg.open) dlg.showModal(); };
  const poe = (k, q = 1) => {
    const d = info(k); if (!d) return;
    const ja = car.find(i => i.k === k);
    if (ja) ja.q = d.dig ? 1 : Math.min(20, ja.q + q); else car.push({ k, q: d.dig ? 1 : q });
    salva(); desenha();
  };
  window.PACarrinho = { poe, abre, ver: () => car };

  $$('[data-abre-carrinho]').forEach(b => b.addEventListener('click', () => abre()));
  if (dlg) {
    dlg.addEventListener('click', e => {
      if (e.target === dlg || e.target.closest('[data-fecha-carrinho]')) { dlg.close(); return; }
      const cq = e.target.closest('[data-cq]'), rm = e.target.closest('[data-rm]');
      if (cq) { const i = car[+cq.dataset.x]; i.q = Math.min(20, Math.max(1, i.q + +cq.dataset.cq)); salva(); desenha(); }
      if (rm) { car.splice(+rm.dataset.rm, 1); salva(); desenha(); }
    });
    $('[data-aplicar-cupom]', dlg).addEventListener('click', () => {
      const c = $('[data-cupom]', dlg).value.trim().toUpperCase(), msg = $('[data-cupom-msg]', dlg), lista = PA.cupons || {};
      if (!c) { msg.textContent = 'Digite o código do cupom.'; return; }
      if (lista[c]) { cupom = { c, pct: lista[c] }; msg.textContent = `Cupom ${c} aplicado: ${lista[c]}% de desconto.`; }
      else { cupom = null; msg.textContent = 'Cupom inválido ou expirado.'; }
      desenha();
    });
    $('[data-finalizar]', dlg).addEventListener('click', () => {
      if (!car.length) return;
      const f = $('[data-passo-car=dados]', dlg);
      $('[data-endereco]', f).hidden = !temFis(); $('[data-so-dig]', f).hidden = !temDig();
      const cep = $('[data-frete-car] [data-cep]', dlg).value; if (cep && !f.cep.value) f.cep.value = cep;
      passo('dados'); f.nome.focus();
    });
    $('[data-voltar-car]', dlg).addEventListener('click', () => passo('itens'));
    const form = $('[data-passo-car=dados]', dlg);
    const valida = c => { const ok = c.checkValidity() && c.value.trim() !== ''; c.setAttribute('aria-invalid', String(!ok));
      const m = c.parentElement.querySelector('.erro'); if (m) m.hidden = ok; return ok; };
    form.addEventListener('submit', e => {
      e.preventDefault();
      const req = $$('[required]', form).concat(temFis() ? $$('[data-req-fis]', form) : []);
      const ruins = req.filter(c => !valida(c)); if (ruins.length) { ruins[0].focus(); return; }
      const dados = Object.fromEntries(new FormData(form));
      const pedido = { codigo: Math.random().toString(36).slice(2, 7).toUpperCase(), em: new Date().toISOString(), cliente: dados,
        itens: car.map(i => ({ ...info(i.k), chave: i.k, qtd: i.q })), cupom: cupom && cupom.c, desconto: desconto(), subtotal: soma() };
      if (PA.checkout) { /* plataforma de pagamento: ajustar ao formato que ela recebe */ location.href = PA.checkout; return; }
      const ps = JSON.parse(localStorage.getItem('pa-pedidos-demo') || '[]'); ps.push(pedido); localStorage.setItem('pa-pedidos-demo', JSON.stringify(ps));
      $('[data-ok-cod]', dlg).textContent = '#' + pedido.codigo;
      const lis = [];
      if (temDig()) lis.push('<li><strong>E-books:</strong> assim que o pagamento é confirmado, o link de download chega automaticamente no seu e-mail.</li>');
      if (temFis()) lis.push('<li><strong>Livros impressos:</strong> você recebe por e-mail o código de rastreio para acompanhar a entrega.</li>');
      lis.push('<li>A confirmação do pedido também vai para o seu e-mail.</li>');
      $('[data-ok-passos]', dlg).innerHTML = lis.join('');
      car = []; cupom = null; salva(); desenha(); form.reset(); passo('ok'); $('[data-passo-car=ok]', dlg).focus();
    });
  }

  /* frete: o valor real vem da plataforma de pagamento */
  document.addEventListener('input', e => { if (e.target.matches('[data-cep], input[name=cep]')) {
    const d = e.target.value.replace(/\D/g, '').slice(0, 8); e.target.value = d.length > 5 ? d.slice(0, 5) + '-' + d.slice(5) : d; } });
  document.addEventListener('click', e => {
    const b = e.target.closest('[data-calc-frete]'); if (!b) return;
    const box = b.closest('.car-campo'), cep = $('[data-cep]', box).value.replace(/\D/g, ''), msg = $('[data-frete-msg]', box);
    msg.textContent = cep.length !== 8 ? 'Digite um CEP com 8 números.' : `CEP ${cep.slice(0, 5)}-${cep.slice(5)} anotado. O valor e o prazo do frete aparecem na etapa de pagamento.`;
  });

  /* botões "comprar coleção" */
  $$('[data-add]').forEach(b => b.addEventListener('click', () => { poe(b.dataset.add); b.hasAttribute('data-direto') ? abre() : avisa('Adicionado ao carrinho'); }));

  /* compra no produto */
  $$('[data-compra]').forEach(f => {
    const qtd = $('.qtd', f), out = $('output', f), total = $('[data-total]', f), nota = $('[data-nota]', f), frete = $('[data-frete-box]', f);
    let q = 1;
    const fmt = () => $('input[type=radio]:checked', f).value;
    const atual = () => {
      const r = $('input[type=radio]:checked', f), fis = r.value === 'fisico';
      qtd.hidden = !fis; frete.hidden = !fis; if (!fis) q = 1; out.textContent = q;
      total.textContent = real(parseFloat(r.dataset.preco) * q);
      nota.textContent = fis ? 'Livro impresso: você recebe o código de rastreio por e-mail depois do envio.' : 'Entrega digital: o link de download chega no seu e-mail assim que o pagamento é confirmado.';
    };
    $$('input[type=radio]', f).forEach(i => i.addEventListener('change', atual));
    $$('[data-q]', f).forEach(b => b.addEventListener('click', () => { q = Math.min(20, Math.max(1, q + +b.dataset.q)); atual(); }));
    $('[data-comprar]', f).addEventListener('click', () => { poe(`${f.dataset.slug}:${fmt()}`, q); abre(); });
    $('[data-adicionar]', f).addEventListener('click', () => { poe(`${f.dataset.slug}:${fmt()}`, q); avisa('Adicionado ao carrinho'); });
    atual();
  });

  /* combo de dois */
  $$('[data-combo]').forEach(f => {
    const a = $('[name=a]', f), b = $('[name=b]', f), erro = $('[data-erro]', f), ir = $('[data-combo-add]', f);
    const atual = () => { const igual = a.value === b.value; erro.hidden = !igual; ir.disabled = igual; ir.style.opacity = igual ? .45 : 1; };
    $$('select, input', f).forEach(i => i.addEventListener('change', atual));
    ir.addEventListener('click', () => { if (a.value === b.value) return; poe(`combo:${a.value}+${b.value}:${$('[name=fc]:checked', f).value}`); abre(); });
    atual();
  });
  desenha();
})();
