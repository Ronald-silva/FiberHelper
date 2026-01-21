
import { OSType, MaterialItem, PhotoCategory } from './types';

export const DEFAULT_MATERIALS: Record<OSType, MaterialItem[]> = {
  [OSType.INSTALACAO]: [
    { id: '1', name: 'Conector SC/APC', unit: 'un', quantity: 1, selected: true },
    { id: '2', name: 'Cabo Drop 1FO', unit: 'm', quantity: 50, selected: true },
    { id: '3', name: 'Pigtail SC/APC', unit: 'un', quantity: 1, selected: false },
    { id: '4', name: 'ONT Nokia G-140W-H', unit: 'un', quantity: 1, selected: true },
    { id: '5', name: 'Esticador Cunhado', unit: 'un', quantity: 2, selected: true },
    { id: '6', name: 'Fixador de Drop', unit: 'un', quantity: 5, selected: true },
  ],
  [OSType.REPARO]: [
    { id: '1', name: 'Conector SC/APC', unit: 'un', quantity: 1, selected: true },
    { id: '2', name: 'Limpeza de Fibra', unit: 'serv', quantity: 1, selected: true },
    { id: '3', name: 'Troca de Path Cord', unit: 'un', quantity: 1, selected: false },
    { id: '4', name: 'Fusão de Fibra', unit: 'un', quantity: 1, selected: false },
  ],
  [OSType.TROCA_ONT]: [
    { id: '1', name: 'ONT Nova', unit: 'un', quantity: 1, selected: true },
    { id: '2', name: 'Recolha ONT Antiga', unit: 'un', quantity: 1, selected: true },
  ],
  [OSType.MUDANCA_ENDERECO]: [
     { id: '1', name: 'Cabo Drop 1FO', unit: 'm', quantity: 60, selected: true },
     { id: '2', name: 'Conector SC/APC', unit: 'un', quantity: 2, selected: true },
  ],
  [OSType.ATIVACAO]: [
    { id: '1', name: 'Ativação Lógica', unit: 'serv', quantity: 1, selected: true },
  ],
  [OSType.RETIRADA]: [
    { id: '1', name: 'Recolha ONT', unit: 'un', quantity: 1, selected: true },
    { id: '2', name: 'Recolha Fontes/Cabos', unit: 'un', quantity: 1, selected: true },
  ]
};

export const APP_VERSION = "1.0.0-beta";

// Fotos obrigatórias por tipo de OS
export const REQUIRED_PHOTOS: Record<OSType, PhotoCategory[]> = {
  [OSType.INSTALACAO]: [
    PhotoCategory.CAIXA_CTO,
    PhotoCategory.ONT_INSTALADA,
    PhotoCategory.MEDICAO_SINAL,
    PhotoCategory.ETIQUETA_SN,
  ],
  [OSType.REPARO]: [
    PhotoCategory.ANTES_SERVICO,
    PhotoCategory.DEPOIS_SERVICO,
    PhotoCategory.MEDICAO_SINAL,
  ],
  [OSType.TROCA_ONT]: [
    PhotoCategory.ONT_INSTALADA,
    PhotoCategory.ETIQUETA_SN,
    PhotoCategory.MEDICAO_SINAL,
  ],
  [OSType.MUDANCA_ENDERECO]: [
    PhotoCategory.CAIXA_CTO,
    PhotoCategory.ONT_INSTALADA,
    PhotoCategory.MEDICAO_SINAL,
  ],
  [OSType.ATIVACAO]: [
    PhotoCategory.ONT_INSTALADA,
    PhotoCategory.MEDICAO_SINAL,
  ],
  [OSType.RETIRADA]: [
    PhotoCategory.ANTES_SERVICO,
    PhotoCategory.ETIQUETA_SN,
  ],
};

// Frases prontas para notas técnicas
export const QUICK_PHRASES = [
  "Serviço executado com sucesso",
  "Cliente ausente no momento da visita",
  "Sinal normalizado após troca de conector",
  "Fibra rompida no lance externo",
  "Fibra rompida no lance interno",
  "Aguardando liberação do porteiro",
  "CTO sem vaga disponível",
  "Necessário retorno para conclusão",
  "Equipamento trocado por defeito",
  "Limpeza de conector realizada",
  "Fusão realizada com sucesso",
  "Cliente reagendou atendimento",
  "Endereço não localizado",
  "Infraestrutura do cliente inadequada",
  "Sinal dentro dos parâmetros",
  "ONT configurada e testada",
  "WiFi testado e funcionando",
  "Cliente orientado sobre uso",
];
