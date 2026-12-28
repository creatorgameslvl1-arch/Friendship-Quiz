 // ========================================
// TELEGRAM MINI APP
// ========================================

const tg = window.Telegram?.WebApp;

if (tg) {
    tg.ready();
    tg.expand();
}

// Подключаем дополнительные стили (темы и новые элементы)
(function loadExtraStyles() {
    const link = document.createElement("link");
    link.rel = "stylesheet";
    link.href = "extra.css";
    document.head.appendChild(link);
})();

// Уведомления
function notify(message) {
    if (tg && tg.showAlert) {
        tg.showAlert(message);
    } else {
        alert(message);
    }
}

// ========================================
// ПОЛУЧЕНИЕ ЭЛЕМЕНТОВ
// ========================================

const homeScreen = document.getElementById("homeScreen");
const createScreen = document.getElementById("createScreen");
const statsScreen = document.getElementById("statsScreen");
const rankingScreen = document.getElementById("rankingScreen");
const participantScreen = document.getElementById("participantScreen");

const builder = document.getElementById("builder");
const questionFlow = document.getElementById("questionFlow");

const screens = {
    home: homeScreen,
    create: createScreen,
    stats: statsScreen,
    ranking: rankingScreen,
    participant: participantScreen
};

function showScreen(name) {
    Object.keys(screens).forEach(key => {
        screens[key].classList.toggle("hidden", key !== name);
    });
    window.scrollTo(0, 0);
}

// ========================================
// СВЯЗЬ С СЕРВЕРОМ
// ========================================

async function api(path, method = "GET", body = null) {

    if (!tg || !tg.initData) {
        throw new Error("Открой приложение внутри Telegram через бота.");
    }

    let response;

    try {
        response = await fetch(API_URL + path, {
            method: method,
            headers: {
                "Content-Type": "application/json",
                "X-Init-Data": tg.initData
            },
            body: body ? JSON.stringify(body) : undefined
        });
    } catch (error) {
        throw new Error("Нет связи с сервером. Проверь интернет.");
    }

    const data = await response.json().catch(() => ({}));

    if (!response.ok) {
        throw new Error(data.error || "Ошибка сервера");
    }

    return data;
}

// Безопасное создание элемента с текстом
function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
}

function formatDate(iso) {
    const d = new Date(iso);
    if (isNaN(d)) return "";
    return d.toLocaleDateString("ru-RU", { day: "numeric", month: "short" });
}

// Открыть окно «Поделиться» в Telegram
function shareToTelegram(url, text) {

    const shareUrl =
        "https://t.me/share/url?url=" + encodeURIComponent(url) +
        "&text=" + encodeURIComponent(text);

    if (tg && tg.openTelegramLink) {
        tg.openTelegramLink(shareUrl);
    } else {
        window.open(shareUrl, "_blank");
    }
}

// ========================================
// ПЛАТНЫЕ ФУНКЦИИ И ТЕМЫ ОФОРМЛЕНИЯ
// ========================================

const THEMES = [
    { id: "violet", name: "Фиолетовая", color: "#a78bfa" },
    { id: "ocean", name: "Океан", color: "#38bdf8" },
    { id: "sunset", name: "Закат", color: "#fb923c" },
    { id: "mint", name: "Мята", color: "#4ade80" }
];

const PRODUCT_INFO = {
    themes: {
        title: "Темы оформления",
        text: "Навсегда: 3 дополнительные цветовые темы приложения."
    },
    stats: {
        title: "Расширенная статистика",
        text: "Навсегда: график баллов друзей и разбор вопросов, где они ошибаются чаще всего."
    }
};

// Что куплено и сколько стоит (приходит с сервера)
let me = {
    owned: { themes: false, stats: false },
    prices: { themes: 10, stats: 25 }
};

let selectedTheme = "violet";
let shopRow = null;

function readSavedTheme() {

    try {
        const saved = localStorage.getItem("fq_theme");
        if (THEMES.some(t => t.id === saved)) return saved;
    } catch (error) {
        // Хранилище недоступно — используем стандартную тему
    }

    return "violet";
}

function saveTheme(id) {

    try {
        localStorage.setItem("fq_theme", id);
    } catch (error) {
        // Тема просто не запомнится
    }
}

// Применяем тему: дополнительные темы только после покупки
function paintTheme() {

    const id = (me.owned.themes || selectedTheme === "violet") ? selectedTheme : "violet";

    if (id === "violet") {
        document.documentElement.removeAttribute("data-theme");
    } else {
        document.documentElement.setAttribute("data-theme", id);
    }

    document.querySelectorAll(".theme-dot").forEach(dot => {
        dot.classList.toggle("active", dot.dataset.theme === id);
        dot.classList.toggle("locked", !me.owned.themes && dot.dataset.theme !== "violet");
    });

    renderShopRow();
}

function chooseTheme(id) {

    if (id !== "violet" && !me.owned.themes) {
        offerProduct("themes");
        return;
    }

    selectedTheme = id;
    saveTheme(id);
    paintTheme();
}

// Кнопки покупки на главном экране
function renderShopRow() {

    if (!shopRow) return;

    shopRow.innerHTML = "";

    ["themes", "stats"].forEach(product => {

        if (me.owned[product]) return;

        const btn = el(
            "button",
            "custom-button",
            "⭐ " + PRODUCT_INFO[product].title + " — " + me.prices[product] + " Stars"
        );

        btn.style.marginBottom = "10px";
        btn.addEventListener("click", () => offerProduct(product));

        shopRow.appendChild(btn);
    });

    if (me.owned.themes && me.owned.stats) {

        const note = el("p", "hint", "Все функции открыты ✓");
        note.style.textAlign = "center";
        shopRow.appendChild(note);
    }
}

function initThemes() {

    selectedTheme = readSavedTheme();

    const picker = el("div", "theme-picker");
    picker.appendChild(el("span", "", "Тема:"));

    THEMES.forEach(theme => {

        const dot = el("button", "theme-dot");
        dot.style.background = theme.color;
        dot.dataset.theme = theme.id;
        dot.setAttribute("aria-label", theme.name);
        dot.addEventListener("click", () => chooseTheme(theme.id));

        picker.appendChild(dot);
    });

    homeScreen.appendChild(picker);

    shopRow = el("div");
    shopRow.style.marginTop = "18px";
    homeScreen.appendChild(shopRow);

    paintTheme();

    // Узнаём у сервера, что куплено
    refreshMe();
}

// Запоминаем ответ сервера о покупках
function applyMe(data) {

    if (!data || !data.owned) return;

    me = {
        owned: { themes: !!data.owned.themes, stats: !!data.owned.stats },
        prices: data.prices || me.prices
    };

    paintTheme();
}

async function refreshMe() {

    try {

        applyMe(await api("/api/me"));

    } catch (error) {
        // Вне Telegram или нет связи — остаёмся с текущим состоянием
    }

    paintTheme();

    if (!statsScreen.classList.contains("hidden")) {
        loadStats();
    }
}

function sleep(ms) {
    return new Promise(resolve => setTimeout(resolve, ms));
}

// Предложение купить функцию
function offerProduct(product) {

    const info = PRODUCT_INFO[product];
    const price = me.prices[product];

    const message = info.text + " Цена: " + price + " Stars.";

    if (tg && tg.showPopup) {

        try {

            tg.showPopup({
                title: info.title,
                message: message,
                buttons: [
                    { id: "buy", type: "default", text: "Открыть за " + price + " Stars" },
                    { type: "cancel" }
                ]
            }, buttonId => {
                if (buttonId === "buy") buyProduct(product);
            });

        } catch (error) {
            buyProduct(product);
        }

        return;
    }

    notify(message + " Открой приложение в Telegram, чтобы купить.");
}

async function buyProduct(product) {

    try {

        const result = await api("/api/invoice", "POST", { product: product });

        if (result.owned) {
            await refreshMe();
            return;
        }

        if (!tg || !tg.openInvoice) {
            notify("Обнови Telegram до последней версии, чтобы оплатить.");
            return;
        }

        tg.openInvoice(result.link, async status => {

            if (status === "paid") {
                await waitForProduct(product);
            } else if (status === "failed") {
                notify("Оплата не прошла. Попробуй ещё раз.");
            }
        });

    } catch (error) {

        notify(error.message);
    }
}

// Платёж обрабатывается за секунду-две: ждём, пока сервер его запишет
async function waitForProduct(product) {

    for (let i = 0; i < 8 && !me.owned[product]; i++) {

        await refreshMe();

        if (!me.owned[product]) await sleep(1000);
    }

    if (me.owned[product]) {
        notify("Готово! «" + PRODUCT_INFO[product].title + "» открыто. Спасибо за поддержку.");
    } else {
        notify("Оплата получена. Функция включится в течение минуты. Если не появится, перезапусти приложение или напиши боту /paysupport.");
    }
}

// ========================================
// ДАННЫЕ ТЕСТА
// ========================================

let availableQuestions = [];
let selectedQuestions = [];
let currentQuestion = null;
let answerLocked = false;
let publishing = false;

const MAX_CUSTOM = 3;

// Вопрос из выбранных: либо из базы, либо свой
function itemData(item) {

    if (item.custom) {
        return { question: item.custom.text, options: item.custom.options };
    }

    const q = questionBank.find(x => x.id === item.questionId);

    return q ? { question: q.question, options: q.options } : null;
}

function customCount() {
    return selectedQuestions.filter(item => item.custom).length;
}

// ========================================
// ПЕРЕМЕШИВАНИЕ ВОПРОСОВ
// ========================================

function shuffleQuestions(questions) {

    const shuffled = [...questions];

    for (let i = shuffled.length - 1; i > 0; i--) {

        const j = Math.floor(Math.random() * (i + 1));

        [shuffled[i], shuffled[j]] =
            [shuffled[j], shuffled[i]];
    }

    return shuffled;
}

// ========================================
// ГЛАВНОЕ МЕНЮ
// ========================================

function resetCreator() {
    builder.classList.remove("hidden");
    questionFlow.classList.add("hidden");
    questionFlow.innerHTML = "";

    selectedQuestions = [];
    availableQuestions = [];
    currentQuestion = null;
    answerLocked = false;
    publishing = false;
}

// Открытие создания теста
document.getElementById("createBtn").addEventListener("click", () => {
    showScreen("create");
});

// Возвращение из создания теста
document.getElementById("backBtn").addEventListener("click", () => {
    resetCreator();
    showScreen("home");
});

// ========================================
// СОЗДАНИЕ ТЕСТА
// ========================================

document.getElementById("startCreateBtn").addEventListener("click", () => {

    availableQuestions = shuffleQuestions(questionBank);

    selectedQuestions = [];
    currentQuestion = null;

    builder.classList.add("hidden");
    questionFlow.classList.remove("hidden");

    showNextQuestion();
});

// ========================================
// СЛЕДУЮЩИЙ ВОПРОС
// ========================================

function showNextQuestion() {

    // Ограничение: максимум 10 вопросов
    if (selectedQuestions.length >= 10) {

        showFinishScreen();
        return;
    }

    // Проверка оставшихся вопросов
    if (availableQuestions.length === 0) {

        questionFlow.innerHTML = `
            <h3>Вопросы закончились</h3>

            <p>
                Не удалось набрать 10 вопросов.
            </p>
        `;

        return;
    }

    currentQuestion = availableQuestions.shift();

    answerLocked = false;

    renderQuestion();
}

// ========================================
// ОТОБРАЖЕНИЕ ВОПРОСА
// ========================================

function renderQuestion() {

    const progress = selectedQuestions.length + 1;

    questionFlow.innerHTML = `

        <p class="progress-text">
            Вопрос ${progress} из 10
        </p>

        <div class="progress-track">

            <div class="progress-fill"
                style="width: ${selectedQuestions.length * 10}%">
            </div>

        </div>

        <h2 class="question-title">
            ${currentQuestion.question}
        </h2>

        <div id="answerOptions"></div>

        <button class="skip-button" id="skipBtn">
            Пропустить вопрос →
        </button>
    `;

    const answerOptions =
        document.getElementById("answerOptions");

    // Создание вариантов ответов
    currentQuestion.options.forEach((option, index) => {

        const button = document.createElement("button");

        button.className = "answer-option";
        button.textContent = option;

        button.addEventListener("click", () => {

            selectAnswer(index);

        });

        answerOptions.appendChild(button);
    });

    // Пропуск вопроса
    document.getElementById("skipBtn").addEventListener("click", () => {

        if (answerLocked) return;

        answerLocked = true;

        showNextQuestion();
    });

    // Добавление своего вопроса
    if (customCount() < MAX_CUSTOM) {

        const customBtn = el(
            "button",
            "custom-button",
            "＋ Добавить свой вопрос (" + customCount() + "/" + MAX_CUSTOM + ")"
        );

        customBtn.addEventListener("click", showCustomForm);

        questionFlow.appendChild(customBtn);
    }
}

// ========================================
// СВОЙ ВОПРОС
// ========================================

function showCustomForm() {

    questionFlow.innerHTML = "";

    questionFlow.appendChild(el("h2", "question-title", "Свой вопрос"));

    questionFlow.appendChild(el("label", "field-label", "Текст вопроса (до 120 символов)"));

    const textInput = el("input", "text-input");
    textInput.type = "text";
    textInput.maxLength = 120;
    textInput.placeholder = "Например: Какой у меня любимый цвет?";
    questionFlow.appendChild(textInput);

    questionFlow.appendChild(el("label", "field-label", "4 варианта ответа (до 50 символов). Отметь кружком правильный."));

    const optionInputs = [];
    const radios = [];

    for (let i = 0; i < 4; i++) {

        const row = el("div", "option-edit");

        const radio = el("input");
        radio.type = "radio";
        radio.name = "customCorrect";
        radio.checked = i === 0;
        radios.push(radio);

        const input = el("input", "text-input");
        input.type = "text";
        input.maxLength = 50;
        input.placeholder = "Вариант " + (i + 1);
        optionInputs.push(input);

        row.appendChild(radio);
        row.appendChild(input);

        questionFlow.appendChild(row);
    }

    questionFlow.appendChild(el(
        "p",
        "hint",
        "Свой вопрос заменит один из случайных. Всего в тесте может быть до " +
        MAX_CUSTOM + " своих вопросов."
    ));

    const addBtn = el("button", "start-button", "Добавить в тест");
    questionFlow.appendChild(addBtn);

    const cancelBtn = el("button", "secondary-button", "Отмена");
    questionFlow.appendChild(cancelBtn);

    cancelBtn.addEventListener("click", renderQuestion);

    addBtn.addEventListener("click", () => {

        const text = textInput.value.replace(/\s+/g, " ").trim();
        const options = optionInputs.map(i => i.value.replace(/\s+/g, " ").trim());

        if (!text) {
            notify("Напиши текст вопроса.");
            return;
        }

        if (options.some(o => !o)) {
            notify("Заполни все 4 варианта ответа.");
            return;
        }

        if (new Set(options.map(o => o.toLowerCase())).size !== 4) {
            notify("Варианты ответа должны отличаться.");
            return;
        }

        const correct = radios.findIndex(r => r.checked);

        selectedQuestions.push({
            custom: { text: text, options: options },
            answerIndex: correct
        });

        // Вопрос из базы, который показывали, возвращаем обратно в очередь
        if (currentQuestion) {
            availableQuestions.unshift(currentQuestion);
        }

        showNextQuestion();
    });
}

// ========================================
// СОХРАНЕНИЕ ОТВЕТА СОЗДАТЕЛЯ
// ========================================

function selectAnswer(answerIndex) {

    // Защита от повторного нажатия
    if (answerLocked) return;

    // Защита от выбора больше 10 вопросов
    if (selectedQuestions.length >= 10) {

        showFinishScreen();
        return;
    }

    answerLocked = true;

    selectedQuestions.push({

        questionId: currentQuestion.id,

        answerIndex: answerIndex

    });

    showNextQuestion();
}

// ========================================
// ЗАВЕРШЕНИЕ ВЫБОРА ВОПРОСОВ
// ========================================

function showFinishScreen() {

    questionFlow.innerHTML = `

        <div class="finish-card">

            <h3>Тест готов!</h3>

            <p>
                Ты выбрал ${selectedQuestions.length} из 10 вопросов.
                Теперь можно проверить свои ответы
                перед публикацией.
            </p>

        </div>

        <button class="start-button" id="previewBtn">
            Посмотреть ответы
        </button>
    `;

    document.getElementById("previewBtn").addEventListener("click", () => {

        showPreview();

    });
}

// ========================================
// ПРЕДВАРИТЕЛЬНЫЙ ПРОСМОТР
// ========================================

function showPreview() {

    questionFlow.innerHTML = "";

    questionFlow.appendChild(el("h2", "question-title", "Проверь свои ответы"));

    questionFlow.appendChild(el(
        "p",
        "progress-text",
        "Выбрано вопросов: " + selectedQuestions.length + " из 10"
    ));

    selectedQuestions.forEach((selected, questionIndex) => {

        const data = itemData(selected);

        if (!data) return;

        const card = el("div", "preview-card");

        const title = el("h3", "", (questionIndex + 1) + ". " + data.question);

        if (selected.custom) {
            title.appendChild(el("span", "badge", "свой"));
        }

        card.appendChild(title);

        const options = el("div", "preview-options");

        data.options.forEach((option, optionIndex) => {

            const button = el(
                "button",
                "preview-option" + (selected.answerIndex === optionIndex ? " selected" : ""),
                option
            );

            // Изменение выбранного ответа
            button.addEventListener("click", () => {

                selectedQuestions[questionIndex].answerIndex = optionIndex;

                const scrollY = window.scrollY;

                showPreview();

                window.scrollTo(0, scrollY);
            });

            options.appendChild(button);
        });

        card.appendChild(options);

        questionFlow.appendChild(card);
    });

    // Кнопка публикации
    const confirmBtn = el("button", "start-button", "Опубликовать тест");
    confirmBtn.id = "confirmBtn";
    confirmBtn.addEventListener("click", publishTest);

    questionFlow.appendChild(confirmBtn);
}

// ========================================
// ПУБЛИКАЦИЯ ТЕСТА НА СЕРВЕРЕ
// ========================================

function buildTestPayload() {

    return {
        questions: selectedQuestions.map(item => {

            if (item.custom) {
                return {
                    custom: item.custom,
                    correctAnswerIndex: item.answerIndex
                };
            }

            return {
                questionId: item.questionId,
                correctAnswerIndex: item.answerIndex
            };
        })
    };
}

async function publishTest() {

    if (publishing) return;

    if (selectedQuestions.length !== 10) {

        notify("В тесте должно быть ровно 10 вопросов.");

        return;
    }

    const button = document.getElementById("confirmBtn");

    publishing = true;
    button.disabled = true;
    button.textContent = "Публикуем...";

    try {

        const result = await api("/api/tests", "POST", buildTestPayload());

        showPublished(result.link);

    } catch (error) {

        publishing = false;
        button.disabled = false;
        button.textContent = "Опубликовать тест";

        notify(error.message);
    }
}

function showPublished(link) {

    questionFlow.innerHTML = "";

    const card = el("div", "finish-card");
    card.appendChild(el("h3", "", "Тест опубликован!"));
    card.appendChild(el("p", "", "Отправь эту ссылку друзьям. Когда кто-то пройдёт тест, бот пришлёт тебе уведомление."));
    questionFlow.appendChild(card);

    questionFlow.appendChild(el("div", "link-box", link));

    const shareBtn = el("button", "start-button", "Отправить друзьям");
    shareBtn.addEventListener("click", () => {
        shareToTelegram(link, "Проверь, насколько хорошо ты меня знаешь!");
    });
    questionFlow.appendChild(shareBtn);

    const copyBtn = el("button", "secondary-button", "Скопировать ссылку");
    copyBtn.addEventListener("click", async () => {
        try {
            await navigator.clipboard.writeText(link);
            copyBtn.textContent = "Скопировано ✓";
        } catch (error) {
            notify("Не удалось скопировать. Нажми на ссылку и скопируй вручную.");
        }
    });
    questionFlow.appendChild(copyBtn);

    const homeBtn = el("button", "secondary-button", "На главную");
    homeBtn.addEventListener("click", () => {
        resetCreator();
        showScreen("home");
    });
    questionFlow.appendChild(homeBtn);
}

// ========================================
// ИНДИВИДУАЛЬНАЯ СТАТИСТИКА
// ========================================

function fillList(container, rows, emptyText) {

    container.innerHTML = "";

    if (!rows.length) {
        container.appendChild(el("p", "empty-stats", emptyText));
        return;
    }

    rows.forEach(row => container.appendChild(row));
}

function makeRow(name, meta, score) {

    const row = el("div", "list-row");

    const left = el("div", "row-name");
    left.appendChild(document.createTextNode(name));

    if (meta) {
        left.appendChild(document.createElement("br"));
        left.appendChild(el("span", "row-meta", meta));
    }

    row.appendChild(left);

    if (score !== null) {
        row.appendChild(el("div", "row-score", score));
    }

    return row;
}

// Дополнительные блоки статистики создаём один раз
function addStatsSection(id, title) {

    const box = el("div", "stats-history");
    box.appendChild(el("h3", "", title));

    const content = el("div");
    content.id = id;
    content.appendChild(el("p", "empty-stats", "Загрузка..."));
    box.appendChild(content);

    statsScreen.appendChild(box);
}

addStatsSection("scoreChart", "Какие баллы получают друзья");
addStatsSection("hardQuestions", "Где друзья ошибаются чаще всего");
addStatsSection("easyQuestions", "Что друзья знают лучше всего");

function extraSections() {
    return ["scoreChart", "hardQuestions", "easyQuestions"]
        .map(id => document.getElementById(id).parentNode);
}

function showUnlockedStats() {

    const sections = extraSections();

    sections.forEach(box => box.classList.remove("hidden"));

    sections[0].querySelector("h3").textContent = "Какие баллы получают друзья";
}

function showLockedStats() {

    const sections = extraSections();

    sections[1].classList.add("hidden");
    sections[2].classList.add("hidden");
    sections[0].classList.remove("hidden");

    sections[0].querySelector("h3").textContent = "Расширенная статистика";

    const box = document.getElementById("scoreChart");

    box.innerHTML = "";

    box.appendChild(el(
        "p",
        "hint",
        "Какие баллы получают друзья, на каких вопросах они ошибаются " +
        "чаще всего и что знают лучше всего. Открывается навсегда."
    ));

    const btn = el("button", "start-button", "Открыть за " + me.prices.stats + " Stars");

    btn.addEventListener("click", () => offerProduct("stats"));

    box.appendChild(btn);
}

function questionLabel(stat) {

    if (stat.text) return stat.text;

    const q = questionBank.find(x => x.id === stat.questionId);

    return q ? q.question : "Вопрос №" + stat.questionId;
}

function makeQuestionStat(stat) {

    const percent = Math.round(stat.right / stat.total * 100);

    const box = el("div", "qstat");
    box.appendChild(el("div", "qstat-text", questionLabel(stat)));

    const track = el("div", "qstat-track");
    const fill = el("div", "qstat-fill");
    fill.style.width = percent + "%";
    track.appendChild(fill);
    box.appendChild(track);

    box.appendChild(el(
        "div",
        "qstat-meta",
        "Верно: " + percent + "% (" + stat.right + " из " + stat.total + ")"
    ));

    return box;
}

function renderScoreChart(distribution, totalAttempts) {

    const container = document.getElementById("scoreChart");

    container.innerHTML = "";

    if (!totalAttempts) {
        container.appendChild(el("p", "empty-stats", "Пока нет результатов."));
        return;
    }

    const max = Math.max(...distribution, 1);

    const chart = el("div", "chart");
    const labels = el("div", "chart-labels");

    distribution.forEach((count, score) => {

        const col = el("div", "chart-col");
        col.appendChild(el("div", "chart-count", count ? String(count) : ""));

        const bar = el("div", "chart-bar" + (count ? "" : " zero"));
        bar.style.height = Math.max(3, Math.round(count / max * 100)) + "px";
        col.appendChild(bar);

        chart.appendChild(col);

        labels.appendChild(el("span", "", String(score)));
    });

    container.appendChild(chart);
    container.appendChild(labels);
}

function renderQuestionStats(questionStats) {

    const hardBox = document.getElementById("hardQuestions");
    const easyBox = document.getElementById("easyQuestions");

    const sorted = questionStats.filter(s => s.total > 0);

    const hard = sorted.filter(s => s.right < s.total).slice(0, 5);

    const hardKeys = new Set(hard.map(s => s.questionId + "|" + s.text));

    const easy = [...sorted].reverse()
        .filter(s => s.right > 0 && !hardKeys.has(s.questionId + "|" + s.text))
        .slice(0, 3);

    fillList(hardBox, hard.map(makeQuestionStat), "Пока нет данных.");
    fillList(easyBox, easy.map(makeQuestionStat), "Пока нет данных.");
}

async function loadStats() {

    const history = document.getElementById("statsHistory");
    const myTests = document.getElementById("myTests");

    try {

        const data = await api("/api/stats");

        document.getElementById("testsCreated").textContent = data.testsCreated;
        document.getElementById("totalAttempts").textContent = data.totalAttempts;
        document.getElementById("averageScore").textContent =
            data.averageScore === null ? "—" : data.averageScore + "/10";
        document.getElementById("bestScore").textContent =
            data.bestScore === null ? "—" : data.bestScore + "/10";

        fillList(
            history,
            data.history.map(h => makeRow(h.name, formatDate(h.date), h.score + "/10")),
            "Пока нет результатов. Создай тест и отправь его друзьям!"
        );

        applyMe(data);

        if (data.owned && data.owned.stats === false) {
            showLockedStats();
        } else {
            showUnlockedStats();
            renderScoreChart(data.distribution || [], data.totalAttempts);
            renderQuestionStats(data.questionStats || []);
        }

        fillList(
            myTests,
            data.tests.map(t => {
                const row = makeRow(
                    "Тест от " + formatDate(t.date),
                    "Прохождений: " + t.attempts,
                    null
                );
                const btn = el("button", "row-score", "Поделиться");
                btn.style.cssText = "background:none;border:none;font-size:13px;cursor:pointer;";
                btn.addEventListener("click", () => {
                    shareToTelegram(t.link, "Проверь, насколько хорошо ты меня знаешь!");
                });
                row.appendChild(btn);
                return row;
            }),
            "Ты ещё не создавал тесты."
        );

    } catch (error) {

        history.innerHTML = "";
        history.appendChild(el("p", "empty-stats", error.message));
        myTests.innerHTML = "";
    }
}

document.getElementById("statsBtn").addEventListener("click", () => {

    showScreen("stats");

    loadStats();

});

// Возвращение из статистики
document.getElementById("backStatsBtn").addEventListener("click", () => {

    showScreen("home");

});

// ========================================
// РЕЙТИНГ
// ========================================

async function loadRanking() {

    const friendsBox = document.getElementById("rankingFriends");
    const mineBox = document.getElementById("rankingMine");

    try {

        const data = await api("/api/ranking");

        fillList(
            friendsBox,
            data.friends.map((f, i) => makeRow(
                (i + 1) + ". " + f.name,
                "Тестов пройдено: " + f.tests,
                f.average + "/10"
            )),
            "Пока никто не прошёл твои тесты."
        );

        fillList(
            mineBox,
            data.mine.map(m => makeRow(
                "Тест от " + m.name,
                formatDate(m.date),
                m.score + "/10"
            )),
            "Ты ещё не проходил тесты друзей."
        );

    } catch (error) {

        friendsBox.innerHTML = "";
        friendsBox.appendChild(el("p", "empty-stats", error.message));
        mineBox.innerHTML = "";
    }
}

document.getElementById("rankingBtn").addEventListener("click", () => {

    showScreen("ranking");

    loadRanking();

});

document.getElementById("backRankingBtn").addEventListener("click", () => {

    showScreen("home");

});

// ========================================
// ПРОХОЖДЕНИЕ ТЕСТА ПО ССЫЛКЕ
// ========================================

let participantTest = null;
let participantQuestions = [];
let participantAnswers = [];
let participantIndex = 0;
let participantSelected = null;
let participantSending = false;
let participantAnonymous = false;

const participantFlow = document.getElementById("participantFlow");
const participantFinish = document.getElementById("participantFinish");
const participantOptions = document.getElementById("participantOptions");
const participantNextBtn = document.getElementById("participantNextBtn");
const creatorNameEl = document.getElementById("creatorName");

// Экран перед началом теста (создаём в JS)
const participantIntro = el("div", "hidden");
participantIntro.id = "participantIntro";
participantFlow.parentNode.insertBefore(participantIntro, participantFlow);

// Получаем номер теста из ссылки
function getTestIdFromLink() {

    const fromUrl = new URLSearchParams(window.location.search).get("t");
    const fromStart = (tg?.initDataUnsafe?.start_param || "").replace(/^t_/, "");

    const id = (fromUrl || fromStart || "").toLowerCase();

    return /^[a-z0-9]{4,16}$/.test(id) ? id : null;
}

// Вопросы теста в виде { question, options }
function buildParticipantQuestions(test) {

    const list = [];

    for (const item of test.items) {

        if (item.text) {
            list.push({ question: item.text, options: item.options });
            continue;
        }

        const q = questionBank.find(x => x.id === item.id);

        if (!q) return null;

        list.push({ question: q.question, options: q.options });
    }

    return list;
}

// Рейтинг теста: кто лучше всех знает создателя
function buildLeaderboardCard(lb, creatorName, emptyText) {

    const box = el("div", "stats-history");
    box.appendChild(el("h3", "", "Рейтинг: кто лучше знает " + creatorName));

    const list = el("div");

    if (!lb || !lb.total) {

        list.appendChild(el("p", "empty-stats", emptyText));

    } else {

        lb.top.forEach(entry => {

            const row = makeRow(
                entry.rank + ". " + entry.name + (entry.isMe ? " (ты)" : ""),
                null,
                entry.score + "/10"
            );

            if (entry.isMe) row.classList.add("me-row");

            list.appendChild(row);
        });

        if (lb.total > lb.top.length) {

            const more = lb.total - lb.top.length;

            list.appendChild(el(
                "p",
                "hint",
                "и ещё " + more + " " + (more === 1 ? "участник" : "участников") +
                (lb.myRank && lb.myRank > lb.top.length ? ". Твоё место: " + lb.myRank : "")
            ));
        }
    }

    box.appendChild(list);

    return box;
}

async function startParticipant(testId) {

    showScreen("participant");

    participantFlow.classList.add("hidden");
    participantFinish.classList.add("hidden");
    participantIntro.classList.add("hidden");

    try {

        const test = await api("/api/tests/" + testId);

        participantTest = test;

        if (test.isOwner) {
            creatorNameEl.textContent = "Это твой собственный тест";
            showNotice("Свой тест пройти нельзя. Отправь ссылку друзьям, а результаты смотри в разделе «Статистика».");

            participantFinish.insertBefore(
                buildLeaderboardCard(test.leaderboard, "тебя", "Пока никто не прошёл этот тест."),
                participantFinish.lastChild
            );

            return;
        }

        creatorNameEl.textContent = "Тест от " + test.creatorName;

        participantQuestions = buildParticipantQuestions(test);

        if (!participantQuestions) {
            creatorNameEl.textContent = "";
            showNotice("Этот тест создан в другой версии приложения. Попроси друга создать новый.");
            return;
        }

        // Если тест уже пройден, показываем прошлый результат
        if (test.previous) {
            test.previous.leaderboard = test.leaderboard;
            showParticipantResult(test.previous, true);
            return;
        }

        showIntro();

    } catch (error) {

        creatorNameEl.textContent = "";
        showNotice(error.message);
    }
}

function showIntro() {

    participantIntro.innerHTML = "";
    participantIntro.classList.remove("hidden");

    const card = el("div", "info-card");
    card.appendChild(el("strong", "", "10 вопросов о " + participantTest.creatorName));
    card.appendChild(el("p", "", "Выбирай ответ, который, как ты думаешь, выбрал(а) " + participantTest.creatorName + ". Пройти тест можно один раз."));
    participantIntro.appendChild(card);

    participantIntro.appendChild(buildLeaderboardCard(
        participantTest.leaderboard,
        participantTest.creatorName,
        "Пока никто не прошёл тест. Стань первым!"
    ));

    const toggle = el("label", "toggle-row");
    const checkbox = el("input");
    checkbox.type = "checkbox";
    toggle.appendChild(checkbox);

    const label = el("div", "", "Пройти анонимно");
    label.appendChild(el("small", "", "Твоё имя и результат видят создатель и другие участники теста. Анонимно: везде будет «Аноним»."));
    toggle.appendChild(label);

    participantIntro.appendChild(toggle);

    const startBtn = el("button", "start-button", "Начать тест →");
    startBtn.addEventListener("click", () => {

        participantAnonymous = checkbox.checked;

        participantAnswers = [];
        participantIndex = 0;

        participantIntro.classList.add("hidden");
        participantFlow.classList.remove("hidden");

        renderParticipantQuestion();
    });
    participantIntro.appendChild(startBtn);
}

function showNotice(text) {

    participantFlow.classList.add("hidden");
    participantIntro.classList.add("hidden");
    participantFinish.classList.remove("hidden");
    participantFinish.innerHTML = "";

    participantFinish.appendChild(el("div", "notice", text));

    appendCreateOwnButton(participantFinish);
}

function appendCreateOwnButton(container) {

    const btn = el("button", "secondary-button", "Создать свой тест");

    btn.addEventListener("click", () => {
        window.history.replaceState(null, "", window.location.pathname);
        showScreen("home");
    });

    container.appendChild(btn);
}

function renderParticipantQuestion() {

    const question = participantQuestions[participantIndex];
    const total = participantQuestions.length;

    participantSelected = null;

    document.getElementById("participantProgress").textContent =
        "Вопрос " + (participantIndex + 1) + " из " + total;

    document.getElementById("participantProgressFill").style.width =
        ((participantIndex + 1) / total * 100) + "%";

    document.getElementById("participantQuestion").textContent =
        question.question;

    participantOptions.innerHTML = "";

    question.options.forEach((option, index) => {

        const button = el("button", "answer-option", option);

        button.addEventListener("click", () => {

            participantSelected = index;

            participantOptions.querySelectorAll(".answer-option").forEach(b => {
                b.classList.remove("selected");
            });

            button.classList.add("selected");

            participantNextBtn.disabled = false;
        });

        participantOptions.appendChild(button);
    });

    participantNextBtn.disabled = true;
    participantNextBtn.textContent =
        participantIndex === total - 1 ? "Завершить" : "Следующий вопрос →";
}

participantNextBtn.addEventListener("click", async () => {

    if (participantSelected === null || participantSending) return;

    participantAnswers.push(participantSelected);

    if (participantIndex < participantQuestions.length - 1) {

        participantIndex++;
        renderParticipantQuestion();
        return;
    }

    // Последний вопрос: отправляем ответы на сервер
    participantSending = true;
    participantNextBtn.disabled = true;
    participantNextBtn.textContent = "Отправляем...";

    try {

        const result = await api(
            "/api/tests/" + participantTest.id + "/submit",
            "POST",
            { answers: participantAnswers, anonymous: participantAnonymous }
        );

        showParticipantResult(result, result.alreadyPassed);

    } catch (error) {

        // Не потеряем последний ответ: можно нажать ещё раз
        participantAnswers.pop();
        participantNextBtn.disabled = false;
        participantNextBtn.textContent = "Завершить";

        notify(error.message);

    } finally {

        participantSending = false;
    }
});

function showParticipantResult(result, already) {

    participantFlow.classList.add("hidden");
    participantIntro.classList.add("hidden");
    participantFinish.classList.remove("hidden");
    participantFinish.innerHTML = "";

    const card = el("div", "finish-card");
    card.appendChild(el("h3", "", already ? "Ты уже проходил этот тест" : "Тест завершён!"));
    card.appendChild(el("div", "big-score", result.score + "/" + result.total));
    card.appendChild(el("p", "", "Столько вопросов о " + participantTest.creatorName + " ты угадал(а)."));
    participantFinish.appendChild(card);

    const lb = result.leaderboard;

    if (lb && lb.myRank) {

        card.appendChild(el(
            "p",
            "",
            "Твоё место в рейтинге: " + lb.myRank + " из " + lb.total
        ));
    }

    // Поделиться результатом
    const shareBtn = el("button", "start-button", "Поделиться результатом");
    shareBtn.style.marginBottom = "18px";
    shareBtn.addEventListener("click", () => {
        shareToTelegram(
            participantTest.botLink,
            "Я угадал(а) " + result.score + " из " + result.total +
            " вопросов о " + participantTest.creatorName +
            "! А ты хорошо знаешь своих друзей? Создай свой тест:"
        );
    });
    participantFinish.appendChild(shareBtn);

    if (lb) {
        participantFinish.appendChild(buildLeaderboardCard(
            lb,
            participantTest.creatorName,
            "Пока никто не прошёл тест."
        ));
    }

    participantQuestions.forEach((question, i) => {

        const right = result.correctAnswers[i];
        const yours = result.yourAnswers[i];
        const isRight = right === yours;

        const item = el("div", "result-card");
        item.appendChild(el("h4", "", (i + 1) + ". " + question.question));
        item.appendChild(el("p", isRight ? "ok" : "bad", (isRight ? "✓ " : "✗ ") + "Твой ответ: " + question.options[yours]));

        if (!isRight) {
            item.appendChild(el("p", "ok", "Правильно: " + question.options[right]));
        }

        participantFinish.appendChild(item);
    });

    appendCreateOwnButton(participantFinish);

    window.scrollTo(0, 0);
}

// ========================================
// ЗАПУСК
// ========================================

initThemes();

const linkedTestId = getTestIdFromLink();

if (linkedTestId) {

    startParticipant(linkedTestId);

} else {

    showScreen("home");
}
