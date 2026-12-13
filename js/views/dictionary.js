(function (global) {
  "use strict";

  var SAVED_KEY = "cch_live_saved_words_v1";
  var HISTORY_KEY = "cch_live_dict_history_v1";

  var QUICK_PROMPTS = ["你好", "书法", "图书馆", "熊猫", "茶道", "thư viện", "gấu trúc", "shufa"];

  function readStorageArray(key) {
    try {
      var raw = global.localStorage.getItem(key);
      var parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_err) {
      return [];
    }
  }

  function writeStorageArray(key, arr) {
    try {
      global.localStorage.setItem(key, JSON.stringify(arr));
    } catch (_err) {
      // Bỏ qua nếu trình duyệt chặn storage
    }
  }

  function numberedPinyinToMarks(input) {
    if (!input) return "";
    var toneMap = {
      a: ["ā", "á", "ǎ", "à", "a"],
      e: ["ē", "é", "ě", "è", "e"],
      i: ["ī", "í", "ǐ", "ì", "i"],
      o: ["ō", "ó", "ǒ", "ò", "o"],
      u: ["ū", "ú", "ǔ", "ù", "u"],
      v: ["ǖ", "ǘ", "ǚ", "ǜ", "ü"],
      "ü": ["ǖ", "ǘ", "ǚ", "ǜ", "ü"]
    };

    return String(input)
      .split(/\s+/)
      .map(function (syllable) {
        var match = syllable.match(/^([a-zA-ZüÜ:]+)([1-5])$/);
        if (!match) return syllable;
        var base = match[1].replace(/u:/g, "ü").replace(/v/g, "ü");
        var tone = parseInt(match[2], 10) - 1;
        var lower = base.toLowerCase();

        var targetVowel = "";
        if (lower.indexOf("a") !== -1) targetVowel = "a";
        else if (lower.indexOf("e") !== -1) targetVowel = "e";
        else if (lower.indexOf("ou") !== -1) targetVowel = "o";
        else {
          for (var idx = lower.length - 1; idx >= 0; idx--) {
            if (toneMap[lower[idx]]) {
              targetVowel = lower[idx];
              break;
            }
          }
        }
        if (!targetVowel || !toneMap[targetVowel]) return base;

        var pos = lower.indexOf(targetVowel);
        var marked = toneMap[targetVowel][tone];
        return base.slice(0, pos) + marked + base.slice(pos + 1);
      })
      .join(" ");
  }

  function hasChineseChars(str) {
    return /[\u4e00-\u9fff]/.test(str || "");
  }

  function hasVietnameseDiacritics(str) {
    return /[ăâêôơưđàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ]/i.test(str || "");
  }

  function fetchJsonSafe(url) {
    return fetch(url)
      .then(function (res) {
        if (!res.ok) return null;
        return res.json();
      })
      .catch(function () {
        return null;
      });
  }

  function fetchCedictWord(hanzi) {
    var url = "https://cdn.jsdelivr.net/gh/infinyte7/cedict-json@master/data/" + encodeURIComponent(hanzi) + ".json";
    return fetchJsonSafe(url);
  }

  function fetchMyMemory(query, pair) {
    var url = "https://api.mymemory.translated.net/get?q=" + encodeURIComponent(query) + "&langpair=" + encodeURIComponent(pair);
    return fetchJsonSafe(url).then(function (data) {
      if (!data || !data.responseData) return { primary: "", candidates: [] };
      var primary = (data.responseData.translatedText || "").trim();
      var candidates = [];
      var seen = {};

      function pushCandidate(val) {
        var clean = (val || "").trim();
        if (clean && !seen[clean]) {
          seen[clean] = true;
          candidates.push(clean);
        }
      }

      if (Array.isArray(data.matches)) {
        var sorted = data.matches.slice().sort(function (a, b) {
          var qa = Number(a.quality) || 0;
          var qb = Number(b.quality) || 0;
          if (qb !== qa) return qb - qa;
          return (Number(b.match) || 0) - (Number(a.match) || 0);
        });
        sorted.forEach(function (m) {
          pushCandidate(m.translation);
        });
      }
      pushCandidate(primary);
      return { primary: primary, candidates: candidates };
    });
  }

  function fetchPinyinCandidates(rawText) {
    var compact = (rawText || "").toLowerCase().replace(/[^a-z]/g, "");
    if (!compact || compact.length > 28) return Promise.resolve({ candidates: [], fullMatch: false });
    var url =
      "https://inputtools.google.com/request?text=" +
      encodeURIComponent(compact) +
      "&itc=zh-t-i0-pinyin&num=6&cp=0&cs=1&ie=utf-8&oe=utf-8";

    return fetchJsonSafe(url).then(function (data) {
      if (!Array.isArray(data) || data[0] !== "SUCCESS" || !Array.isArray(data[1]) || !data[1][0]) {
        return { candidates: [], fullMatch: false };
      }
      var block = data[1][0];
      var words = Array.isArray(block[1]) ? block[1] : [];
      var meta = block[3] || {};
      var lengths = Array.isArray(meta.matched_length) ? meta.matched_length : [];
      var fullMatch = lengths.length > 0 && Number(lengths[0]) === compact.length;
      return {
        candidates: words.filter(hasChineseChars),
        fullMatch: fullMatch
      };
    });
  }

  function fetchViWiktionary(hanzi) {
    var url =
      "https://vi.wiktionary.org/w/api.php?action=query&prop=extracts&explaintext=1&titles=" +
      encodeURIComponent(hanzi) +
      "&format=json&origin=*";
    return fetchJsonSafe(url).then(function (data) {
      if (!data || !data.query || !data.query.pages) return null;
      var pages = data.query.pages;
      var keys = Object.keys(pages);
      if (!keys.length || keys[0] === "-1") return null;
      var text = (pages[keys[0]].extract || "").trim();
      if (!text) return null;
      var lines = text
        .split(/\r?\n/)
        .map(function (l) {
          return l.trim();
        })
        .filter(function (l) {
          return l && l.indexOf("==") !== 0;
        });
      return lines.slice(0, 6);
    });
  }

  function fetchStrokeChar(ch) {
    var url = "https://cdn.jsdelivr.net/npm/hanzi-writer-data@2.0/" + encodeURIComponent(ch) + ".json";
    return fetchJsonSafe(url).then(function (data) {
      if (!data || !Array.isArray(data.strokes)) return null;
      return { char: ch, strokes: data.strokes };
    });
  }

  function resolveDirectCandidates(rawQuery) {
    var q = (rawQuery || "").trim();
    if (!q) return Promise.resolve(null);

    if (hasChineseChars(q)) {
      var onlyHanzi = (q.match(/[\u4e00-\u9fff]+/g) || [q]).join("");
      return Promise.resolve({
        hanzi: onlyHanzi,
        candidates: [onlyHanzi],
        sourceType: "zh",
        preloadedCedict: null
      });
    }

    var isDefinitelyVi = hasVietnameseDiacritics(q);
    var mmPromise = fetchMyMemory(q, "vi|zh-CN");
    var pinyinPromise = isDefinitelyVi
      ? Promise.resolve({ candidates: [], fullMatch: false })
      : fetchPinyinCandidates(q);

    return Promise.all([mmPromise, pinyinPromise]).then(function (res) {
      var mm = res[0];
      var py = res[1];

      var mmList = [];
      (mm.candidates || []).forEach(function (item) {
        var extracted = (item.match(/[\u4e00-\u9fff]+/g) || []).join("");
        if (extracted && mmList.indexOf(extracted) === -1) mmList.push(extracted);
      });

      var ordered = [];
      if (py.fullMatch && py.candidates.length) {
        ordered = py.candidates.concat(mmList);
      } else {
        ordered = mmList.concat(py.candidates);
      }

      var uniqueCandidates = [];
      ordered.forEach(function (c) {
        if (c && uniqueCandidates.indexOf(c) === -1) uniqueCandidates.push(c);
      });

      if (!uniqueCandidates.length) {
        return { hanzi: "", candidates: [], sourceType: isDefinitelyVi ? "vi" : "pinyin", preloadedCedict: null };
      }

      var probeList = uniqueCandidates.slice(0, 5);
      return Promise.all(probeList.map(fetchCedictWord)).then(function (cedictResults) {
        for (var i = 0; i < cedictResults.length; i++) {
          if (cedictResults[i]) {
            return {
              hanzi: probeList[i],
              candidates: uniqueCandidates.slice(0, 6),
              sourceType: py.fullMatch ? "pinyin" : isDefinitelyVi ? "vi" : "auto",
              preloadedCedict: cedictResults[i]
            };
          }
        }
        return {
          hanzi: probeList[0],
          candidates: uniqueCandidates.slice(0, 6),
          sourceType: isDefinitelyVi ? "vi" : "auto",
          preloadedCedict: null
        };
      });
    });
  }

  function performDirectLookup(rawQuery, forcedHanzi) {
    var q = (rawQuery || "").trim();
    if (!q && !forcedHanzi) return Promise.resolve(null);

    var resolvePromise = forcedHanzi
      ? Promise.resolve({ hanzi: forcedHanzi, candidates: [forcedHanzi], sourceType: "zh", preloadedCedict: null })
      : resolveDirectCandidates(q);

    return resolvePromise.then(function (resolved) {
      if (!resolved || !resolved.hanzi) {
        return { query: q, notFound: true };
      }

      var target = resolved.hanzi;
      var chars = Array.from(target).slice(0, 5);

      return Promise.all([
        resolved.preloadedCedict ? Promise.resolve(resolved.preloadedCedict) : fetchCedictWord(target),
        fetchMyMemory(target, "zh-CN|vi").then(function (mm) {
          return mm.primary || (mm.candidates && mm.candidates[0]) || "";
        }),
        fetchViWiktionary(target),
        Promise.all(chars.map(fetchStrokeChar))
      ]).then(function (results) {
        var cedict = results[0];
        var viMeaning = results[1];
        var wiktLines = results[2];
        var strokeList = (results[3] || []).filter(Boolean);

        var extraCharsPromise =
          !cedict && chars.length > 1
            ? Promise.all(chars.map(fetchCedictWord))
            : Promise.resolve([]);

        return extraCharsPromise.then(function (charEntries) {
          return {
            query: q || target,
            hanzi: target,
            candidates: resolved.candidates,
            sourceType: resolved.sourceType,
            cedict: cedict,
            charEntries: (charEntries || []).filter(Boolean),
            viMeaning: viMeaning,
            wiktLines: wiktLines,
            strokes: strokeList
          };
        });
      });
    });
  }

  function renderStrokeSvg(charObj, animateCount) {
    var paths = charObj.strokes
      .map(function (d, idx) {
        var visible = animateCount === undefined || idx < animateCount;
        var isCurrent = animateCount !== undefined && idx === animateCount - 1;
        var fill = !visible ? "rgba(28,24,21,0.1)" : isCurrent ? "#b91c1c" : "#1c1815";
        return '<path d="' + d + '" fill="' + fill + '" />';
      })
      .join("");

    return (
      '<svg class="stroke-svg" viewBox="0 0 1024 1024" aria-label="Nét viết chữ ' +
      global.ClassBilingual.escapeHtml(charObj.char) +
      '">' +
      '<g transform="scale(1, -1) translate(0, -900)">' +
      paths +
      "</g>" +
      "</svg>"
    );
  }

  function renderDictionary(container, _data, initialQuery) {
    var B = global.ClassBilingual;
    var savedWords = readStorageArray(SAVED_KEY);
    var historyWords = readStorageArray(HISTORY_KEY);
    var debounceTimer = null;

    var state = {
      query: initialQuery ? decodeURIComponent(initialQuery) : "",
      result: null,
      loading: false,
      lastCandidates: []
    };

    function isWordSaved(hanzi) {
      return savedWords.some(function (item) {
        return item.hanzi === hanzi;
      });
    }

    function pushHistory(res) {
      if (!res || !res.hanzi) return;
      var pinyin = res.cedict ? numberedPinyinToMarks(res.cedict.pinyin) : "";
      var summaryItem = {
        hanzi: res.hanzi,
        pinyin: pinyin,
        vi: res.viMeaning || (res.cedict && res.cedict.definitions ? res.cedict.definitions[0] : "")
      };
      historyWords = [summaryItem].concat(
        historyWords.filter(function (h) {
          return h.hanzi !== res.hanzi;
        })
      ).slice(0, 8);
      writeStorageArray(HISTORY_KEY, historyWords);
      renderSavedAndHistory();
    }

    function toggleSaveCurrent(res) {
      if (!res || !res.hanzi) return;
      if (isWordSaved(res.hanzi)) {
        savedWords = savedWords.filter(function (w) {
          return w.hanzi !== res.hanzi;
        });
      } else {
        var pinyin = res.cedict ? numberedPinyinToMarks(res.cedict.pinyin) : "";
        savedWords = [
          {
            hanzi: res.hanzi,
            pinyin: pinyin,
            vi: res.viMeaning || (res.cedict && res.cedict.definitions ? res.cedict.definitions[0] : "")
          }
        ].concat(savedWords);
      }
      writeStorageArray(SAVED_KEY, savedWords);
      renderLivePanel();
      renderSavedAndHistory();
    }

    function buildExternalLinks(rawQuery) {
      var q = (rawQuery || "").trim();
      var encoded = encodeURIComponent(q || "汉语");
      return (
        '<div class="dict-external-bar">' +
        '  <span style="font-size:0.84rem; color:var(--ink-secondary); font-weight:600;">Xem thêm trên từ điển web ' +
        (q ? 'cho "<strong>' + B.escapeHtml(q) + '</strong>"' : "") +
        ":</span>" +
        '  <a href="https://hanzii.net/search/word/' + encoded + '" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm" data-cursor="Hanzii">Hanzii ↗</a>' +
        '  <a href="https://www.mdbg.net/chinese/dictionary?page=worddict&wdrst=0&wdqb=' + encoded + '" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm" data-cursor="MDBG">MDBG ↗</a>' +
        '  <a href="https://www.archchinese.com/chinese_english_dictionary.html?find=' + encoded + '" target="_blank" rel="noopener noreferrer" class="btn btn-secondary btn-sm" data-cursor="Nét viết">ArchChinese ↗</a>' +
        "</div>"
      );
    }

    function renderLivePanel() {
      var panelEl = document.getElementById("dict-live-panel");
      if (!panelEl) return;

      if (state.loading) {
        panelEl.innerHTML =
          '<div class="live-dict-panel"><strong>⏳ Đang kết nối từ điển trực tuyến (CC-CEDICT · Pinyin · Tiếng Việt · Bút thuận)...</strong></div>';
        return;
      }

      var res = state.result;
      if (!res) {
        panelEl.innerHTML =
          '<div class="empty-state">' +
          '  <strong style="font-size:1.05rem;">Nhập bất kỳ từ nào vào ô phía trên để tra trực tiếp</strong>' +
          '  <p style="margin:8px 0 14px;">Hỗ trợ tra bằng <strong>Chữ Hán</strong> (熊猫), <strong>Tiếng Việt</strong> (thư viện) hoặc <strong>Pinyin</strong> (shufa).</p>' +
          '  <div style="display:flex; flex-wrap:wrap; justify-content:center; gap:8px;">' +
          QUICK_PROMPTS.map(function (term) {
            return (
              '<button type="button" class="filter-pill" data-dict-quick="' +
              B.escapeHtml(term) +
              '" data-cursor="Tra">' +
              B.escapeHtml(term) +
              "</button>"
            );
          }).join("") +
          "  </div>" +
          "</div>";

        panelEl.querySelectorAll("[data-dict-quick]").forEach(function (btn) {
          btn.addEventListener("click", function () {
            var q = btn.getAttribute("data-dict-quick");
            var input = document.getElementById("dict-search-input");
            if (input) input.value = q;
            state.query = q;
            runLookup(q);
          });
        });
        return;
      }

      if (res.notFound) {
        panelEl.innerHTML =
          '<div class="live-dict-panel">' +
          '  <strong>Không tìm thấy kết quả trực tiếp cho "' + B.escapeHtml(res.query) + '"</strong>' +
          '  <p style="margin:6px 0 0; font-size:0.9rem; color:var(--ink-secondary);">Bạn có thể thử nhập chữ Hán, tiếng Việt có dấu hoặc mở trực tiếp trên Hanzii / MDBG ở phía trên.</p>' +
          "</div>";
        return;
      }

      var cedict = res.cedict;
      var pinyinDisplay = cedict ? numberedPinyinToMarks(cedict.pinyin) : "";
      var tradDisplay = cedict && cedict.traditional !== cedict.simplified ? "Phồn thể: " + cedict.traditional : "";
      var saved = isWordSaved(res.hanzi);

      var candidateList = state.lastCandidates.length > 1 ? state.lastCandidates : res.candidates || [];
      var candidatesHtml =
        candidateList.length > 1
          ? '<div style="display:flex; flex-wrap:wrap; align-items:center; gap:6px; margin-top:10px;">' +
            '  <span style="font-size:0.8rem; color:var(--ink-muted);">Từ liên quan / đồng âm:</span>' +
            candidateList
              .map(function (c) {
                var active = c === res.hanzi;
                return (
                  '<button type="button" class="filter-pill ' +
                  (active ? "is-active" : "") +
                  '" style="padding:4px 10px; font-size:0.82rem;" data-pick-hanzi="' +
                  B.escapeHtml(c) +
                  '" data-cursor="Chọn">' +
                  B.escapeHtml(c) +
                  "</button>"
                );
              })
              .join("") +
            "</div>"
          : "";

      var defsHtml = "";
      if (cedict && Array.isArray(cedict.definitions) && cedict.definitions.length) {
        defsHtml =
          '<div style="margin-top:10px;"><strong style="font-size:0.86rem;">Nghĩa chi tiết (CC-CEDICT):</strong><ul class="hw-checklist">' +
          cedict.definitions
            .slice(0, 6)
            .map(function (d) {
              return "<li>" + B.escapeHtml(d) + "</li>";
            })
            .join("") +
          "</ul></div>";
      } else if (res.charEntries && res.charEntries.length) {
        defsHtml =
          '<div style="margin-top:10px;"><strong style="font-size:0.86rem;">Giải nghĩa từng chữ Hán:</strong><ul class="hw-checklist">' +
          res.charEntries
            .map(function (ce) {
              return (
                "<li><strong>" +
                B.escapeHtml(ce.simplified) +
                "</strong> (" +
                B.escapeHtml(numberedPinyinToMarks(ce.pinyin)) +
                "): " +
                B.escapeHtml((ce.definitions || []).slice(0, 3).join("; ")) +
                "</li>"
              );
            })
            .join("") +
          "</ul></div>";
      }

      var wiktHtml =
        res.wiktLines && res.wiktLines.length
          ? '<div style="margin-top:10px; padding:10px 12px; border-radius:10px; background:var(--bg-paper); border:1px solid var(--border-soft); font-size:0.86rem;">' +
            '  <strong style="display:block; margin-bottom:4px; color:var(--jade);">Thông tin Hán-Việt &amp; Bộ thủ (Wiktionary):</strong>' +
            res.wiktLines
              .map(function (line) {
                return "<div>" + B.escapeHtml(line) + "</div>";
              })
              .join("") +
            "</div>"
          : "";

      var strokesHtml =
        res.strokes && res.strokes.length
          ? "<div>" +
            '  <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; margin-bottom:10px;">' +
            '    <strong style="font-size:0.9rem;">Thứ tự nét viết (Bút thuận)</strong>' +
            '    <button type="button" class="btn btn-secondary btn-sm" id="animate-strokes-btn" data-cursor="Chạy nét">▶ Chạy từng nét</button>' +
            "  </div>" +
            '  <div class="stroke-stage-wrap" id="stroke-stage-wrap">' +
            res.strokes
              .map(function (s, idx) {
                return (
                  '<div class="stroke-char-box" data-stroke-idx="' +
                  idx +
                  '">' +
                  renderStrokeSvg(s) +
                  '<span style="font-size:0.76rem; color:var(--ink-secondary); font-weight:700;">' +
                  B.escapeHtml(s.char) +
                  " · " +
                  s.strokes.length +
                  " nét</span>" +
                  "</div>"
                );
              })
              .join("") +
            "  </div>" +
            "</div>"
          : "";

      panelEl.innerHTML =
        '<section class="live-dict-panel">' +
        '  <div style="display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;">' +
        '    <span class="badge badge-cinnabar">🌐 Kết quả Từ điển Trực tiếp (CC-CEDICT · Wiktionary · Bút thuận)</span>' +
        '    <button type="button" class="fav-btn ' + (saved ? "is-fav" : "") + '" style="width:auto; padding:5px 12px; border-radius:999px; font-size:0.82rem; font-weight:700;" id="dict-save-current-btn" data-cursor="Lưu">' +
        (saved ? "★ Đã lưu vào sổ tay" : "☆ Lưu từ này") +
        "</button>" +
        "  </div>" +
        candidatesHtml +
        '  <div class="live-dict-grid">' +
        "    <div>" +
        '      <div style="display:flex; align-items:center; gap:12px; flex-wrap:wrap;">' +
        '        <span class="dict-hanzi-lg" style="font-size:2.6rem;">' + B.escapeHtml(res.hanzi) + "</span>" +
        B.renderSpeakButton(res.hanzi, "Nghe phát âm") +
        "        <div>" +
        (pinyinDisplay ? '<div style="font-size:1.12rem; font-weight:700;">' + B.escapeHtml(pinyinDisplay) + "</div>" : "") +
        (tradDisplay ? '<div style="font-size:0.82rem; color:var(--ink-muted);">' + B.escapeHtml(tradDisplay) + "</div>" : "") +
        "        </div>" +
        "      </div>" +
        (res.viMeaning
          ? '<p style="margin:10px 0 4px; font-size:1.14rem; font-weight:700; color:var(--jade);">Nghĩa tiếng Việt: ' + B.escapeHtml(res.viMeaning) + "</p>"
          : "") +
        defsHtml +
        wiktHtml +
        "    </div>" +
        strokesHtml +
        "  </div>" +
        "</section>";

      var saveBtn = document.getElementById("dict-save-current-btn");
      if (saveBtn) {
        saveBtn.addEventListener("click", function () {
          toggleSaveCurrent(res);
        });
      }

      panelEl.querySelectorAll("[data-pick-hanzi]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var hanzi = btn.getAttribute("data-pick-hanzi");
          runLookup(state.query, hanzi, true);
        });
      });

      var animBtn = document.getElementById("animate-strokes-btn");
      if (animBtn && res.strokes && res.strokes.length) {
        animBtn.addEventListener("click", function () {
          var boxes = panelEl.querySelectorAll("[data-stroke-idx]");
          res.strokes.forEach(function (charObj, cIdx) {
            var box = boxes[cIdx];
            if (!box) return;
            var step = 1;
            function tick() {
              if (step > charObj.strokes.length) return;
              var svgEl = box.querySelector("svg");
              if (svgEl) {
                svgEl.outerHTML = renderStrokeSvg(charObj, step);
              }
              step++;
              if (step <= charObj.strokes.length) {
                global.setTimeout(tick, 320);
              }
            }
            tick();
          });
        });
      }
    }

    function renderSavedAndHistory() {
      var wrap = document.getElementById("dict-memory-section");
      if (!wrap) return;
      if (!savedWords.length && !historyWords.length) {
        wrap.innerHTML = "";
        return;
      }

      function buildChips(list, isSavedList) {
        return list
          .map(function (w) {
            return (
              '<button type="button" class="surface-card is-interactive" style="padding:10px 14px; text-align:left; font-family:inherit; display:flex; align-items:center; gap:10px;" data-reopen-hanzi="' +
              B.escapeHtml(w.hanzi) +
              '" data-cursor="Tra lại">' +
              '  <span class="zh-display" style="font-size:1.35rem; color:var(--cinnabar); font-weight:700;">' + B.escapeHtml(w.hanzi) + "</span>" +
              "  <div>" +
              (w.pinyin ? '<div class="pinyin-text" style="font-size:0.8rem; font-weight:600;">' + B.escapeHtml(w.pinyin) + "</div>" : "") +
              (w.vi ? '<div style="font-size:0.84rem; color:var(--ink-secondary);">' + B.escapeHtml(w.vi) + "</div>" : "") +
              "  </div>" +
              (isSavedList ? '<span style="color:#b45309; margin-left:4px;">★</span>' : "") +
              "</button>"
            );
          })
          .join("");
      }

      wrap.innerHTML =
        (savedWords.length
          ? '<section class="section-block" style="margin-top:24px;">' +
            '  <div class="section-head" style="margin-bottom:12px;"><div><h2 class="section-title" style="font-size:1.25rem;">Từ đã lưu vào sổ tay ★ <span class="zh-display">生词本</span></h2></div></div>' +
            '  <div style="display:flex; flex-wrap:wrap; gap:10px;">' +
            buildChips(savedWords, true) +
            "  </div>" +
            "</section>"
          : "") +
        (historyWords.length
          ? '<section class="section-block" style="margin-top:22px;">' +
            '  <div class="section-head" style="margin-bottom:12px;"><div><h2 class="section-title" style="font-size:1.25rem;">Vừa tra gần đây <span class="zh-display">查询记录</span></h2></div></div>' +
            '  <div style="display:flex; flex-wrap:wrap; gap:10px;">' +
            buildChips(historyWords, false) +
            "  </div>" +
            "</section>"
          : "");

      wrap.querySelectorAll("[data-reopen-hanzi]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var hz = btn.getAttribute("data-reopen-hanzi");
          var input = document.getElementById("dict-search-input");
          if (input) input.value = hz;
          state.query = hz;
          runLookup(hz, hz, false);
        });
      });
    }

    function runLookup(queryText, forcedHanzi, preserveCandidates) {
      var q = (queryText || "").trim();
      if (!q && !forcedHanzi) {
        state.result = null;
        state.lastCandidates = [];
        renderLivePanel();
        return;
      }

      var extEl = document.getElementById("dict-external-links");
      if (extEl) extEl.innerHTML = buildExternalLinks(forcedHanzi || q);

      state.loading = true;
      renderLivePanel();

      performDirectLookup(q, forcedHanzi)
        .then(function (result) {
          state.loading = false;
          state.result = result;
          if (!preserveCandidates && result && Array.isArray(result.candidates)) {
            state.lastCandidates = result.candidates;
          }
          renderLivePanel();
          if (result && !result.notFound) {
            pushHistory(result);
          }
        })
        .catch(function () {
          state.loading = false;
          state.result = { query: q, notFound: true };
          renderLivePanel();
        });
    }

    container.innerHTML =
      '<div class="container">' +
      '  <section class="dict-search-hero">' +
      '    <span class="badge badge-cinnabar">汉语词典 · Tra Từ điển Trực tiếp</span>' +
      '    <h1 class="section-title" style="margin:10px 0 6px; font-size:1.85rem;">Tra Từ điển Tiếng Trung Trực tiếp <span class="zh-display">在线查词</span></h1>' +
      '    <p class="section-desc" style="margin-bottom:16px;">Gõ bất kỳ <strong>Chữ Hán</strong> (熊猫, 书法), <strong>Pinyin</strong> (shufa, nihao) hoặc <strong>Tiếng Việt</strong> (thư viện, gấu trúc) — hệ thống tự động kết nối trực tiếp tới CC-CEDICT (~120.000+ từ), Wiktionary Hán-Việt, dịch tiếng Việt và sơ đồ nét viết ngay trên trang.</p>' +
      '    <form id="dict-search-form" style="display:flex; gap:10px; flex-wrap:wrap;">' +
      '      <div class="search-box" style="flex:1 1 320px;">' +
      '        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>' +
      '        <input type="search" id="dict-search-input" class="input-field" style="background:#fff; padding-top:12px; padding-bottom:12px; font-size:0.98rem;" value="' + B.escapeHtml(state.query) + '" placeholder="Gõ chữ Hán, Pinyin (shufa) hoặc tiếng Việt (thư viện)..." />' +
      "      </div>" +
      '      <button type="submit" class="btn btn-primary" id="dict-online-btn" data-cursor="Tra ngay">Tra từ điển</button>' +
      "    </form>" +
      '    <div id="dict-external-links">' + buildExternalLinks(state.query) + "</div>" +
      "  </section>" +
      '  <div id="dict-live-panel"></div>' +
      '  <div id="dict-memory-section"></div>' +
      "</div>";

    var searchForm = document.getElementById("dict-search-form");
    if (searchForm) {
      searchForm.addEventListener("submit", function (event) {
        event.preventDefault();
        if (debounceTimer) global.clearTimeout(debounceTimer);
        runLookup(state.query);
      });
    }

    var searchInput = document.getElementById("dict-search-input");
    if (searchInput) {
      searchInput.addEventListener("input", function () {
        state.query = searchInput.value;
        var extEl = document.getElementById("dict-external-links");
        if (extEl) extEl.innerHTML = buildExternalLinks(state.query);

        if (debounceTimer) global.clearTimeout(debounceTimer);
        var trimmed = state.query.trim();
        if (!trimmed) {
          state.result = null;
          state.lastCandidates = [];
          renderLivePanel();
          return;
        }
        debounceTimer = global.setTimeout(function () {
          runLookup(trimmed);
        }, 480);
      });
    }

    renderLivePanel();
    renderSavedAndHistory();

    if (state.query.trim()) {
      runLookup(state.query.trim());
    }
  }

  global.ClassDictionaryView = {
    render: renderDictionary
  };
})(window);
