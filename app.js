// ========================================
// TELEGRAM MINI APP
// ========================================

const tg = window.Telegram?.WebApp;

if (tg) {
    tg.ready();
    tg.expand();
}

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

// ========================================
// ДАННЫЕ ТЕСТА
// ========================================

let availableQuestions = [];
let selectedQuestions = [];
let currentQuestion = null;
let answerLocked = false;
let publishing = false;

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

    let previewHTML = `

        <h2 class="question-title">
            Проверь свои ответы
        </h2>

        <p class="progress-text">
            Выбрано вопросов: ${selectedQuestions.length} из 10
        </p>

    `;

    selectedQuestions.forEach((selected, questionIndex) => {

        const question = questionBank.find(
            q => q.id === selected.questionId
        );

        if (!question) return;

        previewHTML += `

            <div class="preview-card">

                <h3>
                    ${questionIndex + 1}. ${question.question}
                </h3>

                <div class="preview-options">

                    ${question.options.map((option, optionIndex) => `

                        <button

                            class="preview-option ${
                                selected.answerIndex === optionIndex
                                    ? "selected"
                                    : ""
                            }"

                            data-question="${questionIndex}"

                            data-answer="${optionIndex}"

                        >

                            ${option}

                        </button>

                    `).join("")}

                </div>

            </div>

        `;
    });

    // Кнопка публикации
    previewHTML += `

        <button class="start-button" id="confirmBtn">

            Опубликовать тест

        </button>

    `;

    questionFlow.innerHTML = previewHTML;

    // Изменение выбранных ответов
    document.querySelectorAll(".preview-option").forEach(button => {

        button.addEventListener("click", () => {

            const questionIndex =
                Number(button.dataset.question);

            const answerIndex =
                Number(button.dataset.answer);

            selectedQuestions[questionIndex].answerIndex =
                answerIndex;

            const scrollY = window.scrollY;

            showPreview();

            window.scrollTo(0, scrollY);

        });
    });

    // Публикация теста
    document.getElementById("confirmBtn").addEventListener("click", publishTest);
}

// ========================================
// ПУБЛИКАЦИЯ ТЕСТА НА СЕРВЕРЕ
// ========================================

function buildTestPayload() {

    return {
        questions: selectedQuestions.map(item => ({
            questionId: item.questionId,
            correctAnswerIndex: item.answerIndex
        }))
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
        const shareUrl =
            "https://t.me/share/url?url=" + encodeURIComponent(link) +
            "&text=" + encodeURIComponent("Проверь, насколько хорошо ты меня знаешь!");
        if (tg && tg.openTelegramLink) {
            tg.openTelegramLink(shareUrl);
        } else {
            window.open(shareUrl, "_blank");
        }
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
                    const shareUrl =
                        "https://t.me/share/url?url=" + encodeURIComponent(t.link) +
                        "&text=" + encodeURIComponent("Проверь, насколько хорошо ты меня знаешь!");
                    if (tg && tg.openTelegramLink) tg.openTelegramLink(shareUrl);
                    else window.open(shareUrl, "_blank");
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

const participantFlow = document.getElementById("participantFlow");
const participantFinish = document.getElementById("participantFinish");
const participantOptions = document.getElementById("participantOptions");
const participantNextBtn = document.getElementById("participantNextBtn");
const creatorNameEl = document.getElementById("creatorName");

// Получаем номер теста из ссылки
function getTestIdFromLink() {

    const fromUrl = new URLSearchParams(window.location.search).get("t");
    const fromStart = (tg?.initDataUnsafe?.start_param || "").replace(/^t_/, "");

    const id = (fromUrl || fromStart || "").toLowerCase();

    return /^[a-z0-9]{4,16}$/.test(id) ? id : null;
}

async function startParticipant(testId) {

    showScreen("participant");

    participantFlow.classList.add("hidden");
    participantFinish.classList.add("hidden");

    try {

        const test = await api("/api/tests/" + testId);

        participantTest = test;

        if (test.isOwner) {
            creatorNameEl.textContent = "Это твой собственный тест";
            showNotice("Свой тест пройти нельзя. Отправь ссылку друзьям, а результаты смотри в разделе «Статистика».");
            return;
        }

        creatorNameEl.textContent = "Тест от " + test.creatorName;

        // Если тест уже пройден, показываем прошлый результат
        if (test.previous) {
            showParticipantResult(test.previous, true);
            return;
        }

        participantQuestions = test.questionIds
            .map(id => questionBank.find(q => q.id === id))
            .filter(Boolean);

        if (participantQuestions.length !== test.questionIds.length) {
            creatorNameEl.textContent = "";
            showNotice("Этот тест создан в другой версии приложения. Попроси друга создать новый.");
            return;
        }

        participantAnswers = [];
        participantIndex = 0;

        participantFlow.classList.remove("hidden");

        renderParticipantQuestion();

    } catch (error) {

        creatorNameEl.textContent = "";
        showNotice(error.message);
    }
}

function showNotice(text) {

    participantFlow.classList.add("hidden");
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
            { answers: participantAnswers }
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
    participantFinish.classList.remove("hidden");
    participantFinish.innerHTML = "";

    const card = el("div", "finish-card");
    card.appendChild(el("h3", "", already ? "Ты уже проходил этот тест" : "Тест завершён!"));
    card.appendChild(el("div", "big-score", result.score + "/" + result.total));
    card.appendChild(el("p", "", "Столько вопросов о " + participantTest.creatorName + " ты угадал(а)."));
    participantFinish.appendChild(card);

    participantQuestions = participantTest.questionIds
        .map(id => questionBank.find(q => q.id === id))
        .filter(Boolean);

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

const linkedTestId = getTestIdFromLink();

if (linkedTestId) {

    startParticipant(linkedTestId);

} else {

    showScreen("home");
}
