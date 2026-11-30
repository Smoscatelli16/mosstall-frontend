// src/app/product/[productId]/ProductQuestionsSection.tsx
"use client";

import { useState } from 'react';
import ConfirmActionModal from '../../../components/ConfirmActionModal';
import { Question } from './types';

interface ProductQuestionsSectionProps {
  productId: string;
  questions: Question[];
  visibleStoreName: string;
  isOwner: boolean;
  currentUserId: string | null;
}

type PendingQaDelete =
  | { type: 'DELETE_QUESTION'; questionId: string }
  | { type: 'DELETE_ANSWER'; questionId: string }
  | null;

const API_BASE = 'https://mosstall-desa-production.up.railway.app/api';

export default function ProductQuestionsSection({
  productId,
  questions,
  visibleStoreName,
  isOwner,
  currentUserId,
}: ProductQuestionsSectionProps) {
  const [newQuestion, setNewQuestion] = useState('');
  const [isAsking, setIsAsking] = useState(false);
  const [replyContent, setReplyContent] = useState('');
  const [replyingTo, setReplyingTo] = useState<string | null>(null);
  const [qaFeedback, setQaFeedback] = useState<{ type: 'error' | 'info'; text: string } | null>(null);
  const [pendingDelete, setPendingDelete] = useState<PendingQaDelete>(null);

  const handleAskQuestion = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newQuestion.trim()) return;
    const token = localStorage.getItem('token');
    if (!token) {
      setQaFeedback({ type: 'error', text: 'Debes iniciar sesión para enviar una pregunta.' });
      return;
    }

    setIsAsking(true);
    setQaFeedback(null);
    try {
      const res = await fetch(`${API_BASE}/products/${productId}/questions`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ content: newQuestion }),
      });
      if (res.ok) {
        window.location.reload();
      } else {
        const data = await res.json();
        setQaFeedback({ type: 'error', text: data.error || 'No se pudo enviar la pregunta.' });
      }
    } catch (err) {
      console.error(err);
      setQaFeedback({ type: 'error', text: 'Error de conexión al enviar la pregunta.' });
    } finally {
      setIsAsking(false);
    }
  };

  const handleReplyQuestion = async (questionId: string) => {
    if (!replyContent.trim()) return;
    const token = localStorage.getItem('token');
    setQaFeedback(null);
    try {
      const res = await fetch(`${API_BASE}/questions/${questionId}/answer`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
        body: JSON.stringify({ answer: replyContent }),
      });
      if (res.ok) {
        window.location.reload();
      } else {
        setQaFeedback({ type: 'error', text: 'Error al enviar la respuesta.' });
      }
    } catch (err) {
      console.error(err);
      setQaFeedback({ type: 'error', text: 'Error de conexión.' });
    }
  };

  const executeDeleteQuestion = async (questionId: string) => {
    const token = localStorage.getItem('token');
    setPendingDelete(null);
    setQaFeedback(null);
    try {
      const res = await fetch(`${API_BASE}/questions/${questionId}`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        window.location.reload();
      } else {
        setQaFeedback({ type: 'error', text: 'No se pudo eliminar la pregunta.' });
      }
    } catch (err) {
      console.error(err);
      setQaFeedback({ type: 'error', text: 'Error de conexión.' });
    }
  };

  const executeDeleteAnswer = async (questionId: string) => {
    const token = localStorage.getItem('token');
    setPendingDelete(null);
    setQaFeedback(null);
    try {
      const res = await fetch(`${API_BASE}/questions/${questionId}/answer`, {
        method: 'DELETE',
        headers: { Authorization: `Bearer ${token}` },
      });
      if (res.ok) {
        window.location.reload();
      } else {
        setQaFeedback({ type: 'error', text: 'No se pudo eliminar la respuesta.' });
      }
    } catch (err) {
      console.error(err);
      setQaFeedback({ type: 'error', text: 'Error de conexión.' });
    }
  };

  return (
    <div className="mt-6 bg-white p-6 rounded-2xl shadow-sm border border-slate-200">
      <h2 className="text-xl font-black text-slate-900 mb-5">Preguntas y Respuestas</h2>

      {qaFeedback && (
        <div className="mb-4 p-3 rounded-xl text-xs font-bold bg-red-50 text-[#d50000] border border-red-200">
          {qaFeedback.text}
        </div>
      )}

      {!isOwner && (
        <form onSubmit={handleAskQuestion} className="mb-6 bg-slate-50 p-4 rounded-xl border border-slate-200/80">
          <label className="block text-slate-700 text-sm font-bold mb-2">
            Pregúntale a {visibleStoreName}
          </label>
          <div className="flex flex-col sm:flex-row gap-2.5">
            <input
              type="text"
              value={newQuestion}
              onChange={(e) => setNewQuestion(e.target.value)}
              placeholder="Ej: ¿Haces envíos a Posadas?"
              className="flex-1 bg-white border border-slate-200 rounded-xl px-4 py-2.5 text-sm text-slate-900 font-medium focus:ring-2 focus:ring-[#1a237e] focus:border-transparent outline-none placeholder-slate-400"
            />
            <button
              type="submit"
              disabled={isAsking || !newQuestion.trim()}
              className="bg-[#1a237e] hover:bg-[#121858] text-white font-bold px-6 py-2.5 rounded-xl text-sm transition-colors disabled:opacity-50 shadow-sm"
            >
              {isAsking ? 'Enviando...' : 'Preguntar'}
            </button>
          </div>
        </form>
      )}

      <div className="space-y-5">
        {questions && questions.length > 0 ? (
          questions.map((q) => (
            <div
              key={q.id}
              className="relative pl-4 border-l-4 border-slate-200 hover:border-[#1a237e] transition-colors group pb-1"
            >
              {(isOwner || currentUserId === q.askerId) && (
                <button
                  onClick={() => setPendingDelete({ type: 'DELETE_QUESTION', questionId: q.id })}
                  className="absolute top-0 right-0 text-[11px] text-slate-400 hover:text-[#d50000] opacity-0 group-hover:opacity-100 transition-opacity uppercase font-bold bg-white px-2 py-1 rounded-md shadow-sm border border-slate-200"
                >
                  Eliminar
                </button>
              )}

              <div className="mb-2">
                <p className="text-slate-900 font-semibold text-sm mb-0.5">{q.content}</p>
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                  {new Date(q.createdAt).toLocaleDateString()}
                </span>
              </div>

              {q.answer ? (
                <div className="bg-slate-50 p-3.5 rounded-xl relative group/answer border border-slate-200/80">
                  <div className="flex items-center gap-2 mb-1">
                    <div className="w-2 h-2 bg-[#1a237e] rounded-full"></div>
                    <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">
                      Respuesta del Vendedor
                    </span>
                  </div>
                  <p className="text-slate-700 font-medium text-sm">{q.answer}</p>
                  {isOwner && (
                    <button
                      onClick={() => setPendingDelete({ type: 'DELETE_ANSWER', questionId: q.id })}
                      className="absolute top-2.5 right-3 text-[10px] text-slate-400 hover:text-[#d50000] opacity-0 group-hover/answer:opacity-100 uppercase font-bold transition-colors"
                    >
                      Borrar
                    </button>
                  )}
                </div>
              ) : (
                isOwner && (
                  <div className="mt-2">
                    {replyingTo === q.id ? (
                      <div className="flex flex-col sm:flex-row gap-2 animate-in fade-in slide-in-from-left-2">
                        <input
                          autoFocus
                          type="text"
                          value={replyContent}
                          onChange={(e) => setReplyContent(e.target.value)}
                          placeholder="Escribe tu respuesta..."
                          className="flex-1 bg-white border border-slate-200 rounded-xl px-3.5 py-2 text-slate-900 text-sm font-medium focus:ring-2 focus:ring-[#1a237e] outline-none"
                        />
                        <button
                          onClick={() => handleReplyQuestion(q.id)}
                          className="bg-[#1a237e] text-white px-4 py-2 rounded-xl text-xs font-bold hover:bg-[#121858]"
                        >
                          Responder
                        </button>
                        <button
                          onClick={() => setReplyingTo(null)}
                          className="text-slate-500 hover:text-slate-900 px-3 py-2 text-xs font-bold"
                        >
                          Cancelar
                        </button>
                      </div>
                    ) : (
                      <button
                        onClick={() => {
                          setReplyingTo(q.id);
                          setReplyContent('');
                        }}
                        className="text-[#1a237e] text-xs font-bold hover:underline flex items-center gap-1"
                      >
                        ↳ Escribir respuesta
                      </button>
                    )}
                  </div>
                )
              )}
            </div>
          ))
        ) : (
          <div className="text-center py-8 bg-slate-50 rounded-xl border border-slate-200 border-dashed">
            <p className="text-slate-500 text-sm font-medium">
              Aún no hay preguntas. ¡Sé el primero en consultar!
            </p>
          </div>
        )}
      </div>

      <ConfirmActionModal
        isOpen={pendingDelete?.type === 'DELETE_QUESTION'}
        title="Eliminar pregunta"
        description="Esta acción eliminará la pregunta de forma permanente de la publicación."
        confirmLabel="Eliminar"
        cancelLabel="Cancelar"
        variant="danger"
        onConfirm={() =>
          pendingDelete?.type === 'DELETE_QUESTION' &&
          executeDeleteQuestion(pendingDelete.questionId)
        }
        onCancel={() => setPendingDelete(null)}
      />

      <ConfirmActionModal
        isOpen={pendingDelete?.type === 'DELETE_ANSWER'}
        title="Eliminar respuesta"
        description="¿Deseás quitar tu respuesta de esta pregunta? Podrás volver a responderla más tarde."
        confirmLabel="Borrar Respuesta"
        cancelLabel="Cancelar"
        variant="danger"
        onConfirm={() =>
          pendingDelete?.type === 'DELETE_ANSWER' &&
          executeDeleteAnswer(pendingDelete.questionId)
        }
        onCancel={() => setPendingDelete(null)}
      />
    </div>
  );
}