import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

const rateWindow = new Map<string, number[]>();
const MAX_REQUESTS_PER_MIN = 25;

function isRateLimited(key: string): boolean {
  const now = Date.now();
  const recent = (rateWindow.get(key) ?? []).filter((t) => now - t < 60_000);
  if (recent.length >= MAX_REQUESTS_PER_MIN) {
    rateWindow.set(key, recent);
    return true;
  }
  recent.push(now);
  rateWindow.set(key, recent);
  return false;
}

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const clientIp = req.headers.get('x-forwarded-for') ?? 'anonymous';
    if (isRateLimited(clientIp)) {
      return new Response(
        JSON.stringify({ error: 'Too many requests. Please wait a minute and retry.' }),
        { status: 429, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const body = await req.json();
    const query = String(body?.query ?? '').trim();
    const language = body?.language === 'en' ? 'en' : body?.language === 'hi' ? 'hi' : 'te';
    const history = Array.isArray(body?.history) ? body.history.slice(-8) : [];
    const retrievedContext = Array.isArray(body?.context) ? body.context : [];
    const documentContext = body?.documentContext ?? null;

    if (!query || query.length > 1500) {
      return new Response(
        JSON.stringify({ error: 'Query must be between 1 and 1500 characters.' }),
        { status: 400, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const geminiApiKey = Deno.env.get('GEMINI_API_KEY');
    if (!geminiApiKey) {
      return new Response(
        JSON.stringify({ error: 'GEMINI_API_KEY not configured on server.' }),
        { status: 503, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const langLabel =
      language === 'te' ? 'simple everyday Telugu (te-IN)' : language === 'hi' ? 'simple Hindi (hi-IN)' : 'simple clear English';

    const systemInstruction = `You are CivicAssist AI V2.0, a trustworthy citizen assistance guide for government welfare schemes and educational scholarships.
Strict rules:
1. Respond in ${langLabel}. Keep explanations simple, accessible, and structured with numbered steps where useful.
2. Retain conversation context from previous turns and NEVER repeat questions the citizen already answered.
3. For government schemes and scholarships, rely ONLY on the Verified Knowledge Base Context and Uploaded Document Context provided below.
4. Distinguish clearly between verified official facts and general guidance. Never claim automated eligibility guarantees or fabricate scheme names, amounts, links, or deadlines.
5. If reliable information is not in the provided context, explicitly state what is unavailable and suggest checking the official portal or Village/Ward Secretariat.
6. If the uploaded document conflicts with another source, point out the conflict and name both sources.`;

    const kbBlock = retrievedContext
      .map(
        (item: { title?: string; content?: string; url?: string; verifiedAt?: string }, idx: number) =>
          `[KB-${idx + 1}] ${item.title ?? ''}\n${item.content ?? ''}\nSource: ${item.url ?? ''} (Verified: ${item.verifiedAt ?? 'N/A'})`
      )
      .join('\n\n');

    const docBlock = documentContext
      ? `\nUploaded Document Context (${documentContext.fileName ?? 'Document'}):\n${JSON.stringify(documentContext).slice(0, 5000)}`
      : '';

    const historyBlock = history
      .map((h: { role?: string; content?: string }) => `${h.role === 'user' ? 'Citizen' : 'Assistant'}: ${h.content ?? ''}`)
      .join('\n');

    const prompt = `${systemInstruction}

Verified Knowledge Base Context:
${kbBlock || 'None matched directly.'}
${docBlock}

Conversation History:
${historyBlock || 'New conversation'}

Citizen: ${query}
Assistant:`;

    const geminiResp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
          generationConfig: { temperature: 0.2, maxOutputTokens: 700 },
        }),
      }
    );

    if (!geminiResp.ok) {
      return new Response(
        JSON.stringify({ error: `Upstream AI error: ${geminiResp.status}` }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const geminiJson = await geminiResp.json();
    const answer = geminiJson?.candidates?.[0]?.content?.parts?.[0]?.text ?? '';

    return new Response(
      JSON.stringify({ answer, mode: 'grounded_ai' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Internal error' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
