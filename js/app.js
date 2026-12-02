(function () {
  "use strict";

  var L = window.AsbestLogic;
  var SEEN_KEY = "asbest-traening-set";
  var EXAM_KEY = "asbest-traening-aktiv";
  var SETTINGS_KEY = "asbest-traening-valg";
  var TIMER_MS = 30 * 60 * 1000;
  var LETTERS = ["A", "B", "C", "D"];

  var els = {};
  var bank = [];
  var byId = new Map();
  var exam = null;
  var timerHandle = null;
  var filterMode = "alle";
  var pendingStart = null;

  function $(id) {
    return document.getElementById(id);
  }

  function init() {
    els.viewHome = $("view-home");
    els.viewExam = $("view-exam");
    els.viewResult = $("view-result");
    els.passRule = $("pass-rule");
    els.bankStatus = $("bank-status");
    els.loadError = $("load-error");
    els.retry = $("retry");
    els.emne = $("emne");
    els.emneHint = $("emne-hint");
    els.timerToggle = $("timer-toggle");
    els.continueWrap = $("continue-wrap");
    els.continueText = $("continue-text");
    els.continueBtn = $("continue-btn");
    els.start = $("start");
    els.setup = $("setup");
    els.progressText = $("q-progress-text");
    els.progress = $("q-progress");
    els.progressFill = $("q-progress-fill");
    els.qEmne = $("q-emne");
    els.qText = $("q-text");
    els.answerForm = $("answer-form");
    els.options = $("q-options");
    els.jump = $("jump");
    els.jumpGrid = $("jump-grid");
    els.btnPrev = $("btn-prev");
    els.btnNext = $("btn-next");
    els.btnFinish = $("btn-finish");
    els.btnExamHome = $("btn-exam-home");
    els.timer = $("timer");
    els.score = $("result-score");
    els.status = $("result-status");
    els.detail = $("result-detail");
    els.timeNote = $("result-time");
    els.btnNew = $("btn-new");
    els.btnHome = $("btn-home");
    els.filterAlle = $("filter-alle");
    els.filterFejl = $("filter-fejl");
    els.reviewCount = $("review-count");
    els.review = $("review");
    els.dialogFinish = $("dialog-finish");
    els.dialogFinishText = $("dialog-finish-text");
    els.dialogReplace = $("dialog-replace");

    els.setup.addEventListener("submit", onStart);
    els.emne.addEventListener("change", function () {
      saveSettings();
      renderHomeMeta();
    });
    els.timerToggle.addEventListener("change", saveSettings);
    els.retry.addEventListener("click", loadBank);
    els.continueBtn.addEventListener("click", continueExam);
    els.answerForm.addEventListener("submit", function (event) {
      event.preventDefault();
    });
    els.btnPrev.addEventListener("click", goPrev);
    els.btnNext.addEventListener("click", goNext);
    els.btnFinish.addEventListener("click", askFinish);
    els.btnExamHome.addEventListener("click", function () {
      saveExam();
      showView("home");
    });
    els.btnNew.addEventListener("click", function () {
      var topic = exam && exam.topic ? exam.topic : currentTopic();
      var useTimer = exam ? !!exam.useTimer : els.timerToggle.checked;
      startExam(topic, useTimer);
    });
    els.btnHome.addEventListener("click", function () {
      showView("home");
    });
    els.filterAlle.addEventListener("click", function () {
      filterMode = "alle";
      renderResult();
    });
    els.filterFejl.addEventListener("click", function () {
      filterMode = "fejl";
      renderResult();
    });
    els.dialogFinish.addEventListener("close", function () {
      if (els.dialogFinish.returnValue === "yes") {
        finishExam();
      }
    });
    els.dialogReplace.addEventListener("close", function () {
      if (els.dialogReplace.returnValue === "yes" && pendingStart) {
        startExam(pendingStart.topic, pendingStart.useTimer);
      }
      pendingStart = null;
    });
    document.addEventListener("keydown", onKey);

    loadSettings();
    restoreExam();
    loadBank();
    registerWorker();
  }

  function onKey(event) {
    if (els.viewExam.hidden || !exam || exam.finished) {
      return;
    }
    if (document.querySelector("dialog[open]")) {
      return;
    }
    if (event.ctrlKey || event.metaKey || event.altKey) {
      return;
    }
    var tag = event.target && event.target.tagName;
    if (tag === "SELECT" || tag === "TEXTAREA") {
      return;
    }
    if (tag === "INPUT" && event.target.type !== "radio") {
      return;
    }
    if (tag === "SUMMARY" || tag === "BUTTON") {
      return;
    }
    var map = { a: 0, b: 1, c: 2, d: 3, "1": 0, "2": 1, "3": 2, "4": 3 };
    var index = map[String(event.key).toLowerCase()];
    if (index === undefined) {
      return;
    }
    var input = els.options.querySelector('input[value="' + index + '"]');
    if (!input) {
      return;
    }
    event.preventDefault();
    input.checked = true;
    input.dispatchEvent(new Event("change", { bubbles: true }));
    input.focus();
  }

  function loadSettings() {
    var saved = readJson(localStorage, SETTINGS_KEY);
    if (!saved) {
      return;
    }
    if (saved.timer === true) {
      els.timerToggle.checked = true;
    }
    if (typeof saved.topic === "string") {
      els.emne.dataset.saved = saved.topic;
    }
  }

  function saveSettings() {
    writeJson(localStorage, SETTINGS_KEY, {
      topic: currentTopic(),
      timer: els.timerToggle.checked
    });
  }

  function currentTopic() {
    return els.emne.value || "alle";
  }

  function loadSeenIds() {
    var saved = readJson(localStorage, SEEN_KEY);
    if (!saved || !Array.isArray(saved.ids)) {
      return [];
    }
    return saved.ids.filter(function (id) {
      return typeof id === "string";
    });
  }

  function saveSeenIds(ids) {
    writeJson(localStorage, SEEN_KEY, { v: 1, ids: ids });
  }

  function readStoredExam() {
    var data = readJson(sessionStorage, EXAM_KEY);
    if (!examValid(data)) {
      return null;
    }
    return data;
  }

  function examValid(data) {
    if (!data || !Array.isArray(data.questions) || !Array.isArray(data.answers)) {
      return false;
    }
    if (data.questions.length < 1 || data.questions.length !== data.answers.length) {
      return false;
    }
    if (!Number.isInteger(data.index) || data.index < 0 || data.index >= data.questions.length) {
      return false;
    }
    return data.questions.every(function (q) {
      return q &&
        typeof q.id === "string" &&
        typeof q.tekst === "string" &&
        Array.isArray(q.options) &&
        q.options.length === 4 &&
        Number.isInteger(q.correct) &&
        q.correct >= 0 &&
        q.correct < 4;
    });
  }

  function saveExam() {
    if (!exam) {
      sessionStorage.removeItem(EXAM_KEY);
      return;
    }
    writeJson(sessionStorage, EXAM_KEY, exam);
  }

  function restoreExam() {
    exam = readStoredExam();
    if (exam && !exam.finished && exam.timerEndsAt && Date.now() >= exam.timerEndsAt) {
      exam.timeUp = true;
      exam.finished = true;
      saveExam();
    }
    updateContinue();
  }

  function updateContinue() {
    if (!exam) {
      els.continueWrap.hidden = true;
      return;
    }
    els.continueWrap.hidden = false;
    if (exam.finished) {
      els.continueText.textContent = "Du har et resultat fra seneste prøve.";
      els.continueBtn.textContent = "Se seneste resultat";
    } else {
      els.continueText.textContent = "Du har en prøve i gang.";
      els.continueBtn.textContent = "Fortsæt prøve";
    }
  }

  function loadBank() {
    els.bankStatus.textContent = "Henter spørgsmål.";
    els.loadError.hidden = true;
    fetch("data/questions.json", { cache: "no-cache" })
      .then(function (response) {
        if (!response.ok) {
          throw new Error("kunne ikke hente spørgsmål");
        }
        return response.json();
      })
      .then(function (data) {
        if (!Array.isArray(data) || data.length === 0) {
          throw new Error("tom bank");
        }
        bank = data;
        byId = new Map(data.map(function (q) {
          return [q.id, q];
        }));
        fillTopics();
        renderHomeMeta();
        els.start.disabled = false;
        els.loadError.hidden = true;
      })
      .catch(function () {
        els.start.disabled = bank.length === 0;
        els.bankStatus.textContent = "Spørgsmålene kunne ikke hentes. Tjek forbindelsen og prøv igen.";
        els.loadError.hidden = false;
      });
  }

  function fillTopics() {
    var saved = (els.emne.value && els.emne.value !== "alle")
      ? els.emne.value
      : (els.emne.dataset.saved || "alle");
    var topics = Array.from(new Set(bank.map(function (q) {
      return q.emne;
    }))).sort(function (a, b) {
      return a.localeCompare(b, "da");
    });
    var counts = {};
    bank.forEach(function (q) {
      counts[q.emne] = (counts[q.emne] || 0) + 1;
    });
    els.emne.replaceChildren();
    var all = document.createElement("option");
    all.value = "alle";
    all.textContent = "Alle emner (" + bank.length + ")";
    els.emne.append(all);
    topics.forEach(function (topic) {
      var option = document.createElement("option");
      option.value = topic;
      option.textContent = topic + " (" + counts[topic] + ")";
      els.emne.append(option);
    });
    var known = saved === "alle" || topics.indexOf(saved) !== -1;
    els.emne.value = known ? saved : "alle";
  }

  function poolFor(topic) {
    if (!topic || topic === "alle") {
      return bank;
    }
    return bank.filter(function (q) {
      return q.emne === topic;
    });
  }

  function renderHomeMeta() {
    if (bank.length === 0) {
      return;
    }
    var topic = currentTopic();
    var pool = poolFor(topic);
    var total = Math.min(L.EXAM_SIZE, pool.length);
    var mark = L.passMark(total);
    var maxWrong = total - mark;
    if (topic === "alle") {
      els.bankStatus.textContent = "Banken har " + bank.length + " spørgsmål.";
      els.emneHint.textContent = "Standard er en blanding fra alle emner.";
      els.passRule.textContent = "Du består med mindst 16 rigtige ud af 20. Det vil sige højst 4 fejl.";
    } else if (pool.length < L.EXAM_SIZE) {
      els.bankStatus.textContent = "Valgt emne har " + pool.length + " spørgsmål.";
      els.emneHint.textContent = "Emnet har færre end 20 spørgsmål, så prøven bruger dem alle.";
      els.passRule.textContent = "Emnet har " + pool.length + " spørgsmål, så prøven bliver på " + total + ". Du består med mindst " + mark + " rigtige. Det vil sige højst " + maxWrong + " fejl.";
    } else {
      els.bankStatus.textContent = "Valgt emne har " + pool.length + " spørgsmål.";
      els.emneHint.textContent = "Prøven trækker 20 spørgsmål fra det valgte emne.";
      els.passRule.textContent = "Du består med mindst 16 rigtige ud af 20. Det vil sige højst 4 fejl.";
    }
  }

  function onStart(event) {
    event.preventDefault();
    if (els.start.disabled) {
      return;
    }
    var topic = currentTopic();
    var useTimer = els.timerToggle.checked;
    saveSettings();
    if (exam && !exam.finished) {
      pendingStart = { topic: topic, useTimer: useTimer };
      els.dialogReplace.showModal();
      return;
    }
    startExam(topic, useTimer);
  }

  function startExam(topic, useTimer) {
    var pool = poolFor(topic);
    if (pool.length === 0) {
      return;
    }
    var picked = L.pickIds(pool.map(function (q) {
      return q.id;
    }), loadSeenIds(), L.EXAM_SIZE);
    saveSeenIds(picked.seen);
    var questions = picked.ids.map(function (id) {
      return L.shuffleOptions(byId.get(id));
    });
    exam = {
      questions: questions,
      answers: questions.map(function () {
        return null;
      }),
      index: 0,
      topic: topic,
      useTimer: !!useTimer,
      timerEndsAt: useTimer ? Date.now() + TIMER_MS : null,
      finished: false,
      timeUp: false
    };
    filterMode = "alle";
    saveExam();
    updateContinue();
    showExam();
  }

  function continueExam() {
    if (!exam) {
      return;
    }
    if (exam.finished) {
      showResult();
      return;
    }
    showExam();
  }

  function showExam() {
    renderExam();
    showView("exam");
    ensureTimer();
  }

  function renderExam() {
    var q = exam.questions[exam.index];
    var total = exam.questions.length;
    var number = exam.index + 1;
    var label = "Spørgsmål " + number + " af " + total;
    els.progressText.textContent = label;
    els.progress.setAttribute("aria-valuenow", String(number));
    els.progress.setAttribute("aria-valuemax", String(total));
    els.progress.setAttribute("aria-valuemin", "1");
    els.progress.setAttribute("aria-valuetext", label);
    els.progressFill.style.width = ((number / total) * 100) + "%";
    els.qEmne.textContent = q.emne;
    els.qText.textContent = q.tekst;
    els.qText.setAttribute("aria-label", label + ". " + q.tekst);
    els.qText.dataset.questionId = q.id;
    els.options.replaceChildren();

    q.options.forEach(function (text, index) {
      var labelEl = document.createElement("label");
      labelEl.className = "option";
      var input = document.createElement("input");
      input.type = "radio";
      input.name = "svar";
      input.value = String(index);
      input.checked = exam.answers[exam.index] === index;
      input.addEventListener("change", function () {
        exam.answers[exam.index] = index;
        saveExam();
        renderJump();
      });
      var letter = document.createElement("span");
      letter.className = "letter";
      letter.textContent = LETTERS[index];
      var body = document.createElement("span");
      body.className = "option-text";
      body.textContent = text;
      var badge = document.createElement("span");
      badge.className = "badge-valgt";
      badge.setAttribute("aria-hidden", "true");
      badge.textContent = "Valgt";
      labelEl.append(input, letter, body, badge);
      els.options.append(labelEl);
    });

    var last = exam.index === total - 1;
    els.btnPrev.disabled = exam.index === 0;
    els.btnNext.hidden = last;
    els.btnFinish.hidden = false;
    renderTimer();
    renderJump();
  }

  function renderJump() {
    els.jumpGrid.replaceChildren();
    exam.questions.forEach(function (q, index) {
      var button = document.createElement("button");
      button.type = "button";
      button.className = "jump-btn";
      button.textContent = String(index + 1);
      var answered = exam.answers[index] !== null;
      if (answered) {
        button.classList.add("answered");
      }
      if (index === exam.index) {
        button.setAttribute("aria-current", "true");
      }
      button.setAttribute(
        "aria-label",
        "Spørgsmål " + (index + 1) + (answered ? ", besvaret" : ", ikke besvaret")
      );
      button.addEventListener("click", function () {
        exam.index = index;
        saveExam();
        renderExam();
        focusQuestion();
      });
      els.jumpGrid.append(button);
    });
  }

  function renderTimer() {
    if (!exam || !exam.timerEndsAt || exam.finished) {
      els.timer.hidden = true;
      return;
    }
    var left = Math.max(0, exam.timerEndsAt - Date.now());
    els.timer.hidden = false;
    els.timer.textContent = formatTime(left);
    els.timer.classList.toggle("low", left <= 60000);
    var totalSeconds = Math.ceil(left / 1000);
    var minutes = Math.floor(totalSeconds / 60);
    var seconds = totalSeconds % 60;
    els.timer.setAttribute(
      "aria-label",
      "Tid tilbage " + minutes + " minutter og " + seconds + " sekunder"
    );
  }

  function formatTime(ms) {
    var totalSeconds = Math.ceil(ms / 1000);
    var minutes = Math.floor(totalSeconds / 60);
    var seconds = totalSeconds % 60;
    return String(minutes).padStart(2, "0") + ":" + String(seconds).padStart(2, "0");
  }

  function ensureTimer() {
    if (timerHandle || !exam || exam.finished || !exam.timerEndsAt) {
      return;
    }
    timerHandle = window.setInterval(onTick, 1000);
  }

  function stopTimer() {
    if (timerHandle) {
      window.clearInterval(timerHandle);
      timerHandle = null;
    }
  }

  function onTick() {
    if (!exam || exam.finished || !exam.timerEndsAt) {
      stopTimer();
      return;
    }
    if (Date.now() >= exam.timerEndsAt) {
      exam.timeUp = true;
      closeDialogs();
      finishExam();
      return;
    }
    if (!els.viewExam.hidden) {
      renderTimer();
    }
  }

  function goPrev() {
    if (!exam || exam.index === 0) {
      return;
    }
    exam.index -= 1;
    saveExam();
    renderExam();
    focusQuestion();
  }

  function goNext() {
    if (!exam) {
      return;
    }
    if (exam.index >= exam.questions.length - 1) {
      askFinish();
      return;
    }
    exam.index += 1;
    saveExam();
    renderExam();
    focusQuestion();
  }

  function askFinish() {
    if (!exam) {
      return;
    }
    var missing = exam.answers.filter(function (answer) {
      return answer === null;
    }).length;
    if (missing === 0) {
      finishExam();
      return;
    }
    els.dialogFinishText.textContent = missing === 1
      ? "Du mangler 1 svar. Ubesvarede tæller som forkerte."
      : "Du mangler " + missing + " svar. Ubesvarede tæller som forkerte.";
    els.dialogFinish.showModal();
  }

  function finishExam() {
    if (!exam) {
      return;
    }
    if (!exam.finished) {
      exam.finished = true;
      if (exam.timerEndsAt && Date.now() >= exam.timerEndsAt) {
        exam.timeUp = true;
      }
      stopTimer();
      saveExam();
      filterMode = "alle";
    }
    updateContinue();
    showResult();
  }

  function scoreExam(current) {
    var correct = 0;
    current.questions.forEach(function (q, index) {
      if (current.answers[index] === q.correct) {
        correct += 1;
      }
    });
    var total = current.questions.length;
    var mark = L.passMark(total);
    return {
      correct: correct,
      total: total,
      mark: mark,
      wrong: total - correct,
      maxWrong: total - mark,
      passed: correct >= mark
    };
  }

  function showResult() {
    renderResult();
    showView("result");
  }

  function renderResult() {
    var summary = scoreExam(exam);
    var wrongLabel = summary.wrong === 0
      ? "Ingen fejl."
      : summary.wrong === 1
        ? "1 fejl."
        : summary.wrong + " fejl.";
    els.score.textContent = summary.correct + " af " + summary.total + " rigtige";
    els.status.textContent = summary.passed ? "Bestået" : "Ikke bestået";
    els.status.className = summary.passed ? "status pass" : "status fail";
    els.detail.textContent = wrongLabel + " Du består ved højst " + summary.maxWrong + " fejl.";
    els.timeNote.hidden = !exam.timeUp;
    els.filterAlle.setAttribute("aria-pressed", filterMode === "alle" ? "true" : "false");
    els.filterFejl.setAttribute("aria-pressed", filterMode === "fejl" ? "true" : "false");
    els.filterFejl.textContent = "Kun fejl (" + summary.wrong + ")";
    els.review.replaceChildren();

    var shown = 0;
    exam.questions.forEach(function (q, index) {
      var answer = exam.answers[index];
      var isCorrect = answer === q.correct;
      if (filterMode === "fejl" && isCorrect) {
        return;
      }
      shown += 1;
      els.review.append(reviewCard(q, index, answer, isCorrect));
    });

    if (shown === 0) {
      var empty = document.createElement("p");
      empty.textContent = "Ingen fejl. Alle svar er rigtige.";
      els.review.append(empty);
    }
    els.reviewCount.textContent = filterMode === "fejl"
      ? (shown === 0
        ? "Ingen fejl at vise."
        : "Viser " + shown + (shown === 1 ? " fejl." : " fejl."))
      : "Viser alle " + summary.total + " spørgsmål.";
  }

  function reviewCard(q, index, answer, isCorrect) {
    var article = document.createElement("article");
    article.className = isCorrect ? "review ok" : "review bad";
    article.dataset.questionId = q.id;

    var kicker = document.createElement("p");
    kicker.className = "review-kicker";
    kicker.textContent = "Spørgsmål " + (index + 1) + ", " + q.emne;

    var flag = document.createElement("p");
    flag.className = "flag";
    flag.textContent = isCorrect ? "Rigtigt" : "Forkert";

    var heading = document.createElement("h3");
    heading.textContent = q.tekst;

    article.append(
      kicker,
      flag,
      heading,
      fieldLine("Dit svar", answerText(q, answer)),
      fieldLine("Rigtigt svar", q.options[q.correct]),
      fieldLine("Forklaring", q.forklaring),
      fieldLine("Kilde", q.kilde)
    );
    return article;
  }

  function fieldLine(name, value) {
    var p = document.createElement("p");
    var k = document.createElement("span");
    k.className = "k";
    k.textContent = name;
    p.append(k, document.createTextNode(value || ""));
    return p;
  }

  function answerText(q, index) {
    if (index === null || index === undefined) {
      return "Ikke svaret";
    }
    return q.options[index];
  }

  function focusQuestion() {
    window.scrollTo(0, 0);
    els.qText.focus({ preventScroll: true });
  }

  function showView(name) {
    els.viewHome.hidden = name !== "home";
    els.viewExam.hidden = name !== "exam";
    els.viewResult.hidden = name !== "result";
    window.scrollTo(0, 0);
    var target = name === "home" ? $("home-title") : name === "exam" ? els.qText : els.status;
    if (target) {
      if (!target.hasAttribute("tabindex")) {
        target.setAttribute("tabindex", "-1");
      }
      target.focus({ preventScroll: true });
    }
    updateContinue();
  }

  function closeDialogs() {
    document.querySelectorAll("dialog[open]").forEach(function (dialog) {
      dialog.close();
    });
  }

  function registerWorker() {
    if (!("serviceWorker" in navigator)) {
      return;
    }
    window.addEventListener("load", function () {
      navigator.serviceWorker.register("sw.js", { updateViaCache: "none" }).catch(function () {
        /* Siden virker også uden offline-lager. */
      });
    });
  }

  function readJson(store, key) {
    try {
      var raw = store.getItem(key);
      if (!raw) {
        return null;
      }
      return JSON.parse(raw);
    } catch (error) {
      return null;
    }
  }

  function writeJson(store, key, value) {
    try {
      store.setItem(key, JSON.stringify(value));
    } catch (error) {
      /* Privat tilstand kan blokere lageret. Prøven virker stadig. */
    }
  }

  init();
})();
