/* Kissa Talk — interface language follows the practice language (English UI / 日本語 UI) */
window.KT = window.KT || {};

(function () {
  const plural = (n, one, many) => n + ' ' + (n === 1 ? one : many);

  const D = {
    en: {
      tab_home: 'Talk', tab_review: 'Review', tab_journal: 'Journal', tab_settings: 'Settings',
      g_late: 'Still up', g_morning: 'Good morning', g_afternoon: 'Good afternoon', g_evening: 'Good evening',
      hello: (g, name) => name ? `${g}, <em>${name}</em>.` : `${g}.`,
      home_lede: 'Pour a cup, take a breath, and just talk. Mistakes are welcome here.',
      key_title: 'One small step first', key_body: 'Add your free Gemini API key in Settings to start talking →',
      voice_today: 'Voice today', this_week: 'This week', streak: 'Streak', min: 'min',
      days: n => (n === 1 ? 'day' : 'days'),
      practising: "Today I'm practising", start: 'Start a conversation',
      recent: 'Recent conversations', see_all: 'See all',
      recent_empty: 'Your conversations will gather here, like pages in a notebook.',
      units_short: (lang) => (lang === 'ja' ? 'chars' : 'words'),

      setup_title: 'Who would you like<br>to talk with?', begin_how: 'How should it begin?',
      let_start: 'Let them start', pick_topic: 'Pick a topic', custom_topic: '…or write your own topic',
      how_long: 'How long?', open: 'Open', min_n: n => n + ' min', pace: 'Pace',
      pace_auto: 'Adapt to me', pace_slow: 'Slow & simple', pace_natural: 'Natural',
      setup_tip: 'Tip: headphones make the conversation smoother. If you get stuck, tap <em>Hint</em> or just ask in Chinese.',
      begin: 'Begin',

      connecting: 'Connecting…', stuck: 'Stuck? Tap Hint, or just ask in Chinese:',
      subtitles: 'Subtitles', hint: 'Hint', mic_on: 'Mic on', muted: 'Muted', end: 'End',
      st_muted: 'Mic is muted', st_speaking: n => n + ' is speaking…', st_your_turn: 'Your turn — just speak',
      st_time_up: 'Time is up — finishing gently…', st_mic: 'Opening the microphone…', st_connecting: n => 'Connecting to ' + n + '…',
      hint_thinking: 'Thinking of something you could say…', tap_reveal: 'tap to reveal', you: 'You',
      confirm_end: 'End this conversation?',
      need_key_alert: 'Please add your Gemini API key in Settings first.',
      no_mic: 'This browser cannot use the microphone here. Please use Chrome, and open the app from https:// or by double-clicking index.html.',
      mic_fail: 'Microphone could not start: ',

      nicely_done: 'Nicely done.', done_lede: 'Every conversation counts. Here is what you just did.',
      with_name: (label, name) => label + ' · with ' + name,
      s_conv: 'Conversation', s_spoke: 'You spoke', s_units: lang => (lang === 'ja' ? 'Characters' : 'Words'),
      s_per_min: lang => (lang === 'ja' ? 'Chars' : 'Words') + ' / min', s_turns: 'Your turns', s_help: 'Help asked',
      s_avg: 'Avg / turn', s_longest: 'Longest', s_fillers: 'Fillers',
      transcript: 'Transcript', talk_again: 'Talk again', delete: 'Delete', confirm_delete: 'Delete this conversation?', no_transcript: 'No transcript.',

      r_title: 'Feedback report',
      r_desc: withPron => 'Get grammar fixes, more natural phrasing' + (withPron ? ', pronunciation notes' : '') + ' and new words from this conversation.',
      r_create: 'Create report', r_brewing: 'Brewing your feedback…', r_takes: 'This usually takes 10–30 seconds.',
      r_fail: 'The report could not be created', r_retry: 'Try again',
      r_feedback: 'Feedback', r_level: 'Level (est.)', r_focus: 'Next time, focus on',
      r_grammar: 'Grammar', r_natural: 'Sound more natural', r_pron: 'Pronunciation', r_words: 'New words &amp; phrases',
      r_saved: n => `✓ ${n} saved to your word book`,
      r_no_grammar: 'No grammar problems worth mentioning. Nice!', r_no_natural: 'Your phrasing sounded natural.',
      r_pron_ok: 'Your pronunciation was easy to understand.',
      r_pron_needs: 'Pronunciation feedback needs the recording, which is only available right after a conversation.',
      r_by: (m, a) => 'Report by ' + m + (a ? ' · with your recording' : ''),

      journal: 'Journal', journal_sub: (n, m) => `${plural(n, 'conversation', 'conversations')} · ${m} minutes in total`,
      journal_empty: 'Nothing here yet. Your first conversation is waiting.',

      settings: 'Settings', key_h: 'Gemini API key', key_desc: 'Free key from Google AI Studio. It is stored only on this device.',
      key_ph: 'Paste your key (AIza…)', show: 'Show', hide: 'Hide', how_key: 'How to get a free key (免費申請步驟)',
      key_steps: [
        'Open <a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> and sign in with your Google account.',
        'Accept the terms, then click <b>Create API key</b>.',
        'Copy the key and paste it above. No credit card is needed for the free tier.'],
      key_note: '注意：免費方案的對話內容可能會被 Google 用來改善產品。',
      test: 'Test connection', about: 'About you', your_name: 'Your name', background: 'Background',
      bg_note: '— used by Coworker, Interviewer and Client',
      bg_ph: 'Paste your background here (copy it from my-profile.txt in the app folder on your PC).',
      conversation: 'Conversation', partner_voice: 'Partner voice', voice_daily: 'A different voice every day', voice_always: v => 'Always ' + v,
      default_pace: 'Default pace', default_length: 'Default length', minutes_n: n => n + ' minutes',
      advanced: 'Advanced · AI models', models_note: 'Google renames models often. If a model stops working, change the name here.',
      live_model: 'Live (voice) model', hint_model: 'Hint model', report_model: 'Report model',
      mem_h: 'What partners remember',
      mem_desc: 'After each report, small things you shared (plans, trips…) are noted so partners can bring them up next time. Delete anything you like.',
      mem_check: 'Let partners remember past conversations', nothing_yet: 'Nothing yet.',
      data_h: 'Your data', data_desc: 'Saved on this device for now. Cloud sync arrives in Phase 4.', export: 'Export as JSON',
      save: 'Save', saved: 'Saved.', paste_first: 'Please paste your key first.', testing: 'Testing…',
      connected: m => '✓ Connected to ' + m + '. You are ready to talk.',

      review: 'Review', flashcards: 'Flashcards', due: 'due',
      words_in_book: (n, label) => `${plural(n, 'word', 'words')} in your ${label} word book`,
      start_review: 'Start review', caught_up: 'All caught up ✓', words_after: 'Words appear after your first report',
      talks: n => (n === 1 ? 'talk' : 'talks'), reports: 'reports',
      weekly_write: 'Write my weekly summary', weekly_update: 'Update weekly summary',
      weekly_need: 'Have a conversation with a report this week first.',
      level_h: 'Estimated speaking level', chart_title: (label, ja) => `${label} · ${ja ? 'JLPT-style' : 'CEFR'} estimate per report`,
      chart_one: 'One more report and your trend line will appear here.', chart_none: 'Your level estimates from each report will appear here.',
      show_table: 'Show as table', mistakes_h: 'Recurring mistakes',
      pattern_count: (c, s) => `${c}× · ${plural(s, 'talk', 'talks')}`,
      patterns_empty: 'Patterns appear after a few reports. Similar mistakes are grouped together.',
      wordbook: 'Word book', empty: 'Empty for now.', strength: 'Memory strength',
      went_well: 'Went well', to_fix: 'Patterns to fix', next_week: 'Next week', looking_back: 'Looking back on your week…',
      say_meaning: 'Say what it means, then tap to check', show_answer: 'Show answer',
      again: 'Again', soon: 'soon', good: 'Good', easy: 'Easy', in_days: d => (d === 1 ? '1 day' : d + ' days'),
      all_done: 'All done.', reviewed: n => `You reviewed ${plural(n, 'card', 'cards')}. They will come back right before you forget them.`,
      ago: s => s < 10 ? 'just now' : s < 60 ? s + 's ago' : s < 3600 ? Math.floor(s / 60) + ' min ago' : s < 86400 ? Math.floor(s / 3600) + ' h ago' : Math.floor(s / 86400) + ' d ago',
      chip_synced: a => 'Synced ' + a, chip_syncing: 'Syncing…', chip_error: 'Sync failed · tap to retry',
      chip_signin: 'Not synced · sign in', chip_tap: 'Tap to sync now', chip_stale: 'Last sync was a while ago · tap to sync',
      sync_h: 'Cloud sync', sync_desc: 'Sign in with Google to keep conversations, word book, memories and settings (including your API key) in sync between your phone and computer.',
      keep_talking: 'Keep talking ↺',
      persona_h: 'Partner personalities (private)', persona_note: 'Kept only on your devices and your private cloud sync — never uploaded to GitHub. Lines starting with [30%] are used in about 30% of conversations.', persona_ph: 'Personality, way of talking, your relationship…', persona_import: 'Load a personality file', persona_imported: n => '✓ Loaded ' + n + ' personalities. They apply from your next conversation.',
      wait_label: 'Wait for me when I pause', wait_note: '(how long a pause means you finished)', wait_normal: 'Normal (quick replies)', wait_long: 'Longer (recommended)', wait_longer: 'Much longer (lots of thinking time)',
      st_goodbye: 'Wrapping up — see you next time ☕',
      native_bg_text: 'Conversation in progress — mic stays on in the background',
      apk_tip: 'On Android, the app version keeps the mic on when the screen is off or you switch apps.', apk_dl: 'Download the APK',
      sync_signin: 'Sign in with Google', sync_signout: 'Sign out', sync_now: 'Sync now',
      sync_as: e => 'Signed in as ' + e, sync_last: t => 'Last synced: ' + t, sync_syncing: 'Syncing…', sync_never: 'Not synced yet',
      sync_unconfigured: 'Cloud sync is not set up yet (Firebase settings missing).',
      sync_local: 'Cloud sync works on the web version. Open https://leo88359.github.io/kissa-talk/ to sign in.',
      sync_signed_out: 'Not signed in. Data is saved on this device only.',
      import_btn: 'Import backup (JSON)', import_ok: (a, b) => `Imported: ${a} conversations, ${b} words.`, import_fail: 'Could not import: ',
      data_desc2: 'Export a backup, or import one (for example from the PC file version) to merge it into this device.',
      none_due: 'No cards are due right now.', back_review: 'Back to Review'
    },

    ja: {
      tab_home: '会話', tab_review: '復習', tab_journal: '記録', tab_settings: '設定',
      g_late: '夜ふかしですね', g_morning: 'おはようございます', g_afternoon: 'こんにちは', g_evening: 'こんばんは',
      hello: (g, name) => name ? `${g}、<em>${name}</em>さん。` : `${g}。`,
      home_lede: 'コーヒーでも飲みながら、気軽に話しましょう。まちがえても大丈夫です。',
      key_title: 'まずはひとつだけ準備を', key_body: '設定で無料の Gemini API キーを入れると、会話をはじめられます →',
      voice_today: '今日の声', this_week: '今週', streak: '連続', min: '分',
      days: () => '日',
      practising: '今日練習する言語', start: '会話をはじめる',
      recent: '最近の会話', see_all: 'すべて見る',
      recent_empty: 'ここに会話がたまっていきます。ノートのページのように。',
      units_short: (lang) => (lang === 'ja' ? '字' : '語'),

      setup_title: 'だれと<br>話しますか？', begin_how: 'はじめ方',
      let_start: '相手から話しかけてもらう', pick_topic: 'トピックを選ぶ', custom_topic: '…または自分でトピックを書く',
      how_long: '時間', open: '自由', min_n: n => n + '分', pace: 'スピード',
      pace_auto: '自動で合わせる', pace_slow: 'ゆっくり・やさしく', pace_natural: 'ナチュラル',
      setup_tip: 'ヒント：イヤホンを使うと会話がスムーズです。詰まったら<em>「ヒント」</em>をタップするか、中国語で聞いてみてください。',
      begin: 'はじめる',

      connecting: '接続中…', stuck: '詰まったら「ヒント」をタップ、または中国語で：',
      subtitles: '字幕', hint: 'ヒント', mic_on: 'マイクON', muted: 'ミュート中', end: '終了',
      st_muted: 'マイクがミュートになっています', st_speaking: n => n + 'が話しています…', st_your_turn: 'あなたの番です。どうぞ',
      st_time_up: '時間です。ゆっくり終わりましょう…', st_mic: 'マイクを準備しています…', st_connecting: n => n + 'につないでいます…',
      hint_thinking: '言えそうなことを考えています…', tap_reveal: 'タップで表示', you: 'あなた',
      confirm_end: 'この会話を終わりますか？',
      need_key_alert: '先に設定で Gemini API キーを入れてください。',
      no_mic: 'このブラウザではマイクが使えません。Chrome で、https:// のページか index.html をダブルクリックして開いてください。',
      mic_fail: 'マイクを起動できませんでした：',

      nicely_done: 'おつかれさまでした。', done_lede: 'どの会話も、ちゃんと力になっています。今回の記録です。',
      with_name: (label, name) => name + 'との会話',
      s_conv: '会話時間', s_spoke: '話した時間', s_units: lang => (lang === 'ja' ? '文字数' : '単語数'),
      s_per_min: lang => (lang === 'ja' ? '文字' : '語') + ' / 分', s_turns: '発話回数', s_help: 'ヘルプ',
      s_avg: '平均 / 回', s_longest: '最長', s_fillers: 'つなぎ言葉',
      transcript: '会話ログ', talk_again: 'もう一度話す', delete: '削除', confirm_delete: 'この会話を削除しますか？', no_transcript: '会話ログがありません。',

      r_title: 'フィードバック',
      r_desc: withPron => 'この会話から、文法の直し・自然な言い方' + (withPron ? '・発音のポイント' : '') + '・新しい単語をまとめます。',
      r_create: 'レポートを作る', r_brewing: 'フィードバックを淹れています…', r_takes: '10〜30秒ほどかかります。',
      r_fail: 'レポートを作れませんでした', r_retry: 'もう一度試す',
      r_feedback: 'フィードバック', r_level: 'レベル（推定）', r_focus: '次に意識すること',
      r_grammar: '文法', r_natural: 'もっと自然に', r_pron: '発音', r_words: '新しい単語・表現',
      r_saved: n => `✓ ${n}個を単語帳に保存しました`,
      r_no_grammar: '文法のミスはほとんどありませんでした。', r_no_natural: 'とても自然でした。',
      r_pron_ok: '発音は聞き取りやすかったです。',
      r_pron_needs: '発音のフィードバックには録音が必要なので、会話の直後だけ表示されます。',
      r_by: (m, a) => m + ' によるレポート' + (a ? '・録音あり' : ''),

      journal: '記録', journal_sub: (n, m) => `会話 ${n}回・合計 ${m}分`,
      journal_empty: 'まだ何もありません。最初の会話を待っています。',

      settings: '設定', key_h: 'Gemini API キー', key_desc: 'Google AI Studio の無料キーです。この端末にだけ保存されます。',
      key_ph: 'キーを貼り付け（AIza…）', show: '表示', hide: '隠す', how_key: '無料キーの取り方（免費申請步驟）',
      key_steps: [
        '<a href="https://aistudio.google.com/apikey" target="_blank" rel="noopener">aistudio.google.com/apikey</a> を開いて、Google アカウントでログインします。',
        '利用規約に同意して、<b>Create API key</b> をクリックします。',
        'キーをコピーして、上に貼り付けます。無料枠ならクレジットカードは不要です。'],
      key_note: '注意：免費方案的對話內容可能會被 Google 用來改善產品。',
      test: '接続をテスト', about: 'あなたについて', your_name: '名前', background: '経歴',
      bg_note: '— 同僚・面接官・病院の先生が使います',
      bg_ph: 'ここに経歴を貼り付けてください（PC のアプリフォルダにある my-profile.txt からコピー）。',
      conversation: '会話', partner_voice: '相手の声', voice_daily: '毎日ちがう声', voice_always: v => 'いつも ' + v,
      default_pace: 'スピード（初期設定）', default_length: '時間（初期設定）', minutes_n: n => n + '分',
      advanced: '詳細設定・AI モデル', models_note: 'Google はモデル名をよく変えます。動かなくなったら、ここで名前を変えてください。',
      live_model: '音声モデル（Live）', hint_model: 'ヒント用モデル', report_model: 'レポート用モデル',
      mem_h: '相手が覚えていること',
      mem_desc: 'レポートのあと、話してくれたちょっとしたこと（予定や旅行など）をメモして、次の会話で相手が話題にできるようにします。いつでも削除できます。',
      mem_check: '前の会話の内容を覚えてもらう', nothing_yet: 'まだありません。',
      data_h: 'データ', data_desc: 'いまはこの端末に保存されています。クラウド同期はフェーズ4で対応します。', export: 'JSON で書き出す',
      save: '保存', saved: '保存しました。', paste_first: 'まずキーを貼り付けてください。', testing: '確認中…',
      connected: m => '✓ ' + m + ' につながりました。会話できます。',

      review: '復習', flashcards: '単語カード', due: '枚',
      words_in_book: (n, label) => `${label}の単語帳：${n}語`,
      start_review: '復習をはじめる', caught_up: 'すべて完了 ✓', words_after: '最初のレポートのあとに単語が追加されます',
      talks: () => '回', reports: 'レポート',
      weekly_write: '今週のまとめを書く', weekly_update: '今週のまとめを更新',
      weekly_need: '今週、レポート付きの会話をすると作れます。',
      level_h: '話すレベル（推定）', chart_title: (label, ja) => `${label}・${ja ? 'JLPT 形式' : 'CEFR'}の推定（レポートごと）`,
      chart_one: 'あと1回レポートを作ると、グラフが表示されます。', chart_none: 'レポートごとの推定レベルがここに表示されます。',
      show_table: '表で見る', mistakes_h: 'よくあるミス',
      pattern_count: (c, s) => `${c}回・会話${s}回`,
      patterns_empty: 'レポートが何回か集まると表示されます。似ているミスはまとめて数えます。',
      wordbook: '単語帳', empty: 'まだ空です。', strength: '覚えている度合い',
      went_well: 'よかったこと', to_fix: '直したいクセ', next_week: '来週の目標', looking_back: '今週をふりかえっています…',
      say_meaning: '意味を言ってから、タップして確認', show_answer: '答えを見る',
      again: 'もう一回', soon: 'すぐ', good: 'できた', easy: '簡単', in_days: d => d + '日後',
      all_done: 'おわり！', reviewed: n => `${n}枚復習しました。忘れかけたころに、また出てきます。`,
      ago: s => s < 10 ? 'たった今' : s < 60 ? s + '秒前' : s < 3600 ? Math.floor(s / 60) + '分前' : s < 86400 ? Math.floor(s / 3600) + '時間前' : Math.floor(s / 86400) + '日前',
      chip_synced: a => '同期済み・' + a, chip_syncing: '同期しています…', chip_error: '同期に失敗・タップで再試行',
      chip_signin: '未同期・ログインする', chip_tap: 'タップで今すぐ同期', chip_stale: '前回の同期から時間がたっています・タップで同期',
      sync_h: 'クラウド同期', sync_desc: 'Google でログインすると、会話・単語帳・記憶・設定（API キーを含む）がスマホと PC で同期されます。',
      keep_talking: 'もっと話す ↺',
      persona_h: '会話相手の性格（非公開）', persona_note: 'この端末とあなたのクラウド同期にだけ保存され、GitHub には公開されません。[30%] で始まる行は、約 30% の会話でだけ使われます。', persona_ph: '性格、話し方、あなたとの関係…', persona_import: '性格ファイルを読み込む', persona_imported: n => '✓ ' + n + ' 件の性格を読み込みました。次の会話から反映されます。',
      wait_label: '話の途中で止まったときの待ち時間', wait_note: '（どのくらい黙ったら「話し終わった」とみなすか）', wait_normal: 'ふつう（すぐ返事）', wait_long: '長め（おすすめ）', wait_longer: 'かなり長め（じっくり考えたいとき）',
      st_goodbye: 'おしまい — またね ☕',
      native_bg_text: '会話中 — 画面オフでもマイクはオンのままです',
      apk_tip: 'Android ではアプリ版なら、画面オフや他のアプリに切り替えてもマイクが使えます。', apk_dl: 'APK をダウンロード',
      sync_signin: 'Google でログイン', sync_signout: 'ログアウト', sync_now: '今すぐ同期',
      sync_as: e => e + ' でログイン中', sync_last: t => '最終同期：' + t, sync_syncing: '同期しています…', sync_never: 'まだ同期していません',
      sync_unconfigured: 'クラウド同期はまだ設定されていません（Firebase の設定がありません）。',
      sync_local: 'クラウド同期は Web 版で使えます。https://leo88359.github.io/kissa-talk/ を開いてログインしてください。',
      sync_signed_out: 'ログインしていません。データはこの端末だけに保存されています。',
      import_btn: 'バックアップを読み込む（JSON）', import_ok: (a, b) => `読み込みました：会話 ${a}件・単語 ${b}語`, import_fail: '読み込めませんでした：',
      data_desc2: 'バックアップの書き出しと読み込みができます（PC のファイル版のデータを、この端末にまとめるときなど）。',
      none_due: 'いま復習するカードはありません。', back_review: '復習にもどる'
    }
  };

  KT.uiLang = function () {
    try { return (KT.store && KT.store.getSettings().lang) === 'ja' ? 'ja' : 'en'; } catch (e) { return 'en'; }
  };
  KT.locale = function () { return KT.uiLang() === 'ja' ? 'ja-JP' : 'en-GB'; };
  // KT.t('key') or KT.t('key', arg1, arg2) for function entries
  KT.t = function (key, ...args) {
    const d = D[KT.uiLang()];
    let v = d[key];
    if (v === undefined) v = D.en[key];
    if (v === undefined) return key;
    return typeof v === 'function' ? v(...args) : v;
  };
  // In the Japanese UI show only the Japanese part of titles like "Friend · 友達"
  KT.roleTitle = function (r) {
    const t = (r && r.title) || '';
    return KT.uiLang() === 'ja' && t.indexOf(' · ') > 0 ? t.split(' · ')[1] : t;
  };
  KT.I18N = D;
})();
