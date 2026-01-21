
export enum OSType {
  INSTALACAO = 'Instalação FTTH',
  REPARO = 'Reparo / Manutenção',
  MUDANCA_ENDERECO = 'Mudança de Endereço',
  TROCA_ONT = 'Troca de ONT',
  ATIVACAO = 'Ativação',
  RETIRADA = 'Retirada de Equipamento'
}

export enum PhotoCategory {
  CAIXA_CTO = 'Caixa CTO/Shaft',
  ONT_INSTALADA = 'ONT Instalada',
  MEDICAO_SINAL = 'Medição de Sinal',
  FACHADA = 'Fachada/Entrada',
  ETIQUETA_SN = 'Etiqueta Serial',
  INFRAESTRUTURA = 'Infraestrutura',
  ANTES_SERVICO = 'Antes do Serviço',
  DEPOIS_SERVICO = 'Depois do Serviço',
  OUTROS = 'Outros'
}

export interface MaterialItem {
  id: string;
  name: string;
  unit: string;
  quantity: number;
  selected: boolean;
}

export interface PhotoRecord {
  id: string;
  dataUrl: string;
  label: string;
  timestamp: string;
  category?: PhotoCategory;
}

export interface ServiceOrder {
  id: string; // Internal UUID
  osNumber: string; // The OS number from WFM
  type: OSType;
  customerName?: string;
  serialNumber?: string;
  macAddress?: string;
  // Campos extras do WFM (importados via print)
  address?: string;
  contractId?: string;
  latitude?: string;
  longitude?: string;
  networkPath?: string; // Caminho da rede (CTO, OLT, etc)
  materials: MaterialItem[];
  photos: PhotoRecord[];
  createdAt: number;
  completedAt?: number;
  notes?: string;
}

export interface AppState {
  orders: ServiceOrder[];
  activeOrderId: string | null;
}
