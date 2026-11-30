import type { Assessment, Client, EquipKey, Settings, TestResults } from '../types'
import { EQUIP } from '../lib/utils'

const H_OK = { dorPeito: 'nao', tonturas: 'nao', cardiaca: 'nao', htaNaoControlada: 'nao', betabloq: 'nao', diabetes: 'nao', respiratoria: 'nao', osteo: 'nao', gravidez: 'nao', cirurgia: 'nao', implante: 'nao', quedas: 'nao', dorAtual: 'nao' } as const

export const CLIENTS: Client[] = [
  {
    id: 'RC-0001', nome: 'Tiago Ferreira', nascimento: '2001-03-14', sexo: 'M', telefone: '912 418 330', email: 'tiago.ferreira@exemplo.pt', profissao: 'Engenheiro civil',
    objetivo: 'performance', objetivosSec: ['cardio'], experiencia: 'avancado', modalidades: 'Hyrox, CrossFit, corrida', anosTreino: 7, freqSemanal: 5,
    saude: { ...H_OK }, lesoes: [{ zona: 'tornozelo', estado: 'historico', nota: 'Entorse grau II à direita (2024)' }], notasSaude: 'Sem limitações atuais. Prova Hyrox em março.',
    comercial: { estado: 'acompanhamento', servico: 'Plano híbrido · presencial + online', proximaAcao: 'Agendar reavaliação pré-prova', dataContacto: '2026-11-03', notas: 'Muito orientado para métricas. Valoriza relatórios detalhados.' },
    criadoEm: '2026-03-02',
  },
  {
    id: 'RC-0002', nome: 'Inês Martins', nascimento: '1992-06-21', sexo: 'F', telefone: '934 220 117', email: 'ines.martins@exemplo.pt', profissao: 'Designer',
    objetivo: 'hipertrofia', objetivosSec: ['forca'], experiencia: 'intermedio', modalidades: 'Musculação, pilates', anosTreino: 3, freqSemanal: 4,
    saude: { ...H_OK }, lesoes: [], notasSaude: '',
    comercial: { estado: 'acompanhamento', servico: 'Acompanhamento presencial · 2x/semana', proximaAcao: 'Rever progressão de cargas', dataContacto: '2026-11-10', notas: 'Renovou por 6 meses em setembro.' },
    criadoEm: '2026-05-05',
  },
  {
    id: 'RC-0003', nome: 'António Silva', nascimento: '1964-02-03', sexo: 'M', telefone: '917 554 902', email: 'antonio.silva@exemplo.pt', profissao: 'Bancário reformado',
    objetivo: 'saude', objetivosSec: ['equilibrio-mobilidade'], experiencia: 'sedentario', modalidades: 'Caminhadas ocasionais', anosTreino: 0, freqSemanal: 1,
    saude: { ...H_OK, betabloq: 'sim' }, lesoes: [{ zona: 'joelho', estado: 'historico', nota: 'Gonartrose ligeira à direita' }], notasSaude: 'HTA controlada com betabloqueante. Indicação médica para iniciar exercício.',
    comercial: { estado: 'relatorio', servico: 'Acompanhamento presencial · 2x/semana', proximaAcao: 'Enviar proposta de acompanhamento', dataContacto: '2026-11-04', notas: 'Filha incentivou. Prefere horário de manhã.' },
    criadoEm: '2026-10-20',
  },
  {
    id: 'RC-0004', nome: 'Sofia Rodrigues', nascimento: '1981-04-09', sexo: 'F', telefone: '963 109 448', email: 'sofia.rodrigues@exemplo.pt', profissao: 'Contabilista',
    objetivo: 'perda-gordura', objetivosSec: ['saude'], experiencia: 'iniciante', modalidades: 'Aulas de grupo (pausa de 2 anos)', anosTreino: 1, freqSemanal: 3,
    saude: { ...H_OK }, lesoes: [{ zona: 'lombar', estado: 'historico', nota: 'Lombalgia mecânica ocasional' }], notasSaude: 'Trabalho sentado 8 h/dia.',
    comercial: { estado: 'convertido', servico: 'Coaching online · 3 meses', proximaAcao: 'Concluir reavaliação de novembro', dataContacto: '2026-11-17', notas: 'Converteu após apresentação do relatório de setembro.' },
    criadoEm: '2026-05-28',
  },
  {
    id: 'RC-0005', nome: 'Miguel Costa', nascimento: '1997-08-30', sexo: 'M', telefone: '926 883 015', email: 'miguel.costa@exemplo.pt', profissao: 'Gestor comercial',
    objetivo: 'cardio', objetivosSec: ['perda-gordura'], experiencia: 'intermedio', modalidades: 'Musculação (5 anos)', anosTreino: 5, freqSemanal: 5,
    saude: { ...H_OK }, lesoes: [{ zona: 'ombro', estado: 'historico', nota: 'Tendinopatia do supraespinhoso (2023)' }], notasSaude: 'Cansa-se a subir escadas. Quer fazer uma meia-maratona.',
    comercial: { estado: 'proposta', servico: 'Plano híbrido · presencial + online', proximaAcao: 'Ligar para fechar plano de 3 meses', dataContacto: '2026-11-12', notas: 'Hesita no preço. Valoriza a parte de corrida.' },
    criadoEm: '2026-10-01',
  },
  {
    id: 'RC-0006', nome: 'Helena Duarte', nascimento: '1971-05-17', sexo: 'F', telefone: '914 662 371', email: 'helena.duarte@exemplo.pt', profissao: 'Professora',
    objetivo: 'equilibrio-mobilidade', objetivosSec: ['saude'], experiencia: 'intermedio', modalidades: 'Pilates, caminhada, natação', anosTreino: 10, freqSemanal: 3,
    saude: { ...H_OK, osteo: 'sim', tonturas: null, implante: null }, lesoes: [], notasSaude: 'Osteopenia (densitometria 2025). Referiu episódios de tonturas ao levantar — por confirmar.',
    comercial: { estado: 'acompanhamento', servico: 'Acompanhamento presencial · 2x/semana', proximaAcao: 'Reavaliação agendada', dataContacto: '2026-11-06', notas: '' },
    criadoEm: '2026-02-10',
  },
  {
    id: 'RC-0007', nome: 'Ricardo Lopes', nascimento: '1988-11-02', sexo: 'M', telefone: '938 701 264', email: 'ricardo.lopes@exemplo.pt', profissao: 'Motorista',
    objetivo: 'perda-gordura', objetivosSec: [], experiencia: 'sedentario', modalidades: '', anosTreino: 0, freqSemanal: 0,
    saude: {}, lesoes: [], notasSaude: '',
    comercial: { estado: 'novo', servico: '', proximaAcao: 'Marcar avaliação inicial', dataContacto: '2026-11-15', notas: 'Contacto por recomendação do Tiago.' },
    criadoEm: '2026-11-15',
  },
  {
    id: 'RC-0008', nome: 'Marta Sousa', nascimento: '1985-01-27', sexo: 'F', telefone: '965 330 812', email: 'marta.sousa@exemplo.pt', profissao: 'Enfermeira',
    objetivo: 'forca', objetivosSec: [], experiencia: 'intermedio', modalidades: 'Musculação', anosTreino: 2, freqSemanal: 2,
    saude: { ...H_OK }, lesoes: [], notasSaude: '',
    comercial: { estado: 'inativo', servico: 'Pack de sessões avulsas', proximaAcao: 'Contacto de reativação', dataContacto: '2026-06-12', notas: 'Parou por turnos. Mostrou interesse em voltar em 2027.' },
    criadoEm: '2025-11-20',
  },
]

type Partial2 = Partial<Omit<Assessment, 'id' | 'clientId' | 'data'>>
function mk(id: string, clientId: string, data: string, p: Partial2): Assessment {
  const c = CLIENTS.find((x) => x.id === clientId)!
  return {
    id, clientId, data, tipo: 'inicial', status: 'concluida',
    historico: { experiencia: c.experiencia, modalidades: c.modalidades, anosTreino: c.anosTreino, freqSemanal: c.freqSemanal, notas: '' },
    objetivos: { principal: c.objetivo, secundarios: c.objetivosSec, motivacao: 8, prazo: '', notas: '' },
    saude: { health: { ...c.saude }, lesoes: [...c.lesoes], notas: c.notasSaude },
    estilo: { sono: 7, stress: 3, passos: 6000, trabalhoSentado: 'nao', alimentacao: '', notas: '' },
    antropo: {}, tempoDisponivel: 60, bateria: [], resultados: {}, obs: {},
    sintese: { fortes: [], desenvolver: [], notas: '' },
    plano: { reavaliacao: '', servico: c.comercial.servico, frequencia: '', proximaAcao: '', notas: '' },
    atualizadoEm: data,
    ...p,
  }
}
const R = (o: Record<string, TestResults>) => o

export const ASSESSMENTS: Assessment[] = [
  // Tiago — performance
  mk('AV-0101', 'RC-0001', '2026-03-10T18:30:00', {
    antropo: { peso: 79.4, altura: 181, cintura: 82, anca: 97, braco: 35.5, coxa: 58, gordura: 14.2, massaMuscular: 38.6 },
    bateria: ['peso', 'imc', 'perimetros', 'bia', 'ktw', 'ohs', 'cmj', 'ttest', 'pushup', 'sled', 'row'],
    resultados: R({ peso: { peso: 79.4 }, imc: { altura: 181, peso: 79.4 }, perimetros: { cintura: 82, anca: 97, braco: 35.5, coxa: 58 }, bia: { gordura: 14.2, muscular: 38.6, agua: 59 }, ktw: { dir: 9, esq: 11.5 }, ohs: { calc: 'Sim', valgo: 'Não', tronco: 'Sim', bracos: 'Não', lombar: 'Não' }, cmj: { v1: 548, v2: 562, v3: 555 }, ttest: { t1: 9.92, t2: 9.81 }, pushup: { reps: 38, variante: 'Standard' }, sled: { carga: 80, dist: 20, tempo: 9.6 }, row: { tempo: 412, fcmax: 189 } }),
    sintese: { fortes: ['Potência aeróbia no remo acima da referência', 'Resistência de empurrar elevada'], desenvolver: ['Assimetria de dorsiflexão (D < E)', 'Compensações no agachamento overhead'], notas: '' },
    plano: { reavaliacao: '2026-07-08', servico: 'Plano híbrido · presencial + online', frequencia: '3 sessões/semana', proximaAcao: '', notas: '' },
  }),
  mk('AV-0102', 'RC-0001', '2026-07-08T19:00:00', {
    tipo: 'reavaliacao',
    antropo: { peso: 78.1, altura: 181, cintura: 80, anca: 96, braco: 36, coxa: 58.5, gordura: 12.6, massaMuscular: 39.2 },
    bateria: ['peso', 'imc', 'perimetros', 'bia', 'ktw', 'ohs', 'cmj', 'ttest', 'pushup', 'sled', 'row', 'skierg'],
    resultados: R({ peso: { peso: 78.1 }, imc: { altura: 181, peso: 78.1 }, perimetros: { cintura: 80, anca: 96, braco: 36, coxa: 58.5 }, bia: { gordura: 12.6, muscular: 39.2, agua: 60 }, ktw: { dir: 11, esq: 12 }, ohs: { calc: 'Não', valgo: 'Não', tronco: 'Sim', bracos: 'Não', lombar: 'Não' }, cmj: { v1: 571, v2: 580, v3: 566 }, ttest: { t1: 9.74, t2: 9.79 }, pushup: { reps: 41, variante: 'Standard' }, sled: { carga: 80, dist: 20, tempo: 8.9 }, row: { tempo: 401, fcmax: 191 }, skierg: { tempo: 214, fcmax: 186 } }),
    sintese: { fortes: ['Melhoria de 11 s nos 2000 m de remo', 'Altura de salto acima da referência'], desenvolver: ['Inclinação do tronco no overhead squat', 'SkiErg ainda abaixo do nível do remo'], notas: '' },
    plano: { reavaliacao: '2026-11-05', servico: 'Plano híbrido · presencial + online', frequencia: '3 sessões/semana', proximaAcao: '', notas: '' },
  }),
  // Inês — hipertrofia
  mk('AV-0201', 'RC-0002', '2026-05-12T19:30:00', {
    antropo: { peso: 58.2, altura: 165, cintura: 68, anca: 94, braco: 26, coxa: 53, gordura: 26.8, massaMuscular: 23.1 },
    bateria: ['peso', 'imc', 'perimetros', 'bia', 'ohs', 'ktw', 'pushup', 'plank', 'handgrip', 'mbt'],
    resultados: R({ peso: { peso: 58.2 }, imc: { altura: 165, peso: 58.2 }, perimetros: { cintura: 68, anca: 94, braco: 26, coxa: 53 }, bia: { gordura: 26.8, muscular: 23.1, agua: 52 }, ohs: { calc: 'Não', valgo: 'Sim', tronco: 'Não', bracos: 'Sim', lombar: 'Não' }, ktw: { dir: 10, esq: 10.5 }, pushup: { reps: 12, variante: 'Standard' }, plank: { tempo: 75 }, handgrip: { d1: 27, d2: 28, d3: 27.5, e1: 25, e2: 26, e3: 25.5 }, mbt: { bola: 3, t1: 3.4, t2: 3.55, t3: 3.5 } }),
    sintese: { fortes: ['Mobilidade de tornozelo simétrica', 'Resistência do core dentro da referência'], desenvolver: ['Valgo dinâmico do joelho', 'Resistência de membros superiores'], notas: '' },
    plano: { reavaliacao: '2026-09-15', servico: 'Acompanhamento presencial · 2x/semana', frequencia: '4 sessões/semana (2 acompanhadas)', proximaAcao: '', notas: '' },
  }),
  mk('AV-0202', 'RC-0002', '2026-09-15T19:30:00', {
    tipo: 'reavaliacao',
    antropo: { peso: 59.6, altura: 165, cintura: 67.5, anca: 96, braco: 27.2, coxa: 54.5, gordura: 25.1, massaMuscular: 24.4 },
    bateria: ['peso', 'imc', 'perimetros', 'bia', 'ohs', 'ktw', 'pushup', 'plank', 'handgrip', 'mbt'],
    resultados: R({ peso: { peso: 59.6 }, imc: { altura: 165, peso: 59.6 }, perimetros: { cintura: 67.5, anca: 96, braco: 27.2, coxa: 54.5 }, bia: { gordura: 25.1, muscular: 24.4, agua: 53 }, ohs: { calc: 'Não', valgo: 'Não', tronco: 'Não', bracos: 'Sim', lombar: 'Não' }, ktw: { dir: 10.5, esq: 10.5 }, pushup: { reps: 17, variante: 'Standard' }, plank: { tempo: 98 }, handgrip: { d1: 29, d2: 30, d3: 29.5, e1: 27, e2: 27.5, e3: 28 }, mbt: { bola: 3, t1: 3.7, t2: 3.8, t3: 3.75 } }),
    sintese: { fortes: ['+1,3 kg de massa muscular estimada', 'Valgo do joelho corrigido'], desenvolver: ['Mobilidade torácica (braços caem no OHS)'], notas: '' },
    plano: { reavaliacao: '2026-12-15', servico: 'Acompanhamento presencial · 2x/semana', frequencia: '4 sessões/semana (2 acompanhadas)', proximaAcao: '', notas: '' },
  }),
  // António — saúde
  mk('AV-0301', 'RC-0003', '2026-10-28T10:00:00', {
    tempoDisponivel: 45,
    estilo: { sono: 6, stress: 2, passos: 3500, trabalhoSentado: 'sim', alimentacao: 'Refeições regulares; pouco consumo de proteína.', notas: '' },
    antropo: { peso: 86.5, altura: 172, cintura: 102, anca: 104, braco: 31, coxa: 52, gordura: 29.4, massaMuscular: 32.8 },
    bateria: ['peso', 'imc', 'perimetros', 'bia', 'sls', 'tug', 'sts30', 'handgrip', '6mwt'],
    resultados: R({ peso: { peso: 86.5 }, imc: { altura: 172, peso: 86.5 }, perimetros: { cintura: 102, anca: 104, braco: 31, coxa: 52 }, bia: { gordura: 29.4, muscular: 32.8, agua: 50 }, sls: { dir: 11, esq: 16, olhos: 'Olhos abertos' }, tug: { t1: 9.8, t2: 9.4 }, sts30: { reps: 12, apoio: 'Não' }, handgrip: { d1: 34, d2: 35, d3: 34.5, e1: 32, e2: 33, e3: 32 }, '6mwt': { dist: 468, fc: 104, borg: 13 } }),
    obs: { sts30: 'Ligeiro desconforto no joelho direito nas últimas reps (2/10).', '6mwt': 'Ritmo constante. Sem sintomas.' },
    sintese: { fortes: ['Força de preensão dentro da referência', 'Mobilidade funcional preservada (TUG)'], desenvolver: ['Força dos membros inferiores', 'Equilíbrio unipodal à direita', 'Perímetro da cintura elevado'], notas: 'Boa adesão à conversa. Prioridade: autonomia e controlo cardiovascular.' },
    plano: { reavaliacao: '2027-01-20', servico: 'Acompanhamento presencial · 2x/semana', frequencia: '2 sessões/semana + 2 caminhadas', proximaAcao: 'Enviar proposta', notas: '' },
  }),
  // Sofia — perda de gordura
  mk('AV-0401', 'RC-0004', '2026-06-02T18:00:00', {
    antropo: { peso: 78.9, altura: 163, cintura: 94, anca: 110, braco: 32, coxa: 61, gordura: 37.9, massaMuscular: 26.2 },
    bateria: ['peso', 'imc', 'perimetros', 'bia', 'ohs', 'sts30', 'pushup', 'treadmill'],
    resultados: R({ peso: { peso: 78.9 }, imc: { altura: 163, peso: 78.9 }, perimetros: { cintura: 94, anca: 110, braco: 32, coxa: 61 }, bia: { gordura: 37.9, muscular: 26.2, agua: 46 }, ohs: { calc: 'Sim', valgo: 'Sim', tronco: 'Sim', bracos: 'Não', lombar: 'Não' }, sts30: { reps: 15 }, pushup: { reps: 6, variante: 'Joelhos apoiados' }, treadmill: { vel: 5.2, fc: 142 } }),
    sintese: { fortes: ['Força funcional dos membros inferiores dentro da referência'], desenvolver: ['Capacidade cardiorrespiratória', 'Composição corporal', 'Padrão de agachamento'], notas: '' },
    plano: { reavaliacao: '2026-09-01', servico: 'Coaching online · 3 meses', frequencia: '3 sessões/semana', proximaAcao: '', notas: '' },
  }),
  mk('AV-0402', 'RC-0004', '2026-09-01T18:00:00', {
    tipo: 'reavaliacao',
    antropo: { peso: 75.2, altura: 163, cintura: 89, anca: 107, braco: 31, coxa: 59.5, gordura: 35.6, massaMuscular: 26.5 },
    bateria: ['peso', 'imc', 'perimetros', 'bia', 'ohs', 'sts30', 'pushup', 'treadmill'],
    resultados: R({ peso: { peso: 75.2 }, imc: { altura: 163, peso: 75.2 }, perimetros: { cintura: 89, anca: 107, braco: 31, coxa: 59.5 }, bia: { gordura: 35.6, muscular: 26.5, agua: 47 }, ohs: { calc: 'Sim', valgo: 'Não', tronco: 'Sim', bracos: 'Não', lombar: 'Não' }, sts30: { reps: 18 }, pushup: { reps: 9, variante: 'Joelhos apoiados' }, treadmill: { vel: 5.6, fc: 136 } }),
    sintese: { fortes: ['−3,7 kg e −5 cm de cintura', 'Melhoria do VO₂máx estimado'], desenvolver: ['Mobilidade do tornozelo (calcanhares levantam)'], notas: '' },
    plano: { reavaliacao: '2026-11-17', servico: 'Coaching online · 3 meses', frequencia: '3 sessões/semana', proximaAcao: '', notas: '' },
  }),
  mk('AV-0403', 'RC-0004', '2026-11-17T18:10:00', {
    tipo: 'reavaliacao', status: 'rascunho', tempoDisponivel: 45,
    antropo: { peso: 73.4, altura: 163, cintura: 86.5 },
    bateria: [], resultados: {},
    plano: { reavaliacao: '', servico: 'Coaching online · 3 meses', frequencia: '', proximaAcao: '', notas: '' },
  }),
  // Miguel — cardio
  mk('AV-0501', 'RC-0005', '2026-10-06T20:00:00', {
    antropo: { peso: 88.3, altura: 178, cintura: 90, anca: 101, braco: 39, coxa: 62, gordura: 21.5, massaMuscular: 39.8 },
    bateria: ['peso', 'imc', 'perimetros', 'bia', 'ktw', 'ohs', 'treadmill', 'farmer', 'pushup'],
    resultados: R({ peso: { peso: 88.3 }, imc: { altura: 178, peso: 88.3 }, perimetros: { cintura: 90, anca: 101, braco: 39, coxa: 62 }, bia: { gordura: 21.5, muscular: 39.8, agua: 56 }, ktw: { dir: 7, esq: 7.5 }, ohs: { calc: 'Sim', valgo: 'Não', tronco: 'Sim', bracos: 'Sim', lombar: 'Não' }, treadmill: { vel: 5.8, fc: 158 }, farmer: { carga: 80, dist: 40, tempo: 31 }, pushup: { reps: 34, variante: 'Standard' } }),
    sintese: { fortes: ['Força de transporte acima da referência', 'Resistência de empurrar elevada'], desenvolver: ['VO₂máx estimado abaixo da referência', 'Dorsiflexão bilateral limitada'], notas: '' },
    plano: { reavaliacao: '2026-12-15', servico: 'Plano híbrido · presencial + online', frequencia: '3 força + 2 cardio', proximaAcao: 'Proposta enviada', notas: '' },
  }),
  // Helena — equilíbrio/mobilidade
  mk('AV-0601', 'RC-0006', '2026-02-18T17:30:00', {
    tempoDisponivel: 45,
    antropo: { peso: 61.5, altura: 160, cintura: 78, anca: 98, braco: 27, coxa: 52, gordura: 31.2, massaMuscular: 21.4 },
    bateria: ['peso', 'imc', 'perimetros', 'sls', 'tug', 'ktw', 'sts30', 'mbt', 'carry'],
    resultados: R({ peso: { peso: 61.5 }, imc: { altura: 160, peso: 61.5 }, perimetros: { cintura: 78, anca: 98, braco: 27, coxa: 52 }, sls: { dir: 18, esq: 24, olhos: 'Olhos abertos' }, tug: { t1: 8.4, t2: 8.1 }, ktw: { dir: 8, esq: 9 }, sts30: { reps: 16 }, mbt: { bola: 3, t1: 3.0, t2: 3.15, t3: 3.1 }, carry: { tempo: 29, carga: 6, qual: 4 } }),
    sintese: { fortes: ['Mobilidade funcional (TUG) acima da referência'], desenvolver: ['Equilíbrio unipodal à direita', 'Potência de membros superiores'], notas: '' },
    plano: { reavaliacao: '2026-06-18', servico: 'Acompanhamento presencial · 2x/semana', frequencia: '2 sessões/semana', proximaAcao: '', notas: '' },
  }),
  mk('AV-0602', 'RC-0006', '2026-06-22T17:30:00', {
    tipo: 'reavaliacao', tempoDisponivel: 45,
    antropo: { peso: 60.8, altura: 160, cintura: 76.5, anca: 97, braco: 27.5, coxa: 52.5, gordura: 30.1, massaMuscular: 21.9 },
    bateria: ['peso', 'imc', 'perimetros', 'sls', 'tug', 'ktw', 'sts30', 'mbt', 'carry'],
    resultados: R({ peso: { peso: 60.8 }, imc: { altura: 160, peso: 60.8 }, perimetros: { cintura: 76.5, anca: 97, braco: 27.5, coxa: 52.5 }, sls: { dir: 25, esq: 27, olhos: 'Olhos abertos' }, tug: { t1: 7.9, t2: 8.0 }, ktw: { dir: 9.5, esq: 10 }, sts30: { reps: 18 }, mbt: { bola: 3, t1: 3.3, t2: 3.4, t3: 3.35 }, carry: { tempo: 26.5, carga: 6, qual: 4 } }),
    sintese: { fortes: ['Equilíbrio unipodal melhorou de forma relevante', 'Mobilidade de tornozelo dentro da referência'], desenvolver: ['Potência de membros superiores'], notas: '' },
    plano: { reavaliacao: '2026-11-19', servico: 'Acompanhamento presencial · 2x/semana', frequencia: '2 sessões/semana', proximaAcao: '', notas: '' },
  }),
  mk('AV-0603', 'RC-0006', '2026-11-19T17:30:00', { tipo: 'reavaliacao', status: 'agendada', tempoDisponivel: 45, antropo: {}, bateria: [], resultados: {} }),
  // Marta — inativa
  mk('AV-0801', 'RC-0008', '2025-12-10T19:00:00', {
    antropo: { peso: 64, altura: 168, cintura: 72, anca: 97, braco: 28, coxa: 55, gordura: 27.5, massaMuscular: 25.2 },
    bateria: ['peso', 'imc', 'perimetros', 'bia', 'ohs', 'pushup', 'handgrip', 'farmer'],
    resultados: R({ peso: { peso: 64 }, imc: { altura: 168, peso: 64 }, perimetros: { cintura: 72, anca: 97, braco: 28, coxa: 55 }, bia: { gordura: 27.5, muscular: 25.2, agua: 51 }, ohs: { calc: 'Não', valgo: 'Sim', tronco: 'Não', bracos: 'Não', lombar: 'Não' }, pushup: { reps: 14 }, handgrip: { d1: 30, d2: 31, e1: 29, e2: 29.5 }, farmer: { carga: 40, dist: 40, tempo: 34 } }),
    sintese: { fortes: ['Força de preensão acima da referência'], desenvolver: ['Valgo do joelho'], notas: '' },
    plano: { reavaliacao: '2026-03-10', servico: 'Pack de sessões avulsas', frequencia: '', proximaAcao: '', notas: '' },
  }),
]

// Avaliações de clientes arquivados (agregado mensal, para o histórico do dashboard)
export const ARQUIVO: Record<string, number> = {
  '2025-12': 5, '2026-01': 8, '2026-02': 6, '2026-03': 9, '2026-04': 7, '2026-05': 8,
  '2026-06': 6, '2026-07': 5, '2026-08': 3, '2026-09': 8, '2026-10': 9, '2026-11': 4,
}

export const DEFAULT_SETTINGS: Settings = {
  equipamento: Object.fromEntries((Object.keys(EQUIP) as EquipKey[]).map((k) => [k, k !== 'banco-wells'])) as Record<EquipKey, boolean>,
  tempoPadrao: 60,
  nome: 'Rafael Casinha',
  titulo: 'Personal Trainer · CET TEEF',
  handle: '@pt.rafaelcasinha',
}
