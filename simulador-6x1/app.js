/* Jornada 5x2 na prática — simulador do fim da escala 6x1 · Laécio Aguiar Advogados Associados */
{
  // ===== Configuração =====
  const CONFIG = {
    endpoint: '',                // URL /exec do Google Apps Script (planilha + e-mail)
    chave: 'la-6x1-2026',
    brasilApi: 'https://brasilapi.com.br/api/cnpj/v1/',
  };

  const { NORMA, REGIMES, CARGOS, SETORES, SM, MUNICIPIOS_PILOTO, MEDIADOR } = window.DADOS;
  const M = window.Motor;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = (v, d = 0) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: d, maximumFractionDigits: d });
  const fmt = (v, d = 2) => Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (v, d = 1) => (v * 100).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%';
  const num = v => { const s = String(v ?? '').replace(/[^\d,.-]/g, ''); if (!s) return 0; const t = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : (/\.\d{3}(\.|$)/.test(s) ? s.replace(/\./g, '') : s); return Math.max(0, parseFloat(t) || 0); };
  const titulo = s => String(s || '').toLowerCase().replace(/(^|\s|-)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\b(De|Da|Do|Das|Dos|E)\b/g, w => w.toLowerCase());
  const reduz = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let uid = 0; const novoId = () => 'g' + (++uid);
  const SETA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12h14M13 6l6 6-6 6"/></svg>';

  const est = {
    tela: 0, max: 0, contato: {}, empresa: null, cnpj: '', categoria: '', setorId: '', municipio: '', regime: '', receita: 0,
    grupos: [], opts: { fap: 1, multa: true, compensacao42: true, usarHECCT: true }, inicioEnviado: false,
  };

  // ===== Ícones animados das categorias =====
  const S = 'fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"';
  const ICONES = {
    carrinho: `<svg viewBox="0 0 48 48" ${S}><g class="a-carrinho"><path d="M3 8h6l4.5 20h22L40 14H12"/><path d="M15 21h22"/><g class="a-roda" style="transform-origin:17px 36px"><circle cx="17" cy="36" r="3.6"/><path d="M17 32.4v7.2"/></g><g class="a-roda" style="transform-origin:32px 36px"><circle cx="32" cy="36" r="3.6"/><path d="M32 32.4v7.2"/></g></g></svg>`,
    prato: `<svg viewBox="0 0 48 48" ${S}><path class="a-vapor" d="M17 18c-2.5-3 2.5-5 0-9"/><path class="a-vapor" style="animation-delay:.35s" d="M24 18c-2.5-3 2.5-5 0-9"/><path class="a-vapor" style="animation-delay:.7s" d="M31 18c-2.5-3 2.5-5 0-9"/><g class="a-prato"><path d="M6 25h36a18 15 0 0 1-36 0z"/><path d="M17 41h14"/></g></svg>`,
    coracao: `<svg viewBox="0 0 48 48" ${S}><path class="a-batida" d="M24 40S9 31 9 20.5A8 8 0 0 1 24 16a8 8 0 0 1 15 4.5C39 31 24 40 24 40z"/><polyline class="a-ecg" points="2,26 13,26 17,19 22,33 26,22 29,26 46,26" stroke="#E3262E"/></svg>`,
    tesoura: `<svg viewBox="0 0 48 48" ${S}><g class="a-lamina1"><path d="M19 33L36 5"/><circle cx="15" cy="38" r="5"/></g><g class="a-lamina2"><path d="M29 33L12 5"/><circle cx="33" cy="38" r="5"/></g><circle cx="24" cy="22" r="1.6" fill="currentColor"/></svg>`,
    cama: `<svg viewBox="0 0 48 48" ${S}><path d="M5 36V14M5 29h38v7M43 29v-3a6 6 0 0 0-6-6H21v9"/><rect x="9" y="21" width="9" height="6" rx="2"/><text class="a-z" x="30" y="14" font-size="10" font-weight="800" fill="currentColor" stroke="none">z</text><text class="a-z" style="animation-delay:.6s" x="37" y="8" font-size="8" font-weight="800" fill="currentColor" stroke="none">z</text></svg>`,
    engrenagem: `<svg viewBox="0 0 48 48" ${S}><g class="a-engrenagem"><circle cx="30" cy="30" r="8"/><circle cx="30" cy="30" r="2.6"/><path d="M30 17v4M30 39v4M17 30h4M39 30h4M20.8 20.8l2.8 2.8M36.4 36.4l2.8 2.8M20.8 39.2l2.8-2.8M36.4 23.6l2.8-2.8"/></g><g class="a-chave"><path d="M5 43l12-12"/><path d="M16 26a7 7 0 1 0 8-8l-4 4 1 3 3 1 4-4"/></g></svg>`,
    fabrica: `<svg viewBox="0 0 48 48" ${S}><circle class="a-fumaca" cx="39" cy="8" r="2.6"/><circle class="a-fumaca" style="animation-delay:.6s" cx="41" cy="6" r="2.2"/><circle class="a-fumaca" style="animation-delay:1.2s" cx="37" cy="7" r="2"/><path d="M4 42V24l10 6v-6l10 6v-6l10 6V13h9v29z"/><path d="M10 36h4M19 36h4M28 36h4"/></svg>`,
    caminhao: `<svg viewBox="0 0 48 48" ${S}><path class="a-vento" d="M-2 18h-7M-1 25h-9"/><g class="a-caminhao"><path d="M3 11h25v21H3zM28 18h9l7 8v6H28"/></g><g class="a-roda" style="transform-origin:12px 35px"><circle cx="12" cy="35" r="4"/><path d="M12 31v8"/></g><g class="a-roda" style="transform-origin:36px 35px"><circle cx="36" cy="35" r="4"/><path d="M36 31v8"/></g></svg>`,
    grade: `<svg viewBox="0 0 48 48" ${S}><rect class="a-q" x="6" y="6" width="15" height="15" rx="4"/><rect class="a-q" style="animation-delay:.15s" x="27" y="6" width="15" height="15" rx="4"/><rect class="a-q" style="animation-delay:.3s" x="6" y="27" width="15" height="15" rx="4"/><rect class="a-q" style="animation-delay:.45s" x="27" y="27" width="15" height="15" rx="4"/></svg>`,
  };
  const CHECK = '<span class="check"><svg viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="3.4" stroke-linecap="round" stroke-linejoin="round"><path d="M5 12l5 5 9-10"/></svg></span>';

  // Percentuais de empregados em 6x1: pesquisa Sebrae com dados do MTE (2026)
  const CATEGORIAS = [
    { id: 'comercio', nome: 'Comércio varejista', ico: 'carrinho', jornada: 'Jornada típica: 6 dias por semana', impacto: 'alto', p6x1: '42% dos empregados em 6x1', setores: ['supermercado', 'minimercado', 'farmacia', 'vestuario', 'construcao_loja', 'posto', 'varejo'] },
    { id: 'alimentacao', nome: 'Alimentação e bebidas', ico: 'prato', jornada: 'Jornada típica: 6 dias por semana', impacto: 'alto', p6x1: '47% dos empregados em 6x1', setores: ['restaurante', 'lanchonete', 'padaria'] },
    { id: 'hospedagem', nome: 'Hospedagem e turismo', ico: 'cama', jornada: 'Operação de 7 dias, com turnos', impacto: 'alto', p6x1: '52% dos empregados em 6x1', setores: ['hotel'] },
    { id: 'saude', nome: 'Saúde e bem-estar', ico: 'coracao', jornada: 'Plantões e fins de semana', impacto: 'medio', p6x1: 'Clínicas e academias', setores: ['clinica', 'academia'] },
    { id: 'beleza', nome: 'Beleza e estética', ico: 'tesoura', jornada: 'Pico aos sábados', impacto: 'medio', p6x1: 'Salões e barbearias', setores: ['salao'] },
    { id: 'automotivo', nome: 'Oficinas e serviços', ico: 'engrenagem', jornada: 'Jornada típica: 6 dias por semana', impacto: 'medio', p6x1: '31% dos empregados em 6x1', setores: ['oficina'] },
    { id: 'industria', nome: 'Indústria', ico: 'fabrica', jornada: 'Jornada típica: 5 dias por semana', impacto: 'medio', p6x1: '33% dos empregados em 6x1', setores: ['industria'] },
    { id: 'distribuicao', nome: 'Atacado e distribuição', ico: 'caminhao', jornada: 'Entregas e expedição', impacto: 'medio', p6x1: 'Distribuidoras e atacados', setores: ['distribuidora'] },
    { id: 'outro', nome: 'Outro setor', ico: 'grade', jornada: 'Informe a sua realidade', impacto: 'baixo', p6x1: 'Cálculo pela regra geral', setores: ['outro'] },
  ];
  const IMPACTO = { alto: 'Impacto alto na folha', medio: 'Impacto médio na folha', baixo: 'Depende da escala' };
  const catDoSetor = sid => CATEGORIAS.find(c => c.setores.includes(sid));

  // ===== Abertura =====
  function intro() {
    const box = $('#intro');
    if (location.hash === '#apresentacao') { box.remove(); return; }
    const nome = $('#nomeIntro');
    nome.innerHTML = [...'LAÉCIO AGUIAR'].map((c, i) => `<span style="animation-delay:${1.35 + i * 0.05}s">${c === ' ' ? '&nbsp;' : c}</span>`).join('');
    let fim = false;
    const sair = () => { if (fim) return; fim = true; box.classList.add('sai'); setTimeout(() => box.remove(), 900); };
    box.addEventListener('click', sair);
    document.addEventListener('keydown', sair, { once: true });
    setTimeout(sair, reduz ? 300 : 3700);
  }

  // ===== Hero =====
  function hero() {
    const d42 = M.dias('2026-12-16'), d40 = M.dias('2027-12-16');
    const falta = d => d > 0 ? `faltam ${d} dia${d > 1 ? 's' : ''}` : 'em vigor';
    $('#marcosHero').innerHTML = `<span class="etq">42h + 2 repousos <small>16/12/2026 · ${falta(d42)}</small></span><span class="etq">40h definitivas <small>16/12/2027 · ${falta(d40)}</small></span>`;
    const marcas = []; for (let i = 0; i < 60; i++) { const a = i * 6 * Math.PI / 180, l = i % 5 ? 8 : 18, r1 = 176, r2 = r1 - l; marcas.push(`<line x1="${200 + r1 * Math.sin(a)}" y1="${200 - r1 * Math.cos(a)}" x2="${200 + r2 * Math.sin(a)}" y2="${200 - r2 * Math.cos(a)}" stroke="${i % 5 ? '#55555c' : '#e4e4e7'}" stroke-width="${i % 5 ? 2 : 4}" stroke-linecap="round"/>`); }
    $('#marcasRelogio').innerHTML = marcas.join('');
    const seq = [44, 42, 40]; let k = 0;
    const el = $('#horasHero');
    const passo = () => { const de = seq[k % 3], para = seq[(k + 1) % 3]; k++; contar(el, de, para, 900, v => Math.round(v) + 'h'); };
    if (!reduz) setInterval(passo, 2600);
  }

  // contador animado
  function contar(el, de, para, ms = 1200, f = v => brl(v)) {
    if (reduz) { el.textContent = f(para); return; }
    const t0 = performance.now();
    const tick = t => { const p = Math.min(1, (t - t0) / ms), e = 1 - Math.pow(1 - p, 3); el.textContent = f(de + (para - de) * e); if (p < 1) requestAnimationFrame(tick); };
    requestAnimationFrame(tick);
  }

  // ===== Navegação =====
  const ROT = ['Início', 'Você', 'Categoria', 'Negócio', 'Equipe', 'Jornada', 'Resultado'];
  function ir(n) {
    if (n > est.tela && !validar(est.tela)) return;
    if (est.tela === 1 && n === 2) enviarInicio();
    est.tela = n; est.max = Math.max(est.max, n);
    $$('.tela').forEach(t => t.classList.toggle('ativa', t.id === 't' + n));
    $('#progresso').hidden = n === 0;
    $('#barraProg').style.width = (n / 6 * 100) + '%';
    $('#rotProg').innerHTML = ROT.slice(1).map((r, i) => `<span class="${i + 1 === n ? 'at' : ''}" style="${i + 1 === n ? 'color:#fff;font-weight:700' : ''}">${r}</span>`).join('');
    if (n === 2) renderCats();
    if (n === 3) renderNegocio();
    if (n === 4) renderEquipe();
    if (n === 5) renderJornada();
    if (n === 6) renderResultado();
    window.scrollTo({ top: 0, behavior: reduz ? 'auto' : 'smooth' });
  }

  function validar(n) {
    if (n === 1) {
      const c = lerContato(), cn = $('#fCnpj').value.replace(/\D/g, '');
      const lista = [['fNome', c.nome.length < 3], ['fTel', c.telefone.replace(/\D/g, '').length < 10], ['fEmpresa', c.empresa.length < 2], ['fConsent', !c.consentimento]];
      lista.forEach(([id, f]) => marcaFalta(campoDe(id), f));
      const algum = lista.some(x => x[1]), cnpjRuim = cn && !M.cnpjValido(cn);
      $('#e1').textContent = algum ? 'Preencha os campos marcados com *.' + (cnpjRuim ? ' Confira também o CNPJ (ou deixe em branco).' : '') : cnpjRuim ? 'Confira o CNPJ ou deixe em branco.' : '';
      const prim = lista.find(x => x[1]); if (prim) $('#' + prim[0]).focus({ preventScroll: true });
      return !algum && !cnpjRuim;
    }
    if (n === 2) { const ok = !!est.setorId; $('#e2').textContent = ok ? '' : 'Escolha a categoria e o tipo de negócio.'; return ok; }
    if (n === 3) {
      const lista = [[campoDe('fMun'), !est.municipio], [$('#cRegime'), !est.regime], [$('#cReceita'), !est.receita]];
      lista.forEach(([el, f]) => marcaFalta(el, f));
      const algum = lista.some(x => x[1]);
      $('#e3').textContent = algum ? 'Preencha os campos marcados com *.' : ''; return !algum;
    }
    if (n === 4) {
      const ok = est.grupos.some(g => g.qtd > 0 && g.salario > 0);
      const baixo = est.grupos.find(g => g.qtd > 0 && g.salario > 0 && g.salario < SM);
      const semNome = est.grupos.find(g => g.livre && g.qtd > 0 && !g.nomeLivre.trim());
      $('#e4').textContent = !ok ? 'Adicione pelo menos um cargo com pessoas e salário.' : semNome ? 'Escreva o nome do cargo que você incluiu (ou escolha um da lista).' : baixo ? `O salário de "${baixo.nome}" está abaixo do mínimo (R$ 1.621,00).` : '';
      if (semNome) document.querySelector(`#linhas [data-id="${semNome.id}"] input[data-c="nome"]`)?.focus();
      return ok && !semNome;
    }
    return true;
  }

  // Asterisco só acende quando o campo obrigatório ficou vazio
  const campoDe = id => $('#' + id)?.closest('.campo, .chk');
  function marcaFalta(el, sim) { if (!el) return; el.classList.remove('falta'); if (sim) { void el.offsetWidth; el.classList.add('falta'); } }
  function tiraFalta(c) {
    if (!c) return; c.classList.remove('falta');
    const t = c.closest('.tela'); if (t && !t.querySelector('.falta')) t.querySelectorAll('p.erro').forEach(p => { if (p.textContent.startsWith('Preencha')) p.textContent = ''; });
  }
  const limpaFalta = e => tiraFalta(e.target.closest?.('.falta'));
  document.addEventListener('input', limpaFalta); document.addEventListener('change', limpaFalta);

  // ===== Passo 1: identificação =====
  const mascCnpj = v => v.replace(/\D/g, '').slice(0, 14).replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2');
  const mascTel = v => { const d = v.replace(/\D/g, '').slice(0, 11); return d.length > 10 ? d.replace(/^(\d{2})(\d)(\d{4})(\d{0,4}).*/, '($1) $2 $3-$4') : d.replace(/^(\d{2})(\d{4})(\d{0,4}).*/, '($1) $2-$3'); };
  const lerContato = () => ({ nome: $('#fNome').value.trim(), telefone: $('#fTel').value.trim(), empresa: $('#fEmpresa').value.trim(), consentimento: $('#fConsent').checked });
  function initPasso1() {
    $('#fTel').addEventListener('input', e => e.target.value = mascTel(e.target.value));
    $('#fCnpj').addEventListener('input', e => { e.target.value = mascCnpj(e.target.value); if (e.target.value.replace(/\D/g, '').length === 14) consultarCnpj(); });
  }
  let ultimoCnpj = '';
  async function consultarCnpj() {
    const c = $('#fCnpj').value.replace(/\D/g, '');
    const box = $('#cnpjInfo');
    if (!M.cnpjValido(c)) { box.innerHTML = '<p class="erro">CNPJ inválido. Confira os 14 dígitos ou deixe em branco.</p>'; return; }
    if (c === ultimoCnpj) return; ultimoCnpj = c; est.cnpj = mascCnpj(c);
    box.innerHTML = '<p class="ajuda">Consultando a base pública da Receita…</p>';
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 9000);
      const r = await fetch(CONFIG.brasilApi + c, { signal: ctl.signal }); clearTimeout(t);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json();
      const e = est.empresa = { razao: d.razao_social || '', fantasia: d.nome_fantasia || '', cnae: String(d.cnae_fiscal || ''), cnaeDesc: d.cnae_fiscal_descricao || '', municipio: titulo(d.municipio || ''), uf: d.uf || '', situacao: d.descricao_situacao_cadastral || '', porte: d.porte || '', simples: d.opcao_pelo_simples, mei: d.opcao_pelo_mei };
      const sid = M.setorPorCnae(e.cnae); if (sid) { est.setorId = sid; est.categoria = catDoSetor(sid)?.id || 'outro'; }
      if (e.municipio) est.municipio = e.municipio;
      const fora = e.simples === false || (e.simples == null && /demais/i.test(e.porte));
      est.foraSimples = !!fora && e.mei !== true;
      est.regime = e.mei === true ? 'mei' : e.simples === true ? 'simples' : fora ? (['presumido', 'real'].includes(est.regime) ? est.regime : '') : est.regime;
      if (!$('#fEmpresa').value.trim()) $('#fEmpresa').value = e.fantasia || e.razao;
      box.innerHTML = `<div class="ok-cnpj"><b>${esc(e.razao)}</b> · ${esc(e.municipio)}/${esc(e.uf)} · ${esc(e.situacao || '')}<br>CNAE ${esc(e.cnae)} — ${esc(e.cnaeDesc)}<br><span class="ajuda">${est.foraSimples ? 'Já deixamos o setor e o município preenchidos. Sua empresa não está no Simples: no próximo passo, escolha Lucro Presumido ou Lucro Real.' : 'Já deixamos o setor, o município e o regime preenchidos para você conferir.'}</span></div>`;
    } catch (err) {
      est.empresa = null;
      box.innerHTML = '<p class="ajuda">Não foi possível consultar a Receita agora. Sem problema: você escolhe a categoria no próximo passo.</p>';
    }
  }

  // ===== Passo 2: categorias =====
  function renderCats() {
    $('#cats').innerHTML = CATEGORIAS.map((c, i) => `<button type="button" class="card" data-cat="${c.id}" aria-pressed="${est.categoria === c.id}" style="animation-delay:${i * 0.06}s">${CHECK}<span class="ico">${ICONES[c.ico]}</span><b>${esc(c.nome)}</b><small>${esc(c.jornada)}<br>${esc(c.p6x1)}</small><span class="selo ${c.impacto}">${IMPACTO[c.impacto]}</span></button>`).join('');
    renderSubs();
  }
  function renderSubs() {
    const c = CATEGORIAS.find(x => x.id === est.categoria);
    const box = $('#subs');
    if (!c) { box.hidden = true; return; }
    if (c.setores.length === 1) { est.setorId = c.setores[0]; box.hidden = true; return; }
    box.hidden = false;
    $('#listaSubs').innerHTML = c.setores.map((sid, i) => { const s = SETORES.find(x => x.id === sid); return `<button type="button" class="chip" data-sub="${sid}" aria-pressed="${est.setorId === sid}" style="animation-delay:${i * 0.05}s">${esc(s.nome)}</button>`; }).join('');
  }
  function initPasso2() {
    $('#cats').addEventListener('click', e => {
      const b = e.target.closest('[data-cat]'); if (!b) return;
      if (est.categoria !== b.dataset.cat) { est.categoria = b.dataset.cat; est.setorId = ''; }
      $$('#cats .card').forEach(x => x.setAttribute('aria-pressed', x === b));
      renderSubs(); $('#e2').textContent = '';
      if (!$('#subs').hidden) setTimeout(() => $('#subs').scrollIntoView({ behavior: reduz ? 'auto' : 'smooth', block: 'center' }), 120);
    });
    $('#listaSubs').addEventListener('click', e => {
      const b = e.target.closest('[data-sub]'); if (!b) return;
      est.setorId = b.dataset.sub; $$('#listaSubs .chip').forEach(x => x.setAttribute('aria-pressed', x === b)); $('#e2').textContent = '';
    });
  }

  // ===== Passo 3: negócio =====
  const RMIN = 50000, RMAX = 60000000;
  const r2pos = v => Math.round(1000 * Math.log(Math.max(RMIN, Math.min(RMAX, v)) / RMIN) / Math.log(RMAX / RMIN));
  const pos2r = p => { const v = RMIN * Math.pow(RMAX / RMIN, p / 1000); const mag = Math.pow(10, Math.floor(Math.log10(v)) - 1); return Math.round(v / mag) * mag; };
  function renderNegocio() {
    $('#fMun').value = est.municipio || '';
    $('#listaMun').innerHTML = MUNICIPIOS_PILOTO.map(m => `<option value="${esc(m)}">`).join('');
    renderRegimes();
    if (est.receita) { $('#fRange').value = r2pos(est.receita); $('#fReceita').value = brl(est.receita); } else { $('#fRange').value = 0; $('#fReceita').value = ''; }
    renderPessoas();
  }
  const REG_UI = {
    presumido: { nome: 'Lucro Presumido', desc: 'Fora do Simples. O imposto de renda incide sobre um lucro estimado (percentual do faturamento).', curta: 'Imposto sobre um lucro estimado.' },
    real: { nome: 'Lucro Real', desc: 'Fora do Simples. O imposto de renda incide sobre o lucro que a empresa de fato teve.', curta: 'Imposto sobre o lucro efetivo.' },
    simples: { nome: 'Simples Nacional', desc: 'Comércio, indústria e a maioria dos serviços.' },
    simples_iv: { nome: 'Simples · Anexo IV', desc: 'Obras, limpeza, vigilância e advocacia.' },
    mei: { nome: 'MEI', desc: 'Microempreendedor com empregado.' },
  };
  const REG_TXT = {
    presumido: 'Fora do Simples, a empresa paga 20% de INSS sobre a folha, mais o seguro de acidente de trabalho (RAT) e as contribuições a terceiros (Sistema S). Lei 8.212/1991, art. 22.',
    real: 'Na folha, os encargos são os mesmos do Presumido: 20% de INSS, RAT e terceiros (Lei 8.212/1991, art. 22). A diferença: no Lucro Real, salários e encargos reduzem o lucro tributável (IRPJ e CSLL), efeito que o simulador não desconta.',
    simples: 'No Simples, o INSS da empresa já vem dentro da guia única (DAS); fora dela, só o FGTS. LC 123/2006, art. 13, VI.',
    simples_iv: 'No Anexo IV, o INSS da empresa (20% + RAT) é pago à parte, fora do DAS. LC 123/2006, art. 18, § 5º-C.',
    mei: 'O MEI paga 3% de INSS sobre o salário do empregado. LC 123/2006, art. 18-C.',
  };
  function renderRegimes() {
    const destaque = est.foraSimples && !est.regime;
    const card = (id, i) => { const u = REG_UI[id], e = M.encargoTotal(id, est.setorId || 'outro'), g = id === 'presumido' || id === 'real';
      return `<button type="button" class="reg${g ? ' grande' : ''}${g && destaque ? ' destaque' : ''}" data-reg="${id}" aria-pressed="${est.regime === id}" style="animation-delay:${i * 0.06}s">${CHECK}<b>${u.nome}</b><small>${u.curta ? `<span class="d-longa">${u.desc}</span><span class="d-curta">${u.curta}</span>` : u.desc}</small><span class="pct">+${pct(e.total)}<i>a mais sobre cada salário</i></span></button>`; };
    $('#regimes').innerHTML = (destaque ? '<p class="reg-dica">Pela Receita, sua empresa não está no Simples. Escolha Lucro Presumido ou Lucro Real.</p>' : '')
      + `<div class="reg-grandes">${['presumido', 'real'].map(card).join('')}</div>`
      + `<div class="reg-peq"><span class="reg-sep">Simples Nacional ou MEI</span>${['simples', 'simples_iv', 'mei'].map((id, i) => card(id, i + 2)).join('')}</div>`;
    $('#notaRegime').textContent = est.regime ? REG_TXT[est.regime] : 'O percentual soma o que a empresa paga além do salário: férias + 1/3, 13º, FGTS, multa do FGTS provisionada e o INSS da empresa, que muda conforme o regime.';
  }
  function renderPessoas() {
    const box = $('#pessoas'), txt = $('#pessoasTxt');
    if (!est.receita || !est.setorId) { box.innerHTML = ''; txt.innerHTML = ''; return; }
    const q = M.sugerirQuadro(est.setorId, est.receita, { mei: est.regime === 'mei' });
    const s = SETORES.find(x => x.id === est.setorId);
    txt.innerHTML = `Com esse faturamento, o típico no setor <b>${esc(s.nome.toLowerCase())}</b> é ter cerca de <b>${q.n}</b> empregado${q.n !== 1 ? 's' : ''}.`;
    const gest = q.linhas.filter(l => CARGOS[l.cargoId]?.gestao).reduce((a, l) => a + l.qtd, 0);
    const pessoa = v => `<svg viewBox="0 0 18 24" class="${v ? 'v' : ''}" fill="currentColor"><circle cx="9" cy="5" r="4"/><path d="M1 23c0-6 3.5-10 8-10s8 4 8 10z"/></svg>`;
    const lim = Math.min(q.n, 60);
    box.innerHTML = Array.from({ length: lim }, (_, i) => pessoa(i < gest)).join('') + (q.n > 60 ? `<span class="ajuda" style="align-self:center">+${q.n - 60}</span>` : '');
    [...box.querySelectorAll('svg')].forEach((p, i) => p.style.animationDelay = Math.min(i * 0.025, 1.2) + 's');
  }
  function initPasso3() {
    $('#fMun').addEventListener('input', e => est.municipio = e.target.value.trim());
    $('#regimes').addEventListener('click', e => { const b = e.target.closest('[data-reg]'); if (!b) return; est.regime = b.dataset.reg; $$('#regimes .reg').forEach(x => { x.setAttribute('aria-pressed', x === b); x.classList.remove('destaque'); }); $('#regimes .reg-dica')?.remove(); tiraFalta($('#cRegime')); $('#notaRegime').textContent = REG_TXT[est.regime]; renderPessoas(); });
    $('#fRange').addEventListener('input', e => { est.receita = pos2r(Number(e.target.value)); $('#fReceita').value = brl(est.receita); renderPessoas(); });
    $('#fReceita').addEventListener('input', e => { est.receita = num(e.target.value); $('#fRange').value = r2pos(est.receita || RMIN); renderPessoas(); });
    $('#fReceita').addEventListener('blur', e => { if (est.receita) e.target.value = brl(est.receita); });
  }

  // ===== Passo 4: equipe =====
  const LIVRE = 'livre';
  const ordenaPart = o => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).map(([k]) => k);
  const cargosBase = s => [...ordenaPart(s?.part), ...(s?.farmaceutico ? ['farmaceutico'] : []), ...(s?.frentista ? ['frentista'] : [])];
  // Só os cargos ligados à categoria e ao tipo de negócio escolhidos
  function cargosRelacionados() {
    const setor = SETORES.find(x => x.id === est.setorId);
    const cat = catDoSetor(est.setorId) || CATEGORIAS.find(c => c.id === est.categoria);
    const doSetor = [...new Set(cargosBase(setor))];
    const gestao = ['gerente', 'subgerente'];
    const vistos = new Set([...doSetor, ...gestao]), daCategoria = [];
    (cat?.setores || []).filter(id => id !== est.setorId).forEach(id => cargosBase(SETORES.find(x => x.id === id)).forEach(k => { if (!vistos.has(k)) { vistos.add(k); daCategoria.push(k); } }));
    return { setor, cat, doSetor, gestao, daCategoria };
  }
  function opcoesCargo(sel) {
    const { setor, cat, doSetor, gestao, daCategoria } = cargosRelacionados();
    const o = k => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(CARGOS[k].nome)}</option>`;
    const lista = new Set([...doSetor, ...gestao, ...daCategoria]);
    let h = sel && CARGOS[sel] && !lista.has(sel) ? `<optgroup label="Escolhido antes">${o(sel)}</optgroup>` : '';
    h += `<optgroup label="${esc(setor?.nome || 'Seu negócio')}">${doSetor.map(o).join('')}</optgroup>`;
    h += `<optgroup label="Gestão">${gestao.map(o).join('')}</optgroup>`;
    if (daCategoria.length) h += `<optgroup label="Outros cargos · ${esc(cat.nome)}">${daCategoria.map(o).join('')}</optgroup>`;
    return h + `<option value="${LIVRE}">✎ Escrever outro cargo…</option>`;
  }
  function addGrupo(cargoId, qtd, salario, flash = true) {
    if (cargoId !== LIVRE) {
      const ex = est.grupos.find(g => g.cargoId === cargoId && Math.abs(g.salario - salario) < 0.01);
      if (ex) { ex.qtd += qtd; ex.flash = flash; return ex; }
    }
    const s = SETORES.find(x => x.id === est.setorId);
    const g = { id: novoId(), cargoId, nome: cargoId === LIVRE ? 'Outro cargo' : (CARGOS[cargoId]?.nome || 'Outro cargo'), nomeLivre: '', livre: cargoId === LIVRE, qtd, salario, escala: s?.regime === '5x2' ? '5x2_44' : '6x1_44', dias: 6, horasDia: 7.33, gestao: false, flash, nova: true };
    est.grupos.push(g); return g;
  }
  function entrada() {
    const ccts = M.cctsPara(est.municipio, est.setorId).filter(c => !c.vencida);
    const he = est.opts.usarHECCT && ccts.length ? Math.max(0.5, ccts[0].he || 0.5) : 0.5;
    return { regime: est.regime || 'simples', setorId: est.setorId || 'outro', fap: est.opts.fap, multa: est.opts.multa, compensacao42: est.opts.compensacao42, adicionalHE: he, grupos: est.grupos };
  }
  let custoAnterior = 0;
  function renderEquipe() {
    const q = M.sugerirQuadro(est.setorId, est.receita, { mei: est.regime === 'mei' });
    const s = SETORES.find(x => x.id === est.setorId);
    $('#sugTxt').textContent = `${s?.nome || ''} · faturamento de ${brl(est.receita)} por ano · ${q.n} empregado${q.n !== 1 ? 's' : ''}`;
    $('#sug').innerHTML = q.linhas.map((l, i) => `<button type="button" data-sug="${i}" style="animation-delay:${i * 0.06}s"><span class="q">+${l.qtd}</span><span>${esc(l.nome)}<small>${esc(l.ref)}</small></span><span class="v">${brl(l.salario, 2)}</span></button>`).join('');
    $$('#sug [data-sug]').forEach(b => b.onclick = () => { const l = q.linhas[Number(b.dataset.sug)]; addGrupo(l.cargoId, l.qtd, l.salario); renderLinhas(); });
    $('#aplicarTudo').onclick = () => { est.grupos = []; q.linhas.forEach(l => addGrupo(l.cargoId, l.qtd, l.salario)); renderLinhas(); };
    if (!est.grupos.length) q.linhas.forEach(l => addGrupo(l.cargoId, l.qtd, l.salario, false));
    est.grupos.forEach(g => g.nova = true);
    renderLinhas();
  }
  const I_SOBE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 15l6-6 6 6"/></svg>';
  const I_DESCE = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.8" stroke-linecap="round" stroke-linejoin="round"><path d="M6 9l6 6 6-6"/></svg>';
  const I_GRIP = '<svg viewBox="0 0 10 16" fill="currentColor"><circle cx="2.5" cy="2.5" r="1.5"/><circle cx="7.5" cy="2.5" r="1.5"/><circle cx="2.5" cy="8" r="1.5"/><circle cx="7.5" cy="8" r="1.5"/><circle cx="2.5" cy="13.5" r="1.5"/><circle cx="7.5" cy="13.5" r="1.5"/></svg>';
  const I_LISTA = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M9 6h11M9 12h11M9 18h11"/><circle cx="4.5" cy="6" r="1.2" fill="currentColor"/><circle cx="4.5" cy="12" r="1.2" fill="currentColor"/><circle cx="4.5" cy="18" r="1.2" fill="currentColor"/></svg>';
  function linhaHtml(g, i, n) {
    const cargo = g.livre
      ? `<div class="c-cargo livre"><input data-c="nome" maxlength="60" placeholder="Escreva o cargo" aria-label="Nome do cargo" value="${esc(g.nomeLivre)}"><button type="button" class="volta" data-lista="${g.id}" title="Escolher da lista" aria-label="Escolher da lista">${I_LISTA}</button></div>`
      : `<select class="c-cargo" data-c="cargoId" aria-label="Cargo">${opcoesCargo(g.cargoId)}</select>`;
    return `<div class="linha${g.nova ? ' nova' : ''}${g.flash ? ' flash' : ''}" data-id="${g.id}" ${g.nova ? `style="animation-delay:${Math.min(i * 0.05, 0.4)}s"` : ''}>
        <div class="ordem" title="Arraste para mudar a ordem"><button type="button" data-mv="-1" aria-label="Subir ${esc(g.nome)}" ${i === 0 ? 'disabled' : ''}>${I_SOBE}</button><span class="grip" aria-hidden="true">${I_GRIP}</span><button type="button" data-mv="1" aria-label="Descer ${esc(g.nome)}" ${i === n - 1 ? 'disabled' : ''}>${I_DESCE}</button></div>
        ${cargo}
        <input data-c="qtd" inputmode="numeric" aria-label="Pessoas" value="${g.qtd}">
        <input data-c="salario" inputmode="decimal" aria-label="Salário" value="${fmt(g.salario)}">
        <button class="rm" type="button" data-rm="${g.id}" aria-label="Remover">×</button></div>`;
  }
  function renderLinhas(foco) {
    const box = $('#linhas'), n = est.grupos.length;
    box.innerHTML = n ? est.grupos.map((g, i) => linhaHtml(g, i, n)).join('') : '<div class="vazio">Nenhum cargo ainda. Toque nas sugestões do seu setor.</div>';
    $('#cabLinhas').hidden = !n; $('#dicaOrdem').hidden = n < 2;
    est.grupos.forEach(g => { g.flash = false; g.nova = false; });
    if (foco) box.querySelector(`[data-id="${foco}"] .c-cargo${est.grupos.find(g => g.id === foco)?.livre ? ' input' : ''}`)?.focus();
    renderAvisoCct(); atualizaTotal();
  }
  function atualizaTotal() {
    if (!est.grupos.some(g => g.qtd > 0 && g.salario > 0)) { $('#totalCusto').textContent = 'R$ 0'; $('#totalTxt').textContent = 'Custo mensal da folha hoje'; return; }
    const r = M.calcular(entrada());
    $('#totalTxt').textContent = `${r.funcionarios} empregado${r.funcionarios > 1 ? 's' : ''} · custo mensal hoje, com encargo de ${pct(r.encargo.total)}`;
    contar($('#totalCusto'), custoAnterior, r.custoHoje, 700); custoAnterior = r.custoHoje;
  }
  function renderAvisoCct() {
    const c = M.cctsPara(est.municipio, est.setorId).filter(x => x.piso && x.piso > SM && !x.vencida)[0];
    const box = $('#avisoCct');
    if (!c) { box.innerHTML = ''; return; }
    box.innerHTML = `<div class="aviso cct">A convenção <b>${esc(c.id)}</b> (${esc(c.titulo)}) fixa piso de <b>${brl(c.piso, 2)}</b> (${esc(c.pisoRotulo)}), acima do salário mínimo.<br><button type="button" class="mini" id="usarPiso">Usar o piso nas funções de base</button></div>`;
    $('#usarPiso').onclick = () => { est.grupos.forEach(g => { if (g.salario < c.piso) { g.salario = c.piso; g.flash = true; } }); renderLinhas(); };
  }
  // reordenação: setas, teclado e arrastar (mouse e toque)
  const topo = el => el.offsetTop;
  function flip(els, mudar) {
    const antes = new Map(els.map(el => [el, topo(el)]));
    mudar();
    if (reduz) return;
    els.forEach(el => { const d = antes.get(el) - topo(el); if (d) el.animate([{ transform: `translateY(${d}px)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
  }
  function sincronizaOrdem() {
    const box = $('#linhas'), rows = [...box.querySelectorAll('.linha')];
    est.grupos = rows.map(r => est.grupos.find(g => g.id === r.dataset.id)).filter(Boolean);
    rows.forEach((r, k) => { r.querySelector('[data-mv="-1"]').disabled = k === 0; r.querySelector('[data-mv="1"]').disabled = k === rows.length - 1; });
  }
  function marcaMovida(row) { row.classList.remove('movida'); void row.offsetWidth; row.classList.add('movida'); }
  function moverLinha(id, dir) {
    const box = $('#linhas'), rows = [...box.querySelectorAll('.linha')];
    const i = rows.findIndex(r => r.dataset.id === id), j = i + dir;
    if (i < 0 || j < 0 || j >= rows.length) return;
    flip(rows, () => { if (dir > 0) box.insertBefore(rows[j], rows[i]); else box.insertBefore(rows[i], rows[j]); });
    sincronizaOrdem(); marcaMovida(rows[i]);
    const b = rows[i].querySelector(`[data-mv="${dir}"]`); (b.disabled ? rows[i].querySelector(`[data-mv="${-dir}"]`) : b).focus();
  }
  function initArraste(box) {
    let d = null, raf = 0;
    const centro = el => topo(el) + el.offsetHeight / 2;
    const reposiciona = () => {
      d.dy = d.cy - d.y0;
      const rows = [...box.querySelectorAll('.linha')], i = rows.indexOf(d.row);
      const meio = topo(d.row) + d.dy + d.row.offsetHeight / 2, prox = rows[i + 1], ant = rows[i - 1];
      const alvo = prox && meio > centro(prox) ? prox : ant && meio < centro(ant) ? ant : null;
      if (alvo) {
        const antes = topo(d.row);
        flip([alvo], () => { if (alvo === prox) box.insertBefore(prox, d.row); else box.insertBefore(d.row, ant); });
        try { d.h.setPointerCapture(d.id); } catch (_) { /* captura perdida */ }
        d.y0 += topo(d.row) - antes; d.dy = d.cy - d.y0;
      }
      d.row.style.transform = `translateY(${d.dy}px) scale(1.02)`;
    };
    const rolar = () => {   // rolagem automática perto das bordas da tela
      if (!d) return;
      const borda = 80, v = d.cy < borda ? -(borda - d.cy) / 5 - 2 : d.cy > innerHeight - borda ? (d.cy - innerHeight + borda) / 5 + 2 : 0;
      if (v) { const a = scrollY; scrollBy(0, v); const ds = scrollY - a; if (ds) { d.y0 -= ds; reposiciona(); } }
      raf = requestAnimationFrame(rolar);
    };
    const mover = e => { if (!d || e.pointerId !== d.id) return; e.preventDefault(); d.cy = e.clientY; reposiciona(); };
    const soltar = e => {
      if (!d || e.pointerId !== d.id) return;
      const { row, dy, pos } = d; d = null; cancelAnimationFrame(raf);
      removeEventListener('pointermove', mover); removeEventListener('pointerup', soltar); removeEventListener('pointercancel', soltar);
      row.style.transform = '';
      if (!reduz && dy) row.animate([{ transform: `translateY(${dy}px) scale(1.02)` }, { transform: 'none' }], { duration: 220, easing: 'cubic-bezier(.2,.8,.2,1)' });
      row.classList.remove('arrastando'); box.classList.remove('em-arraste');
      sincronizaOrdem();
      if (est.grupos.findIndex(g => g.id === row.dataset.id) !== pos) marcaMovida(row);
    };
    box.addEventListener('pointerdown', e => {
      const h = e.target.closest('.ordem');
      if (d || !h || e.target.closest('button') || (e.pointerType === 'mouse' && e.button !== 0) || est.grupos.length < 2) return;
      e.preventDefault();
      const row = h.closest('.linha');
      try { h.setPointerCapture(e.pointerId); } catch (_) { /* sem captura */ }
      d = { row, h, y0: e.clientY, cy: e.clientY, dy: 0, id: e.pointerId, pos: est.grupos.findIndex(g => g.id === row.dataset.id) };
      row.classList.add('arrastando'); box.classList.add('em-arraste');
      addEventListener('pointermove', mover, { passive: false }); addEventListener('pointerup', soltar); addEventListener('pointercancel', soltar);
      raf = requestAnimationFrame(rolar);
    });
  }
  function initPasso4() {
    const box = $('#linhas');
    box.addEventListener('change', e => {
      const l = e.target.closest('[data-id]'); if (!l) return;
      const g = est.grupos.find(x => x.id === l.dataset.id), c = e.target.dataset.c;
      if (c === 'cargoId') {
        if (e.target.value === LIVRE) { g.antes = g.cargoId; g.salAntes = g.salario; g.cargoId = LIVRE; g.livre = true; g.nome = g.nomeLivre || 'Outro cargo'; g.gestao = false; renderLinhas(g.id); return; }
        g.cargoId = e.target.value; g.nome = CARGOS[g.cargoId]?.nome || 'Outro cargo'; g.salario = CARGOS[g.cargoId]?.sal || SM; g.gestao = false; g.flash = true; renderLinhas(); return;
      }
      if (c === 'qtd') g.qtd = Math.round(num(e.target.value));
      if (c === 'salario') { g.salario = num(e.target.value); e.target.value = fmt(g.salario); }
      if (c === 'nome') e.target.value = g.nomeLivre;
      atualizaTotal();
    });
    box.addEventListener('input', e => {
      if (e.target.dataset.c !== 'nome') return;
      const g = est.grupos.find(x => x.id === e.target.closest('[data-id]').dataset.id);
      g.nomeLivre = e.target.value.replace(/\s+/g, ' ').trimStart(); g.nome = g.nomeLivre.trim() || 'Outro cargo';
    });
    box.addEventListener('click', e => {
      const rm = e.target.closest('[data-rm]');
      if (rm) { const row = rm.closest('.linha'); const fim = () => { est.grupos = est.grupos.filter(g => g.id !== rm.dataset.rm); renderLinhas(); };
        if (reduz) fim(); else { row.classList.add('saindo'); setTimeout(fim, 260); } return; }
      const mv = e.target.closest('[data-mv]'); if (mv) { moverLinha(mv.closest('.linha').dataset.id, Number(mv.dataset.mv)); return; }
      const li = e.target.closest('[data-lista]');
      if (li) { const g = est.grupos.find(x => x.id === li.dataset.lista); const k = CARGOS[g.antes] ? g.antes : (cargosRelacionados().doSetor[0] || 'aux_geral');
        Object.assign(g, { livre: false, cargoId: k, nome: CARGOS[k].nome, salario: g.antes === k && g.salAntes ? g.salAntes : CARGOS[k].sal, flash: true }); renderLinhas(g.id); }
    });
    initArraste(box);
    $('#addLinha').onclick = () => {
      const { doSetor } = cargosRelacionados(); const usados = new Set(est.grupos.map(g => g.cargoId));
      const k = doSetor.find(c => !usados.has(c)) || doSetor[0] || 'aux_geral';
      const g = addGrupo(k, 1, CARGOS[k].sal); renderLinhas(g.id);
    };
    $('#addLivre').onclick = () => { const g = addGrupo(LIVRE, 1, SM); renderLinhas(g.id); };
  }

  // ===== Passo 5: jornada =====
  const DIAS = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];
  function semanaHoje(g) {
    const j = M.jornadaSemanal(g);
    if (g.escala === '12x36') return [1, 0, 1, 0, 1, 0, 1];
    const n = Math.round(j.dias); return DIAS.map((_, i) => i < n ? 1 : 0);
  }
  function renderJornada() {
    $('#chipsTodos').innerHTML = [['6x1_44', '6x1 · 44h'], ['5x2_44', '5x2 · 44h'], ['5x2_40', '5x2 · 40h'], ['12x36', '12x36']].map(([k, t]) => `<button type="button" class="chip" style="animation:none;opacity:1" data-todos="${k}">${t}</button>`).join('');
    const ESC = [['6x1_44', '6x1 · 7h20'], ['6x1_sab', '6x1 · sáb. 4h'], ['5x2_44', '5x2 · 8h48'], ['5x2_40', '5x2 · 8h'], ['12x36', '12x36'], ['outra', 'Outra']];
    $('#listaJ').innerHTML = est.grupos.filter(g => g.qtd > 0).map(g => {
      const j = M.jornadaSemanal(g);
      const hoje = semanaHoje(g);
      const nova = g.escala === '12x36' ? [1, 0, 1, 0, 1, 0, 1] : [1, 1, 1, 1, 1, 0, 0];
      const tags = [];
      if (j.dias > 5 && g.escala !== '12x36') tags.push('<span class="tag r">6 dias: precisa de 2 repousos</span>');
      tags.push(j.semanal > 42 ? '<span class="tag r">acima de 42h</span>' : j.semanal > 40 ? '<span class="tag a">acima de 40h</span>' : '<span class="tag g">dentro de 40h</span>');
      const c = CARGOS[g.cargoId];
      return `<div class="gj" data-id="${g.id}">
        <header><b>${esc(g.nome)} · ${g.qtd} pessoa${g.qtd > 1 ? 's' : ''}</b><span>${fmt(j.semanal, 1)}h<small class="ajuda" style="font-weight:500"> por semana</small></span></header>
        <div class="escalas">${ESC.map(([k, t]) => `<button type="button" class="chip" data-esc="${k}" aria-pressed="${g.escala === k}">${t}</button>`).join('')}</div>
        ${g.escala === 'outra' ? `<div class="grid2"><label class="campo"><span>Dias por semana</span><input data-c="dias" inputmode="numeric" value="${g.dias}"></label><label class="campo"><span>Horas por dia (sem intervalo)</span><input data-c="horasDia" inputmode="decimal" value="${fmt(g.horasDia)}"></label></div>` : ''}
        <div class="semanas"><div class="semana"><small>Hoje</small><div class="dias">${hoje.map((t, i) => `<span class="dia ${t ? 't' : 'f'}" style="transition-delay:${i * 40}ms">${DIAS[i]}</span>`).join('')}</div></div>
        <div class="semana"><small>Regra nova · até 42h e depois 40h</small><div class="dias">${nova.map((t, i) => `<span class="dia ${t ? 'n' : 'f'}" style="transition-delay:${i * 40}ms">${DIAS[i]}</span>`).join('')}</div></div></div>
        <div class="tags">${tags.join('')}</div>
        ${c?.gestao ? `<label class="chk"><input type="checkbox" data-c="gestao" ${g.gestao ? 'checked' : ''}><span>Cargo de gestão sem controle de jornada (CLT, art. 62, II: poderes de mando e gratificação de pelo menos 40%)</span></label>` : ''}
      </div>`;
    }).join('') || '<div class="vazio">Volte e informe a equipe.</div>';
  }
  function initPasso5() {
    $('#listaJ').addEventListener('click', e => { const b = e.target.closest('[data-esc]'); if (!b) return; const g = est.grupos.find(x => x.id === b.closest('.gj').dataset.id); g.escala = b.dataset.esc; renderJornada(); });
    $('#listaJ').addEventListener('change', e => {
      const box = e.target.closest('.gj'); if (!box) return; const g = est.grupos.find(x => x.id === box.dataset.id); const c = e.target.dataset.c;
      if (c === 'dias') g.dias = Math.min(7, Math.max(1, Math.round(num(e.target.value))));
      if (c === 'horasDia') g.horasDia = Math.min(14, num(e.target.value));
      if (c === 'gestao') g.gestao = e.target.checked;
      renderJornada();
    });
    $('#chipsTodos').addEventListener('click', e => { const b = e.target.closest('[data-todos]'); if (!b) return; est.grupos.forEach(g => g.escala = b.dataset.todos); renderJornada(); });
  }

  // ===== Passo 6: resultado =====
  const NOME_CAM = { horaExtra: 'Manter a equipe com hora extra', contratar: 'Contratar em tempo integral', parcial: 'Contratar em tempo parcial', reorganizar: 'Reorganizar sem contratar' };
  const melhorChave = f => ['horaExtra', 'contratar', 'parcial'].sort((a, b) => f.caminhos[a].delta - f.caminhos[b].delta)[0];
  let ultimo = null;
  function renderResultado() {
    const r = M.calcular(entrada());
    const [f42, f40] = r.fases; const s = r.setor;
    const ccts = M.cctsPara(est.municipio, est.setorId);
    const cctAtiva = ccts.find(c => !c.vencida);
    const k42 = melhorChave(f42), k40 = melhorChave(f40);
    const sem = f40.deficitSemanal === 0;
    const acum = f42.caminhos[k42].delta * 12;
    const leitura = sem
      ? `A jornada informada já cabe em 40 horas semanais: a nova regra não gera custo adicional de horas. ${r.avisos.includes('seis_dias') ? 'Mas escalas de 6 dias precisam passar a ter 2 repousos por semana a partir de 16/12/2026.' : ''}`
      : `Para manter a cobertura de hoje (${fmt(r.horasHoje, 0)} horas por semana), a transição de 42 horas custa a partir de <b>${brl(f42.caminhos[k42].delta)}</b> a mais por mês, cerca de <b>${brl(acum)}</b> nos 12 meses da fase. Com as 40 horas definitivas, o acréscimo passa a <b>${brl(f40.caminhos[k40].delta)}</b> por mês. Sem nenhum ajuste, a equipe perde ${fmt(f40.deficitSemanal, 0)} horas por semana (${pct(f40.perdaCapacidade)}).`;
    const maxV = Math.max(...['horaExtra', 'contratar', 'parcial', 'reorganizar'].flatMap(k => [f42.caminhos[k].custo, f40.caminhos[k].custo]));
    const w = v => Math.max(10, v / maxV * 100).toFixed(1);
    const dl = c => c.delta > 0 ? ` <small style="opacity:.8">(+${brl(c.delta)})</small>` : '';
    const cam = (k, titulo, sub) => `<div class="cam ${!sem && k === k40 ? 'menor' : ''}"><div><h4>${titulo}</h4><p>${sub}</p>${!sem && k === k40 ? '<span class="selo-menor">menor custo em 40h</span>' : ''}</div>
      <div><div class="rot">Transição · 42h</div><div class="bar"><i class="f42" data-w="${w(f42.caminhos[k].custo)}"></i><span>${brl(f42.caminhos[k].custo)}${dl(f42.caminhos[k])}</span></div></div>
      <div><div class="rot">Definitivo · 40h</div><div class="bar"><i class="f40" data-w="${w(f40.caminhos[k].custo)}"></i><span>${brl(f40.caminhos[k].custo)}${dl(f40.caminhos[k])}</span></div></div></div>`;
    const alertas = montarAlertas(r, ccts, s);
    const enc = r.encargo;
    const emp = est.contato.empresa || est.empresa?.razao || 'Sua empresa';
    ultimo = { r, f42, f40, k42, k40, ccts, alertas, leitura, emp, sem };

    $('#res').innerHTML = `
      <span class="olho">Resultado</span>
      <h2>${sem ? 'Sua jornada já cabe' : 'O impacto da'} <em>${sem ? 'no novo limite' : 'jornada 5x2'}</em></h2>
      <p class="ajuda">${esc(emp)}${est.cnpj ? ' · CNPJ ' + esc(est.cnpj) : ''} · ${esc(est.municipio)} · ${esc(s.nome)} · ${esc(REGIMES[r.regime].curto)}</p>
      <div class="kpis">
        <div class="kpi"><small>Folha hoje, com encargos</small><strong data-conta="${r.custoHoje}">R$ 0</strong><span>${r.funcionarios} empregados · encargo de ${pct(enc.total)}</span></div>
        <div class="kpi"><small>Transição · 16/12/2026</small><strong data-conta="${f42.caminhos[k42].custo}">R$ 0</strong><span>${f42.caminhos[k42].delta > 0 ? '+' + brl(f42.caminhos[k42].delta) + ' por mês' : 'sem custo adicional'}</span></div>
        <div class="kpi d"><small>Definitivo · 16/12/2027</small><strong data-conta="${f40.caminhos[k40].custo}">R$ 0</strong><span>${f40.caminhos[k40].delta > 0 ? '+' + brl(f40.caminhos[k40].delta) + ' por mês' : 'sem custo adicional'}</span></div>
      </div>
      <p class="leitura">${leitura}</p>
      <div class="linha-tempo"><span class="fill" id="ltFill"></span>
        <div class="marco on"><b>44h</b><small>Hoje · 1 repouso</small></div>
        <div class="marco" data-on="1"><b>42h</b><small>16/12/2026 · 2 repousos</small></div>
        <div class="marco" data-on="2"><b>40h</b><small>16/12/2027 · definitivo</small></div>
      </div>

      ${sem ? '' : `<div class="bloco"><h3>Quatro caminhos, mês a mês</h3><p class="ajuda">Custo mensal total da folha em cada fase, com encargos e provisões do seu regime.</p><div class="caminhos">
        ${cam('horaExtra', NOME_CAM.horaExtra, `${fmt(f40.porGrupo.reduce((a, g) => Math.max(a, g.hePessoaMes), 0), 1)}h extras por mês por pessoa em 40h, adicional de ${pct(r.adicionalHE, 0)} e reflexo no DSR`)}
        ${cam('contratar', `${NOME_CAM.contratar} (${f40.caminhos.contratar.vagas} pessoa${f40.caminhos.contratar.vagas > 1 ? "s" : ""})`, `salário de ${brl(f40.caminhos.contratar.salario, 2)}; a necessidade exata é de ${fmt(f40.caminhos.contratar.fte, 2)} vaga`)}
        ${cam('parcial', NOME_CAM.parcial, `${fmt(f40.caminhos.parcial.horasSemana, 0)}h por semana em ${f40.caminhos.parcial.contratos} contrato${f40.caminhos.parcial.contratos > 1 ? 's' : ''} de até 30h (CLT, art. 58-A)`)}
        ${cam('reorganizar', NOME_CAM.reorganizar, `folha igual, com ${fmt(f40.deficitSemanal, 0)}h a menos de cobertura por semana (${pct(f40.perdaCapacidade)})`)}
      </div></div>`}

      <div class="bloco"><h3>Por grupo</h3><div class="scroll"><table><thead><tr><th>Cargo</th><th class="n">Pessoas</th><th class="n">Salário</th><th class="n">Jornada</th><th class="n">Hora hoje → 40h</th><th class="n">A cobrir/pessoa</th><th class="n">Hora extra/mês</th></tr></thead>
        <tbody>${f40.porGrupo.map(g => `<tr><td>${esc(g.nome)}</td><td class="n">${g.qtd}</td><td class="n">${brl(g.salario, 2)}</td><td class="n">${fmt(g.jornada, 1)}h</td><td class="n">${brl(g.salario / Math.min(220, Math.round(g.jornada * 5)), 2)} → ${brl(g.valorHora, 2)}</td><td class="n">${fmt(g.deficitPessoa, 1)}h/sem.</td><td class="n">${brl(g.custoHE)}</td></tr>`).join('')}</tbody></table></div>
        <p class="ajuda">O salário mensal é mantido (EC 141, art. 2º): com menos horas, a hora de trabalho fica mais cara.</p></div>

      <div class="bloco"><h3>Convenção coletiva da sua região</h3>${renderCct(ccts)}</div>
      <div class="bloco"><h3>Alertas jurídicos</h3><ul class="alertas">${alertas.map(a => `<li class="${a.alto ? 'alto' : ''}">${a.t}</li>`).join('')}</ul></div>

      <div class="relatorio" id="boxRel">
        <div><span class="olho">Seu relatório</span><h3 style="margin-top:12px">Baixar relatório <em>receba também no e-mail</em></h3>
          <p class="ajuda" style="color:#e4e4e7">PDF com a simulação completa, os quatro caminhos, a convenção coletiva e os alertas jurídicos, na identidade do escritório.</p>
          <label class="campo"><span>Seu e-mail <em>*</em></span><input id="fEmail" type="email" inputmode="email" autocomplete="email" placeholder="voce@empresa.com.br"></label>
          <label class="chk"><input type="checkbox" id="fMkt"><span>Quero receber conteúdos informativos do escritório sobre direito do trabalho e tributário.</span></label>
          <button class="btn" type="button" id="btnRel" style="margin-top:18px">Baixar relatório e enviar ao meu e-mail ${SETA}</button>
          <p class="status" id="statusRel"></p></div>
        <div class="doc" aria-hidden="true"><img src="assets/monograma-branco.png" alt=""><i class="v"></i><i></i><i></i><i></i><i></i><i></i><i></i></div>
      </div>

      <div class="bloco"><h3>Premissas</h3><div class="cartao"><div class="premissas">
        <label class="campo" style="margin:0"><span>FAP (0,5 a 2,0)</span><input id="pFap" inputmode="decimal" value="${fmt(est.opts.fap)}" ${['simples', 'mei'].includes(r.regime) ? 'disabled' : ''}></label>
        <label class="chk"><input type="checkbox" id="pMulta" ${est.opts.multa ? 'checked' : ''}><span>Provisionar a multa de 40% do FGTS</span></label>
        <label class="chk"><input type="checkbox" id="pComp" ${est.opts.compensacao42 ? 'checked' : ''}><span>Na transição, 42h em 5 dias (8h24) por acordo de compensação</span></label>
        <label class="chk"><input type="checkbox" id="pHe" ${est.opts.usarHECCT ? 'checked' : ''} ${cctAtiva ? '' : 'disabled'}><span>Adicional de hora extra da CCT${cctAtiva ? ` (${pct(cctAtiva.he, 0)})` : ' (não localizada)'}</span></label>
      </div></div>
      <details><summary>Como calculamos</summary>
        <p>Encargo total de <b>${pct(enc.total, 2)}</b> sobre o salário: férias + 1/3 e 13º (${pct(enc.provisoes, 2)}), FGTS de 8% (${pct(enc.fgts, 2)}), multa do FGTS provisionada (${pct(enc.multaFgts, 2)}) e contribuições do regime (${pct(enc.contribuicoes, 2)}). ${esc(REGIMES[r.regime].nota)} RAT do setor: ${pct(s.rat, 0)}.</p>
        <p><b>Hora normal</b> = salário ÷ divisor (220 hoje; 210 na transição; 200 no definitivo — Decreto 13.173/2026, art. 5º). <b>Hora extra</b> = hora normal × (1 + ${pct(r.adicionalHE, 0)}) × horas a cobrir × 52/12 semanas, + DSR de 1/6 (Portaria MTE 2.041/2026, art. 11, § 7º), + encargo total. <b>Contratação</b>: horas a cobrir ÷ limite da fase, ao salário médio ponderado das funções que perdem horas. <b>Tempo parcial</b>: horas a cobrir × 5 × hora da função, com o mesmo encargo.</p>
        <p>Não modelado: insalubridade, periculosidade (exceto frentista), adicional noturno, gorjetas, comissões, vale-transporte e benefícios. Base normativa conferida em ${NORMA.dataBase}.</p></details></div>
      <div class="acoes"><button class="btn sec" type="button" data-ir="5">Ajustar a jornada</button><button class="btn sec" type="button" id="btnRefazer">Nova simulação</button></div>`;

    // animações
    $$('#res [data-conta]').forEach((el, i) => setTimeout(() => contar(el, 0, Number(el.dataset.conta), 1400), 200 + i * 150));
    requestAnimationFrame(() => setTimeout(() => {
      $$('#res .bar i').forEach((b, i) => setTimeout(() => b.style.width = b.dataset.w + '%', i * 90));
      const fill = $('#ltFill'); if (fill) fill.style.width = '100%';
      $$('#res .marco[data-on]').forEach(m => setTimeout(() => m.classList.add('on'), 500 * Number(m.dataset.on)));
    }, 250));
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add('vis'); io.unobserve(e.target); } }), { threshold: .2 });
    $$('#res .alertas li').forEach((li, i) => { li.style.transitionDelay = (i % 4) * 80 + 'ms'; io.observe(li); });

    const re = () => renderResultado();
    $('#pFap').onchange = e => { est.opts.fap = Math.min(2, Math.max(0.5, num(e.target.value) || 1)); re(); };
    $('#pMulta').onchange = e => { est.opts.multa = e.target.checked; re(); };
    $('#pComp').onchange = e => { est.opts.compensacao42 = e.target.checked; re(); };
    $('#pHe').onchange = e => { est.opts.usarHECCT = e.target.checked; re(); };
    $('#btnRel').onclick = baixarRelatorio;
    $('#btnRefazer').onclick = () => { est.grupos = []; est.categoria = ''; est.setorId = ''; est.receita = 0; custoAnterior = 0; ir(2); };
    if (est.contato.email) $('#fEmail').value = est.contato.email;
  }

  function renderCct(ccts) {
    if (!ccts.length) return `<div class="cct"><p style="margin:0">Não localizamos, na base conferida deste simulador, convenção coletiva para <b>${esc(SETORES.find(s => s.id === est.setorId)?.nome || '')}</b> em <b>${esc(est.municipio)}</b>. A base do piloto cobre Sobral e a região norte do Ceará. Confira no <a href="${MEDIADOR}" target="_blank" rel="noopener">Sistema Mediador do MTE</a>: as cláusulas de jornada de 44h perdem efeito em 16/12/2026.</p></div>`;
    return (ccts.length > 1 ? '<p class="ajuda">Mais de um instrumento pode alcançar a sua atividade; o enquadramento depende da atividade preponderante (CLT, art. 581, § 2º).</p>' : '') + ccts.map(c => `<div class="cct">
      <h4>${esc(c.id)} · ${esc(c.titulo)} ${c.vencida ? '<span class="tag r">vencida</span>' : c.alcance === 'duvida' ? '<span class="tag a">município em dúvida</span>' : '<span class="tag g">alcança o município</span>'}</h4>
      <dl><dt>Partes</dt><dd>${esc(c.partes)}</dd><dt>Vigência</dt><dd>${esc(c.vigencia)}</dd><dt>Piso</dt><dd>${c.piso ? brl(c.piso, 2) + ' — ' : ''}${esc(c.pisoRotulo)}</dd><dt>Hora extra</dt><dd>${esc(c.heRotulo)}</dd>
      <dt>Domingos e feriados</dt><dd>${esc(c.domingos)}</dd><dt>Banco de horas</dt><dd>${esc(c.banco)}</dd><dt>12x36</dt><dd>${esc(c.d12x36)}</dd>
      ${c.outros ? `<dt>Outras cláusulas</dt><dd>${esc(c.outros)}</dd>` : ''}${c.riscos.length ? `<dt>Atenção</dt><dd>${c.riscos.map(esc).join('<br>')}</dd>` : ''}
      <dt>Conferência</dt><dd>${esc(c.confianca)} <a href="${esc(c.extrato)}" target="_blank" rel="noopener">Extrato no Mediador</a></dd></dl></div>`).join('');
  }

  function montarAlertas(r, ccts, s) {
    const a = []; const d42 = M.dias('2026-12-16');
    a.push({ alto: d42 > 0 && d42 < 60, t: `<b>Cronograma da EC 141/2026 (art. 6º).</b> 42 horas semanais e 2 repousos a partir de 16/12/2026${d42 > 0 ? ` (faltam ${d42} dias)` : ''}; 40 horas a partir de 16/12/2027. Vale para os contratos em curso, sem redução de salário, inclusive nos pisos (art. 2º).` });
    if (r.avisos.includes('seis_dias')) a.push({ alto: true, t: '<b>Escala de 6 dias.</b> Com 2 repousos semanais obrigatórios (art. 7º, XV, na redação da EC 141), escalas 6x1 precisam ser refeitas a partir de 16/12/2026, mesmo quando a carga semanal cabe no limite. Repouso trabalhado sem compensação é pago em dobro (Lei 605/1949, art. 9º; Súmula 146 do TST).' });
    a.push({ t: '<b>Convenções e acordos com jornada de 44h.</b> As cláusulas incompatíveis perdem efeito em 16/12/2026 (EC 141, art. 3º; Portaria MTE 2.041/2026, art. 13). Liminar do STF de 12/11/2026 (ADIs 8.041 e 8.042) abriu 90 dias, a contar de 16/12/2026, para renegociar as contrapartidas.' });
    a.push({ t: `<b>42h em 5 dias (8h24).</b> ${r.compensacao42 ? 'O cálculo da transição supõe acordo de compensação, como orienta o MTE.' : 'O cálculo da transição está limitado a 5 dias de 8h (40h).'} A mesma liminar do STF dispensou o acordo até 15/12/2027 quando não houver CCT ou ACT, mas é decisão provisória, ainda não referendada pelo Plenário, e o MTE orienta em sentido diverso.` });
    if (s.comercio) a.push({ t: '<b>Feriados no comércio.</b> O trabalho em feriados depende de autorização em convenção coletiva (Lei 10.101/2000, art. 6º-A; Portaria MTE 1.316/2026), salvo as atividades com autorização permanente.' });
    if (r.avisos.includes('limite_2h')) a.push({ alto: true, t: '<b>Limite de 2 horas extras por dia (CLT, art. 59).</b> Algum grupo precisaria de mais de 2h extras diárias.' });
    if (s.farmaceutico) a.push({ alto: true, t: '<b>Farmacêutico em todo o horário de funcionamento</b> (Lei 13.021/2014). Uma farmácia aberta 13h por dia, 6 dias por semana, passa de 2 para 3 farmacêuticos já na fase de 42h.' });
    if (s.frentista) a.push({ t: '<b>Postos de combustível.</b> Frentistas têm periculosidade de 30% (CLT, art. 193), incluída no salário de referência. No Ceará vigoram acordos coletivos por empresa, que precisam ser revistos.' });
    if (r.avisos.includes('gestao')) a.push({ t: '<b>Cargo de gestão (CLT, art. 62, II).</b> Gerentes com poderes de mando e gratificação de pelo menos 40% ficam fora do controle de jornada; o enquadramento é frequentemente questionado, e os 2 repousos continuam devidos.' });
    if (r.grupos.some(g => g.escala === '12x36')) a.push({ t: '<b>12x36.</b> As horas que excederem o limite mensal (limite semanal × dias do mês ÷ 7) devem ser compensadas ou pagas como extra.' });
    if (r.regime === 'mei') a.push({ alto: r.funcionarios > 1, t: `<b>MEI.</b> Em 2026 o MEI pode ter 1 empregado; a partir de 2027, até 2 (LC 238/2026).${r.funcionarios > 1 ? ' A equipe informada excede o limite.' : ''}` });
    if (r.regime === 'simples') a.push({ t: '<b>Simples Nacional, Anexos III e V.</b> O aumento da folha pode melhorar o Fator R (folha de 28% ou mais da receita leva a atividade do Anexo V para o III). Vale simular com o contador.' });
    a.push({ t: '<b>Intermitente e diárias.</b> O contrato intermitente é válido (STF, ADIs 5.826, 5.829 e 6.154), com valor-hora não inferior ao do mínimo nem ao da mesma função. Diaristas habituais sem registro geram risco de vínculo (CLT, arts. 2º e 3º).' });
    if (ccts.some(c => c.riscos.length)) a.push({ alto: true, t: '<b>Cláusula da CCT incompatível com a EC 141.</b> Veja os pontos de atenção no quadro da convenção coletiva.' });
    return a;
  }

  // ===== Envio dos dados =====
  async function postar(payload) {
    try { localStorage.setItem('sim6x1_' + payload.tipo, JSON.stringify({ ...payload, pdf: undefined })); } catch (e) { /* sem armazenamento */ }
    if (!CONFIG.endpoint) { console.info('Endpoint do Apps Script não configurado.', payload.tipo); return false; }
    try { await fetch(CONFIG.endpoint, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) }); return true; }
    catch (e) { console.warn('Falha no envio', e); return false; }
  }
  function enviarInicio() {
    est.contato = { ...est.contato, ...lerContato() };
    const cn = $('#fCnpj').value.replace(/\D/g, ''); if (cn) est.cnpj = mascCnpj(cn);
    if (est.inicioEnviado) return; est.inicioEnviado = true;
    postar({ tipo: 'inicio', chave: CONFIG.chave, contato: est.contato.nome, telefone: est.contato.telefone, empresa: est.contato.empresa, cnpj: est.cnpj, razao_social: est.empresa?.razao || '', municipio: est.empresa?.municipio || '', uf: est.empresa?.uf || '', cnae: est.empresa ? `${est.empresa.cnae} ${est.empresa.cnaeDesc}` : '', consentimento: est.contato.consentimento, origem: location.href + (document.referrer ? ' | ref: ' + document.referrer : '') });
  }

  // ===== Relatório em PDF =====
  const limpa = s => String(s ?? '').replace(/<[^>]+>/g, '').replace(/→/g, 'para').replace(/≈/g, '~').replace(/[–—]/g, '-').replace(/[“”]/g, '"').replace(/&nbsp;/g, ' ');
  async function imgData(url) { const b = await fetch(url).then(r => r.blob()); return await new Promise(res => { const fr = new FileReader(); fr.onload = () => res(fr.result); fr.readAsDataURL(b); }); }
  async function gerarPdf() {
    const { jsPDF } = window.jspdf;
    const { r, f42, f40, k42, k40, ccts, alertas, leitura, emp } = ultimo;
    const doc = new jsPDF({ unit: 'mm', format: 'a4' });
    const W = 210, X = 16, LW = W - 2 * X; let y = 0;
    const logo = await imgData('assets/logo-classica.png');
    // Identidade clássica do escritório: azul-marinho e bordô
    const NAVY = [37, 42, 74], BORDO = [155, 81, 82], BORDO_CL = [201, 133, 134], PAPEL = [243, 239, 233], PAPEL2 = [249, 246, 242], CINZA = [112, 110, 120];
    const hoje = new Date().toLocaleDateString('pt-BR');
    const cab = () => {
      doc.addImage(logo, 'PNG', X, 7, 37, 18);
      doc.setTextColor(...NAVY); doc.setFont('helvetica', 'bold'); doc.setFontSize(10); { const tt = 'JORNADA 5X2 NA PRÁTICA', cs = 0.6, lw = doc.getTextWidth(tt) + cs * (tt.length - 1); doc.setCharSpace(cs); doc.text(tt, W - X - lw, 14); doc.setCharSpace(0); }
      doc.setTextColor(...BORDO); doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.text(`Relatório de simulação · ${hoje}`, W - X, 19.5, { align: 'right' });
      doc.setDrawColor(...BORDO); doc.setLineWidth(0.7); doc.line(X, 29, W - X, 29);
      doc.setDrawColor(...NAVY); doc.setLineWidth(0.25); doc.line(X, 30.2, W - X, 30.2);
      y = 40;
    };
    const rodape = () => {
      const n = doc.getNumberOfPages();
      for (let i = 1; i <= n; i++) {
        doc.setPage(i); doc.setDrawColor(...BORDO_CL); doc.setLineWidth(0.3); doc.line(X, 282, W - X, 282);
        doc.setFontSize(7); doc.setTextColor(...CINZA); doc.setFont('helvetica', 'normal');
        doc.text(doc.splitTextToSize('Simulação informativa baseada na EC 141/2026, no Decreto 13.173/2026 e na Portaria MTE 2.041/2026 (conferidos em 02/12/2026). Não substitui a análise do caso concreto e da convenção coletiva aplicável.', LW - 20), X, 286);
        doc.setTextColor(...NAVY); doc.text('Laécio Aguiar Advogados Associados · WhatsApp +55 85 8501-3161 · juridico.aguiar@gmail.com · Av. Dom José, 2059, Sobral-CE', X, 293);
        doc.setFont('helvetica', 'bold'); doc.setTextColor(...BORDO); doc.text(`${i}/${n}`, W - X, 293, { align: 'right' });
      }
    };
    const garante = h => { if (y + h > 276) { doc.addPage(); cab(); } };
    const titulo = t => { garante(14); doc.setFillColor(...BORDO); doc.rect(X, y - 3.6, 1.2, 4.6, 'F'); doc.setFont('helvetica', 'bold'); doc.setFontSize(11.5); doc.setTextColor(...NAVY); doc.text(limpa(t).toUpperCase(), X + 3.5, y); y += 7; };
    const par = (t, tam = 9.5, cor = [55, 55, 66]) => { doc.setFont('helvetica', 'normal'); doc.setFontSize(tam); const l = doc.splitTextToSize(limpa(t), LW); garante(l.length * tam * 0.42 + 2); doc.setFont('helvetica', 'normal'); doc.setFontSize(tam); doc.setTextColor(...[].concat(cor)); doc.text(l, X, y); y += l.length * tam * 0.42 + 3; };
    const tabela = (cols, linhas, larg) => {
      const lh = 6.4;
      const cabTab = () => { doc.setFillColor(...NAVY); doc.rect(X, y - 4.5, LW, lh, 'F'); doc.setTextColor(255); doc.setFont('helvetica', 'bold'); doc.setFontSize(8); let cx = X; cols.forEach((c, i) => { doc.text(c, i ? cx + larg[i] - 2 : cx + 2, y, { align: i ? 'right' : 'left' }); cx += larg[i]; }); y += lh; };
      garante(lh * 2); cabTab();
      linhas.forEach((ln, k) => {
        if (y + lh > 276) { doc.addPage(); cab(); cabTab(); }
        doc.setFont('helvetica', 'normal'); doc.setFontSize(8); doc.setTextColor(40, 40, 52);
        if (k % 2) { doc.setFillColor(...PAPEL2); doc.rect(X, y - 4.5, LW, lh, 'F'); }
        let cx2 = X; ln.forEach((v, i) => { const t = limpa(v); doc.text(i ? t : doc.splitTextToSize(t, larg[i] - 3)[0], i ? cx2 + larg[i] - 2 : cx2 + 2, y, { align: i ? 'right' : 'left' }); cx2 += larg[i]; }); y += lh;
      });
      doc.setDrawColor(...BORDO_CL); doc.setLineWidth(0.3); doc.line(X, y - 4.5, X + LW, y - 4.5);
      y += 4;
    };
    cab();
    doc.setTextColor(...NAVY); doc.setFont('helvetica', 'bold'); doc.setFontSize(19); doc.text('O impacto da jornada 5x2', X, y); y += 7.5;
    doc.setTextColor(...BORDO); doc.text('na sua empresa', X, y); y += 7;
    par(`${emp}${est.cnpj ? ' · CNPJ ' + est.cnpj : ''} · ${est.municipio} · ${r.setor.nome} · ${REGIMES[r.regime].curto} · simulação de ${hoje}`, 9, CINZA);
    // KPIs
    const kw = (LW - 8) / 3; const ks = [['Folha hoje', r.custoHoje, `${r.funcionarios} empregados · encargo ${pct(r.encargo.total)}`], ['Transição · 42h', f42.caminhos[k42].custo, f42.caminhos[k42].delta > 0 ? `+${brl(f42.caminhos[k42].delta)}/mês` : 'sem custo adicional'], ['Definitivo · 40h', f40.caminhos[k40].custo, f40.caminhos[k40].delta > 0 ? `+${brl(f40.caminhos[k40].delta)}/mês` : 'sem custo adicional']];
    garante(28); ks.forEach(([t, v, sub], i) => {
      const kx = X + i * (kw + 4), forte = i === 2;
      doc.setFillColor(...(forte ? NAVY : PAPEL)); doc.roundedRect(kx, y, kw, 24, 2.5, 2.5, 'F');
      doc.setFillColor(...BORDO); doc.rect(kx, y + 4, 1.1, 16, 'F');
      doc.setTextColor(...(forte ? BORDO_CL : BORDO)); doc.setFontSize(7.5); doc.setFont('helvetica', 'bold'); doc.text(t.toUpperCase(), kx + 5, y + 7);
      doc.setFontSize(15); doc.setTextColor(...(forte ? [255, 255, 255] : NAVY)); doc.text(brl(v), kx + 5, y + 15);
      doc.setFontSize(7.5); doc.setFont('helvetica', 'normal'); doc.setTextColor(...(forte ? [225, 222, 235] : CINZA)); doc.text(limpa(sub), kx + 5, y + 20.5);
    });
    y += 32;
    par(leitura, 10, [40, 40, 52]);
    titulo('Caminhos e custo mensal da folha');
    tabela(['Caminho', 'Transição (42h)', 'Definitivo (40h)'], ['horaExtra', 'contratar', 'parcial', 'reorganizar'].map(k => [NOME_CAM[k] + (k === 'contratar' ? ` (${f40.caminhos.contratar.vagas})` : ''), `${brl(f42.caminhos[k].custo)} (+${brl(f42.caminhos[k].delta)})`, `${brl(f40.caminhos[k].custo)} (+${brl(f40.caminhos[k].delta)})`]), [LW - 104, 52, 52]);
    titulo('Equipe por grupo');
    tabela(['Cargo', 'Pessoas', 'Salário', 'Jornada', 'Hora em 40h', 'Hora extra/mês'], f40.porGrupo.map(g => [g.nome, String(g.qtd), brl(g.salario, 2), fmt(g.jornada, 1) + 'h', brl(g.valorHora, 2), brl(g.custoHE)]), [LW - 128, 18, 28, 22, 28, 32]);
    titulo('Convenção coletiva');
    if (!ccts.length) par('Não localizada na base conferida do simulador (piloto: Sobral e região norte do Ceará). Verifique o instrumento aplicável no Sistema Mediador do MTE.');
    ccts.forEach(c => { par(`${c.id} · ${c.titulo}${c.vencida ? ' (vencida)' : ''} — ${c.partes}. Vigência: ${c.vigencia}. Piso: ${c.piso ? brl(c.piso, 2) + ' — ' : ''}${c.pisoRotulo}. Hora extra: ${c.heRotulo}. Domingos e feriados: ${c.domingos} ${c.riscos.join(' ')} ${c.confianca}`, 9); });
    titulo('Alertas jurídicos');
    alertas.forEach(a => par('- ' + a.t, 9));
    titulo('Premissas');
    par(`Encargo total de ${pct(r.encargo.total, 2)} sobre o salário (férias + 1/3, 13º, FGTS, multa do FGTS provisionada e contribuições do regime: ${REGIMES[r.regime].nota}). Divisor do salário-hora: 220 hoje, 210 na transição e 200 no definitivo (Decreto 13.173/2026, art. 5º). Hora extra com adicional de ${pct(r.adicionalHE, 0)} e DSR de 1/6 (Portaria MTE 2.041/2026, art. 11, § 7º). ${r.compensacao42 ? 'Transição com 42h em 5 dias por acordo de compensação.' : 'Transição limitada a 5 dias de 8h.'} Salário mínimo de R$ 1.621,00 (Decreto 12.797/2025).`, 8.5, CINZA);
    garante(34); y += 4;
    doc.setFillColor(255, 255, 255); doc.setDrawColor(...BORDO_CL); doc.setLineWidth(0.35); doc.roundedRect(X, y, LW, 26, 2.5, 2.5, 'FD'); doc.setFillColor(...BORDO); doc.rect(X, y + 0.2, 1.4, 25.6, 'F');
    doc.addImage(logo, 'PNG', W - X - 33, y + 4.5, 29, 14.1);
    doc.setTextColor(...NAVY); doc.setFont('helvetica', 'bold'); doc.setFontSize(10.5); doc.text('Laécio Aguiar Advogados Associados', X + 6, y + 8);
    doc.setFont('helvetica', 'normal'); doc.setFontSize(8.5); doc.setTextColor(55, 55, 66); doc.text('Dr. Laécio Aguiar · OAB/CE 23.633', X + 6, y + 14);
    doc.setTextColor(...BORDO); doc.text('WhatsApp +55 85 8501-3161 · juridico.aguiar@gmail.com · @laecioaguiaradvassociados', X + 6, y + 20);
    rodape();
    return doc;
  }
  async function baixarRelatorio() {
    const email = $('#fEmail').value.trim(); const st = $('#statusRel');
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) { marcaFalta(campoDe('fEmail'), true); st.className = 'status'; st.style.color = '#ff6b6b'; st.textContent = 'Informe um e-mail válido para baixar o relatório.'; $('#fEmail').focus(); return; }
    st.style.color = ''; est.contato.email = email;
    const btn = $('#btnRel'); btn.disabled = true; btn.firstChild.textContent = 'Gerando o relatório… ';
    try {
      if (!window.jspdf) await new Promise((res, rej) => { let n = 0; const t = setInterval(() => { if (window.jspdf) { clearInterval(t); res(); } if (++n > 50) { clearInterval(t); rej(new Error('jsPDF')); } }, 100); });
      const doc = await gerarPdf();
      const nomeArq = 'Relatorio-Jornada-5x2-' + (ultimo.emp || 'empresa').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^\w]+/g, '-').slice(0, 40) + '.pdf';
      doc.save(nomeArq);
      const { r, f42, f40, k42, k40, ccts } = ultimo;
      const enviado = await postar({
        tipo: 'relatorio', chave: CONFIG.chave, contato: est.contato.nome, telefone: est.contato.telefone, empresa: est.contato.empresa, email, marketing: $('#fMkt').checked,
        cnpj: est.cnpj, razao_social: est.empresa?.razao || '', municipio: est.municipio, uf: est.empresa?.uf || 'CE', cnae: est.empresa ? `${est.empresa.cnae} ${est.empresa.cnaeDesc}` : '',
        setor: r.setor.nome, regime: REGIMES[r.regime].curto, consentimento: est.contato.consentimento, origem: location.href,
        resumo: { funcionarios: r.funcionarios, folha_hoje: r.custoHoje, custo_transicao: f42.caminhos[k42].custo, custo_definitivo: f40.caminhos[k40].custo, caminho: `42h: ${NOME_CAM[k42]} · 40h: ${NOME_CAM[k40]}`, cct: ccts.map(c => c.id).join(', ') || 'não localizada' },
        simulacao: { entrada: entrada(), receita: est.receita },
        pdf: doc.output('datauristring').split(',')[1], pdfNome: nomeArq,
      });
      st.className = 'status ok';
      st.textContent = enviado ? `Relatório baixado. Uma cópia está a caminho de ${email}.` : 'Relatório baixado.';
    } catch (e) {
      console.error(e); st.className = 'status'; st.style.color = '#ff6b6b'; st.textContent = 'Não foi possível gerar o PDF agora. Tente de novo em instantes.';
    } finally { btn.disabled = false; btn.firstChild.textContent = 'Baixar relatório e enviar ao meu e-mail '; }
  }

  // ===== Modo apresentação =====
  function apresentacao() {
    const ap = $('#apresentacao');
    const abrir = () => { ap.hidden = false; document.body.style.overflow = 'hidden'; };
    const fechar = () => { ap.hidden = true; document.body.style.overflow = ''; if (location.hash === '#apresentacao') history.replaceState(null, '', location.pathname); };
    const ver = () => (location.hash === '#apresentacao' ? abrir() : fechar());
    window.addEventListener('hashchange', ver); ver();
    $('#apFechar').onclick = fechar;
    $('#apDemo').onclick = () => { fechar(); ir(1); };
    document.addEventListener('keydown', e => { if (e.key === 'Escape' && !ap.hidden) fechar(); });
  }

  // ===== Início =====
  function init() {
    intro(); hero(); apresentacao();
    initPasso1(); initPasso2(); initPasso3(); initPasso4(); initPasso5();
    document.addEventListener('click', e => { const b = e.target.closest('[data-ir]'); if (b) ir(Number(b.dataset.ir)); });
    $('#marcaTopo').addEventListener('click', e => { e.preventDefault(); ir(0); });
  }
  init();
}
