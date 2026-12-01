/* Kissa Talk — Gemini text API (hints now; reports in Phase 2) */
window.KT = window.KT || {};

(function () {
  const BASE = 'https://generativelanguage.googleapis.com/v1beta/models/';

  // prompt: string, or an array of parts (text / inlineData)
  async function generateJSON(apiKey, model, prompt, temperature) {
    const parts = typeof prompt === 'string' ? [{ text: prompt }] : prompt;
    const res = await fetch(BASE + encodeURIComponent(model) + ':generateContent', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        contents: [{ role: 'user', parts }],
        generationConfig: { responseMimeType: 'application/json', temperature: temperature == null ? 0.7 : temperature }
      })
    });
    if (!res.ok) {
      let detail = '';
      try { detail = (await res.json()).error.message; } catch (e) {}
      const err = new Error(res.status === 429
        ? 'Free-tier limit reached for the text model. Try again later.'
        : 'Gemini text error ' + res.status + (detail ? ': ' + detail : ''));
      err.status = res.status;
      throw err;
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


  /* ---------------- Phase 2: feedback report ---------------- */
  function reportPrompt(session, roleTitle, hasAudio) {
    const ja = session.lang === 'ja';
    const transcript = session.transcript.map(t => (t.who === 'ai' ? 'PARTNER' : 'LEARNER') + ': ' + t.text).join('\n');
    const L = [];
    L.push(ja
      ? 'You are a warm, expert Japanese speaking coach. The learner is Taiwanese (native Mandarin), around JLPT N2. They want natural, simple spoken Japanese that real people use, not textbook Japanese.'
      : 'You are a warm, expert English speaking coach. The learner is Taiwanese (native Mandarin), around CEFR A2–B1 (TOEIC ~600). They want to speak naturally and fluently.');
    L.push('They just had a spoken free-talk conversation with a "' + roleTitle + '"' + (session.topic ? ' about "' + session.topic + '"' : '') + '.');
    L.push('The transcript below was produced by automatic speech recognition, so it may contain recognition errors. Do NOT treat obvious recognition errors (wrong homophones, odd words that do not fit, text in the wrong language) as the learner\'s mistakes.');
    if (hasAudio) L.push('An audio recording of ONLY the learner\'s voice is attached. Use it for pronunciation feedback and to check what they really said.');
    L.push('');
    L.push('TRANSCRIPT');
    L.push(transcript);
    L.push('');
    L.push('Write a feedback report about the LEARNER\'s speech only.');
    L.push(ja
      ? 'FEEDBACK LANGUAGE: Write all explanations in simple, easy Japanese (around N3 level). Corrections and example sentences are in Japanese. When a point is hard to understand, add a short note in Traditional Chinese in the "zh" field; otherwise leave "zh" empty.'
      : 'FEEDBACK LANGUAGE: Write all explanations in simple, easy English (A2–B1 level). Corrections and example sentences are in English. When a point is hard to understand, add a short note in Traditional Chinese in the "zh" field; otherwise leave "zh" empty.');
    L.push('Be encouraging and specific. Focus on the most useful points; do not nitpick tiny things. Fewer, better items are best.');
    L.push('');
    L.push('Return JSON with exactly these keys:');
    L.push('{');
    L.push('  "summary": "2–3 encouraging sentences about how the conversation went",');
    L.push('  "strengths": ["1–3 specific things they did well"],');
    L.push('  "level": {"estimate": "' + (ja ? 'JLPT-style speaking level, e.g. N3, N3+, N2' : 'CEFR speaking level, e.g. A2+, B1') + '", "note": "one sentence why"},');
    L.push('  "grammar": [{"original": "what they said", "corrected": "corrected version", "explanation": "short why", "zh": "", "category": "one category from the list below"}],   // up to 6, most important first; [] if none');
    L.push('  "natural": [{"original": "what they said (grammatically OK but unnatural or stiff)", "better": "how a native speaker would say it", "explanation": "short why", "zh": "", "category": "one category from the list below"}],   // up to 6');
    L.push('  "pronunciation": [{"word": "word or phrase", "tip": "what to fix and how", "zh": ""}],   // up to 4' + (hasAudio ? '' : '; return [] because no audio was provided'));
    L.push('  "vocabulary": [{"term": "useful word or phrase", ' + (ja ? '"reading": "hiragana reading", ' : '') + '"meaning": "simple meaning in ' + (ja ? 'Japanese' : 'English') + '", "zh": "Traditional Chinese meaning", "example": "short natural example sentence"}],   // 3–6 items that would have helped in THIS conversation');
    L.push('  "hesitations": 0,   // estimated number of long pauses or fillers (' + (ja ? 'えっと, あの, うーん' : 'um, uh, like') + ') in the learner\'s speech');
    L.push('  "focus": "ONE concrete thing to focus on next time",');
    L.push('  "memories": ["0–4 short facts about the learner\'s life, plans or preferences that they shared in this conversation, written in English, e.g. \'Went to Arima Onsen with a friend last weekend\'. Only things a friend would remember. Nothing about health, money or other sensitive matters. [] if none"]');
    L.push('}');
    L.push('Mistake categories (use exactly one of these strings): ' + (ja
      ? '助詞, 活用・時制, 敬語・丁寧さ, 語彙の選び方, 語順, 文末表現, 自然な言い方, その他'
      : 'Verb tense, Articles (a/the), Prepositions, Plurals, Subject–verb agreement, Word order, Word choice, Missing words, Natural phrasing, Other'));
    L.push('Return only valid JSON (no comments).');
    return L.join('\n');
  }

  // Tries the report model first, then the hint model; with audio first, then without.
  KT.makeReport = async function (settings, session, roleTitle, wavB64) {
    const models = [settings.reportModel, settings.hintModel].filter((m, i, a) => m && a.indexOf(m) === i);
    let lastErr;
    for (const model of models) {
      const attempts = wavB64 ? [true, false] : [false];
      for (const withAudio of attempts) {
        const parts = [{ text: reportPrompt(session, roleTitle, withAudio) }];
        if (withAudio) parts.push({ inlineData: { mimeType: 'audio/wav', data: wavB64 } });
        try {
          const r = await generateJSON(settings.apiKey, model, parts, 0.4);
          r.model = model;
          r.usedAudio = withAudio;
          r.createdAt = new Date().toISOString();
          return r;
        } catch (err) {
          lastErr = err;
          if (err.status === 400 && withAudio) continue;      // audio rejected -> try text only
          if (err.status === 429 || err.status === 404 || err.status === 400) break; // next model
          if (!err.status) continue;
        }
      }
    }
    throw lastErr || new Error('Could not create the report.');
  };


  /* ---------------- Phase 3: weekly summary ---------------- */
  KT.makeWeekly = async function (settings, lang, data) {
    const ja = lang === 'ja';
    const prompt = [
      ja ? 'You are a warm Japanese speaking coach for a Taiwanese learner (around JLPT N2).'
         : 'You are a warm English speaking coach for a Taiwanese learner (around CEFR A2–B1).',
      'Here is their practice data for this week (JSON):',
      JSON.stringify(data),
      '',
      'Write a short weekly summary. ' + (ja
        ? 'Write in simple Japanese (N3 level). Add a short Traditional Chinese note in "zh" fields only for hard points.'
        : 'Write in simple English (A2–B1). Add a short Traditional Chinese note in "zh" fields only for hard points.'),
      'Be specific to their data, encouraging, and practical.',
      'Return JSON: {"headline": "one warm sentence about the week", "improved": ["1–3 things that got better or went well"], ' +
      '"patterns": [{"text": "a recurring mistake pattern and how to fix it", "zh": ""}], "nextWeek": [{"text": "1–3 concrete goals for next week", "zh": ""}]}'
    ].join('\n');
    const models = [settings.reportModel, settings.hintModel].filter((m, i, a) => m && a.indexOf(m) === i);
    let lastErr;
    for (const m of models) {
      try { const r = await generateJSON(settings.apiKey, m, prompt, 0.5); r.createdAt = new Date().toISOString(); r.model = m; return r; }
      catch (e) { lastErr = e; }
    }
    throw lastErr;
  };

  KT.generateJSON = generateJSON;
})();
