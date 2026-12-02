/* Kissa Talk — Gemini Live API client (raw WebSocket) */
window.KT = window.KT || {};

(function () {
  const ENDPOINT = 'wss://generativelanguage.googleapis.com/ws/google.ai.generativelanguage.v1beta.GenerativeService.BidiGenerateContent';

  class LiveClient {
    /**
     * opts: { apiKey, model, voice, systemPrompt }
     * events (assign functions): onReady, onAudio(b64, rate), onUserText(chunk), onAiText(chunk),
     *   onTurnComplete, onInterrupted, onError(msg), onClose(info)
     */
    constructor(opts) {
      this.opts = opts;
      this.ws = null;
      this.ready = false;
      this.closedByUser = false;
      this.resumeHandle = null;
      this.reconnects = 0;
    }

    // Connect, locking speech recognition to the practice language when the model supports it.
    // If the model rejects the language setting, reconnect once without it.
    async connectSafe() {
      // Try with every option, then drop the optional ones (end tool, language lock) one by one.
      for (;;) {
        try {
          return await this.connect();
        } catch (err) {
          if (/API key|limit/i.test(err.message)) throw err;
          if (this.opts.pauseMs) {
            console.warn('Pause setting not accepted, retrying without it:', err.message);
            this.opts.pauseMs = 0;
            continue;
          }
          if (this.opts.endTool !== false) {
            console.warn('End tool not accepted, retrying without it:', err.message);
            this.opts.endTool = false;
            continue;
          }
          if (this.opts.languageCodes) {
            console.warn('Language lock not accepted, retrying without it:', err.message);
            this.opts.languageCodes = null;
            this.languageLockOff = true;
            continue;
          }
          throw err;
        }
      }
    }

    connect() {
      return new Promise((resolve, reject) => {
        let settled = false;
        const url = ENDPOINT + '?key=' + encodeURIComponent(this.opts.apiKey);
        const ws = new WebSocket(url);
        this.ws = ws;
        this.ready = false;

        ws.onopen = () => {
          const setup = {
            model: 'models/' + this.opts.model,
            generationConfig: {
              responseModalities: ['AUDIO'],
              speechConfig: { voiceConfig: { prebuiltVoiceConfig: { voiceName: this.opts.voice } } }
            },
            systemInstruction: { parts: [{ text: this.opts.systemPrompt }] },
            inputAudioTranscription: this.opts.languageCodes ? { languageCodes: this.opts.languageCodes } : {},
            outputAudioTranscription: {},
            contextWindowCompression: { slidingWindow: {} },
            sessionResumption: this.resumeHandle ? { handle: this.resumeHandle } : {}
          };
          if (this.opts.pauseMs) {
            // Wait longer before deciding the learner has finished (learners pause mid-sentence).
            setup.realtimeInputConfig = { automaticActivityDetection: {
              endOfSpeechSensitivity: 'END_SENSITIVITY_LOW',
              silenceDurationMs: this.opts.pauseMs
            } };
          }
          if (this.opts.endTool !== false) {
            setup.tools = [{ functionDeclarations: [{
              name: 'end_conversation',
              description: 'Ends the practice session. Call it only after both you and the learner have said goodbye (or the learner asked to stop), right after your one short final goodbye.'
            }] }];
          }
          ws.send(JSON.stringify({ setup }));
        };

        ws.onmessage = async (evt) => {
          let text = evt.data;
          if (text instanceof Blob) text = await text.text();
          else if (text instanceof ArrayBuffer) text = new TextDecoder().decode(text);
          let msg;
          try { msg = JSON.parse(text); } catch (e) { return; }

          if (msg.setupComplete) {
            this.ready = true;
            if (!settled) { settled = true; resolve(); }
            this.onReady && this.onReady();
            return;
          }
          if (msg.sessionResumptionUpdate && msg.sessionResumptionUpdate.newHandle) {
            this.resumeHandle = msg.sessionResumptionUpdate.newHandle;
          }
          if (msg.goAway) {
            // Server will close soon; we reconnect in onclose using the resume handle.
            this.goingAway = true;
          }
          if (msg.toolCall && msg.toolCall.functionCalls) {
            const responses = [];
            for (const fc of msg.toolCall.functionCalls) {
              let ok = true;
              if (fc.name === 'end_conversation') ok = this.onEndRequest ? this.onEndRequest() !== false : true;
              responses.push({ id: fc.id, name: fc.name, response: ok ? { result: 'ok' }
                : { result: 'not_ended', note: 'The learner has not said goodbye. Do not end or say goodbye; keep the conversation going.' } });
            }
            try { ws.send(JSON.stringify({ toolResponse: { functionResponses: responses } })); } catch (e) {}
          }
          const sc = msg.serverContent;
          if (sc) {
            if (sc.interrupted) this.onInterrupted && this.onInterrupted();
            if (sc.inputTranscription && sc.inputTranscription.text) {
              this.onUserText && this.onUserText(sc.inputTranscription.text);
            }
            if (sc.outputTranscription && sc.outputTranscription.text) {
              this.onAiText && this.onAiText(sc.outputTranscription.text);
            }
            if (sc.modelTurn && sc.modelTurn.parts) {
              for (const p of sc.modelTurn.parts) {
                if (p.inlineData && p.inlineData.data) {
                  const m = /rate=(\d+)/.exec(p.inlineData.mimeType || '');
                  this.onAudio && this.onAudio(p.inlineData.data, m ? parseInt(m[1], 10) : 24000);
                }
              }
            }
            if (sc.turnComplete) this.onTurnComplete && this.onTurnComplete();
          }
        };

        ws.onerror = () => {
          if (!settled) { settled = true; reject(new Error('Could not connect to Gemini. Check your internet connection and API key.')); }
        };

        ws.onclose = (evt) => {
          const wasReady = this.ready;
          this.ready = false;
          if (!settled) {
            settled = true;
            reject(new Error(explainClose(evt)));
            return;
          }
          if (this.closedByUser) return;
          // Unexpected close during a session: try to resume once or twice.
          if (wasReady && this.resumeHandle && this.reconnects < 3) {
            this.reconnects++;
            this.connect().catch(err => this.onError && this.onError(err.message));
            return;
          }
          this.onClose && this.onClose({ code: evt.code, reason: explainClose(evt) });
        };
      });
    }

    sendAudio(b64) {
      if (!this.ready || !this.ws || this.ws.readyState !== 1) return;
      this.ws.send(JSON.stringify({ realtimeInput: { audio: { data: b64, mimeType: 'audio/pcm;rate=16000' } } }));
    }

    // A text note to the model (e.g. "start the conversation", "time is almost up").
    sendNote(text) {
      if (!this.ws || this.ws.readyState !== 1) return;
      this.ws.send(JSON.stringify({
        clientContent: { turns: [{ role: 'user', parts: [{ text }] }], turnComplete: true }
      }));
    }

    close() {
      this.closedByUser = true;
      try {
        if (this.ws && this.ws.readyState === 1) this.ws.send(JSON.stringify({ realtimeInput: { audioStreamEnd: true } }));
      } catch (e) {}
      try { this.ws && this.ws.close(); } catch (e) {}
    }
  }

  function explainClose(evt) {
    const r = (evt && evt.reason) || '';
    if (/API key/i.test(r)) return 'Your Gemini API key was rejected. Please check it in Settings.';
    if (/quota|exceeded|rate/i.test(r)) return 'Gemini free-tier limit reached for now. Try again later, or switch the Live model in Settings.';
    if (/not found|not supported|model/i.test(r)) return 'This Live model is not available for your key. Try switching the Live model in Settings. (' + r + ')';
    if (r) return 'Connection closed: ' + r;
    return 'Connection closed (code ' + (evt ? evt.code : '?') + ').';
  }

  KT.LiveClient = LiveClient;
})();
