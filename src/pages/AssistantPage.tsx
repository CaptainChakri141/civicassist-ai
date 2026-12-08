import React, { useState, useRef } from 'react';
import { useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Sparkles,
  Volume2,
  Square,
  ExternalLink,
  ArrowRight,
  Paperclip,
  Mic,
  Send,
  X,
  RotateCcw,
} from 'lucide-react';
import { useSpeech } from '../hooks/useSpeech';
import {
  ALLOWED_DOCUMENT_TYPES,
  MAX_DOCUMENT_SIZE_BYTES,
  isSafeText,
  readFileAsDataUrl,
  validateUploadFile,
} from '../lib/validation';
import { askAssistant, processUploadedDocument } from '../services/assistantService';
import type {
  ChatMessage,
  SupportedLanguage,
  UploadedDocumentContext,
} from '../types/domain';
import { Button } from '../components/common/Button';
import { Card } from '../components/common/Card';

export const AssistantPage: React.FC = () => {
  const { t, i18n } = useTranslation(['assistant', 'common']);
  const lang: SupportedLanguage =
    i18n.language === 'en' ? 'en' : i18n.language === 'hi' ? 'hi' : 'te';
  const navigate = useNavigate();

  const [input, setInput] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  const [showDocPaste, setShowDocPaste] = useState(false);
  const [docPasteText, setDocPasteText] = useState('');
  const [activeDoc, setActiveDoc] = useState<UploadedDocumentContext | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const {
    isListening,
    transcript,
    isSpeaking,
    hasRecognitionSupport,
    hasSynthesisSupport,
    startListening,
    stopListening,
    speakText,
    stopSpeaking,
  } = useSpeech();

  React.useEffect(() => {
    if (transcript) setInput(transcript);
  }, [transcript]);

  const handleAsk = async (presetText?: string) => {
    const query = (presetText ?? input).trim();
    if (!query || loading) return;

    setErrorMsg(null);
    const userMsg: ChatMessage = { id: `u-${Date.now()}`, role: 'user', content: query };
    setMessages((prev) => [...prev, userMsg]);
    if (!presetText) setInput('');
    setLoading(true);

    try {
      const res = await askAssistant({
        query,
        preferredLanguage: lang,
        history: messages,
        documentContext: activeDoc,
      });

      setMessages((prev) => [
        ...prev,
        {
          id: `a-${Date.now()}`,
          role: 'assistant',
          content: res.answer,
          detectedLanguage: res.detectedLanguage,
          sources: res.sources,
          nextActions: res.nextActions,
          mode: res.mode,
        },
      ]);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : t('common:errors.generic'));
    } finally {
      setLoading(false);
    }
  };

  const handleFileSelected = async (file: File | undefined) => {
    if (!file) return;
    setErrorMsg(null);
    const check = validateUploadFile(file, ALLOWED_DOCUMENT_TYPES, MAX_DOCUMENT_SIZE_BYTES);
    if (!check.valid) {
      setErrorMsg(
        check.reason === 'size'
          ? 'File must be under 10MB.'
          : 'Only PDF, JPG, or PNG files are supported.'
      );
      return;
    }
    setLoading(true);
    try {
      const dataUrl = await readFileAsDataUrl(file);
      const analyzed = await processUploadedDocument({
        fileName: file.name,
        mimeType: file.type,
        fileBase64: dataUrl.split(',')[1] ?? '',
        language: lang,
      });
      setActiveDoc(analyzed);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-doc-${Date.now()}`,
          role: 'assistant',
          content: `${analyzed.about}\n\n• ${analyzed.importantDates.join(', ')}`,
          detectedLanguage: lang,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const handleAnalyzePastedDoc = async () => {
    const check = isSafeText(docPasteText, 12000);
    if (!check.isValid) {
      setErrorMsg(check.error ?? 'Invalid text.');
      return;
    }
    setLoading(true);
    try {
      const analyzed = await processUploadedDocument({
        fileName: 'Government Notice',
        mimeType: 'text/plain',
        text: docPasteText.trim(),
        language: lang,
      });
      setActiveDoc(analyzed);
      setDocPasteText('');
      setShowDocPaste(false);
      setMessages((prev) => [
        ...prev,
        {
          id: `a-doc-${Date.now()}`,
          role: 'assistant',
          content: `${analyzed.about}\n\n• ${analyzed.requiredDocuments.join(', ')}\n• ${analyzed.importantDates.join(', ')}`,
          detectedLanguage: lang,
        },
      ]);
    } finally {
      setLoading(false);
    }
  };

  const suggestions = t('assistant:suggestions', { returnObjects: true }) as string[];

  return (
    <div className="mx-auto max-w-4xl">
      <Card className="overflow-hidden p-0">
        {/* Minimal Chat Header */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 px-3.5 py-3 sm:px-5 sm:py-3.5">
          <div className="flex items-center gap-2">
            <Sparkles size={18} className="shrink-0 text-[#5A52E6]" aria-hidden="true" />
            <h1 className="text-sm sm:text-base font-bold text-[#111827]">{t('assistant:title')}</h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => setShowDocPaste((p) => !p)}
              className="rounded-lg border border-slate-200 px-2.5 py-1.5 text-xs font-semibold text-[#4F46E5] hover:bg-[#EEF2FF] cursor-pointer"
            >
              {t('assistant:docUpload.toggleBtn')}
            </button>
            {messages.length > 0 && (
              <Button
                variant="ghost"
                onClick={() => {
                  setMessages([]);
                  setActiveDoc(null);
                  stopSpeaking();
                }}
              >
                <RotateCcw size={14} aria-hidden="true" />
                <span>{t('common:actions.clear')}</span>
              </Button>
            )}
          </div>
        </div>

        {/* Optional Paste Notice Drawer */}
        {showDocPaste && (
          <div className="border-b border-slate-100 bg-slate-50 p-3.5 sm:p-4 space-y-2">
            <textarea
              rows={3}
              value={docPasteText}
              onChange={(e) => setDocPasteText(e.target.value)}
              placeholder={t('assistant:docUpload.pastePlaceholder')}
              className="w-full rounded-xl border border-slate-200 bg-white p-3 text-base sm:text-sm"
            />
            <div className="flex justify-end gap-2">
              <Button variant="ghost" onClick={() => setShowDocPaste(false)}>
                Cancel
              </Button>
              <Button variant="primary" onClick={() => void handleAnalyzePastedDoc()}>
                {t('assistant:docUpload.analyzeBtn')}
              </Button>
            </div>
          </div>
        )}

        {/* Active Document Pill */}
        {activeDoc && (
          <div className="flex items-center justify-between border-b border-indigo-100 bg-[#EEF2FF] px-3.5 py-2 text-xs font-semibold text-[#4338CA] sm:px-5">
            <span className="truncate pr-2">
              {t('assistant:docUpload.activeDocBadge')}: {activeDoc.fileName}
            </span>
            <button
              type="button"
              onClick={() => setActiveDoc(null)}
              aria-label={t('assistant:docUpload.clearDoc')}
              className="shrink-0 cursor-pointer p-1"
            >
              <X size={14} />
            </button>
          </div>
        )}

        {/* Chat Feed */}
        <div
          className="h-[calc(100dvh-340px)] min-h-[250px] max-h-[480px] space-y-3 overflow-y-auto p-3.5 sm:h-[420px] sm:p-5"
          role="log"
        >
          <div className="max-w-[85%] rounded-2xl border border-slate-100 bg-slate-50 px-4 py-3 text-sm text-[#111827]">
            {t('assistant:welcome')}
          </div>

          {messages.map((msg) => (
            <div
              key={msg.id}
              className={`max-w-[88%] rounded-2xl px-4 py-3 text-sm ${
                msg.role === 'user'
                  ? 'ml-auto bg-[#5A52E6] text-white'
                  : 'border border-slate-100 bg-slate-50 text-[#111827]'
              }`}
            >
              <div className="whitespace-pre-line">{msg.content}</div>

              {msg.role === 'assistant' && (
                <div className="mt-2.5 flex flex-wrap items-center gap-2 border-t border-slate-200/70 pt-2">
                  {hasSynthesisSupport && (
                    <button
                      type="button"
                      onClick={() =>
                        isSpeaking
                          ? stopSpeaking()
                          : speakText(msg.content, msg.detectedLanguage ?? lang)
                      }
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#4F46E5] cursor-pointer"
                    >
                      {isSpeaking ? <Square size={12} /> : <Volume2 size={13} />}
                      <span>
                        {isSpeaking
                          ? t('common:actions.stopListening')
                          : t('common:actions.listen')}
                      </span>
                    </button>
                  )}

                  {msg.nextActions?.map((act) => (
                    <button
                      key={act.route}
                      type="button"
                      onClick={() => navigate(act.route)}
                      className="inline-flex items-center gap-1 text-xs font-semibold text-[#4F46E5] cursor-pointer"
                    >
                      <span>
                        {lang === 'te' ? act.labelTe : lang === 'hi' ? act.labelHi : act.labelEn}
                      </span>
                      <ArrowRight size={12} />
                    </button>
                  ))}

                  {msg.sources?.map((src) => (
                    <a
                      key={src.url}
                      href={src.url}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-xs font-semibold text-slate-600 underline"
                    >
                      <span>{src.title}</span>
                      <ExternalLink size={11} />
                    </a>
                  ))}
                </div>
              )}
            </div>
          ))}

          {loading && <div className="text-sm text-[#64748B]">...</div>}
          {errorMsg && <p className="text-xs font-semibold text-red-600">{errorMsg}</p>}
        </div>

        {/* Suggestion Chips */}
        {messages.length === 0 && (
          <div className="flex items-center gap-2 overflow-x-auto border-t border-slate-100 bg-slate-50/70 px-3.5 py-2.5 no-scrollbar sm:flex-wrap sm:px-5 sm:py-3">
            {suggestions.map((s) => (
              <button
                key={s}
                type="button"
                onClick={() => void handleAsk(s)}
                className="shrink-0 rounded-full border border-slate-200 bg-white px-3.5 py-1.5 text-xs font-medium text-[#111827] hover:border-[#5A52E6] cursor-pointer"
              >
                {s}
              </button>
            ))}
          </div>
        )}

        {/* Sleek Input Bar: Attach PDF/Image + Voice Mic + Input + Send */}
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void handleAsk();
          }}
          className="flex items-center gap-1.5 border-t border-slate-100 bg-white px-3 py-2.5 sm:gap-2 sm:px-4 sm:py-3"
        >
          <input
            ref={fileInputRef}
            type="file"
            accept="application/pdf,image/jpeg,image/png"
            className="hidden"
            onChange={(e) => void handleFileSelected(e.target.files?.[0])}
          />
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            aria-label={t('assistant:docUpload.selectFile')}
            title={t('assistant:docUpload.selectFile')}
            className="flex h-11 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 text-[#64748B] hover:text-[#4F46E5] cursor-pointer"
          >
            <Paperclip size={18} aria-hidden="true" />
          </button>

          {hasRecognitionSupport && (
            <button
              type="button"
              onClick={() => (isListening ? stopListening() : startListening(lang))}
              aria-label={isListening ? t('common:actions.stopListening') : t('common:actions.speak')}
              className={`flex h-11 w-10 shrink-0 items-center justify-center rounded-xl border cursor-pointer ${
                isListening
                  ? 'border-red-500 bg-red-50 text-red-600'
                  : 'border-slate-200 text-[#64748B] hover:text-[#4F46E5]'
              }`}
            >
              <Mic size={18} aria-hidden="true" />
            </button>
          )}

          <input
            type="text"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={t('assistant:placeholder')}
            className="h-11 min-w-0 flex-1 rounded-xl border border-slate-200 bg-slate-50 px-3 text-base outline-none focus:border-[#5A52E6] focus:bg-white sm:px-3.5 sm:text-sm"
          />

          <Button type="submit" variant="primary" disabled={!input.trim() || loading}>
            <Send size={16} aria-hidden="true" />
          </Button>
        </form>
      </Card>
    </div>
  );
};
