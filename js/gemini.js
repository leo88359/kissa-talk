/* Kissa Talk — Gemini text API (hints now; reports in Phase 2) */
window.KT = window.KT || {};

(function () {
  const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';

  async function generateJSON(apiKey, model, prompt) {
    const res = await fetch(BASE + encodeURIComponent(model) + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts: [{ text: prompt }] }],
        generationConfig: { responseMimeType: 'application/json', temperature: 0.7 }
      })
    });
    if (!res.ok) {
      let detail = '';
      try { detail = (await res.json()).error.message; } catch (e) {}
      if (res.status === 429) throw new Error('Free-tier limit reached for the text model. Try again in a minute.');
      throw new Error('Gemini text error ' + res.status + (detail ? ': ' + detail : ''));
    }
    const data = await res.json();
    const text = data && data.candidates && data.candidates[0] && data.candidates[0].content &&
      data.candidates[0].content.parts.map(p => p.text || '').join('');
    try { return JSON.parse(text); } catch (e) { throw new Error('Could not read the AI response.'); }
  }

  KT.getHints = async function (settings, transcript, roleTitle, lang) {
    const recent = transcript.slice(-8).map(t => (t.who === 'ai' ? 'Partner' : 'Learner') + ': ' + t.text).join('\n');
    const ja = lang === 'ja';
    const prompt = [
      ja
        ? 'A Taiwanese learner of Japanese (JLPT N2) is in a spoken free-talk conversation in Japanese with a "' + roleTitle + '" and is stuck.'
        : 'A Chinese-speaking English learner (around CEFR A2–B1) is in a spoken free-talk conversation with a "' + roleTitle + '" and is stuck.',
      'Here is the recent conversation:',
      recent || '(The conversation has just started.)',
      '',
      'Suggest exactly 3 different things the learner could say next, out loud, to keep the conversation going.',
      ja
        ? 'Make them natural spoken Japanese a real person would say (not textbook), short (max ~25 characters), with the right politeness level for this partner, and varied (e.g. an answer, a short detail, a question back).'
        : 'Make them natural spoken English, short (max ~15 words), easy to pronounce, and varied (e.g. an answer, a short story detail, a question back).',
      ja ? 'For each, give the full reading in hiragana, and a short Traditional Chinese meaning.' : 'Also give a short Traditional Chinese meaning for each.',
      ja ? 'Return JSON: {"hints":[{"text":"...","reading":"...","zh":"..."}]}' : 'Return JSON: {"hints":[{"text":"...","zh":"..."}]}'
    ].join('\n');
    const out = await generateJSON(settings.apiKey, settings.hintModel, prompt);
    return (out && out.hints) || [];
  };

  KT.generateJSON = generateJSON;
})();
