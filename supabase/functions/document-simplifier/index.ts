import { serve } from 'https://deno.land/std@0.224.0/http/server.ts';

const corsHeaders = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
};

serve(async (req) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders });
  }

  try {
    const body = await req.json();
    const text = typeof body?.text === 'string' ? body.text.trim() : '';
    const fileBase64 = typeof body?.fileBase64 === 'string' ? body.fileBase64 : '';
    const mimeType = typeof body?.mimeType === 'string' ? body.mimeType : '';
    const language = body?.language === 'en' ? 'en' : body?.language === 'hi' ? 'hi' : 'te';

    if (!text && !fileBase64) {
      return new Response(
        JSON.stringify({ error: 'Provide document text or a PDF/JPG/PNG file.' }),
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
      language === 'te' ? 'simple Telugu' : language === 'hi' ? 'simple Hindi' : 'simple English';

    const instruction = `Analyze the uploaded government notice, circular, or guideline and respond in ${langLabel}.
Extract ONLY facts present in the document. Do NOT invent missing eligibility rules, amounts, or deadlines.
Cite page numbers or section headings where visible in the document.
Respond ONLY with strict JSON:
{
  "about": "string",
  "eligibilityConditions": ["string"],
  "requiredDocuments": ["string"],
  "importantDates": ["string"],
  "applicationSteps": ["string"],
  "citations": ["Page / section references found"],
  "directExtracts": ["Verbatim quotes/facts found in document"],
  "rawExtractedText": "Plain text extracted from the document for follow-up Q&A"
}`;

    const parts: Array<Record<string, unknown>> = [{ text: instruction }];
    if (text) {
      parts.push({ text: `Document text:\n${text.slice(0, 14000)}` });
    }
    if (fileBase64 && ['application/pdf', 'image/jpeg', 'image/png'].includes(mimeType)) {
      parts.push({ inlineData: { mimeType, data: fileBase64 } });
    }

    const resp = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${geminiApiKey}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts }],
          generationConfig: { temperature: 0.1 },
        }),
      }
    );

    if (!resp.ok) {
      return new Response(
        JSON.stringify({ error: `Document AI returned ${resp.status}` }),
        { status: 502, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
      );
    }

    const data = await resp.json();
    const raw = data?.candidates?.[0]?.content?.parts?.[0]?.text ?? '{}';
    const cleaned = raw.replace(/```json/gi, '').replace(/```/g, '').trim();
    const parsed = JSON.parse(cleaned);

    return new Response(
      JSON.stringify({ ...parsed, sourceMode: 'ai_server' }),
      { status: 200, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  } catch (err) {
    return new Response(
      JSON.stringify({ error: err instanceof Error ? err.message : 'Document processing failed' }),
      { status: 500, headers: { ...corsHeaders, 'Content-Type': 'application/json' } }
    );
  }
});
