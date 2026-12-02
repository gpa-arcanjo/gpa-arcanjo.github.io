/* Interface do simulador do fim da escala 6x1 — Laécio Aguiar Advogados Associados */
{
  // ===== Configuração (endereço do Google Apps Script que grava a planilha e envia o e-mail) =====
  const CONFIG = {
    endpoint: '',                 // URL /exec do Apps Script (preencher após a implantação)
    chave: 'la-6x1-2026',         // a mesma chave do Apps Script
    brasilApi: 'https://brasilapi.com.br/api/cnpj/v1/',
  };

  const { NORMA, REGIMES, CARGOS, SETORES, SM, MUNICIPIOS_PILOTO, MEDIADOR } = window.DADOS;
  const M = window.Motor;
  const $ = s => document.querySelector(s);
  const $$ = s => [...document.querySelectorAll(s)];
  const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const brl = (v, dec = 0) => Number(v || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: dec, maximumFractionDigits: dec });
  const num = v => { const s = String(v ?? '').replace(/[^\d,.-]/g, ''); if (!s) return 0; const t = s.includes(',') ? s.replace(/\./g, '').replace(',', '.') : (/\.\d{3}(\.|$)/.test(s) ? s.replace(/\./g, '') : s); return Math.max(0, parseFloat(t) || 0); };
  const fmtNum = (v, d = 2) => Number(v || 0).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
  const pct = (v, d = 1) => (v * 100).toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d }) + '%';
  const dataBR = iso => iso ? iso.split('-').reverse().join('/') : '';
  const titulo = s => String(s || '').toLowerCase().replace(/(^|\s|-)(\p{L})/gu, (m, a, b) => a + b.toUpperCase()).replace(/\b(De|Da|Do|Das|Dos|E)\b/g, w => w.toLowerCase());
  let uid = 0; const novoId = () => 'g' + (++uid);

  const estado = {
    passo: 1, max: 1,
    empresa: null, cnpj: '', setorId: '', municipio: '', regime: '', receita: 0, cnaeSetorId: '',
    grupos: [],
    contato: {},
    opts: { fap: 1, multa: true, compensacao42: true, usarHECCT: true },
    enviado: false,
  };

  // ===== Marcos da EC 141 =====
  function marcos() {
    const d42 = M.dias('2026-12-16'), d40 = M.dias('2027-12-16');
    const falta = d => d > 0 ? `faltam ${d} dia${d > 1 ? 's' : ''}` : 'em vigor';
    $('#marcos').innerHTML = `
      <div class="marco ${d42 > 0 ? 'ativo' : ''}"><small>Hoje, até 15/12/2026</small><strong>44h · 1 repouso</strong><em>${d42 > 0 ? 'regra atual' : 'encerrada'}</em></div>
      <div class="marco ${d42 <= 0 && d40 > 0 ? 'ativo' : ''}"><small>Transição, de 16/12/2026 a 15/12/2027</small><strong>42h · 2 repousos</strong><em>${falta(d42)}</em></div>
      <div class="marco ${d40 <= 0 ? 'ativo' : ''}"><small>Definitivo, a partir de 16/12/2027</small><strong>40h · 2 repousos</strong><em>${falta(d40)}</em></div>`;
  }

  // ===== Passos =====
  const NOMES = ['Empresa', 'Equipe', 'Jornada', 'Contato', 'Resultado'];
  function renderPassos() {
    $('#passos').innerHTML = NOMES.map((n, i) => {
      const p = i + 1;
      return `<li><button type="button" data-passo="${p}" ${p === estado.passo ? 'aria-current="step"' : ''} class="${p < estado.passo ? 'feito' : ''}" ${p > estado.max || (p === 5 && !estado.enviado) ? 'disabled' : ''}>${p}. ${n}</button></li>`;
    }).join('');
  }
  function irPara(p) {
    if (p > estado.passo && !validar(estado.passo)) return;
    estado.passo = p; estado.max = Math.max(estado.max, p);
    $$('.etapa').forEach(e => e.hidden = Number(e.dataset.etapa) !== p);
    $('#grade').hidden = p === 5; $('#grade').dataset.passo = p;
    $('#resultado').hidden = p !== 5;
    if (p === 2) renderEquipe();
    if (p === 3) renderJornada();
    if (p === 4) $('#cCnpj').value = estado.cnpj;
    if (p === 5) renderResultado();
    renderPassos(); renderPainel();
    const alvo = p === 5 ? $('#resultado') : $('#passos');
    alvo.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  // ===== Etapa 1 =====
  function mascaraCnpj(v) {
    const d = v.replace(/\D/g, '').slice(0, 14);
    return d.replace(/^(\d{2})(\d)/, '$1.$2').replace(/^(\d{2})\.(\d{3})(\d)/, '$1.$2.$3').replace(/\.(\d{3})(\d)/, '.$1/$2').replace(/(\d{4})(\d)/, '$1-$2');
  }
  function initEtapa1() {
    $('#setor').innerHTML = '<option value="">Selecione</option>' + SETORES.map(s => `<option value="${s.id}">${esc(s.nome)}</option>`).join('');
    $('#listaMun').innerHTML = MUNICIPIOS_PILOTO.map(m => `<option value="${esc(m)}">`).join('');
    $('#regimes').innerHTML = Object.entries(REGIMES).map(([id, r]) => `<label><input type="radio" name="regime" value="${id}"><span>${esc(r.rotulo)}<small>${esc(r.nota)}</small></span></label>`).join('');
    const faixas = [[300000, 'até R$ 360 mil'], [1200000, 'R$ 1,2 mi'], [3500000, 'R$ 3,5 mi'], [12000000, 'R$ 12 mi'], [40000000, 'R$ 40 mi']];
    $('#chipsReceita').innerHTML = faixas.map(([v, t]) => `<button type="button" class="chip" data-receita="${v}">${t}</button>`).join('');
    $('#cnpj').addEventListener('input', e => { e.target.value = mascaraCnpj(e.target.value); $('#erroCnpj').textContent = ''; });
    $('#cnpj').addEventListener('keydown', e => { if (e.key === 'Enter') consultarCnpj(); });
    $('#btnCnpj').addEventListener('click', consultarCnpj);
    $('#setor').addEventListener('change', e => { estado.setorId = e.target.value; renderPainel(); });
    $('#municipio').addEventListener('input', e => { estado.municipio = e.target.value.trim(); renderPainel(); });
    $('#regimes').addEventListener('change', e => { estado.regime = e.target.value; renderPainel(); });
    $('#receita').addEventListener('input', e => { estado.receita = num(e.target.value); marcarChip(); renderPainel(); });
    $('#receita').addEventListener('blur', e => { if (estado.receita) e.target.value = fmtNum(estado.receita, 0); });
    $('#chipsReceita').addEventListener('click', e => { const b = e.target.closest('[data-receita]'); if (!b) return; estado.receita = Number(b.dataset.receita); $('#receita').value = fmtNum(estado.receita, 0); marcarChip(); renderPainel(); });
  }
  function marcarChip() { $$('#chipsReceita .chip').forEach(c => c.setAttribute('aria-pressed', Number(c.dataset.receita) === estado.receita)); }

  async function consultarCnpj() {
    const v = $('#cnpj').value; const c = v.replace(/\D/g, '');
    if (!M.cnpjValido(c)) { $('#erroCnpj').textContent = 'CNPJ inválido. Confira os 14 dígitos.'; return; }
    estado.cnpj = mascaraCnpj(c);
    $('#btnCnpj').disabled = true; $('#btnCnpj').textContent = 'Consultando…';
    const box = $('#empresaInfo');
    try {
      const ctl = new AbortController(); const t = setTimeout(() => ctl.abort(), 9000);
      const r = await fetch(CONFIG.brasilApi + c, { signal: ctl.signal }); clearTimeout(t);
      if (!r.ok) throw new Error('HTTP ' + r.status);
      const d = await r.json();
      estado.empresa = {
        razao: d.razao_social || '', fantasia: d.nome_fantasia || '', cnae: String(d.cnae_fiscal || ''), cnaeDesc: d.cnae_fiscal_descricao || '',
        municipio: titulo(d.municipio || ''), uf: d.uf || '', situacao: d.descricao_situacao_cadastral || '', porte: d.porte || d.descricao_porte || '',
        simples: d.opcao_pelo_simples, mei: d.opcao_pelo_mei,
      };
      const e = estado.empresa;
      const sid = M.setorPorCnae(e.cnae); estado.cnaeSetorId = sid;
      if (sid) { estado.setorId = sid; $('#setor').value = sid; }
      if (e.municipio) { estado.municipio = e.municipio; $('#municipio').value = e.municipio; }
      const foraSimples = e.simples === false || (e.simples == null && /demais/i.test(e.porte));
      const reg = e.mei === true ? 'mei' : e.simples === true ? 'simples' : foraSimples ? 'normal' : '';
      if (reg) { estado.regime = reg; const inp = $(`#regimes input[value="${reg}"]`); if (inp) inp.checked = true; }
      box.innerHTML = `<div class="empresa"><b>${esc(e.razao)}</b>${e.fantasia ? ' · ' + esc(e.fantasia) : ''}<br>
        CNAE ${esc(e.cnae)} — ${esc(e.cnaeDesc)}<br>${esc(e.municipio)}/${esc(e.uf)} · ${esc(e.situacao || 'situação não informada')}${e.porte ? ' · ' + esc(e.porte) : ''}<br>
        ${e.mei === true ? 'Optante pelo MEI' : e.simples === true ? 'Optante pelo Simples Nacional' : foraSimples ? 'Fora do Simples Nacional (marcado Lucro Presumido ou Real; confira)' : 'Opção pelo Simples não informada: marque o regime abaixo'}
        <p class="ajuda">Confira o setor e, no Simples, marque o anexo correto (o Anexo IV recolhe a CPP fora do DAS).</p></div>`;
      if (e.situacao && !/ativa/i.test(e.situacao)) box.insertAdjacentHTML('beforeend', `<p class="erro">Situação cadastral: ${esc(e.situacao)}.</p>`);
    } catch (err) {
      estado.empresa = null;
      box.innerHTML = `<div class="empresa">Não foi possível consultar a base pública agora. Preencha setor, município e regime abaixo; o CNPJ informado será usado normalmente.</div>`;
    } finally {
      $('#btnCnpj').disabled = false; $('#btnCnpj').textContent = 'Consultar';
      renderPainel();
    }
  }

  // ===== Validação =====
  function validar(p) {
    if (p === 1) {
      const c = $('#cnpj').value.replace(/\D/g, '');
      const faltas = [];
      if (!M.cnpjValido(c)) faltas.push('CNPJ válido');
      else estado.cnpj = mascaraCnpj(c);
      if (!estado.setorId) faltas.push('setor');
      if (!estado.municipio) faltas.push('município');
      if (!estado.regime) faltas.push('regime tributário');
      if (!estado.receita) faltas.push('faturamento anual');
      $('#erro1').textContent = faltas.length ? 'Falta informar: ' + faltas.join(', ') + '.' : '';
      return !faltas.length;
    }
    if (p === 2) {
      const ok = estado.grupos.some(g => g.qtd > 0 && g.salario > 0);
      const baixo = estado.grupos.find(g => g.qtd > 0 && g.salario > 0 && g.salario < SM);
      $('#erro2').textContent = !ok ? 'Adicione pelo menos um cargo com pessoas e salário.' : baixo ? `O salário de "${baixo.nome}" está abaixo do mínimo nacional (R$ 1.621,00). Para jornada parcial, use a escala "Outra" na etapa seguinte.` : '';
      return ok;
    }
    if (p === 3) return true;
    if (p === 4) {
      const c = lerContato(); const f = [];
      if (c.nome.length < 3) f.push('nome do contato');
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(c.email)) f.push('e-mail válido');
      if (c.telefone.replace(/\D/g, '').length < 10) f.push('telefone com DDD');
      if (!c.consentimento) f.push('autorização de registro (LGPD)');
      $('#erro4').textContent = f.length ? 'Falta: ' + f.join(', ') + '.' : '';
      return !f.length;
    }
    return true;
  }

  // ===== Etapa 2 — equipe e sugestões =====
  function cargosDoSetor() {
    const s = SETORES.find(x => x.id === estado.setorId);
    const ids = new Set(['gerente', 'subgerente', ...(s ? Object.keys(s.part) : []), ...(s && s.farmaceutico ? ['farmaceutico'] : []), ...(s && s.frentista ? ['frentista', 'operador_caixa'] : [])]);
    const resto = Object.keys(CARGOS).filter(k => !ids.has(k));
    return [...ids, ...resto];
  }
  function opcoesCargo(sel) {
    const lista = cargosDoSetor();
    return lista.map(k => `<option value="${k}" ${k === sel ? 'selected' : ''}>${esc(CARGOS[k].nome)}</option>`).join('') + `<option value="__outro" ${sel === '__outro' ? 'selected' : ''}>Outro cargo</option>`;
  }
  function addGrupo(cargoId, qtd, salario, nome) {
    const exist = estado.grupos.find(g => g.cargoId === cargoId && cargoId !== '__outro' && Math.abs(g.salario - salario) < 0.01);
    if (exist) { exist.qtd += qtd; return; }
    const s = SETORES.find(x => x.id === estado.setorId);
    const c = CARGOS[cargoId];
    estado.grupos.push({ id: novoId(), cargoId, nome: nome || (c ? c.nome : 'Outro cargo'), qtd, salario, escala: s && s.regime === '5x2' ? '5x2_44' : '6x1_44', dias: 6, horasDia: 7.33, gestao: false });
  }
  function renderEquipe() {
    const tb = $('#tabEquipe tbody');
    if (!estado.grupos.length) {
      tb.innerHTML = `<tr><td colspan="4" class="ajuda" style="padding:16px 6px">Nenhum cargo ainda. Use o quadro sugerido ao lado ou adicione um cargo.</td></tr>`;
    } else {
      tb.innerHTML = estado.grupos.map(g => `<tr data-id="${g.id}">
        <td><select data-campo="cargoId" aria-label="Cargo">${opcoesCargo(g.cargoId)}</select>${g.cargoId === '__outro' ? `<input data-campo="nome" aria-label="Nome do cargo" placeholder="Nome do cargo" value="${esc(g.nome === 'Outro cargo' ? '' : g.nome)}" style="margin-top:6px">` : ''}</td>
        <td class="n"><input class="qtd" data-campo="qtd" inputmode="numeric" aria-label="Pessoas" value="${g.qtd}"></td>
        <td class="n"><input class="sal" data-campo="salario" inputmode="decimal" aria-label="Salário" value="${fmtNum(g.salario)}"></td>
        <td><button class="rm" type="button" data-rm="${g.id}" aria-label="Remover ${esc(g.nome)}">×</button></td></tr>`).join('');
    }
    renderAvisoCct();
    renderPainel();
  }
  function renderAvisoCct() {
    const ccts = M.cctsPara(estado.municipio, estado.setorId).filter(c => c.piso && c.piso > SM && !c.vencida);
    const box = $('#avisoCctEquipe');
    if (!ccts.length) { box.innerHTML = ''; return; }
    const c = ccts[0];
    box.innerHTML = `<div class="aviso cct">A convenção coletiva <b>${esc(c.id)}</b> (${esc(c.titulo)}) fixa piso de <b>${brl(c.piso, 2)}</b> (${esc(c.pisoRotulo)}), acima do salário mínimo.${c.alcance === 'duvida' ? ' A inclusão do seu município está em dúvida no registro.' : ''}
      <div class="chips"><button type="button" class="chip" id="usarPiso">Usar o piso nas funções de base</button></div></div>`;
    $('#usarPiso').onclick = () => { estado.grupos.forEach(g => { if (g.salario < c.piso) g.salario = c.piso; }); renderEquipe(); };
  }
  function initEtapa2() {
    const tb = $('#tabEquipe tbody');
    tb.addEventListener('change', e => {
      const tr = e.target.closest('tr[data-id]'); if (!tr) return;
      const g = estado.grupos.find(x => x.id === tr.dataset.id); const campo = e.target.dataset.campo;
      if (campo === 'cargoId') { g.cargoId = e.target.value; const c = CARGOS[g.cargoId]; g.nome = c ? c.nome : 'Outro cargo'; if (c) g.salario = c.sal; g.gestao = !!(c && c.gestao) && g.gestao; renderEquipe(); return; }
      if (campo === 'qtd') g.qtd = Math.round(num(e.target.value));
      if (campo === 'salario') { g.salario = num(e.target.value); e.target.value = fmtNum(g.salario); }
      if (campo === 'nome') g.nome = e.target.value.trim() || 'Outro cargo';
      renderPainel();
    });
    tb.addEventListener('click', e => { const b = e.target.closest('[data-rm]'); if (!b) return; estado.grupos = estado.grupos.filter(g => g.id !== b.dataset.rm); renderEquipe(); });
    $('#addLinha').onclick = () => { addGrupo('aux_geral', 1, SM); renderEquipe(); };
  }

  // ===== Etapa 3 — jornada =====
  function renderJornada() {
    const s = SETORES.find(x => x.id === estado.setorId);
    $('#chipsEscala').innerHTML = [['6x1_44', '6x1 · 44h'], ['5x2_44', '5x2 · 44h'], ['5x2_40', '5x2 · 40h'], ['12x36', '12x36']].map(([k, t]) => `<button type="button" class="chip" data-todos="${k}">${t}</button>`).join('');
    $('#listaJornada').innerHTML = estado.grupos.filter(g => g.qtd > 0).map(g => {
      const j = M.jornadaSemanal(g);
      const c = CARGOS[g.cargoId];
      const tags = [];
      if (j.dias > 5 && g.escala !== '12x36') tags.push('<span class="tag alerta">6 dias: exige 2 repousos</span>');
      if (j.semanal > 42) tags.push('<span class="tag alerta">acima de 42h</span>');
      else if (j.semanal > 40) tags.push('<span class="tag neutro">acima de 40h</span>');
      else tags.push('<span class="tag ok">até 40h</span>');
      return `<div class="grupo-j" data-id="${g.id}">
        <header><span>${esc(g.nome)} · ${g.qtd} pessoa${g.qtd > 1 ? 's' : ''}</span><span>${fmtNum(j.semanal, 1)} h/semana ${tags.join('')}</span></header>
        <label for="esc-${g.id}">Escala de hoje</label>
        <select id="esc-${g.id}" data-campo="escala">${Object.entries(M.ESCALAS).map(([k, e]) => `<option value="${k}" ${k === g.escala ? 'selected' : ''}>${esc(e.rotulo)}</option>`).join('')}</select>
        ${g.escala === 'outra' ? `<div class="linha2"><div><label>Dias por semana</label><input data-campo="dias" inputmode="numeric" value="${g.dias}"></div><div><label>Horas por dia (sem o intervalo)</label><input data-campo="horasDia" inputmode="decimal" value="${fmtNum(g.horasDia)}"></div></div>` : ''}
        ${c && c.gestao ? `<label class="chk" style="margin-top:10px"><input type="checkbox" data-campo="gestao" ${g.gestao ? 'checked' : ''}> <span>Exerce cargo de gestão sem controle de jornada (CLT, art. 62, II: poderes de mando e gratificação de função de pelo menos 40%)</span></label>` : ''}
      </div>`;
    }).join('') || '<p class="ajuda">Volte à etapa anterior e informe a equipe.</p>';
    if (s && s.regime === '5x2') $('#listaJornada').insertAdjacentHTML('afterbegin', '<p class="ajuda">No seu setor a escala típica é 5x2; ajuste se a sua for diferente.</p>');
  }
  function initEtapa3() {
    $('#listaJornada').addEventListener('change', e => {
      const box = e.target.closest('.grupo-j'); if (!box) return;
      const g = estado.grupos.find(x => x.id === box.dataset.id); const campo = e.target.dataset.campo;
      if (campo === 'escala') g.escala = e.target.value;
      if (campo === 'dias') g.dias = Math.min(7, Math.max(1, Math.round(num(e.target.value))));
      if (campo === 'horasDia') g.horasDia = Math.min(14, num(e.target.value));
      if (campo === 'gestao') g.gestao = e.target.checked;
      renderJornada(); renderPainel();
    });
    $('#chipsEscala').addEventListener('click', e => { const b = e.target.closest('[data-todos]'); if (!b) return; estado.grupos.forEach(g => g.escala = b.dataset.todos); renderJornada(); renderPainel(); });
  }

  // ===== Painel lateral =====
  function entrada() {
    const ccts = M.cctsPara(estado.municipio, estado.setorId).filter(c => !c.vencida);
    const heCct = estado.opts.usarHECCT && ccts.length ? Math.max(0.5, ccts[0].he || 0.5) : 0.5;
    return { regime: estado.regime || 'simples', setorId: estado.setorId || 'outro', fap: estado.opts.fap, multa: estado.opts.multa, compensacao42: estado.opts.compensacao42, adicionalHE: heCct, grupos: estado.grupos };
  }
  function renderPainel() {
    const p = $('#painel');
    if (estado.passo === 1) {
      const s = SETORES.find(x => x.id === estado.setorId);
      const reg = REGIMES[estado.regime];
      const enc = estado.regime && estado.setorId ? M.encargoTotal(estado.regime, estado.setorId) : null;
      p.innerHTML = `<h3>O que muda no custo do empregado</h3>
        ${enc ? `<div class="painel-sub">Encargos e provisões sobre o salário no seu regime</div><div class="painel-num">${pct(enc.total)}</div>
        <div class="painel-sub">${esc(reg.curto)} · ${esc(s ? s.nome : '')} · RAT ${pct(s.rat, 0)}</div>
        <p class="ajuda" style="margin-top:10px">Um empregado com salário mínimo custa <b>${brl(SM * (1 + enc.total), 2)}</b> por mês nesse regime, com férias, 13º, FGTS e multa rescisória provisionados.</p>`
        : '<p class="ajuda">Escolha o setor e o regime tributário para ver o encargo total sobre o salário. Simples (Anexos I, II, III e V) fica perto de 33%; Lucro Presumido ou Real, entre 63% e 67%.</p>'}
        <div class="aviso">A partir de <b>16/12/2026</b>, o divisor do salário-hora passa de 220 para <b>210</b>; em 16/12/2027, para <b>200</b>. O salário mensal não pode ser reduzido.</div>`;
      return;
    }
    if (estado.passo === 2) {
      const s = SETORES.find(x => x.id === estado.setorId);
      const q = M.sugerirQuadro(estado.setorId, estado.receita, { mei: estado.regime === 'mei' });
      const total = estado.grupos.reduce((a, g) => a + (g.qtd || 0), 0);
      p.innerHTML = `<h3>Quadro sugerido</h3>
        <div class="painel-sub">${esc(s ? s.nome : '')} com faturamento de ${brl(estado.receita)} por ano · ${q.n} empregado${q.n !== 1 ? 's' : ''}</div>
        <div class="sug">${q.linhas.map((l, i) => `<button type="button" data-sug="${i}"><span class="q">+${l.qtd}</span><span>${esc(l.nome)}<small>${esc(l.ref)}</small></span><span class="v">${brl(l.salario, 2)}</span></button>`).join('')}</div>
        <button type="button" class="btn mini" id="aplicarTudo">${total ? 'Substituir pelo quadro completo' : 'Aplicar o quadro completo'}</button>
        <p class="ajuda" style="margin-top:10px">Estimativa a partir do IBGE (PAC/PAS 2024: empregados por R$ 1 milhão de receita no setor)${s && s.estimativaR ? ', com razão aproximada para este setor' : ''}${q.metodo === 'cobertura' ? '; em postos, pelo horário de funcionamento (16h por dia, 2 frentistas simultâneos)' : ''}. Confira com a sua realidade.</p>
        ${resumoCusto()}`;
      p.querySelectorAll('[data-sug]').forEach(b => b.onclick = () => { const l = q.linhas[Number(b.dataset.sug)]; addGrupo(l.cargoId, l.qtd, l.salario); renderEquipe(); });
      $('#aplicarTudo').onclick = () => { estado.grupos = []; q.linhas.forEach(l => addGrupo(l.cargoId, l.qtd, l.salario)); renderEquipe(); };
      return;
    }
    p.innerHTML = `<h3>Sua folha hoje</h3>${resumoCusto()}`;
  }
  function resumoCusto() {
    if (!estado.grupos.some(g => g.qtd > 0 && g.salario > 0)) return '';
    const r = M.calcular(entrada());
    const f40 = r.fases.find(f => f.id === 'f40');
    const minimo = Math.min(f40.caminhos.horaExtra.delta, f40.caminhos.contratar.delta, f40.caminhos.parcial.delta);
    return `<div style="margin-top:16px;border-top:1px solid var(--linha);padding-top:12px">
      <div class="painel-sub">${r.funcionarios} empregado${r.funcionarios > 1 ? 's' : ''} · ${fmtNum(r.horasHoje, 0)} horas por semana</div>
      <div class="painel-num">${brl(r.custoHoje)}</div><div class="painel-sub">custo mensal hoje, com encargos e provisões</div>
      ${estado.passo >= 3 && minimo > 0 ? `<p class="ajuda" style="margin-top:8px">Com 40h, manter a mesma cobertura custa a partir de <b>${brl(minimo)}</b> a mais por mês.</p>` : ''}</div>`;
  }

  // ===== Etapa 4 — contato e envio =====
  function lerContato() {
    return { nome: $('#cNome').value.trim(), cargo: $('#cCargo').value.trim(), email: $('#cEmail').value.trim(), telefone: $('#cTel').value.trim(), consentimento: $('#cConsent').checked, marketing: $('#cMkt').checked };
  }
  function mascaraTel(v) { const d = v.replace(/\D/g, '').slice(0, 11); return d.length > 10 ? d.replace(/^(\d{2})(\d)(\d{4})(\d{0,4}).*/, '($1) $2 $3-$4') : d.replace(/^(\d{2})(\d{4})(\d{0,4}).*/, '($1) $2-$3'); }
  async function enviar() {
    if (!validar(4)) return;
    estado.contato = lerContato();
    const r = M.calcular(entrada());
    const f42 = r.fases[0], f40 = r.fases[1];
    const melhor = f => { const c = f.caminhos; return [['Hora extra', c.horaExtra], ['Contratação integral', c.contratar], ['Contratação em tempo parcial', c.parcial]].sort((a, b) => a[1].delta - b[1].delta)[0]; };
    const ccts = M.cctsPara(estado.municipio, estado.setorId);
    const payload = {
      chave: CONFIG.chave, contato: estado.contato.nome, email: estado.contato.email, telefone: estado.contato.telefone, cargo: estado.contato.cargo,
      cnpj: estado.cnpj, razao_social: estado.empresa?.razao || '', municipio: estado.municipio, uf: estado.empresa?.uf || 'CE', cnae: estado.empresa ? `${estado.empresa.cnae} ${estado.empresa.cnaeDesc}` : '',
      setor: SETORES.find(s => s.id === estado.setorId)?.nome, regime: REGIMES[estado.regime]?.curto, consentimento: estado.contato.consentimento, marketing: estado.contato.marketing,
      origem: location.href + (document.referrer ? ' | ref: ' + document.referrer : ''),
      resumo: { funcionarios: r.funcionarios, folha_hoje: r.custoHoje, custo_transicao: f42.caminhos[melhorChave(f42)].custo, custo_definitivo: f40.caminhos[melhorChave(f40)].custo, caminho: `42h: ${melhor(f42)[0]} · 40h: ${melhor(f40)[0]}`, cct: ccts.map(c => c.id).join(', ') || 'não localizada' },
      simulacao: { entrada: entrada(), receita: estado.receita, resultado: { custoHoje: r.custoHoje, fases: r.fases.map(f => ({ id: f.id, caminhos: f.caminhos })) } },
    };
    const btn = $('#btnEnviar'); btn.disabled = true; btn.textContent = 'Enviando…';
    try { localStorage.setItem('sim6x1_ultimo', JSON.stringify(payload)); } catch (e) { /* sem armazenamento */ }
    if (CONFIG.endpoint) {
      try { await fetch(CONFIG.endpoint, { method: 'POST', mode: 'no-cors', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify(payload) }); }
      catch (e) { console.warn('Falha no envio do cadastro', e); }
    } else { console.info('Endpoint do Apps Script não configurado; cadastro não enviado.', payload); }
    btn.disabled = false; btn.textContent = 'Ver o resultado';
    estado.enviado = true; irPara(5);
  }
  function melhorChave(f) { return ['horaExtra', 'contratar', 'parcial'].sort((a, b) => f.caminhos[a].delta - f.caminhos[b].delta)[0]; }

  // ===== Etapa 5 — resultado =====
  const ROT = { horaExtra: 'Manter a equipe com hora extra', contratar: 'Contratar em tempo integral', parcial: 'Contratar em tempo parcial', reorganizar: 'Reorganizar sem contratar' };
  function renderResultado() {
    const ent = entrada();
    const r = M.calcular(ent);
    const [f42, f40] = r.fases;
    const s = r.setor;
    const ccts = M.cctsPara(estado.municipio, estado.setorId);
    const cctAtiva = ccts.find(c => !c.vencida);
    const k42 = melhorChave(f42), k40 = melhorChave(f40);
    const semImpacto = f40.deficitSemanal === 0;
    const meses42 = 12;
    const acum = f42.caminhos[k42].delta * meses42;
    const emp = estado.empresa;

    const leitura = semImpacto
      ? `A jornada informada já cabe em 40 horas semanais: a nova regra não gera custo adicional para a equipe. ${r.avisos.includes('seis_dias') ? 'Ainda assim, escalas com 6 dias de trabalho precisam passar a ter 2 repousos por semana a partir de 16/12/2026.' : ''}`
      : `Para manter a cobertura de hoje (${fmtNum(r.horasHoje, 0)} horas por semana), a transição de 42 horas custa a partir de <b>${brl(f42.caminhos[k42].delta)}</b> a mais por mês (${ROT[k42].toLowerCase()}), cerca de ${brl(acum)} nos 12 meses da fase. No regime definitivo de 40 horas, o acréscimo passa a <b>${brl(f40.caminhos[k40].delta)}</b> por mês. Sem nenhum desses caminhos, a equipe perde ${fmtNum(f40.deficitSemanal, 0)} horas por semana (${pct(f40.perdaCapacidade)}) a partir de dezembro de 2027.`;

    const linhaCam = (k, titulo, sub) => {
      const c42 = f42.caminhos[k], c40 = f40.caminhos[k];
      const maxV = Math.max(...['horaExtra', 'contratar', 'parcial', 'reorganizar'].flatMap(x => [f42.caminhos[x].custo, f40.caminhos[x].custo]));
      const w = v => Math.max(8, v / maxV * 100).toFixed(1);
      const delta = c => c.delta > 0 ? ` (+${brl(c.delta)})` : '';
      const menor = !semImpacto && k === k40;
      return `<div class="cam ${menor ? 'menor' : ''}"><div><h4>${titulo}${menor ? '<span class="selo">menor custo em 40h</span>' : ''}</h4><p>${sub}</p></div>
        <div><div class="rot">Transição · 42h</div><div class="barra"><i class="f42" style="width:${w(c42.custo)}%"></i><span>${brl(c42.custo)}${delta(c42)}</span></div></div>
        <div><div class="rot">Definitivo · 40h</div><div class="barra"><i class="f40" style="width:${w(c40.custo)}%"></i><span>${brl(c40.custo)}${delta(c40)}</span></div></div></div>`;
    };

    const alertas = montarAlertas(r, ccts, s);
    const enc = r.encargo;
    const g0 = f40.porGrupo.find(g => g.deficitPessoa > 0) || f40.porGrupo[0];

    $('#res').innerHTML = `
      <div class="card" style="margin-top:8px">
        <div class="painel-sub">${esc(emp?.razao || 'Empresa')} · CNPJ ${esc(estado.cnpj)} · ${esc(estado.municipio)} · ${esc(s.nome)} · ${esc(REGIMES[r.regime].curto)}</div>
        <h2 style="margin-top:6px">${semImpacto ? 'A sua jornada já está dentro do novo limite' : 'Resultado da simulação'}</h2>
        <p class="leitura">${leitura}</p>
        <div class="kpis">
          <div class="kpi"><small>Folha hoje, com encargos</small><span class="num">${brl(r.custoHoje)}</span><span class="d">${r.funcionarios} empregados · encargo de ${pct(enc.total)}</span></div>
          <div class="kpi"><small>Transição (16/12/2026 a 15/12/2027)</small><span class="num">${brl(f42.caminhos[k42].custo)}</span><span class="d">${f42.caminhos[k42].delta > 0 ? '+' + brl(f42.caminhos[k42].delta) + ' por mês · ' + ROT[k42].toLowerCase() : 'sem custo adicional'}</span></div>
          <div class="kpi dest"><small>Definitivo (a partir de 16/12/2027)</small><span class="num">${brl(f40.caminhos[k40].custo)}</span><span class="d">${f40.caminhos[k40].delta > 0 ? '+' + brl(f40.caminhos[k40].delta) + ' por mês · ' + ROT[k40].toLowerCase() : 'sem custo adicional'}</span></div>
        </div>
      </div>

      ${semImpacto ? '' : `<div class="sec-res"><h2>Quatro caminhos, mês a mês</h2>
      <p class="ajuda">Custo mensal total da folha em cada fase, com encargos e provisões do seu regime.</p>
      <div class="caminhos">
        ${linhaCam('horaExtra', ROT.horaExtra, `${fmtNum(f40.porGrupo.reduce((a, g) => Math.max(a, g.hePessoaMes), 0), 1)} h extras por mês por pessoa em 40h, com adicional de ${pct(r.adicionalHE, 0)} e reflexo no DSR`)}
        ${linhaCam('contratar', `${ROT.contratar} · ${f40.caminhos.contratar.vagas} pessoa${f40.caminhos.contratar.vagas > 1 ? 's' : ''}`, `salário de ${brl(f40.caminhos.contratar.salario, 2)}, média das funções que perdem horas; a necessidade exata é de ${fmtNum(f40.caminhos.contratar.fte, 2)} vaga em 40h`)}
        ${linhaCam('parcial', ROT.parcial, `${fmtNum(f40.caminhos.parcial.horasSemana, 0)} horas por semana em ${f40.caminhos.parcial.contratos} contrato${f40.caminhos.parcial.contratos > 1 ? 's' : ''} de até 30h (CLT, art. 58-A), salário proporcional de ${brl(f40.caminhos.parcial.salario, 2)}; o intermitente tem custo semelhante (${brl(f40.caminhos.parcial.custoHoraInterm, 2)} por hora)`)}
        ${linhaCam('reorganizar', ROT.reorganizar, `folha igual à de hoje, mas a equipe perde ${fmtNum(f40.deficitSemanal, 0)} h por semana (${pct(f40.perdaCapacidade)}) em 40h`)}
      </div></div>`}

      <div class="sec-res"><h2>Por grupo</h2><div class="scroll"><table class="stack">
        <thead><tr><th>Cargo</th><th class="n">Pessoas</th><th class="n">Salário</th><th class="n">Jornada hoje</th><th class="n">Hora normal hoje → 40h</th><th class="n">Horas a cobrir por pessoa (40h)</th><th class="n">Hora extra/mês (40h)</th></tr></thead>
        <tbody>${f40.porGrupo.map(g => { const hoje = g.salario / Math.min(220, Math.round(g.jornada * 5)); return `<tr><td>${esc(g.nome)}</td><td class="n">${g.qtd}</td><td class="n">${brl(g.salario, 2)}</td><td class="n">${fmtNum(g.jornada, 1)} h</td><td class="n">${brl(hoje, 2)} → ${brl(g.valorHora, 2)}</td><td class="n">${fmtNum(g.deficitPessoa, 1)} h/sem.</td><td class="n">${brl(g.custoHE)}</td></tr>`; }).join('')}</tbody></table></div>
        <p class="ajuda">O salário mensal é mantido (EC 141, art. 2º); com menos horas, o custo da hora de trabalho sobe ${f40.porGrupo.some(g => g.jornada >= 44) ? 'cerca de 10% para quem trabalhava 44h' : 'conforme a jornada de cada grupo'}.</p></div>

      <div class="sec-res"><h2>Convenção coletiva da sua região</h2>${renderCct(ccts)}</div>

      <div class="sec-res"><h2>Alertas jurídicos</h2><ul class="alertas">${alertas.map(a => `<li class="${a.alto ? 'alto' : ''}">${a.t}</li>`).join('')}</ul></div>

      <div class="sec-res no-print"><h2>Premissas do cálculo</h2>
        <div class="card"><div class="premissas">
          <div><label for="pFap">FAP (0,5 a 2,0)</label><input id="pFap" inputmode="decimal" value="${fmtNum(estado.opts.fap, 2)}" ${['simples', 'mei'].includes(r.regime) ? 'disabled title="Sem efeito no Simples (I, II, III e V) nem no MEI"' : ''}></div>
          <label class="chk"><input type="checkbox" id="pMulta" ${estado.opts.multa ? 'checked' : ''}> <span>Provisionar a multa de 40% do FGTS</span></label>
          <label class="chk"><input type="checkbox" id="pComp" ${estado.opts.compensacao42 ? 'checked' : ''}> <span>Na transição, distribuir 42h em 5 dias (8h24) por acordo de compensação</span></label>
          <label class="chk"><input type="checkbox" id="pHe" ${estado.opts.usarHECCT ? 'checked' : ''} ${cctAtiva ? '' : 'disabled'}> <span>Usar o adicional de hora extra da CCT${cctAtiva ? ` (${pct(cctAtiva.he, 0)})` : ' (não localizada)'}</span></label>
        </div></div></div>

      <details class="sec-res" open><summary>Como calculamos</summary>
        <table style="margin-top:10px"><thead><tr><th>Componente sobre o salário</th><th class="n">Percentual</th></tr></thead><tbody>
          <tr><td>Férias + 1/3 e 13º salário (provisão mensal)</td><td class="n">${pct(enc.provisoes, 2)}</td></tr>
          <tr><td>FGTS de 8% sobre salário e provisões</td><td class="n">${pct(enc.fgts, 2)}</td></tr>
          <tr><td>Multa de 40% do FGTS (provisão, cenário conservador)</td><td class="n">${pct(enc.multaFgts, 2)}</td></tr>
          <tr><td>Contribuições do regime (${esc(REGIMES[r.regime].curto)}) sobre salário e provisões</td><td class="n">${pct(enc.contribuicoes, 2)}</td></tr>
          <tr><td><b>Encargo total</b></td><td class="n"><b>${pct(enc.total, 2)}</b></td></tr></tbody></table>
        <p class="ajuda">${esc(REGIMES[r.regime].nota)} RAT do setor: ${pct(s.rat, 0)} (Decreto 3.048/1999, Anexo V)${r.regime === 'normal' ? `; terceiros: ${pct(s.terceiros, 1)}` : ''}.</p>
        <p class="ajuda"><b>Hora normal</b> = salário ÷ divisor (220 hoje; 210 na transição; 200 no definitivo — Decreto 13.173/2026, art. 5º). <b>Hora extra</b> = hora normal × (1 + ${pct(r.adicionalHE, 0)}) × horas a cobrir × 52/12 semanas, + DSR de 1/6 (Portaria MTE 2.041/2026, art. 11, § 7º), + encargo total. ${g0 ? `Exemplo: ${esc(g0.nome)}, ${brl(g0.salario, 2)} ÷ ${g0.divisor} = ${brl(g0.valorHora, 2)} a hora; com ${pct(r.adicionalHE, 0)}, ${brl(g0.valorHE, 2)}.` : ''}</p>
        <p class="ajuda"><b>Contratação</b>: horas semanais a cobrir ÷ limite da fase, arredondado para cima, ao salário médio ponderado das funções que perdem horas. <b>Tempo parcial</b>: horas semanais a cobrir × 5 × hora da função pelo novo divisor, com o mesmo encargo (equivale a contratar só as horas que faltam; o intermitente fica em valor próximo). <b>Reorganizar</b>: mesma folha, com redução das horas de cobertura. Gerentes marcados como cargo de gestão (CLT, art. 62, II) ficam fora do cálculo de horas.</p>
        <p class="ajuda">Não modelado: adicionais de insalubridade, periculosidade (exceto frentista), noturno, gorjetas, comissões, vale-transporte e benefícios; jornadas especiais por lei; a desoneração da folha (não alcança os setores do simulador). Base normativa: EC 141/2026; Decreto 13.173/2026; Portaria MTE 2.041/2026; CLT, arts. 59 e 62; LC 123/2006; Lei 8.212/1991. Conferida em ${NORMA.dataBase}.</p>
      </details>

      <div class="acoes no-print">
        <button class="btn sec" type="button" data-ir="3">Ajustar a jornada</button>
        <span style="display:flex;gap:10px;flex-wrap:wrap"><button class="btn sec" type="button" id="btnCopiar">Copiar resumo</button><button class="btn" type="button" id="btnPdf">Salvar em PDF</button></span>
      </div>
      <p class="ajuda">Simulação enviada ao escritório Laécio Aguiar Advogados Associados em ${new Date().toLocaleDateString('pt-BR')}. Dúvidas sobre o resultado podem ser tratadas pelos canais no rodapé.</p>`;

    const recalc = () => renderResultado();
    $('#pFap').onchange = e => { estado.opts.fap = Math.min(2, Math.max(0.5, num(e.target.value) || 1)); recalc(); };
    $('#pMulta').onchange = e => { estado.opts.multa = e.target.checked; recalc(); };
    $('#pComp').onchange = e => { estado.opts.compensacao42 = e.target.checked; recalc(); };
    $('#pHe').onchange = e => { estado.opts.usarHECCT = e.target.checked; recalc(); };
    $('#btnPdf').onclick = () => window.print();
    $('#btnCopiar').onclick = async () => {
      const txt = `Simulação do fim da escala 6x1 — ${emp?.razao || estado.cnpj}\nFolha hoje: ${brl(r.custoHoje)}\nTransição (42h): ${brl(f42.caminhos[k42].custo)} (${ROT[k42]})\nDefinitivo (40h): ${brl(f40.caminhos[k40].custo)} (${ROT[k40]})\nCCT: ${ccts.map(c => c.id).join(', ') || 'não localizada'}\nLaécio Aguiar Advogados Associados`;
      try { await navigator.clipboard.writeText(txt); $('#btnCopiar').textContent = 'Copiado'; } catch (e) { $('#btnCopiar').textContent = 'Não foi possível copiar'; }
    };
  }

  function renderCct(ccts) {
    if (!ccts.length) {
      return `<div class="cctcard"><p style="margin:0">Não localizamos, na base conferida deste simulador, convenção coletiva para <b>${esc(SETORES.find(s => s.id === estado.setorId)?.nome || '')}</b> em <b>${esc(estado.municipio)}</b>. A base do piloto cobre Sobral e a região norte do Ceará. Verifique o instrumento aplicável no <a href="${MEDIADOR}" target="_blank" rel="noopener">Sistema Mediador do MTE</a>: as cláusulas de jornada de 44h perdem efeito em 16/12/2026.</p></div>`;
    }
    const varias = ccts.length > 1 ? `<p class="ajuda">Mais de um instrumento pode alcançar a sua atividade; o enquadramento depende da atividade preponderante (CLT, art. 581, § 2º).</p>` : '';
    return varias + ccts.map(c => `<div class="cctcard">
      <h3>${esc(c.id)} · ${esc(c.titulo)} ${c.vencida ? '<span class="tag alerta">vencida</span>' : c.alcance === 'duvida' ? '<span class="tag neutro">município em dúvida</span>' : '<span class="tag ok">alcança o município</span>'}</h3>
      <dl><dt>Partes</dt><dd>${esc(c.partes)}</dd><dt>Vigência</dt><dd>${esc(c.vigencia)}</dd>
      <dt>Piso</dt><dd>${c.piso ? brl(c.piso, 2) + ' — ' : ''}${esc(c.pisoRotulo)}</dd><dt>Hora extra</dt><dd>${esc(c.heRotulo)}</dd>
      <dt>Domingos e feriados</dt><dd>${esc(c.domingos)}</dd><dt>Banco de horas</dt><dd>${esc(c.banco)}</dd><dt>12x36</dt><dd>${esc(c.d12x36)}</dd>
      ${c.outros ? `<dt>Outras cláusulas</dt><dd>${esc(c.outros)}</dd>` : ''}
      ${c.riscos.length ? `<dt>Atenção</dt><dd>${c.riscos.map(esc).join('<br>')}</dd>` : ''}
      <dt>Conferência</dt><dd>${esc(c.confianca)} <a href="${esc(c.extrato)}" target="_blank" rel="noopener">Extrato no Mediador</a></dd></dl></div>`).join('');
  }

  function montarAlertas(r, ccts, s) {
    const a = [];
    const d42 = M.dias('2026-12-16');
    a.push({ alto: d42 > 0 && d42 < 60, t: `<b>Cronograma da EC 141/2026 (art. 6º).</b> 42 horas semanais e 2 repousos a partir de 16/12/2026${d42 > 0 ? ` (faltam ${d42} dias)` : ''}; 40 horas a partir de 16/12/2027. A redução vale para os contratos em curso e o salário não pode ser reduzido, inclusive nos pisos (art. 2º).` });
    if (r.avisos.includes('seis_dias')) a.push({ alto: true, t: '<b>Escala de 6 dias.</b> Com 2 repousos semanais obrigatórios (art. 7º, XV, na redação da EC 141), escalas 6x1 precisam ser refeitas a partir de 16/12/2026, mesmo quando a carga semanal cabe no limite. Repouso trabalhado sem compensação é pago em dobro (Lei 605/1949, art. 9º; Súmula 146 do TST).' });
    a.push({ t: '<b>Convenções e acordos com jornada de 44h.</b> As cláusulas incompatíveis com o novo limite ou com os 2 repousos perdem efeito em 16/12/2026; as demais seguem válidas (EC 141, art. 3º; Portaria MTE 2.041/2026, art. 13). Liminar do STF de 12/11/2026 (ADIs 8.041 e 8.042) abriu 90 dias, a contar de 16/12/2026, para renegociar as contrapartidas.' });
    a.push({ t: `<b>Distribuição das 42h em 5 dias (8h24).</b> ${r.compensacao42 ? 'O cálculo da transição supõe acordo de compensação, como orienta o MTE.' : 'O cálculo da transição está limitado a 5 dias de 8h (40h).'} A mesma liminar do STF dispensou o acordo até 15/12/2027 quando não houver CCT ou ACT, mas é decisão provisória, ainda não referendada pelo Plenário, e o MTE orienta em sentido diverso. Não use a liminar como base única sem análise.` });
    if (s.comercio) a.push({ t: '<b>Feriados no comércio.</b> O trabalho em feriados no comércio depende de autorização em convenção coletiva (Lei 10.101/2000, art. 6º-A; Portaria MTE 1.316/2026), salvo as atividades com autorização permanente. Confira as regras de domingos e feriados da CCT abaixo.' });
    if (r.avisos.includes('limite_2h')) a.push({ alto: true, t: '<b>Limite de 2 horas extras por dia (CLT, art. 59).</b> Algum grupo precisaria de mais de 2h extras diárias: o caminho da hora extra, sozinho, não é lícito para ele.' });
    if (s.farmaceutico) a.push({ alto: true, t: '<b>Farmacêutico em todo o horário de funcionamento</b> (Lei 13.021/2014). Uma farmácia aberta 13h por dia, 6 dias por semana, passa de 2 para 3 farmacêuticos já na fase de 42h.' });
    if (s.frentista) a.push({ t: '<b>Postos de combustível.</b> Frentistas recebem adicional de periculosidade de 30% (CLT, art. 193), incluído no salário de referência. No Ceará não há CCT do setor desde 2021: valem acordos coletivos por empresa, que precisam ser revistos.' });
    if (r.grupos.some(g => g.nome && /motoboy|entregador/i.test(g.nome))) a.push({ t: '<b>Motoboy.</b> O adicional de periculosidade de 30% para motociclistas (CLT, art. 193, § 4º) não está no cálculo; a situação da regulamentação deve ser conferida.' });
    if (r.avisos.includes('gestao')) a.push({ t: '<b>Cargo de gestão (CLT, art. 62, II).</b> Gerentes com poderes de mando e gratificação de pelo menos 40% ficam fora do controle de jornada, mas o enquadramento é frequentemente questionado; os 2 repousos continuam devidos.' });
    if (r.grupos.some(g => g.escala === '12x36')) a.push({ t: '<b>12x36.</b> Na nova regra, as horas que excederem o limite mensal (limite semanal × dias do mês ÷ 7) devem ser compensadas ou pagas como extra.' });
    if (r.regime === 'mei') a.push({ alto: r.funcionarios > 1, t: `<b>MEI.</b> Em 2026 o MEI pode ter 1 empregado; a partir de 2027, até 2 (LC 238/2026). ${r.funcionarios > 1 ? 'A equipe informada excede o limite.' : ''}` });
    if (r.regime === 'simples') a.push({ t: '<b>Simples Nacional, Anexos III e V.</b> O aumento da folha pode melhorar o Fator R (folha de 28% ou mais da receita leva a atividade do Anexo V para o III, com alíquota menor). Vale simular junto com o contador.' });
    a.push({ t: '<b>Intermitente e diárias.</b> O contrato intermitente é válido (STF, ADIs 5.826, 5.829 e 6.154), com valor-hora não inferior ao do mínimo nem ao da mesma função. Diaristas habituais sem registro geram risco de vínculo (CLT, arts. 2º e 3º) e multa por empregado não registrado.' });
    if (ccts.some(c => c.riscos.length)) a.push({ alto: true, t: '<b>Cláusula da CCT incompatível com a EC 141.</b> Veja os pontos de atenção no quadro da convenção coletiva.' });
    return a;
  }

  // ===== Inicialização =====
  function init() {
    marcos(); initEtapa1(); initEtapa2(); initEtapa3();
    $('#cTel').addEventListener('input', e => { e.target.value = mascaraTel(e.target.value); });
    document.addEventListener('click', e => { const b = e.target.closest('[data-ir]'); if (b) irPara(Number(b.dataset.ir)); const p = e.target.closest('[data-passo]'); if (p && !p.disabled) irPara(Number(p.dataset.passo)); });
    $('#btnEnviar').addEventListener('click', enviar);
    $$('.etapa').forEach(e => e.hidden = Number(e.dataset.etapa) !== 1);
    renderPassos(); renderPainel();
  }
  init();
}
