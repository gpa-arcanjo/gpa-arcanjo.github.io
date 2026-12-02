/* Simulador do fim da escala 6x1 — base de dados do piloto
   Data-base normativa e de pesquisa: 02/12/2026.
   Fontes: EC 141/2026; Decreto 13.173/2026; Portaria MTE 2.041/2026; Decreto 12.797/2025;
   Decreto 3.048/1999, Anexo V; LC 123/2006; IBGE PAC/PAS 2024; Portal Salário (Novo CAGED, 05/11/2026);
   CCTs registradas no Sistema Mediador (texto via BOND Convenções/Pontotel, acesso 02/12/2026). */
(function (root) {
  const SM = 1621.00; // Decreto 12.797/2025

  const NORMA = {
    dataBase: '02/12/2026',
    salarioMinimo: SM,
    fases: [
      { id: 'hoje', rotulo: 'Hoje', limite: 44, divisor: 220, inicio: null, fim: '2026-12-15', repousos: 1 },
      { id: 'f42', rotulo: 'Transição', limite: 42, divisor: 210, inicio: '2026-12-16', fim: '2027-12-15', repousos: 2 },
      { id: 'f40', rotulo: 'Definitivo', limite: 40, divisor: 200, inicio: '2027-12-16', fim: null, repousos: 2 },
    ],
    semanasMes: 52 / 12,
    dsrHE: 1 / 6, // Portaria MTE 2.041/2026, art. 11, § 7º
  };

  // Regimes tributários — encargos sobre a folha (LC 123/2006; Lei 8.212/1991)
  const REGIMES = {
    simples:    { rotulo: 'Simples Nacional — Anexos I, II, III ou V', curto: 'Simples (I, II, III ou V)', g: () => 0, nota: 'CPP recolhida dentro do DAS; dispensa de terceiros (LC 123/2006, art. 13, VI e § 3º). Fora do DAS, só o FGTS.' },
    simples_iv: { rotulo: 'Simples Nacional — Anexo IV', curto: 'Simples (Anexo IV)', g: (s, fap) => 0.20 + s.rat * fap, nota: 'CPP de 20% + RAT fora do DAS (LC 123/2006, art. 18, § 5º-C); terceiros dispensados.' },
    mei:        { rotulo: 'MEI com empregado', curto: 'MEI', g: () => 0.03, nota: 'CPP de 3% sobre o salário do empregado (LC 123/2006, art. 18-C).' },
    presumido:  { rotulo: 'Lucro Presumido', curto: 'Lucro Presumido', g: (s, fap) => 0.20 + s.rat * fap + s.terceiros, nota: 'INSS patronal 20% + RAT × FAP + terceiros (Lei 8.212/1991, art. 22; IN RFB 2.110/2022).' },
    real:       { rotulo: 'Lucro Real', curto: 'Lucro Real', g: (s, fap) => 0.20 + s.rat * fap + s.terceiros, nota: 'INSS patronal 20% + RAT × FAP + terceiros (Lei 8.212/1991, art. 22; IN RFB 2.110/2022). No Lucro Real, salários e encargos também reduzem a base do IRPJ e da CSLL, efeito não considerado nesta simulação.' },
  };

  // Cargos: salário-padrão do simulador. Funções de base = salário mínimo (premissa do escritório);
  // demais = média do Ceará (Portal Salário/Novo CAGED, 05/11/2026) ou estimativa marcada.
  const CARGOS = {
    gerente:            { nome: 'Gerente', sal: 2693.37, ref: 'média CE', gestao: true },
    subgerente:         { nome: 'Subgerente', sal: 2399.00, ref: 'estimativa', gestao: true },
    fiscal_caixa:       { nome: 'Fiscal de caixa', sal: 2104.00, ref: 'estimativa' },
    operador_caixa:     { nome: 'Operador(a) de caixa', sal: 1660.02, ref: 'média CE' },
    repositor:          { nome: 'Repositor(a)', sal: SM, ref: 'salário mínimo' },
    balconista:         { nome: 'Atendente / balconista', sal: SM, ref: 'salário mínimo' },
    vendedor:           { nome: 'Vendedor(a)', sal: SM, ref: 'salário mínimo' },
    estoquista:         { nome: 'Estoquista', sal: SM, ref: 'salário mínimo' },
    embalador:          { nome: 'Embalador(a)', sal: SM, ref: 'salário mínimo' },
    acougueiro:         { nome: 'Açougueiro(a)', sal: 1759.92, ref: 'média CE' },
    aux_limpeza:        { nome: 'Auxiliar de limpeza', sal: SM, ref: 'salário mínimo' },
    aux_administrativo: { nome: 'Auxiliar administrativo', sal: 1904.60, ref: 'média CE' },
    motorista_entregador:{ nome: 'Motorista entregador', sal: 1977.66, ref: 'média CE' },
    motorista_caminhao: { nome: 'Motorista de caminhão', sal: 2471.98, ref: 'média CE' },
    ajudante_carga:     { nome: 'Ajudante de carga', sal: SM, ref: 'salário mínimo' },
    conferente:         { nome: 'Conferente', sal: 1857.29, ref: 'média CE' },
    vendedor_atacado:   { nome: 'Vendedor atacadista', sal: 1835.59, ref: 'média CE' },
    motoboy:            { nome: 'Entregador / motoboy', sal: SM, ref: 'salário mínimo', alerta: 'motoboy' },
    farmaceutico:       { nome: 'Farmacêutico(a)', sal: 4950.57, ref: 'média CE' },
    atendente_farmacia: { nome: 'Atendente de farmácia', sal: SM, ref: 'salário mínimo' },
    padeiro:            { nome: 'Padeiro(a)', sal: 1786.67, ref: 'média CE' },
    confeiteiro:        { nome: 'Confeiteiro(a)', sal: 1803.68, ref: 'média CE' },
    aux_padaria:        { nome: 'Auxiliar de padaria', sal: SM, ref: 'salário mínimo' },
    garcom:             { nome: 'Garçom / garçonete', sal: SM, ref: 'salário mínimo' },
    cozinheiro:         { nome: 'Cozinheiro(a)', sal: 1790.76, ref: 'média CE' },
    aux_cozinha:        { nome: 'Auxiliar de cozinha', sal: SM, ref: 'salário mínimo' },
    atendente_lanch:    { nome: 'Atendente de lanchonete', sal: SM, ref: 'salário mínimo' },
    chapeiro:           { nome: 'Chapeiro(a) / cozinheiro(a)', sal: 1790.76, ref: 'média CE' },
    recepcionista:      { nome: 'Recepcionista', sal: SM, ref: 'salário mínimo' },
    frentista:          { nome: 'Frentista (com periculosidade)', sal: 2107.30, ref: 'SM + 30% de periculosidade', alerta: 'frentista' },
    instrutor:          { nome: 'Instrutor(a) de academia', sal: 2162.00, ref: 'estimativa' },
    camareira:          { nome: 'Camareiro(a)', sal: SM, ref: 'salário mínimo' },
    porteiro:           { nome: 'Porteiro / vigia', sal: 1723.37, ref: 'média CE' },
    cabeleireiro:       { nome: 'Cabeleireiro(a)', sal: SM, ref: 'salário mínimo' },
    manicure:           { nome: 'Manicure', sal: SM, ref: 'salário mínimo' },
    mecanico:           { nome: 'Mecânico(a)', sal: 1865.51, ref: 'média CE' },
    aux_mecanico:       { nome: 'Auxiliar de mecânico', sal: SM, ref: 'salário mínimo' },
    lavador:            { nome: 'Lavador(a) de veículos', sal: SM, ref: 'salário mínimo' },
    tec_enfermagem:     { nome: 'Técnico(a) de enfermagem', sal: 1896.88, ref: 'média CE' },
    recep_consultorio:  { nome: 'Recepcionista de clínica', sal: SM, ref: 'salário mínimo' },
    operador_producao:  { nome: 'Operador(a) de produção', sal: SM, ref: 'salário mínimo' },
    costureira:         { nome: 'Costureira', sal: SM, ref: 'salário mínimo' },
    aux_geral:          { nome: 'Auxiliar geral', sal: SM, ref: 'salário mínimo' },
  };

  // Setores. r = assalariados por R$ 1 milhão de receita (IBGE PAC/PAS 2024); k = fator de pequena empresa (1,329 no comércio ME/EPP).
  // part = participação dos cargos de base; ger/sub = número mínimo de empregados para sugerir gerente/subgerente.
  const SETORES = [
    { id: 'supermercado', nome: 'Supermercado', cnae: ['4711'], r: 1.57, kPeq: 1.329, rat: 0.03, terceiros: 0.058, regime: '6x1', comercio: true,
      part: { operador_caixa: 28, repositor: 22, balconista: 12, acougueiro: 8, embalador: 6, aux_limpeza: 6, estoquista: 6, fiscal_caixa: 4, aux_administrativo: 4, motorista_entregador: 4 }, ger: 10, sub: 25 },
    { id: 'minimercado', nome: 'Mercadinho / minimercado', cnae: ['4712', '4722', '4729', '4723', '4724'], r: 2.53, kPeq: 1.329, rat: 0.02, terceiros: 0.058, regime: '6x1', comercio: true,
      part: { balconista: 30, operador_caixa: 25, repositor: 20, acougueiro: 15, aux_limpeza: 5, motoboy: 5 }, ger: 8, sub: 30 },
    { id: 'padaria', nome: 'Padaria e confeitaria', cnae: ['1091', '4721'], r: 3.66, kPeq: 1.329, rat: 0.02, terceiros: 0.058, regime: '6x1', comercio: true,
      part: { balconista: 35, padeiro: 15, aux_padaria: 15, operador_caixa: 12, confeiteiro: 10, aux_limpeza: 8, repositor: 5 }, ger: 10, sub: 30 },
    { id: 'farmacia', nome: 'Farmácia / drogaria', cnae: ['4771'], r: 2.30, kPeq: 1.329, rat: 0.02, terceiros: 0.058, regime: '6x1', comercio: true,
      part: { atendente_farmacia: 55, operador_caixa: 20, motoboy: 10, estoquista: 10, aux_limpeza: 5 }, ger: 8, sub: 20, farmaceutico: true },
    { id: 'vestuario', nome: 'Loja de roupas, calçados e acessórios', cnae: ['4781', '4782', '4783', '4789'], r: 3.42, kPeq: 1.329, rat: 0.02, terceiros: 0.058, regime: '6x1', comercio: true,
      part: { vendedor: 62, operador_caixa: 15, estoquista: 10, aux_administrativo: 8, aux_limpeza: 5 }, ger: 6, sub: 15 },
    { id: 'construcao_loja', nome: 'Loja de material de construção', cnae: ['4744', '4741', '4742', '4743'], r: 2.22, kPeq: 1.329, rat: 0.03, terceiros: 0.058, regime: '6x1', comercio: true,
      part: { vendedor: 35, ajudante_carga: 15, estoquista: 13, motorista_caminhao: 12, operador_caixa: 10, aux_administrativo: 10, aux_limpeza: 5 }, ger: 8, sub: 25 },
    { id: 'varejo', nome: 'Outro comércio varejista', cnae: ['47'], r: 1.90, kPeq: 1.329, rat: 0.02, terceiros: 0.058, regime: '6x1', comercio: true,
      part: { vendedor: 55, operador_caixa: 20, estoquista: 15, aux_limpeza: 10 }, ger: 8, sub: 25 },
    { id: 'restaurante', nome: 'Restaurante / bar', cnae: ['56112', '5611201', '5611202', '5620'], r: 6.39, kPeq: 1, rat: 0.02, terceiros: 0.058, regime: '6x1',
      part: { aux_cozinha: 30, garcom: 25, cozinheiro: 15, balconista: 8, aux_limpeza: 8, operador_caixa: 7, recepcionista: 7 }, ger: 12, sub: 40 },
    { id: 'lanchonete', nome: 'Lanchonete / hamburgueria', cnae: ['5611203', '5611204', '5611205'], r: 6.39, kPeq: 1, rat: 0.03, terceiros: 0.058, regime: '6x1',
      part: { atendente_lanch: 35, chapeiro: 20, aux_cozinha: 15, motoboy: 15, operador_caixa: 10, aux_limpeza: 5 }, ger: 12, sub: 40 },
    { id: 'posto', nome: 'Posto de combustível', cnae: ['4731', '4732'], r: 0.67, kPeq: 1, rat: 0.03, terceiros: 0.058, regime: '6x1', comercio: true,
      part: { frentista: 70, operador_caixa: 30 }, ger: 6, sub: 25, frentista: true },
    { id: 'academia', nome: 'Academia', cnae: ['9313'], r: 5.78, kPeq: 1, rat: 0.01, terceiros: 0.045, regime: '6x1',
      part: { instrutor: 50, recepcionista: 25, aux_limpeza: 15, vendedor: 10 }, ger: 12, sub: 40 },
    { id: 'clinica', nome: 'Clínica / consultório', cnae: ['863', '864', '865', '866', '869', '861'], r: 4.0, kPeq: 1, rat: 0.01, terceiros: 0.058, regime: '5x2', estimativaR: true,
      part: { recep_consultorio: 35, tec_enfermagem: 35, aux_limpeza: 15, aux_administrativo: 15 }, ger: 10, sub: 40 },
    { id: 'hotel', nome: 'Hotel / pousada', cnae: ['5510', '5590'], r: 5.94, kPeq: 1, rat: 0.02, terceiros: 0.058, regime: '6x1',
      part: { camareira: 35, recepcionista: 20, aux_limpeza: 13, aux_cozinha: 12, porteiro: 10, cozinheiro: 5, garcom: 5 }, ger: 10, sub: 40 },
    { id: 'salao', nome: 'Salão de beleza / barbearia', cnae: ['9602'], r: 6.65, kPeq: 1, rat: 0.02, terceiros: 0.058, regime: '5x2',
      part: { cabeleireiro: 35, manicure: 25, recepcionista: 20, aux_limpeza: 20 }, ger: 12, sub: 40 },
    { id: 'oficina', nome: 'Oficina mecânica', cnae: ['4520', '4530'], r: 7.24, kPeq: 1, rat: 0.03, terceiros: 0.058, regime: '6x1',
      part: { mecanico: 45, aux_mecanico: 25, aux_administrativo: 15, lavador: 10, aux_limpeza: 5 }, ger: 10, sub: 40 },
    { id: 'distribuidora', nome: 'Distribuidora / atacado', cnae: ['46'], r: 0.65, kPeq: 1.329, rat: 0.03, terceiros: 0.058, regime: '6x1',
      part: { ajudante_carga: 25, motorista_caminhao: 20, vendedor_atacado: 20, conferente: 15, aux_administrativo: 10, estoquista: 5, aux_limpeza: 5 }, ger: 10, sub: 25 },
    { id: 'industria', nome: 'Indústria (alimentos, confecção, calçados)', cnae: ['10', '11', '14', '15'], r: 3.0, kPeq: 1, rat: 0.03, terceiros: 0.058, regime: '5x2', estimativaR: true,
      part: { operador_producao: 60, costureira: 15, estoquista: 10, aux_administrativo: 10, aux_limpeza: 5 }, ger: 15, sub: 50 },
    { id: 'outro', nome: 'Outro setor', cnae: [], r: 3.0, kPeq: 1, rat: 0.02, terceiros: 0.058, regime: '6x1', estimativaR: true,
      part: { aux_geral: 70, aux_administrativo: 20, aux_limpeza: 10 }, ger: 10, sub: 40 },
  ];

  // Municípios da CCT CE001174/2026 (comércio de Sobral e região norte) — campo formal de abrangência.
  const MUN_COMERCIO_SOBRAL = ['Acaraú', 'Alcântaras', 'Bela Cruz', 'Camocim', 'Cariré', 'Carnaubal', 'Chaval', 'Coreaú', 'Forquilha', 'Frecheirinha', 'Graça', 'Granja', 'Groaíras', 'Guaraciaba do Norte', 'Ibiapina', 'Ipu', 'Ipueiras', 'Marco', 'Martinópole', 'Massapê', 'Meruoca', 'Moraújo', 'Morrinhos', 'Mucambo', 'Pacujá', 'Reriutaba', 'Santa Quitéria', 'Santana do Acaraú', 'São Benedito', 'Senador Sá', 'Sobral', 'Tianguá', 'Ubajara', 'Uruoca', 'Varjota', 'Viçosa do Ceará'];
  const MUN_COMERCIO_SOBRAL_DIVERGENTES = ['Barroquinha', 'Catunda', 'Croatá', 'Cruz', 'Hidrolândia', 'Irauçuba', 'Itarema', 'Jijoca de Jericoacoara', 'Miraíma', 'Pires Ferreira', 'Poranga'];
  const MUNICIPIOS_PILOTO = [...MUN_COMERCIO_SOBRAL, ...MUN_COMERCIO_SOBRAL_DIVERGENTES, 'Crateús', 'Itapipoca', 'Fortaleza'].sort((a, b) => a.localeCompare(b, 'pt'));

  const MEDIADOR = 'https://mediador.trabalho.gov.br/sistemas/mediador/';

  // Base de convenções coletivas do piloto (Sobral e região norte + estaduais). Conferência no extrato oficial pendente quando indicado.
  const CCTS = [
    { id: 'CE001174/2026', titulo: 'Comércio e serviços de Sobral e região norte', setores: ['supermercado', 'minimercado', 'vestuario', 'construcao_loja', 'varejo', 'padaria'],
      municipios: MUN_COMERCIO_SOBRAL, municipiosDuvida: MUN_COMERCIO_SOBRAL_DIVERGENTES,
      partes: 'Sind. dos Empregados no Comércio e Serviços de Sobral × SICOMÉRCIO', vigencia: '01/01/2026 a 31/12/2026', piso: 1645.00, pisoRotulo: 'comerciário',
      he: 0.55, heRotulo: '55% (shopping: 100% no excedente)',
      domingos: 'Supermercados e mercantis: até 3 de cada 4 domingos, com folga e escala enviada ao sindicato; feriado com R$ 85 sem folga (ou 1/30 com folga em 30 dias). Lojas de rua: domingos e feriados das 8h às 14h, R$ 85 + folga; acordo prévio no sindicato e taxa de homologação.',
      banco: 'Não previsto', d12x36: 'Não prevista', outros: 'Adicional de função de caixa de 21% (mercantis) ou 25,5% (comércio em geral) — conferir a restrição a sindicalizados no texto oficial.',
      riscos: [], confianca: 'Texto registrado lido em fonte secundária; conferir no extrato oficial.', extrato: MEDIADOR + 'Resumo/ResumoVisualizar?NrSolicitacao=MR046229/2026' },
    { id: 'CE000452/2026', titulo: 'Comércio de Crateús', setores: ['supermercado', 'minimercado', 'vestuario', 'construcao_loja', 'varejo'], municipios: ['Crateús'],
      partes: 'SECC × Fecomércio-CE', vigencia: '01/01/2026 a 31/12/2026', piso: 1671.00, pisoRotulo: 'comerciário', he: 0.70, heRotulo: '70%',
      domingos: 'Domingos autorizados das 7h às 13h, descanso no 3º domingo após 2 trabalhados; feriado R$ 80 por 5h + folga; aviso 3 dias úteis antes.',
      banco: 'Não previsto', d12x36: 'Não prevista', riscos: [], confianca: 'Fonte secundária; conferir no extrato oficial.', extrato: MEDIADOR },
    { id: 'CE000307/2026', titulo: 'Panificação de Sobral', setores: ['padaria'], municipios: ['Sobral'],
      partes: 'SINDIPAN-Sobral × SINDPAN', vigencia: '01/01/2026 a 31/12/2026', piso: 1630.00, pisoRotulo: 'caixa/atendente (padeiro e confeiteiro: R$ 1.695,00)', he: 0.50, heRotulo: '50%',
      domingos: 'Domingos permitidos, com 1 domingo de folga a cada 7 semanas; domingo ou feriado não compensado pago em dobro.',
      banco: 'Compensação em 2 meses', d12x36: 'Não',
      riscos: ['A cláusula de jornada admite 44h + 4h semanais com 18 horas extras pagas por mês: incompatível com o teto de 42h/40h e com os 2 repousos a partir de 16/12/2026.'],
      confianca: 'Fonte secundária; conferir no extrato oficial.', extrato: MEDIADOR },
    { id: 'CE000313/2026', titulo: 'Panificação do Ceará (exceto Sobral e RMF parcial)', setores: ['padaria'], municipios: 'CE', excluir: ['Sobral', 'Maracanaú', 'Maranguape', 'Pacatuba', 'Guaiúba', 'Aracati'],
      partes: 'SINDIPAN-CEARÁ × SINDPAN', vigencia: '01/01/2026 a 31/12/2026', piso: 1695.00, pisoRotulo: 'padeiro (interior)', he: 0.50, heRotulo: '50%',
      domingos: '1 domingo de folga a cada 5 semanas; domingo ou feriado não compensado pago em dobro.', banco: 'Compensação em 2 meses', d12x36: 'Não',
      riscos: ['Admite semana de até 48h: incompatível com o teto de 42h/40h a partir de 16/12/2026.'], confianca: 'Fonte secundária; conferir no extrato oficial.', extrato: MEDIADOR },
    { id: 'CE000281/2026', titulo: 'Hotelaria de Sobral', setores: ['hotel'], municipios: ['Sobral'], vencida: true,
      partes: 'Fetrahnordeste × SINDHOTÉIS-CE', vigencia: '01/11/2025 a 31/10/2026 (vencida)', piso: 1651.00, pisoRotulo: 'SM + R$ 30', he: 0.50, heRotulo: '50% (domingos e feriados: 100%)',
      domingos: 'Domingos e feriados autorizados com 100% ou compensação; 1 domingo de folga a cada 7 semanas.', banco: 'Anual, condicionado a certidões sindicais', d12x36: 'Sim',
      riscos: ['Instrumento vencido em 31/10/2026 e renovação não localizada: não há ultratividade.'], confianca: 'Fonte secundária.', extrato: MEDIADOR },
    { id: 'CE001481/2025', titulo: 'Hotelaria da Zona Norte (sem Sobral)', setores: ['hotel'], municipios: ['Tianguá', 'Ipu', 'Santa Quitéria', 'Crateús', 'Itapipoca', 'Camocim', 'Viçosa do Ceará', 'Ubajara', 'Granja', 'Acaraú'], vencida: true,
      partes: 'SINTRAHORTUH-ZN × SINDHOTÉIS-CE', vigencia: '01/11/2025 a 31/10/2026 (vencida)', piso: 1651.00, pisoRotulo: 'SM + R$ 30', he: 0.50, heRotulo: '50% (domingos e feriados: 100%)',
      domingos: 'Como na CCT de Sobral.', banco: 'Anual, condicionado a certidões', d12x36: 'Sim',
      riscos: ['Instrumento vencido em 31/10/2026 e renovação não localizada.'], confianca: 'Fonte secundária; lista de municípios parcial.', extrato: MEDIADOR },
    { id: 'CE001692/2025', titulo: 'Restaurantes e bares da Zona Norte', setores: ['restaurante', 'lanchonete'], municipios: ['Tianguá', 'Camocim', 'Crateús', 'Itapipoca', 'Ipu', 'Santa Quitéria', 'Sobral'], vencida: true,
      partes: 'SINTRAHORTUH-ZN × SINDIREST-CE', vigencia: '01/07/2025 a 30/06/2026 (vencida)', piso: null, pisoRotulo: 'não confirmado (2024/25: SM + 2% até 15 empregados)', he: 0.50, heRotulo: '50% (100% em domingos de folga e feriados, 2024/25)',
      domingos: 'Abertura em todos os domingos e feriados; 1 domingo de folga a cada 7 semanas (2024/25).', banco: 'Compensação por ajuste direto (2024/25)', d12x36: 'Não localizada',
      riscos: ['Instrumento vencido em 30/06/2026; abrangência sobre Sobral ambígua no registro.'], confianca: 'Não confirmado.', extrato: MEDIADOR },
    { id: 'CE000571/2025', titulo: 'Academias do Ceará', setores: ['academia'], municipios: 'CE',
      partes: 'SENALBA-CE × SINAGI-CE', vigencia: '01/04/2025 a 31/03/2027', piso: 1621.00, pisoRotulo: 'piso nominal de R$ 1.560,60; prevalece o salário mínimo', he: 0.50, heRotulo: '50% (domingos e feriados: 100%)',
      domingos: 'Autorização permanente para domingos e feriados; folga em domingo 1 vez a cada 7 semanas.', banco: 'Anual', d12x36: 'Sim', riscos: [], confianca: 'Fonte secundária.', extrato: MEDIADOR },
    { id: 'CE001290/2026', titulo: 'Clínicas e hospitais privados do Ceará', setores: ['clinica'], municipios: 'CE',
      partes: 'Sind. Empregados em Estab. de Serviços de Saúde × SINDESSEC', vigencia: '01/01/2026 a 31/12/2026', piso: 1653.00, pisoRotulo: 'recepcionista (serviços gerais: R$ 1.643,00)', he: 0.50, heRotulo: '50%',
      domingos: 'Repouso ou feriado trabalhado: em dobro ou folga em 30 dias.', banco: 'Semestral', d12x36: 'Facultada', riscos: [], confianca: 'Fonte secundária.', extrato: MEDIADOR },
    { id: 'CE001280/2026', titulo: 'Farmacêuticos do Ceará (categoria diferenciada)', setores: ['farmacia'], municipios: 'CE',
      partes: 'SINFARCE × SINCOFARMA', vigencia: '01/01/2026 a 31/12/2026', piso: null, pisoRotulo: 'farmacêutico 24h/sem: R$ 3.203,18', he: 0.50, heRotulo: '50% (domingos e feriados: 100%)',
      domingos: 'Domingos autorizados, com repouso em 1 domingo a cada 2.', banco: 'Não previsto', d12x36: 'Não prevista',
      riscos: ['A CCT dos balconistas de farmácia em Sobral não foi localizada; verificar o enquadramento.'], confianca: 'Fonte secundária.', extrato: MEDIADOR },
    { id: 'CE000375/2026', titulo: 'Calçados de Sobral', setores: ['industria'], municipios: ['Sobral'],
      partes: 'Sind. Trab. Ind. Calçados de Sobral × SINCAL', vigencia: '01/03/2026 a 28/02/2027', piso: 1679.45, pisoRotulo: 'salário normativo', he: 0.50, heRotulo: '50%',
      domingos: 'Repousos e feriados não compensados: 100%.', banco: 'Por ACT da empresa', d12x36: 'Só monitoramento e portaria', riscos: [], confianca: 'Fonte secundária.', extrato: MEDIADOR },
    { id: 'CE000780/2026', titulo: 'Confecções do Ceará (exceto Fortaleza)', setores: ['industria'], municipios: 'CE', excluir: ['Fortaleza'],
      partes: 'FETIVEST-CE × SINDCONFECÇÕES', vigencia: '01/05/2026 a 30/04/2027', piso: 1665.00, pisoRotulo: 'costureira', he: 0.50, heRotulo: '50%',
      domingos: 'Não localizado.', banco: 'Sim (até 2h/dia, teto de 120h)', d12x36: 'Não localizada', riscos: [], confianca: 'Fonte secundária.', extrato: MEDIADOR },
    { id: 'CE000919/2026', titulo: 'Transporte rodoviário de cargas', setores: ['distribuidora'], municipios: 'CE', excluir: ['Fortaleza'],
      partes: 'SINDICAM-CE × SETCARCE', vigencia: '01/06/2026 a 31/05/2027', piso: 1782.47, pisoRotulo: 'ajudante (motorista até 11 t: R$ 1.944,57)', he: 0.50, heRotulo: '50%',
      domingos: 'Convocação para domingos e feriados por lista com 48h.', banco: 'Não localizado', d12x36: 'Não localizada',
      riscos: ['Só alcança empregados de empresas de transporte de cargas; distribuidora comercial pode estar em outra categoria.'], confianca: 'Fonte secundária.', extrato: MEDIADOR },
  ];

  root.DADOS = { SM, NORMA, REGIMES, CARGOS, SETORES, CCTS, MUNICIPIOS_PILOTO, MEDIADOR };
  if (typeof module !== 'undefined') module.exports = root.DADOS;
})(typeof window !== 'undefined' ? window : globalThis);
