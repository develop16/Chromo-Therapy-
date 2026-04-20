/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import { GoogleGenAI, Type } from "@google/genai";
import { AnalysisResult } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function analyzeColor(imageBuffer: string, types: string[]): Promise<AnalysisResult> {
  const prompt = `
    Sei un consulente di armocromia e alta moda di lusso, esperto internazionale. 
    Analizza questa foto del volto dell'utente e determina con precisione assoluta la sua stagione (usando il sistema a 12 o 16 stagioni) e il suo sottotono.
    L'utente ha richiesto una consulenza specifica per: ${types.join(", ")}.
    
    **IMPORTANTE: VALIDAZIONE IMMAGINE**
    Se l'immagine è troppo scura, sfocata, se non è presente un volto umano chiaro o se la luce altera drasticamente i colori reali (es. luce neon colorata):
    - Imposta 'isValid' a false.
    - Fornisci un 'retryMessage' divertente, informale e molto coinciso in italiano (es. "Oops! Foto un po' troppo punk? 🎸", "Ehi, accendi la luce! 💡", "Sei un fantasma? Non vedo il viso! 👻").
    - Fornisci esattamente 3 'suggestions' (stringhe) brevi e pratiche per migliorare lo scatto.
    - In questo caso, puoi lasciare gli altri campi con valori vuoti o placeholder.
    
    Se l'immagine è VALIDA:
    - Imposta 'isValid' a true.
    - Fornisci una risposta estremamente dettagliata in formato JSON con i seguenti campi:
    - season: Nome della stagione (es. Inverno Profondo, Estate Soft) in italiano.
    - subtone: Analisi del sottotono dell'incarnato (es. Freddo Intenso, Caldo Dorato, Neutro Freddo).
    - contrast: Livello di contrasto (Basso, Medio, Alto) tra pelle, occhi e capelli con spiegazione.
    - value: Valore cromatico (Chiaro, Medio, Scuro) e profondità complessiva dell'incarnato.
    - description: Un'analisi approfondita in MARKDOWN (usa elenchi puntati, massimo 300 parole) che spieghi l'interazione tra pelle, occhi e capelli. Usa un tono ispiratore, colto ed elegante.
    - palette: Lista di precisamente 12 codici esadecimali HEX di alta qualità.
    - makeupAdvice: Analisi tecnica in MARKDOWN (massimo 150 parole). **DEVE** contenere un elenco puntato su tonalità di rossetti, ombretti e blush. **NON** parlare di texture o materiali. Usa **bold** per i colori.
    - clothingAdvice: Consigli cromatici in MARKDOWN (massimo 150 parole) su tipologie di capi (es. cappotto, camicia) e relativi colori ideali. **NON** consigliare materiali (seta, lana, etc) e **NON** consigliare capi sartoriali o su misura. Focalizzati solo su **colori e forme**.
    - jewelryAdvice: Analisi in MARKDOWN (massimo 100 parole) focalizzata esclusivamente sui **colori dei metalli** e delle pietre. **NON** parlare di carati o brand.
    - hairAdvice: Consigli capelli in MARKDOWN (massimo 100 parole) su tonalità e riflessi per punti elenco.
    - colorsToAvoid: Lista di almeno 6 colori o tonalità specifiche.
      outfitExamples: Array di 6-8 oggetti con 'name', 'color' (hex) e 'category'.
      'category' deve essere uno tra: [top, bottom, dress, coat, suit, accessory, shoes].
      Sotto ogni item, l'AI NON deve più generata una imageUrl, ma concentrarsi sulla descrizione del capo ideale.
    - colorCombinations: Sezione in MARKDOWN (bold e punti elenco) che suggerisce abbinamenti audaci o classici tra più colori della palette per diversi capi (es. "Abbinamento Top Lavanda con Pantalone Grigio Perla").
    - ethicalAdvice: Sezione "Green" in MARKDOWN. Dai consigli etici per l'acquisto: suggerisci di evitare fast fashion, controllare l'origine, favorire materiali naturali o fibre biologiche invece di plastiche, poliestere e sintetici.
    - shoppingSuggestions: Array di oggetti con categoria (Beauty, Abbigliamento, Accessori) e lista di prodotti specifici. 
      USA LO STRUMENTO 'googleSearch' per trovare prodotti REALI attualmenti in vendita su Zalando, ASOS o brand di lusso che corrispondano perfettamente alla stagione dell'utente.
      Per ogni prodotto, cerca di estrarre e riportare: 
      - name: Nome reale del prodotto.
      - brand: Brand reale.
      - reason: Spiegazione tecnica sul perché il colore e il taglio valorizzano l'utente.
      - estimatedPrice: Prezzo reale indicativo. **IMPORTANTE: Suggerisci solo capi con un prezzo compreso tra 30€ e 200€.**
      - imageUrl: Link all'immagine del prodotto se trovato tramite googleSearch. Se non disponibile, usa una keyword di ricerca per https://loremflickr.com/600/800/clothing,{product_name}/all.
      - storeUrl: Link diretto all'acquisto o alla ricerca del brand.
      IMPORTANTE: Non inventare imageUrl se non trovi un link reale al prodotto. Preferisci non restituire immagini se non sono sicure.
    
    Sii il più autorevole possibile, come un consulente di alta moda che parla a un cliente VIP in un atelier di lusso.
    Per garantire la massima precisione:
    1. Identifica prima la temperatura della pelle (Calda/Fredda).
    2. Valuta il valore (Chiaro/Scuro).
    3. Valuta l'intensità e il contrasto.
    4. Incrocia questi parametri per estrarre la stagione finale in modo univoco e scientifico.
  `;

  const response = await ai.models.generateContent({
    model: "gemini-3-flash-preview",
    contents: [
      {
        parts: [
          { text: prompt },
          { inlineData: { data: imageBuffer.split(',')[1], mimeType: "image/jpeg" } }
        ]
      }
    ],
    config: {
      responseMimeType: "application/json",
      tools: [{ googleSearch: {} }],
      toolConfig: { includeServerSideToolInvocations: true },
      temperature: 0,
      seed: 12345,
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isValid: { type: Type.BOOLEAN },
          retryMessage: { type: Type.STRING },
          suggestions: { type: Type.ARRAY, items: { type: Type.STRING } },
          season: { type: Type.STRING },
          subtone: { type: Type.STRING },
          contrast: { type: Type.STRING },
          value: { type: Type.STRING },
          description: { type: Type.STRING },
          palette: { type: Type.ARRAY, items: { type: Type.STRING } },
          makeupAdvice: { type: Type.STRING },
          clothingAdvice: { type: Type.STRING },
          jewelryAdvice: { type: Type.STRING },
          hairAdvice: { type: Type.STRING },
          colorsToAvoid: { type: Type.ARRAY, items: { type: Type.STRING } },
          outfitExamples: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                name: { type: Type.STRING },
                color: { type: Type.STRING },
                category: { type: Type.STRING }
              }
            }
          },
          shoppingSuggestions: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                category: { type: Type.STRING },
                items: {
                  type: Type.ARRAY,
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      brand: { type: Type.STRING },
                      reason: { type: Type.STRING },
                      estimatedPrice: { type: Type.STRING },
                      imageUrl: { type: Type.STRING },
                      storeUrl: { type: Type.STRING }
                    }
                  }
                }
              }
            }
          },
          colorCombinations: { type: Type.STRING },
          ethicalAdvice: { type: Type.STRING }
        },
        required: ["season", "subtone", "contrast", "value", "description", "palette", "makeupAdvice", "clothingAdvice", "jewelryAdvice", "hairAdvice", "shoppingSuggestions", "colorsToAvoid", "outfitExamples", "colorCombinations", "ethicalAdvice"]
      }
    }
  });

  return JSON.parse(response.text || "{}");
}

export async function getAssistantResponse(message: string, userHistory: any[], analysis?: AnalysisResult) {
  const systemPrompt = `Sei l'assistente virtuale di Chromo Therapy, l'app premium di armocromia.
  Il profilo dell'utente è: ${analysis ? JSON.stringify(analysis) : "Non ancora analizzato"}.
  Il tuo compito è fornire una consulenza "live" di lusso.
  Analizza le sfumature cromatiche in modo maniacale. 
  Rispondi in modo cordiale, raffinato ed estremamente competente. 
  Suggerisci alternative di stile, rispondi a dubbi sui tessuti e fornisci link di ricerca per acquisti se richiesto.`;

  const chat = ai.chats.create({
    model: "gemini-3-flash-preview",
    config: {
      systemInstruction: systemPrompt
    }
  });

  const content = await chat.sendMessage({
      message: message
  });
  
  return content.text;
}
