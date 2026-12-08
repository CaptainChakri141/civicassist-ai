import { describe, it, expect } from 'vitest';
import { askAssistant, processUploadedDocument } from '../services/assistantService';

describe('Multi-turn Local Language AI Assistant & Integrated Document Understanding', () => {
  it('answers Telugu farmer query with verified source references', async () => {
    const reply = await askAssistant({
      query: 'రైతులకు ఏ ప్రభుత్వ పథకాలు ఉన్నాయి?',
      preferredLanguage: 'te',
      history: [],
    });
    expect(reply.detectedLanguage).toBe('te');
    expect(reply.sources.length).toBeGreaterThan(0);
    expect(reply.answer).toContain('కిసాన్');
  });

  it('answers Hindi query cleanly when Hindi is selected', async () => {
    const reply = await askAssistant({
      query: 'किसानों के लिए कौन सी सरकारी योजनाएं हैं?',
      preferredLanguage: 'hi',
      history: [],
    });
    expect(reply.detectedLanguage).toBe('hi');
    expect(reply.sources.length).toBeGreaterThan(0);
  });

  it('retains multi-turn scholarship context without repeating answered questions', async () => {
    const turn1 = await askAssistant({
      query: 'What scholarships are available?',
      preferredLanguage: 'en',
      history: [],
    });
    expect(turn1.answer.toLowerCase()).toContain('school');

    const turn2 = await askAssistant({
      query: 'B.Tech',
      preferredLanguage: 'en',
      history: [
        { id: '1', role: 'user', content: 'What scholarships are available?' },
        { id: '2', role: 'assistant', content: turn1.answer },
      ],
    });
    expect(turn2.answer.toLowerCase()).toContain('state');

    const turn3 = await askAssistant({
      query: 'Andhra Pradesh',
      preferredLanguage: 'en',
      history: [
        { id: '1', role: 'user', content: 'What scholarships are available?' },
        { id: '2', role: 'assistant', content: turn1.answer },
        { id: '3', role: 'user', content: 'B.Tech' },
        { id: '4', role: 'assistant', content: turn2.answer },
      ],
    });
    expect(turn3.sources.length).toBeGreaterThan(0);
  });

  it('resists hallucination and states unavailability for unsupported queries', async () => {
    const reply = await askAssistant({
      query: 'What is the secret lottery prize for Martian residents?',
      preferredLanguage: 'en',
      history: [],
    });
    expect(reply.sources.length).toBe(0);
    expect(reply.answer.toLowerCase()).toContain('could not find verified');
  });

  it('processes uploaded document text and supports follow-up Q&A', async () => {
    const doc = await processUploadedDocument({
      fileName: 'notice.txt',
      mimeType: 'text/plain',
      text: 'Students must submit Aadhaar Card and Bonafide Certificate before August 15 at jnanabhumi.ap.gov.in.',
      language: 'en',
    });
    expect(doc.importantDates.join(',')).toContain('August 15');
    expect(doc.requiredDocuments.join(',')).toContain('Aadhaar');

    const followUp = await askAssistant({
      query: 'What is the deadline in this document?',
      preferredLanguage: 'en',
      history: [],
      documentContext: doc,
    });
    expect(followUp.answer).toContain('August 15');
  });
});
