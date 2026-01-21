
import { GoogleGenAI } from "@google/genai";

// Interface para dados extraídos do WFM
export interface WFMData {
  osNumber: string;
  osType: string;
  customerName: string;
  address: string;
  contractId: string;
  latitude: string;
  longitude: string;
  networkPath: string;
}

/**
 * Service to extract text information from photos using Gemini AI.
 */
export const ocrService = {
  // Extrai dados do print da tela do WFM Interfocus
  async extractWFMData(imageUri: string): Promise<WFMData | null> {
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

    try {
      const [header, base64Data] = imageUri.split(',');
      const mimeType = header.split(':')[1].split(';')[0];

      const response = await ai.models.generateContent({
        model: 'gemini-2.0-flash',
        contents: {
          parts: [
            {
              inlineData: {
                data: base64Data,
                mimeType: mimeType,
              },
            },
            {
              text: `Esta é uma captura de tela do sistema Interfocus WFM da Alares. Extraia as seguintes informações e retorne APENAS um JSON válido (sem markdown, sem crases):

{
  "osNumber": "número da OS (campo OS)",
  "osType": "tipo do serviço (ex: VT MANUTENÇÃO TV FTTH, INSTALAÇÃO FTTH, etc)",
  "customerName": "nome do assinante",
  "address": "endereço completo de conexão",
  "contractId": "ID do contrato",
  "latitude": "latitude",
  "longitude": "longitude",
  "networkPath": "caminho da rede (CTO, OLT, etc)"
}

Se algum campo não estiver visível, use string vazia "". Retorne APENAS o JSON, nada mais.`,
            },
          ],
        },
      });

      const text = response.text || "";
      // Limpa possíveis marcadores de código
      const cleanJson = text.replace(/```json\n?/g, '').replace(/```\n?/g, '').trim();

      try {
        return JSON.parse(cleanJson) as WFMData;
      } catch {
        console.error("Falha ao parsear JSON do WFM:", cleanJson);
        return null;
      }
    } catch (error) {
      console.error("Gemini WFM OCR Error:", error);
      return null;
    }
  },

  async extractText(imageUri: string): Promise<string> {
    // Always initialize GoogleGenAI with the API key from process.env.API_KEY
    const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });
    
    try {
      // Extract base64 data and mime type from the data URI
      const [header, base64Data] = imageUri.split(',');
      const mimeType = header.split(':')[1].split(';')[0];
      
      // Use gemini-3-flash-preview for efficient text extraction from images
      const response = await ai.models.generateContent({
        model: 'gemini-3-flash-preview',
        contents: {
          parts: [
            {
              inlineData: {
                data: base64Data,
                mimeType: mimeType,
              },
            },
            {
              text: "Extraia o Número de Série (SN) e o MAC Address desta etiqueta de equipamento Alares/Telecom. Retorne apenas os valores no formato 'SN: [valor] MAC: [valor]'. Se não conseguir identificar com clareza, retorne o texto bruto encontrado na etiqueta.",
            },
          ],
        },
      });
      
      // Extract text output from GenerateContentResponse
      return response.text || "Não foi possível extrair texto da imagem.";
    } catch (error) {
      console.error("Gemini OCR Error:", error);
      return "Erro ao processar imagem com IA.";
    }
  }
};
