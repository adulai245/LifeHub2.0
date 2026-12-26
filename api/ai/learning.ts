import { GoogleGenAI } from '@google/genai';

function cleanInput(value: unknown, maxLen: number): string {
  if (typeof value !== 'string') return '';
  return value.trim().slice(0, maxLen);
}

function extractTextOutput(interaction: any): string {
  if (!interaction) return '';
  if (typeof interaction.output_text === 'string' && interaction.output_text.trim()) {
    return interaction.output_text.trim();
  }
  const outputs = Array.isArray(interaction.outputs) ? interaction.outputs : [];
  for (const out of outputs) {
    if (out?.type === 'text' && typeof out.text === 'string' && out.text.trim()) {
      return out.text.trim();
    }
  }
  const steps = Array.isArray(interaction.steps) ? interaction.steps : [];
  for (const step of steps) {
    if (step?.type === 'output_text' && typeof step.text === 'string' && step.text.trim()) {
      return step.text.trim();
    }
  }
  return '';
}

function safeParseJson(raw: string): any {
  const cleaned = raw
    .trim()
    .replace(/^```(?:json)?\s*/i, '')
    .replace(/\s*```$/i, '')
    .trim();
  if (!cleaned) return {};
  try {
    return JSON.parse(cleaned);
  } catch {
    const start = cleaned.indexOf('{');
    const end = cleaned.lastIndexOf('}');
    if (start !== -1 && end > start) {
      try {
        return JSON.parse(cleaned.slice(start, end + 1));
      } catch {
        return {};
      }
    }
    return {};
  }
}

export default async function handler(req: any, res: any) {
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'POST');
    return res.status(405).json({ error: 'Método não permitido.' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {};
    const mode = body?.mode === 'modules' ? 'modules' : body?.mode === 'flashcards' ? 'flashcards' : null;
    const title = cleanInput(body?.title, 160);
    const category = cleanInput(body?.category, 80) || 'Geral';
    const level = cleanInput(body?.level, 40) || 'iniciante';
    const contextNotes = cleanInput(body?.notes, 1800);
    const existingRaw = Array.isArray(body?.existing) ? body.existing : [];
    const existing = existingRaw
      .filter((item: unknown) => typeof item === 'string')
      .map((item: string) => item.trim().slice(0, 120))
      .slice(0, 30);

    if (!mode || !title) {
      return res.status(400).json({ error: 'Informe o tema de estudo e o tipo de geração.' });
    }

    const apiKey = process.env.GEMINI_API_KEY?.trim();
    if (!apiKey) {
      return res.status(503).json({
        error: 'Recurso de IA indisponível. Configure a variável GEMINI_API_KEY nas configurações do Vercel.',
      });
    }

    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: { headers: { 'User-Agent': 'aistudio-build' } },
    });

    if (mode === 'modules') {
      const schema = {
        type: 'object',
        properties: {
          modules: {
            type: 'array',
            items: {
              type: 'object',
              properties: { title: { type: 'string' } },
              required: ['title'],
            },
          },
        },
        required: ['modules'],
      };

      const prompt = [
        `Crie um roteiro prático de 6 a 8 módulos progressivos em português do Brasil para aprender: "${title}".`,
        `Categoria: ${category}. Nível atual do aluno: ${level}.`,
        contextNotes ? `Anotações/objetivo do aluno: ${contextNotes}` : '',
        existing.length > 0 ? `Módulos já existentes (não repetir): ${existing.join('; ')}.` : '',
        'Cada módulo deve ter um título curto, claro e acionável (máximo 70 caracteres).',
      ]
        .filter(Boolean)
        .join('\n');

      const interaction = await ai.interactions.create({
        model: 'gemini-helium',
        system_instruction: 'Você é um mentor pedagógico objetivo. Responda apenas com JSON válido conforme o schema solicitado.',
        input: prompt,
        store: false,
        response_format: {
          type: 'text',
          mime_type: 'application/json',
          schema,
        },
      });

      const parsed = safeParseJson(extractTextOutput(interaction));
      const modules = (Array.isArray(parsed.modules) ? parsed.modules : [])
        .map((m: any) => cleanInput(m?.title, 120))
        .filter(Boolean)
        .slice(0, 10);

      if (modules.length === 0) {
        return res.status(502).json({ error: 'Não foi possível gerar os módulos agora. Tente novamente.' });
      }
      return res.status(200).json({ modules });
    }

    const schema = {
      type: 'object',
      properties: {
        flashcards: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              question: { type: 'string' },
              answer: { type: 'string' },
            },
            required: ['question', 'answer'],
          },
        },
      },
      required: ['flashcards'],
    };

    const prompt = [
      `Crie 5 flashcards de memorização ativa em português do Brasil sobre: "${title}".`,
      `Categoria: ${category}. Nível: ${level}.`,
      contextNotes ? `Use também estas anotações do aluno: ${contextNotes}` : '',
      existing.length > 0 ? `Perguntas já existentes (não repetir): ${existing.join('; ')}.` : '',
      'Perguntas objetivas e respostas curtas, diretas e fáceis de revisar no celular.',
    ]
      .filter(Boolean)
      .join('\n');

    const interaction = await ai.interactions.create({
      model: 'gemini-helium',
      system_instruction: 'Você é um especialista em repetição espaçada e memorização ativa. Responda apenas com JSON válido conforme o schema solicitado.',
      input: prompt,
      store: false,
      response_format: {
        type: 'text',
        mime_type: 'application/json',
        schema,
      },
    });

    const parsed = safeParseJson(extractTextOutput(interaction));
    const flashcards = (Array.isArray(parsed.flashcards) ? parsed.flashcards : [])
      .map((c: any) => ({
        question: cleanInput(c?.question, 240),
        answer: cleanInput(c?.answer, 500),
      }))
      .filter((c: { question: string; answer: string }) => c.question && c.answer)
      .slice(0, 8);

    if (flashcards.length === 0) {
      return res.status(502).json({ error: 'Não foi possível gerar os flashcards agora. Tente novamente.' });
    }
    return res.status(200).json({ flashcards });
  } catch (err: any) {
    console.error('Erro em Vercel /api/ai/learning:', err?.message || err);
    return res.status(500).json({
      error: 'Erro ao consultar o gerador de estudos. Tente novamente em instantes.',
    });
  }
}
