/**
 * ShapeLab UI Template — Floating Companion Mascot (Zero-Dependency Vanilla JS)
 * 6 estados SVG + Gaze Tracking + Modo Sussurro + Balão Contextual + Seletor de Voz Natural pt-BR.
 * Validado em: 3reinos.shapelab.ia.br e ReformAI (v2.20.20).
 *
 * Configure antes de carregar:
 *   window.SHAPELAB_COMPANION_CONFIG = {
 *     label: 'Assistente',
 *     storagePrefix: 'shapelab_companion',
 *     minTop: 88,
 *     hints: { default: { label: 'Dica', msg: 'Posso ajudar?', actions: [] } },
 *     onAsk: (query) => {}
 *   };
 */
(function () {
  'use strict';
  if (window.__SHAPELAB_COMPANION_READY__) return;
  window.__SHAPELAB_COMPANION_READY__ = true;

  const cfg = Object.assign({
    label: 'Assistente',
    storagePrefix: 'shapelab_companion',
    minTop: 88,
    hints: { default: { label: 'Dica Rápida', msg: 'Clique no mascote para conversar.', actions: [] } },
    onAsk: function () {}
  }, window.SHAPELAB_COMPANION_CONFIG || {});

  function pickBestPtBrVoice() {
    if (!('speechSynthesis' in window)) return null;
    const voices = window.speechSynthesis.getVoices() || [];
    const pt = voices.filter((v) => /^pt(-BR|_BR)?$/i.test(v.lang) || String(v.lang || '').toLowerCase().startsWith('pt'));
    if (!pt.length) return null;
    const prefs = [/francisca.*natural|online/i, /thalita.*natural|online/i, /antonio.*natural|online/i, /google portugu/i, /luciana|fernanda|vitoria|vitória/i, /natural|neural/i];
    for (const rx of prefs) {
      const hit = pt.find((v) => rx.test(v.name));
      if (hit) return hit;
    }
    return pt[0];
  }

  function cleanTextForSpeech(raw) {
    return String(raw || '')
      .replace(/\*\*(.*?)\*\*/g, '$1')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/[#*_~>•⚡✨🏛️📊🔒⚖️]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim()
      .slice(0, 650);
  }

  function clampPosition(left, top, width, height) {
    const margin = 16;
    const maxLeft = Math.max(margin, window.innerWidth - width - margin);
    const maxTop = Math.max(cfg.minTop, window.innerHeight - height - margin);
    return {
      left: Math.min(Math.max(margin, Math.round(left)), Math.round(maxLeft)),
      top: Math.min(Math.max(cfg.minTop, Math.round(top)), Math.round(maxTop))
    };
  }

  window.ShapeLabCompanionHelpers = {
    pickBestPtBrVoice,
    cleanTextForSpeech,
    clampPosition,
    speak(rawText, onState) {
      if (!('speechSynthesis' in window)) return;
      try {
        window.speechSynthesis.cancel();
        const u = new SpeechSynthesisUtterance(cleanTextForSpeech(rawText));
        u.lang = 'pt-BR';
        const best = pickBestPtBrVoice();
        if (best) u.voice = best;
        u.rate = 1.03;
        u.pitch = 1.02;
        u.onstart = () => onState && onState('speaking');
        u.onend = () => onState && onState('idle');
        u.onerror = () => onState && onState('idle');
        window.speechSynthesis.speak(u);
      } catch (_) {}
    }
  };
})();
