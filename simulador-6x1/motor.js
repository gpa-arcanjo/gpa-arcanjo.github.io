/* Motor de cálculo do simulador do fim da escala 6x1 — Laécio Aguiar Advogados Associados.
   Regras: EC 141/2026 (arts. 2º e 6º); Decreto 13.173/2026 (art. 5º); Portaria MTE 2.041/2026 (arts. 10 e 11);
   CLT, art. 59; LC 123/2006; Lei 8.212/1991. Data-base: 02/12/2026. */
(function (root) {
  const D = root.DADOS || (typeof require !== 'undefined' ? require('./dados.js') : null);
  const { NORMA, REGIMES, CARGOS, SETORES, CCTS, SM } = D;

  const PROV = 1 / 12 + (1 + 1 / 3) / 12; // 13º + férias + 1/3 = 19,4444%
  const BASE_PROV = 1 + PROV;               // 1,194444

  const r2 = v => Math.round(v * 100) / 100;
  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const setor = id => SETORES.find(s => s.id === id) || SETORES[SETORES.length - 1];

  /** Encargo total sobre o salário (provisões, FGTS, multa provisionada e contribuições do regime). */
  function encargoTotal(regimeId, setorId, opts = {}) {
    const fap = opts.fap ?? 1;
    const multa = opts.multa === false ? 0 : 1;
    const s = setor(setorId);
    const g = REGIMES[regimeId].g(s, fap);
    const partes = {
      provisoes: PROV,
      fgts: 0.08 * BASE_PROV,
      multaFgts: multa * 0.40 * 0.08 * BASE_PROV,
      contribuicoes: g * BASE_PROV,
    };
    partes.total = partes.provisoes + partes.fgts + partes.multaFgts + partes.contribuicoes;
    partes.g = g;
    return partes;
  }

  /** Setor a partir do CNAE (7 dígitos): vence o prefixo mais longo. */
  function setorPorCnae(cnae) {
    const c = String(cnae || '').replace(/\D/g, '');
    if (!c) return null;
    let melhor = null, tam = 0;
    for (const s of SETORES) for (const p of s.cnae) {
      if (c.startsWith(p) && p.length > tam) { melhor = s; tam = p.length; }
    }
    return melhor ? melhor.id : 'outro';
  }

  /** Valida dígitos do CNPJ. */
  function cnpjValido(v) {
    const c = String(v || '').replace(/\D/g, '');
    if (c.length !== 14 || /^(\d)\1+$/.test(c)) return false;
    const dv = (base) => {
      let pesos = base.length === 12 ? [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2] : [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
      const soma = base.split('').reduce((a, n, i) => a + Number(n) * pesos[i], 0);
      const r = soma % 11; return r < 2 ? 0 : 11 - r;
    };
    return dv(c.slice(0, 12)) === Number(c[12]) && dv(c.slice(0, 13)) === Number(c[13]);
  }

  /** Quadro sugerido por setor e receita anual. */
  function sugerirQuadro(setorId, receitaAnual, opts = {}) {
    const s = setor(setorId);
    const receita = Math.max(0, Number(receitaAnual) || 0);
    const horasAbertas = Number(opts.horasAbertas) || (s.frentista ? 112 : s.farmaceutico ? 78 : 0);
    const k = receita <= 4.8e6 ? s.kPeq : 1;
    let n = Math.round(receita / 1e6 * s.r * k);
    const linhas = [];
    const add = (cargoId, qtd) => { if (qtd > 0) linhas.push({ cargoId, nome: CARGOS[cargoId].nome, qtd, salario: CARGOS[cargoId].sal, ref: CARGOS[cargoId].ref }); };
    const cobertura = (h, simult = 1) => Math.max(1, Math.ceil(h * simult / 44 * 12 / 11));

    if (s.frentista) {
      add('gerente', 1);
      add('frentista', cobertura(horasAbertas, 2));
      add('operador_caixa', cobertura(horasAbertas, 1));
      return { linhas, n: linhas.reduce((a, l) => a + l.qtd, 0), metodo: 'cobertura', horasAbertas };
    }
    if (opts.mei) n = Math.min(Math.max(n, 1), 1);
    n = Math.max(n, receita > 0 ? 1 : 0);
    let resto = n;
    if (s.farmaceutico && !opts.mei) {
      add('farmaceutico', receita <= 360000 ? 1 : cobertura(horasAbertas, 1));
    }
    if (n >= s.ger) { add('gerente', 1); resto -= 1; }
    if (n >= s.sub) { add('subgerente', 1); resto -= 1; }
    // maiores restos
    const ent = Object.entries(s.part);
    const totalPart = ent.reduce((a, [, p]) => a + p, 0);
    const brutos = ent.map(([c, p]) => ({ c, v: resto * p / totalPart }));
    const base = brutos.map(b => ({ c: b.c, q: Math.floor(b.v), f: b.v - Math.floor(b.v) }));
    let falta = resto - base.reduce((a, b) => a + b.q, 0);
    base.slice().sort((a, b) => b.f - a.f).forEach(b => { if (falta > 0) { b.q += 1; falta -= 1; } });
    base.forEach(b => add(b.c, b.q));
    return { linhas, n: linhas.reduce((a, l) => a + l.qtd, 0), metodo: 'receita', k, r: s.r };
  }

  const ESCALAS = {
    '6x1_44':   { rotulo: '6x1 — 7h20 por dia (44h)', dias: 6, horas: 44 / 6 },
    '6x1_sab':  { rotulo: '6x1 — 8h seg. a sex. + 4h no sábado (44h)', dias: 6, horas: 44 / 6 },
    '5x2_44':   { rotulo: '5x2 — 8h48 por dia (44h)', dias: 5, horas: 8.8 },
    '5x2_40':   { rotulo: '5x2 — 8h por dia (40h)', dias: 5, horas: 8 },
    '12x36':    { rotulo: '12x36 (média de 42h)', dias: 3.5, horas: 12 },
    'outra':    { rotulo: 'Outra (informar dias e horas)', dias: null, horas: null },
  };

  function jornadaSemanal(g) {
    const e = ESCALAS[g.escala] || ESCALAS['6x1_44'];
    const dias = e.dias ?? Number(g.dias || 6);
    const horas = e.horas ?? Number(g.horasDia || 7.33);
    return { dias, horasDia: horas, semanal: r2(dias * horas), is12x36: g.escala === '12x36' };
  }

  /** Cálculo principal. */
  function calcular(ent) {
    const s = setor(ent.setorId);
    const enc = encargoTotal(ent.regime, ent.setorId, { fap: ent.fap, multa: ent.multa });
    const E = enc.total;
    const adic = ent.adicionalHE ?? 0.5;
    const compensa42 = ent.compensacao42 !== false;
    const grupos = (ent.grupos || []).filter(g => Number(g.qtd) > 0 && Number(g.salario) > 0).map(g => ({ ...g, qtd: Number(g.qtd), salario: Number(g.salario), j: jornadaSemanal(g) }));

    const funcionarios = grupos.reduce((a, g) => a + g.qtd, 0);
    const folhaSalarios = grupos.reduce((a, g) => a + g.qtd * g.salario, 0);
    const custoHoje = folhaSalarios * (1 + E);
    const horasHoje = grupos.reduce((a, g) => a + g.qtd * g.j.semanal, 0);
    const avisos = new Set();

    const fases = NORMA.fases.filter(f => f.id !== 'hoje').map(f => {
      const limEf = f.limite === 42 && !compensa42 ? 40 : f.limite; // 5 dias × 8h sem acordo de compensação
      let deficitTotal = 0, heCusto = 0, horasDeficitPonderadas = 0, salPonderado = 0, maxHEdia = 0;
      const porGrupo = grupos.map(g => {
        const H = g.j.semanal;
        const divisor = Math.min(f.divisor, Math.round(H * 5));
        let d = g.gestao ? 0 : Math.max(0, H - limEf);
        if (g.j.dias > 5 && !g.j.is12x36) avisos.add('seis_dias');
        if (g.gestao) avisos.add('gestao');
        const hePessoaMes = d * NORMA.semanasMes;
        const heDia = d / 5;
        maxHEdia = Math.max(maxHEdia, heDia);
        const vh = g.salario / divisor;
        const custoHEgrupo = g.qtd * vh * (1 + adic) * hePessoaMes * (1 + NORMA.dsrHE) * (1 + E);
        heCusto += custoHEgrupo;
        deficitTotal += g.qtd * d;
        horasDeficitPonderadas += g.qtd * d;
        salPonderado += g.qtd * d * g.salario;
        return { id: g.id, nome: g.nome, qtd: g.qtd, salario: g.salario, jornada: H, divisor, deficitPessoa: r2(d), hePessoaMes: r2(hePessoaMes), heDia: r2(heDia), valorHora: r2(vh), valorHE: r2(vh * (1 + adic)), custoHE: r2(custoHEgrupo) };
      });
      const salContratacao = horasDeficitPonderadas > 0 ? salPonderado / horasDeficitPonderadas : 0;
      const fte = deficitTotal / limEf;
      const vagas = deficitTotal > 0 ? Math.ceil(fte - 1e-9) : 0;
      const custoContratacao = vagas * salContratacao * (1 + E);
      const divisorNovo = f.divisor;
      const horasMesDeficit = deficitTotal * NORMA.semanasMes;
      // Tempo parcial (CLT, art. 58-A): salário proporcional às horas a cobrir (hora × horas semanais × 5), com o mesmo encargo.
      const horaParcial = Math.max(SM / divisorNovo, salContratacao / divisorNovo);
      const salarioParcial = horaParcial * deficitTotal * 5;
      const custoParcial = salarioParcial * (1 + E);
      const contratosParciais = deficitTotal > 0 ? Math.ceil(deficitTotal / 30 - 1e-9) : 0;
      // Intermitente (CLT, art. 452-A): hora × (DSR, férias + 1/3, 13º) + FGTS e contribuições — referência
      const custoHoraInterm = horaParcial * (1 + NORMA.dsrHE) * BASE_PROV * (1 + 0.08 + enc.g);
      const perdaCapacidade = horasHoje > 0 ? deficitTotal / horasHoje : 0;
      if (maxHEdia > 2) avisos.add('limite_2h');
      return {
        id: f.id, rotulo: f.rotulo, limite: f.limite, limiteEfetivo: limEf, divisor: f.divisor, inicio: f.inicio, fim: f.fim,
        porGrupo, deficitSemanal: r2(deficitTotal), horasMesDeficit: r2(horasMesDeficit), perdaCapacidade,
        caminhos: {
          horaExtra:   { custo: r2(custoHoje + heCusto), delta: r2(heCusto) },
          contratar:   { custo: r2(custoHoje + custoContratacao), delta: r2(custoContratacao), vagas, fte: r2(fte), salario: r2(salContratacao) },
          reorganizar: { custo: r2(custoHoje), delta: 0, perdaHoras: r2(deficitTotal), perdaPct: perdaCapacidade },
          parcial:     { custo: r2(custoHoje + custoParcial), delta: r2(custoParcial), horasSemana: r2(deficitTotal), salario: r2(salarioParcial), contratos: contratosParciais, custoHoraInterm: r2(custoHoraInterm), horasMes: r2(horasMesDeficit) },
        },
      };
    });

    // custo médio por hora trabalhada (mesmo salário, menos horas)
    const custoHoraHoje = horasHoje > 0 ? custoHoje / (horasHoje * NORMA.semanasMes) : 0;

    return {
      setor: s, regime: ent.regime, encargo: enc, adicionalHE: adic, compensacao42: compensa42,
      funcionarios, folhaSalarios: r2(folhaSalarios), custoHoje: r2(custoHoje), horasHoje: r2(horasHoje), custoHoraHoje: r2(custoHoraHoje),
      grupos: grupos.map(g => ({ id: g.id, nome: g.nome, qtd: g.qtd, salario: g.salario, escala: g.escala, jornada: g.j.semanal, dias: g.j.dias, gestao: !!g.gestao })),
      fases, avisos: [...avisos],
    };
  }

  /** CCTs aplicáveis por município e setor. */
  function cctsPara(municipio, setorId) {
    const m = norm(municipio);
    if (!m) return [];
    return CCTS.filter(c => c.setores.includes(setorId)).map(c => {
      let alcance = null;
      if (c.municipios === 'CE') alcance = (c.excluir || []).some(x => norm(x) === m) ? null : 'estado';
      else if (c.municipios.some(x => norm(x) === m)) alcance = 'municipio';
      else if ((c.municipiosDuvida || []).some(x => norm(x) === m)) alcance = 'duvida';
      return alcance ? { ...c, alcance } : null;
    }).filter(Boolean).sort((a, b) => (a.alcance === 'estado') - (b.alcance === 'estado'));
  }

  function dias(ate, hoje = new Date()) {
    const d = new Date(ate + 'T00:00:00-03:00');
    return Math.ceil((d - hoje) / 86400000);
  }

  const API = { encargoTotal, setorPorCnae, cnpjValido, sugerirQuadro, calcular, cctsPara, jornadaSemanal, ESCALAS, dias, norm, PROV };
  root.Motor = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
