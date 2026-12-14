/* Ôn tập Từ mới Giáo trình (Q1–Q2) & Tạo Đề Luyện Nói (HSK 1–2) */
(function (global) {
  var B = global.ClassBilingual;
  var MASTERED_KEY = "cch_mastered_vocab_v1";

  var state = {
    activeTab: "vocab", // "vocab" | "speaking"
    bookFilter: "Q1", // "ALL" | "Q1" | "Q2"
    selectedLessonId: "rev-q1-b1",
    search: "",
    studyMode: "flashcard", // "flashcard" | "quiz" | "list"
    cardIndex: 0,
    isFlipped: false,
    shuffledOrder: null,
    // Quiz state
    quizIndex: 0,
    quizQuestions: [],
    quizAnswered: null,
    quizScore: 0,
    // Speaking generator state
    spLevel: "MIXED", // "MIXED" | "HSK 1" | "HSK 2"
    spTopicChoice: "RANDOM",
    spGrammarCount: 3,
    generatedTopic: null,
    generatedRules: [],
    usedRuleIds: {},
    revealedExamples: {},
    draftText: "",
    timerSeconds: 120,
    timerRunning: false
  };

  var timerInterval = null;

  function stopTimer() {
    if (timerInterval) {
      global.clearInterval(timerInterval);
      timerInterval = null;
    }
    state.timerRunning = false;
  }

  function loadMasteredMap() {
    try {
      var raw = global.localStorage.getItem(MASTERED_KEY);
      if (raw) {
        var parsed = JSON.parse(raw);
        if (parsed && typeof parsed === "object") return parsed;
      }
    } catch (e) {}
    return {};
  }

  function saveMasteredMap(map) {
    try {
      global.localStorage.setItem(MASTERED_KEY, JSON.stringify(map));
    } catch (e) {}
  }

  function wordKey(word) {
    return (word.zh || "") + "|" + (word.pinyin || "");
  }

  function shuffleArray(list) {
    var arr = list.slice();
    for (var i = arr.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var tmp = arr[i];
      arr[i] = arr[j];
      arr[j] = tmp;
    }
    return arr;
  }

  function getLessons(reviewBank) {
    return (reviewBank && Array.isArray(reviewBank.lessons)) ? reviewBank.lessons : [];
  }

  function getFilteredLessons(lessons) {
    if (state.bookFilter === "ALL") return lessons;
    return lessons.filter(function (item) {
      return item.book === state.bookFilter;
    });
  }

  function getActiveWords(lessons) {
    var filteredLessons = getFilteredLessons(lessons);
    var list = [];
    var seen = {};
    var targetLessons =
      state.selectedLessonId === "ALL"
        ? filteredLessons
        : filteredLessons.filter(function (l) {
            return l.id === state.selectedLessonId;
          });

    if (!targetLessons.length && filteredLessons.length) {
      targetLessons = [filteredLessons[0]];
      state.selectedLessonId = filteredLessons[0].id;
    }

    var query = B.normalizeSearch(state.search);

    targetLessons.forEach(function (lesson) {
      (lesson.words || []).forEach(function (word) {
        if (query) {
          var hay = B.normalizeSearch([word.zh, word.pinyin, word.vi, lesson.lesson, lesson.title].join(" "));
          if (hay.indexOf(query) === -1) return;
        }
        var key = lesson.id + "::" + word.zh;
        if (seen[key]) return;
        seen[key] = true;
        list.push({
          zh: word.zh,
          pinyin: word.pinyin,
          vi: word.vi,
          book: lesson.book,
          lesson: lesson.lesson,
          lessonTitle: lesson.title,
          lessonId: lesson.id
        });
      });
    });

    if (state.shuffledOrder && state.shuffledOrder.length === list.length) {
      return state.shuffledOrder.map(function (idx) {
        return list[idx];
      });
    }
    return list;
  }

  function buildQuizQuestions(activeWords, allLessons) {
    if (!activeWords.length) return [];
    var allPool = [];
    var poolSeen = {};
    allLessons.forEach(function (l) {
      (l.words || []).forEach(function (w) {
        var k = wordKey(w);
        if (!poolSeen[k]) {
          poolSeen[k] = true;
          allPool.push(w);
        }
      });
    });

    var base = shuffleArray(activeWords).slice(0, Math.min(12, activeWords.length));
    return base.map(function (target) {
      var distractors = shuffleArray(
        allPool.filter(function (candidate) {
          return candidate.vi !== target.vi && candidate.zh !== target.zh;
        })
      ).slice(0, 3);

      var options = shuffleArray([target].concat(distractors));
      return {
        target: target,
        options: options
      };
    });
  }

  function pickRandomSpeaking(reviewBank) {
    var sg = (reviewBank && reviewBank.speakingGenerator) || { topics: [], grammarRules: [] };
    var topics = sg.topics || [];
    var rules = sg.grammarRules || [];

    var levelFilteredTopics = topics.filter(function (t) {
      return state.spLevel === "MIXED" || t.level === state.spLevel;
    });
    if (!levelFilteredTopics.length) levelFilteredTopics = topics;

    var chosenTopic = null;
    if (state.spTopicChoice !== "RANDOM") {
      chosenTopic = topics.find(function (t) {
        return t.id === state.spTopicChoice;
      }) || null;
    }
    if (!chosenTopic && levelFilteredTopics.length) {
      var prevId = state.generatedTopic ? state.generatedTopic.id : "";
      var pool = levelFilteredTopics.length > 1
        ? levelFilteredTopics.filter(function (t) { return t.id !== prevId; })
        : levelFilteredTopics;
      chosenTopic = pool[Math.floor(Math.random() * pool.length)];
    }

    var rulePool = rules.filter(function (r) {
      if (state.spLevel === "MIXED") return true;
      return r.level === state.spLevel;
    });
    if (rulePool.length < state.spGrammarCount) {
      rulePool = rules;
    }

    var count = Math.min(state.spGrammarCount, rulePool.length);
    state.generatedTopic = chosenTopic;
    state.generatedRules = shuffleArray(rulePool).slice(0, count);
    state.usedRuleIds = {};
    state.revealedExamples = {};
  }

  function formatTimer(seconds) {
    var m = Math.floor(seconds / 60);
    var s = seconds % 60;
    return (m < 10 ? "0" : "") + m + ":" + (s < 10 ? "0" : "") + s;
  }

  function renderVocabSection(reviewBank, formLinks) {
    var lessons = getLessons(reviewBank);
    var filteredLessons = getFilteredLessons(lessons);
    var activeWords = getActiveWords(lessons);
    var masteredMap = loadMasteredMap();

    var selectedLessonObj =
      state.selectedLessonId !== "ALL"
        ? lessons.find(function (l) {
            return l.id === state.selectedLessonId;
          })
        : null;

    var masteredCount = activeWords.filter(function (w) {
      return Boolean(masteredMap[wordKey(w)]);
    }).length;
    var pct = activeWords.length ? Math.round((masteredCount / activeWords.length) * 100) : 0;

    var bookTabs = [
      { id: "Q1", label: "Quyển 1 (Bài 1–15)" },
      { id: "Q2", label: "Quyển 2 (Bài 1–15)" },
      { id: "ALL", label: "Cả 2 quyển (" + lessons.length + " bài)" }
    ];

    var modeTabs = [
      { id: "flashcard", label: "Thẻ ghi nhớ (Flashcard)" },
      { id: "quiz", label: "Trắc nghiệm 4 đáp án" },
      { id: "list", label: "Danh sách từ vựng" }
    ];

    var lessonOptionsHtml =
      '<option value="ALL"' + (state.selectedLessonId === "ALL" ? " selected" : "") + ">Tất cả các bài trong mục đang chọn</option>" +
      filteredLessons
        .map(function (l) {
          var selected = l.id === state.selectedLessonId ? " selected" : "";
          return (
            '<option value="' + B.escapeHtml(l.id) + '"' + selected + ">" +
            B.escapeHtml(l.book + " · " + l.lesson + " — " + l.title + " (" + (l.words || []).length + " từ)") +
            "</option>"
          );
        })
        .join("");

    var bodyHtml = "";
    if (!activeWords.length) {
      bodyHtml =
        '<div class="empty-state">' +
        '  <div class="zh-display" style="font-size:2rem; color:var(--cinnabar);">空</div>' +
        "  <p>Không tìm thấy từ mới nào khớp bộ lọc hiện tại.</p>" +
        "</div>";
    } else if (state.studyMode === "flashcard") {
      if (state.cardIndex >= activeWords.length) state.cardIndex = 0;
      var card = activeWords[state.cardIndex];
      var isMastered = Boolean(masteredMap[wordKey(card)]);

      bodyHtml =
        '<div class="rev-flashcard-stage">' +
        '  <div class="rev-card-meta">' +
        '    <span class="tag tag-indigo">' + B.escapeHtml(card.book + " · " + card.lesson) + "</span>" +
        '    <span class="text-muted" style="font-size:0.88rem;">Thẻ ' + (state.cardIndex + 1) + " / " + activeWords.length + "</span>" +
        (isMastered ? '<span class="tag tag-jade">✓ Đã thuộc</span>' : '<span class="tag">Đang ôn</span>') +
        "  </div>" +
        '  <div class="rev-flashcard' + (state.isFlipped ? " is-flipped" : "") + '" id="rev-flashcard-btn" role="button" tabindex="0" aria-label="Nhấn để lật thẻ từ vựng">' +
        '    <div class="rev-flashcard-front">' +
        '      <div class="rev-card-hint">Nhấn vào thẻ để xem Pinyin &amp; Nghĩa tiếng Việt</div>' +
        '      <div class="rev-card-hanzi zh-display">' + B.escapeHtml(card.zh) + "</div>" +
        '      <div class="rev-card-speak-wrap">' + B.renderSpeakButton(card.zh, "Nghe phát âm " + card.zh) + "</div>" +
        "    </div>" +
        (state.isFlipped
          ? '<div class="rev-flashcard-back">' +
            '  <div class="rev-card-pinyin pinyin-text">' + B.escapeHtml(card.pinyin) + "</div>" +
            '  <div class="rev-card-vi">' + B.escapeHtml(card.vi) + "</div>" +
            '  <div class="rev-card-lesson-note">' + B.escapeHtml(card.lessonTitle) + "</div>" +
            "</div>"
          : "") +
        "  </div>" +
        '  <div class="rev-card-controls">' +
        '    <button type="button" class="btn btn-secondary btn-sm" id="rev-prev-btn">← Từ trước</button>' +
        '    <button type="button" class="btn btn-secondary btn-sm" id="rev-flip-btn">' + (state.isFlipped ? "Ẩn nghĩa" : "Lật xem nghĩa") + "</button>" +
        '    <button type="button" class="btn ' + (isMastered ? "btn-primary" : "btn-secondary") + ' btn-sm" id="rev-master-btn">' + (isMastered ? "✓ Đã thuộc (Bỏ đánh dấu)" : "✓ Đánh dấu đã thuộc") + "</button>" +
        '    <button type="button" class="btn btn-secondary btn-sm" id="rev-shuffle-btn">🔀 Trộn thẻ</button>' +
        '    <button type="button" class="btn btn-primary btn-sm" id="rev-next-btn">Từ tiếp →</button>' +
        "  </div>" +
        "</div>";
    } else if (state.studyMode === "quiz") {
      if (!state.quizQuestions.length) {
        state.quizQuestions = buildQuizQuestions(activeWords, lessons);
        state.quizIndex = 0;
        state.quizAnswered = null;
        state.quizScore = 0;
      }

      if (state.quizIndex >= state.quizQuestions.length) {
        var totalQ = state.quizQuestions.length;
        bodyHtml =
          '<div class="surface-card rev-quiz-summary">' +
          '  <span class="tag tag-jade">Hoàn thành lượt ôn</span>' +
          '  <h3 style="margin:0.65rem 0 0.35rem;">Kết quả: ' + state.quizScore + " / " + totalQ + " câu đúng</h3>" +
          '  <p class="text-muted" style="margin:0 0 1rem;">Tiếp tục luyện lại để ghi nhớ chắc chắn hơn nhé.</p>' +
          '  <button type="button" class="btn btn-primary" id="rev-quiz-restart">Làm lượt trắc nghiệm mới</button>' +
          "</div>";
      } else {
        var q = state.quizQuestions[state.quizIndex];
        var optionsHtml = q.options
          .map(function (opt, idx) {
            var cls = "rev-quiz-option";
            if (state.quizAnswered !== null) {
              if (opt.zh === q.target.zh && opt.vi === q.target.vi) {
                cls += " is-correct";
              } else if (idx === state.quizAnswered) {
                cls += " is-wrong";
              }
            }
            return (
              '<button type="button" class="' + cls + '" data-quiz-idx="' + idx + '"' +
              (state.quizAnswered !== null ? " disabled" : "") + ">" +
              '  <span class="rev-quiz-letter">' + String.fromCharCode(65 + idx) + "</span>" +
              '  <span>' + B.escapeHtml(opt.vi) + "</span>" +
              "</button>"
            );
          })
          .join("");

        bodyHtml =
          '<div class="surface-card rev-quiz-box">' +
          '  <div class="rev-card-meta">' +
          '    <span class="tag tag-indigo">Câu ' + (state.quizIndex + 1) + " / " + state.quizQuestions.length + "</span>" +
          '    <span class="tag tag-jade">Điểm: ' + state.quizScore + "</span>" +
          "  </div>" +
          '  <div class="rev-quiz-prompt">' +
          '    <div class="zh-display rev-quiz-zh">' + B.escapeHtml(q.target.zh) + "</div>" +
          '    <div class="rev-quiz-sub">' +
          (state.quizAnswered !== null
            ? '<span class="pinyin-text">' + B.escapeHtml(q.target.pinyin) + "</span> · "
            : '<span class="text-muted">Chọn nghĩa tiếng Việt đúng · </span>') +
          B.renderSpeakButton(q.target.zh, "Nghe phát âm") +
          "    </div>" +
          "  </div>" +
          '  <div class="rev-quiz-grid">' + optionsHtml + "</div>" +
          (state.quizAnswered !== null
            ? '<div class="rev-quiz-next-row"><button type="button" class="btn btn-primary" id="rev-quiz-next">Câu tiếp theo →</button></div>'
            : "") +
          "</div>";
      }
    } else {
      var listRowsHtml = activeWords
        .map(function (w) {
          var mastered = Boolean(masteredMap[wordKey(w)]);
          return (
            '<div class="rev-word-row' + (mastered ? " is-mastered" : "") + '">' +
            '  <div class="rev-word-main">' +
            '    <span class="zh-display rev-word-zh">' + B.escapeHtml(w.zh) + "</span>" +
            '    <span class="pinyin-text rev-word-pinyin">' + B.escapeHtml(w.pinyin) + "</span>" +
            B.renderSpeakButton(w.zh, "Nghe " + w.zh) +
            "  </div>" +
            '  <div class="rev-word-vi">' + B.escapeHtml(w.vi) + "</div>" +
            '  <div class="rev-word-actions">' +
            '    <span class="tag">' + B.escapeHtml(w.book + " · " + w.lesson) + "</span>" +
            '    <button type="button" class="btn btn-sm ' + (mastered ? "btn-primary" : "btn-secondary") + '" data-toggle-word="' + B.escapeHtml(wordKey(w)) + '">' +
            (mastered ? "✓ Đã thuộc" : "Đánh dấu") +
            "</button>" +
            "  </div>" +
            "</div>"
          );
        })
        .join("");

      bodyHtml = '<div class="rev-word-list">' + listRowsHtml + "</div>";
    }

    var formCtaHtml = selectedLessonObj && selectedLessonObj.formUrl
      ? '<a href="' + B.escapeHtml(selectedLessonObj.formUrl) + '" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm">Làm Google Form ' + B.escapeHtml(selectedLessonObj.lesson) + " ↗</a>"
      : '<a href="#form-links" class="btn btn-secondary btn-sm">Mở kho Bài tập Link Q1–Q2 →</a>';

    return (
      '<section class="surface-card" style="padding:1.25rem; margin-bottom:1.25rem;">' +
      '  <div class="rev-filter-top">' +
      '    <div class="filter-pills" role="group" aria-label="Chọn quyển giáo trình">' +
      bookTabs
        .map(function (t) {
          return '<button type="button" class="filter-pill' + (state.bookFilter === t.id ? " is-active" : "") + '" data-rev-book="' + t.id + '">' + t.label + "</button>";
        })
        .join("") +
      "    </div>" +
      '    <div class="rev-lesson-cta">' + formCtaHtml + "</div>" +
      "  </div>" +
      '  <div class="toolbar" style="margin-top:0.9rem; margin-bottom:0.85rem;">' +
      '    <select id="rev-lesson-select" class="rev-select" aria-label="Chọn bài học">' + lessonOptionsHtml + "</select>" +
      '    <div class="search-box">' +
      '      <span class="search-icon" aria-hidden="true">🔍</span>' +
      '      <input id="rev-search-input" type="search" value="' + B.escapeHtml(state.search) + '" placeholder="Tìm nhanh chữ Hán, pinyin hoặc nghĩa tiếng Việt..." />' +
      "    </div>" +
      "  </div>" +
      '  <div class="rev-mode-bar">' +
      '    <div class="filter-pills" role="group" aria-label="Chế độ ôn tập">' +
      modeTabs
        .map(function (m) {
          return '<button type="button" class="filter-pill' + (state.studyMode === m.id ? " is-active" : "") + '" data-rev-mode="' + m.id + '">' + m.label + "</button>";
        })
        .join("") +
      "    </div>" +
      '    <div class="rev-progress-box">' +
      '      <span>Đã thuộc <strong>' + masteredCount + "/" + activeWords.length + "</strong> (" + pct + "%)</span>" +
      '      <div class="rev-progress-track"><div class="rev-progress-fill" style="width:' + pct + '%"></div></div>' +
      "    </div>" +
      "  </div>" +
      "</section>" +
      bodyHtml
    );
  }

  function renderSpeakingSection(reviewBank) {
    var sg = (reviewBank && reviewBank.speakingGenerator) || { topics: [], grammarRules: [] };
    var topics = sg.topics || [];
    if (!state.generatedTopic && topics.length) {
      pickRandomSpeaking(reviewBank);
    }

    var levelOptions = [
      { id: "MIXED", label: "HSK 1 & HSK 2" },
      { id: "HSK 1", label: "Chỉ HSK 1" },
      { id: "HSK 2", label: "Chỉ HSK 2" }
    ];

    var topicOptionsHtml =
      '<option value="RANDOM"' + (state.spTopicChoice === "RANDOM" ? " selected" : "") + ">🎲 Chọn chủ đề ngẫu nhiên theo trình độ</option>" +
      topics
        .filter(function (t) {
          return state.spLevel === "MIXED" || t.level === state.spLevel;
        })
        .map(function (t) {
          var sel = state.spTopicChoice === t.id ? " selected" : "";
          return '<option value="' + B.escapeHtml(t.id) + '"' + sel + ">" + B.escapeHtml("[" + t.level + "] " + t.titleVi + " · " + t.titleZh) + "</option>";
        })
        .join("");

    var topic = state.generatedTopic;
    var rules = state.generatedRules || [];

    var generatedHtml = "";
    if (!topic) {
      generatedHtml = '<div class="empty-state">Chưa có dữ liệu đề nói HSK 1–2.</div>';
    } else {
      var rulesHtml = rules
        .map(function (r, idx) {
          var isUsed = Boolean(state.usedRuleIds[r.id]);
          var isOpen = Boolean(state.revealedExamples[r.id]);
          return (
            '<article class="rev-grammar-card' + (isUsed ? " is-used" : "") + '">' +
            '  <div class="rev-grammar-head">' +
            '    <div>' +
            '      <span class="tag tag-gold">Yêu cầu #' + (idx + 1) + " · " + B.escapeHtml(r.level) + "</span>" +
            '      <h4 class="rev-grammar-name">' + B.escapeHtml(r.name) + "</h4>" +
            "    </div>" +
            '    <button type="button" class="btn btn-sm ' + (isUsed ? "btn-primary" : "btn-secondary") + '" data-sp-used="' + B.escapeHtml(r.id) + '">' +
            (isUsed ? "✓ Đã áp dụng" : "Đánh dấu đã dùng") +
            "</button>" +
            "  </div>" +
            '  <div class="rev-grammar-pattern">' + B.escapeHtml(r.pattern) + "</div>" +
            '  <p class="rev-grammar-desc">' + B.escapeHtml(r.explanation) + "</p>" +
            '  <div class="rev-grammar-example-bar">' +
            '    <button type="button" class="btn btn-secondary btn-sm" data-sp-example="' + B.escapeHtml(r.id) + '">' +
            (isOpen ? "Ẩn câu mẫu" : "Xem câu mẫu gợi ý") +
            "</button>" +
            "  </div>" +
            (isOpen && r.example
              ? '<div class="rev-grammar-example">' +
                '  <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">' +
                '    <span class="zh-display" style="font-size:1.15rem; font-weight:700;">' + B.escapeHtml(r.example.zh) + "</span>" +
                B.renderSpeakButton(r.example.zh, "Nghe câu mẫu") +
                "  </div>" +
                '  <div class="pinyin-text" style="font-size:0.88rem;">' + B.escapeHtml(r.example.pinyin) + "</div>" +
                '  <div class="text-muted" style="font-size:0.88rem;">' + B.escapeHtml(r.example.vi) + "</div>" +
                "</div>"
              : "") +
            "</article>"
          );
        })
        .join("");

      var vocabHtml = (topic.vocab || [])
        .map(function (v) {
          return (
            '<div class="rev-vocab-chip">' +
            '  <span class="zh-display" style="font-weight:700;">' + B.escapeHtml(v.zh) + "</span>" +
            '  <span class="pinyin-text" style="font-size:0.82rem;">' + B.escapeHtml(v.pinyin) + "</span>" +
            '  <span class="text-muted" style="font-size:0.82rem;">' + B.escapeHtml(v.vi) + "</span>" +
            B.renderSpeakButton(v.zh, "Nghe từ " + v.zh) +
            "</div>"
          );
        })
        .join("");

      var usedCount = rules.filter(function (r) { return Boolean(state.usedRuleIds[r.id]); }).length;

      generatedHtml =
        '<div class="rev-speaking-result">' +
        '  <section class="surface-card rev-prompt-card">' +
        '    <div class="rev-prompt-head">' +
        '      <div>' +
        '        <span class="tag tag-cinnabar">' + B.escapeHtml(topic.level) + " · Đề nói ngẫu nhiên</span>" +
        '        <h2 class="rev-prompt-title">' + B.escapeHtml(topic.titleVi) + ' <span class="zh-display">' + B.escapeHtml(topic.titleZh) + "</span></h2>" +
        '        <div class="pinyin-text" style="font-size:0.9rem;">' + B.escapeHtml(topic.pinyin) + "</div>" +
        "      </div>" +
        '      <div class="rev-timer-box">' +
        '        <span class="rev-timer-display" id="rev-timer-val">' + formatTimer(state.timerSeconds) + "</span>" +
        '        <div class="rev-timer-btns">' +
        '          <button type="button" class="btn btn-primary btn-sm" id="rev-timer-toggle">' + (state.timerRunning ? "⏸ Tạm dừng" : "▶ Bắt đầu 2 phút") + "</button>" +
        '          <button type="button" class="btn btn-secondary btn-sm" id="rev-timer-reset">↺ Đặt lại</button>' +
        "        </div>" +
        "      </div>" +
        "    </div>" +
        '    <div class="rev-prompt-body">' +
        '      <p class="rev-prompt-vi">' + B.escapeHtml(topic.promptVi) + "</p>" +
        '      <div class="rev-prompt-zh-box">' +
        '        <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">' +
        '          <span class="zh-display" style="font-size:1.18rem; font-weight:700;">' + B.escapeHtml(topic.promptZh) + "</span>" +
        B.renderSpeakButton(topic.promptZh, "Nghe đề bài tiếng Trung") +
        "        </div>" +
        '        <div class="pinyin-text" style="font-size:0.86rem; margin-top:0.2rem;">' + B.escapeHtml(topic.promptPinyin) + "</div>" +
        "      </div>" +
        "    </div>" +
        "  </section>" +
        '  <section class="surface-card" style="padding:1.25rem; margin-top:1rem;">' +
        '    <div class="section-head" style="margin-bottom:0.85rem;">' +
        '      <div>' +
        '        <h3 style="margin:0;">Cấu trúc ngữ pháp bắt buộc trong bài nói <span class="zh-display">必用语法</span></h3>' +
        '        <p class="text-muted" style="margin:0.2rem 0 0; font-size:0.9rem;">Cố gắng lồng ghép đầy đủ ' + rules.length + " cấu trúc dưới đây vào đoạn văn của bạn (" + usedCount + "/" + rules.length + " đã dùng).</p>" +
        "      </div>" +
        '      <button type="button" class="btn btn-secondary btn-sm" id="rev-reroll-grammar">🔄 Đổi bộ ngữ pháp khác</button>' +
        "    </div>" +
        '    <div class="rev-grammar-grid">' + rulesHtml + "</div>" +
        "  </section>" +
        '  <section class="surface-card" style="padding:1.25rem; margin-top:1rem;">' +
        '    <h3 style="margin:0 0 0.65rem;">Từ vựng gợi ý theo chủ đề <span class="zh-display">常用词汇</span></h3>' +
        '    <div class="rev-vocab-chips">' + vocabHtml + "</div>" +
        '    <div class="rev-draft-area">' +
        '      <div style="display:flex; justify-content:space-between; align-items:center; gap:0.75rem; flex-wrap:wrap; margin-bottom:0.45rem;">' +
        '        <label for="rev-speaking-draft" style="font-weight:700;">Nháp dàn ý / Đoạn văn tiếng Trung (để đọc thử TTS)</label>' +
        '        <button type="button" class="btn btn-secondary btn-sm" id="rev-speak-draft">🔊 Đọc đoạn văn vừa viết</button>' +
        "      </div>" +
        '      <textarea id="rev-speaking-draft" rows="4" placeholder="Ví dụ: 大家好，我叫... 今天我想说说... 在图书馆我常常学习汉语...">' + B.escapeHtml(state.draftText) + "</textarea>" +
        "    </div>" +
        "  </section>" +
        "</div>";
    }

    return (
      '<section class="surface-card" style="padding:1.25rem; margin-bottom:1.25rem;">' +
      '  <div class="rev-sp-controls">' +
      '    <div class="filter-pills" role="group" aria-label="Trình độ HSK">' +
      levelOptions
        .map(function (lv) {
          return '<button type="button" class="filter-pill' + (state.spLevel === lv.id ? " is-active" : "") + '" data-sp-level="' + lv.id + '">' + lv.label + "</button>";
        })
        .join("") +
      "    </div>" +
      '    <div class="rev-sp-selects">' +
      '      <select id="rev-sp-topic-select" class="rev-select" aria-label="Chọn chủ đề nói">' + topicOptionsHtml + "</select>" +
      '      <select id="rev-sp-count-select" class="rev-select" aria-label="Số cấu trúc ngữ pháp">' +
      [2, 3, 4]
        .map(function (n) {
          return '<option value="' + n + '"' + (state.spGrammarCount === n ? " selected" : "") + ">Yêu cầu " + n + " cấu trúc ngữ pháp</option>";
        })
        .join("") +
      "      </select>" +
      '      <button type="button" class="btn btn-primary" id="rev-generate-btn">🎲 Tạo đề nói ngẫu nhiên</button>' +
      "    </div>" +
      "  </div>" +
      "</section>" +
      generatedHtml
    );
  }

  function render(container, data, initialParam) {
    stopTimer();
    var reviewBank = (data && data.reviewBank) || { lessons: [], speakingGenerator: { topics: [], grammarRules: [] } };
    var formLinks = (data && data.formLinks) || {};

    if (initialParam === "speaking") {
      state.activeTab = "speaking";
    } else if (initialParam) {
      var matchedLesson = getLessons(reviewBank).find(function (l) {
        return l.id === initialParam;
      });
      if (matchedLesson) {
        state.activeTab = "vocab";
        state.bookFilter = matchedLesson.book;
        state.selectedLessonId = matchedLesson.id;
        state.cardIndex = 0;
        state.isFlipped = false;
        state.shuffledOrder = null;
        state.quizQuestions = [];
      }
    }

    function paint() {
      container.innerHTML =
        '<div class="container">' +
        '  <div class="page-header">' +
        '    <div class="breadcrumb"><a href="#home">Trang chủ</a> / <span>Ôn tập</span></div>' +
        '    <div class="page-header-row">' +
        "      <div>" +
        '        <h1>Ôn tập Từ mới &amp; Luyện nói <span class="zh-display">复习与口语练习</span></h1>' +
        '        <p class="lead">Hệ thống hóa từ vựng theo bài học Quyển 1–2 (từ kho bài tập giáo trình) và tạo đề nói ngẫu nhiên chuẩn HSK 1–2 kèm cấu trúc ngữ pháp bắt buộc.</p>' +
        "      </div>" +
        '      <div class="filter-pills" role="tablist">' +
        '        <button type="button" class="filter-pill' + (state.activeTab === "vocab" ? " is-active" : "") + '" data-main-tab="vocab">📖 Ôn tập Từ mới (Q1–Q2)</button>' +
        '        <button type="button" class="filter-pill' + (state.activeTab === "speaking" ? " is-active" : "") + '" data-main-tab="speaking">🎙️ Tạo Đề Luyện nói (HSK 1–2)</button>' +
        "      </div>" +
        "    </div>" +
        "  </div>" +
        (state.activeTab === "vocab" ? renderVocabSection(reviewBank, formLinks) : renderSpeakingSection(reviewBank)) +
        "</div>";

      bindEvents(paint, reviewBank);
    }

    paint();
  }

  function bindEvents(paint, reviewBank) {
    var container = global.document.getElementById("app");
    if (!container) return;

    container.querySelectorAll("[data-main-tab]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        stopTimer();
        state.activeTab = btn.getAttribute("data-main-tab");
        paint();
      });
    });

    // Vocab events
    container.querySelectorAll("[data-rev-book]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.bookFilter = btn.getAttribute("data-rev-book");
        var lessons = getFilteredLessons(getLessons(reviewBank));
        state.selectedLessonId = lessons.length ? lessons[0].id : "ALL";
        state.cardIndex = 0;
        state.isFlipped = false;
        state.shuffledOrder = null;
        state.quizQuestions = [];
        paint();
      });
    });

    var lessonSelect = container.querySelector("#rev-lesson-select");
    if (lessonSelect) {
      lessonSelect.addEventListener("change", function () {
        state.selectedLessonId = lessonSelect.value;
        state.cardIndex = 0;
        state.isFlipped = false;
        state.shuffledOrder = null;
        state.quizQuestions = [];
        paint();
      });
    }

    var searchInput = container.querySelector("#rev-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.search = searchInput.value;
        state.cardIndex = 0;
        state.isFlipped = false;
        state.shuffledOrder = null;
        state.quizQuestions = [];
        paint();
        var nextInput = container.querySelector("#rev-search-input");
        if (nextInput) {
          nextInput.focus();
          nextInput.setSelectionRange(nextInput.value.length, nextInput.value.length);
        }
      });
    }

    container.querySelectorAll("[data-rev-mode]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.studyMode = btn.getAttribute("data-rev-mode");
        state.isFlipped = false;
        if (state.studyMode === "quiz") {
          state.quizQuestions = [];
        }
        paint();
      });
    });

    var lessons = getLessons(reviewBank);
    var activeWords = getActiveWords(lessons);

    var flashcardBtn = container.querySelector("#rev-flashcard-btn");
    if (flashcardBtn) {
      flashcardBtn.addEventListener("click", function (ev) {
        if (ev.target && ev.target.closest("[data-speak-zh]")) return;
        state.isFlipped = !state.isFlipped;
        paint();
      });
      flashcardBtn.addEventListener("keydown", function (ev) {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          state.isFlipped = !state.isFlipped;
          paint();
        }
      });
    }

    var flipBtn = container.querySelector("#rev-flip-btn");
    if (flipBtn) {
      flipBtn.addEventListener("click", function () {
        state.isFlipped = !state.isFlipped;
        paint();
      });
    }

    var prevBtn = container.querySelector("#rev-prev-btn");
    if (prevBtn && activeWords.length) {
      prevBtn.addEventListener("click", function () {
        state.cardIndex = (state.cardIndex - 1 + activeWords.length) % activeWords.length;
        state.isFlipped = false;
        paint();
      });
    }

    var nextBtn = container.querySelector("#rev-next-btn");
    if (nextBtn && activeWords.length) {
      nextBtn.addEventListener("click", function () {
        state.cardIndex = (state.cardIndex + 1) % activeWords.length;
        state.isFlipped = false;
        paint();
      });
    }

    var shuffleBtn = container.querySelector("#rev-shuffle-btn");
    if (shuffleBtn && activeWords.length) {
      shuffleBtn.addEventListener("click", function () {
        var indices = [];
        for (var i = 0; i < activeWords.length; i++) indices.push(i);
        state.shuffledOrder = shuffleArray(indices);
        state.cardIndex = 0;
        state.isFlipped = false;
        paint();
      });
    }

    var masterBtn = container.querySelector("#rev-master-btn");
    if (masterBtn && activeWords.length) {
      masterBtn.addEventListener("click", function () {
        var current = activeWords[state.cardIndex];
        var map = loadMasteredMap();
        var k = wordKey(current);
        if (map[k]) {
          delete map[k];
        } else {
          map[k] = true;
        }
        saveMasteredMap(map);
        paint();
      });
    }

    container.querySelectorAll("[data-toggle-word]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var k = btn.getAttribute("data-toggle-word");
        var map = loadMasteredMap();
        if (map[k]) {
          delete map[k];
        } else {
          map[k] = true;
        }
        saveMasteredMap(map);
        paint();
      });
    });

    container.querySelectorAll("[data-quiz-idx]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        if (state.quizAnswered !== null) return;
        var idx = parseInt(btn.getAttribute("data-quiz-idx"), 10);
        state.quizAnswered = idx;
        var q = state.quizQuestions[state.quizIndex];
        var chosen = q && q.options[idx];
        if (chosen && chosen.zh === q.target.zh && chosen.vi === q.target.vi) {
          state.quizScore += 1;
        }
        paint();
      });
    });

    var quizNext = container.querySelector("#rev-quiz-next");
    if (quizNext) {
      quizNext.addEventListener("click", function () {
        state.quizIndex += 1;
        state.quizAnswered = null;
        paint();
      });
    }

    var quizRestart = container.querySelector("#rev-quiz-restart");
    if (quizRestart) {
      quizRestart.addEventListener("click", function () {
        state.quizQuestions = buildQuizQuestions(activeWords, lessons);
        state.quizIndex = 0;
        state.quizAnswered = null;
        state.quizScore = 0;
        paint();
      });
    }

    // Speaking generator events
    container.querySelectorAll("[data-sp-level]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        state.spLevel = btn.getAttribute("data-sp-level");
        state.spTopicChoice = "RANDOM";
        pickRandomSpeaking(reviewBank);
        paint();
      });
    });

    var topicSelect = container.querySelector("#rev-sp-topic-select");
    if (topicSelect) {
      topicSelect.addEventListener("change", function () {
        state.spTopicChoice = topicSelect.value;
        pickRandomSpeaking(reviewBank);
        paint();
      });
    }

    var countSelect = container.querySelector("#rev-sp-count-select");
    if (countSelect) {
      countSelect.addEventListener("change", function () {
        state.spGrammarCount = parseInt(countSelect.value, 10) || 3;
        pickRandomSpeaking(reviewBank);
        paint();
      });
    }

    var generateBtn = container.querySelector("#rev-generate-btn");
    if (generateBtn) {
      generateBtn.addEventListener("click", function () {
        stopTimer();
        state.timerSeconds = 120;
        pickRandomSpeaking(reviewBank);
        paint();
      });
    }

    var rerollGrammarBtn = container.querySelector("#rev-reroll-grammar");
    if (rerollGrammarBtn) {
      rerollGrammarBtn.addEventListener("click", function () {
        var sg = (reviewBank && reviewBank.speakingGenerator) || { grammarRules: [] };
        var rules = sg.grammarRules || [];
        var pool = rules.filter(function (r) {
          return state.spLevel === "MIXED" || r.level === state.spLevel;
        });
        if (pool.length < state.spGrammarCount) pool = rules;
        state.generatedRules = shuffleArray(pool).slice(0, Math.min(state.spGrammarCount, pool.length));
        state.usedRuleIds = {};
        state.revealedExamples = {};
        paint();
      });
    }

    container.querySelectorAll("[data-sp-used]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-sp-used");
        if (state.usedRuleIds[id]) delete state.usedRuleIds[id];
        else state.usedRuleIds[id] = true;
        paint();
      });
    });

    container.querySelectorAll("[data-sp-example]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var id = btn.getAttribute("data-sp-example");
        if (state.revealedExamples[id]) delete state.revealedExamples[id];
        else state.revealedExamples[id] = true;
        paint();
      });
    });

    var draftArea = container.querySelector("#rev-speaking-draft");
    if (draftArea) {
      draftArea.addEventListener("input", function () {
        state.draftText = draftArea.value;
      });
    }

    var speakDraftBtn = container.querySelector("#rev-speak-draft");
    if (speakDraftBtn) {
      speakDraftBtn.addEventListener("click", function () {
        var text = (state.draftText || "").trim();
        if (text) {
          B.speakChinese(text);
        }
      });
    }

    var timerToggle = container.querySelector("#rev-timer-toggle");
    if (timerToggle) {
      timerToggle.addEventListener("click", function () {
        if (state.timerRunning) {
          stopTimer();
          paint();
        } else {
          if (state.timerSeconds <= 0) state.timerSeconds = 120;
          state.timerRunning = true;
          timerToggle.textContent = "⏸ Tạm dừng";
          timerInterval = global.setInterval(function () {
            var valEl = global.document.getElementById("rev-timer-val");
            if (!valEl) {
              stopTimer();
              return;
            }
            if (state.timerSeconds > 0) {
              state.timerSeconds -= 1;
              valEl.textContent = formatTimer(state.timerSeconds);
            } else {
              stopTimer();
              paint();
            }
          }, 1000);
        }
      });
    }

    var timerReset = container.querySelector("#rev-timer-reset");
    if (timerReset) {
      timerReset.addEventListener("click", function () {
        stopTimer();
        state.timerSeconds = 120;
        paint();
      });
    }
  }

  global.ClassReviewView = {
    render: render
  };
})(window);
