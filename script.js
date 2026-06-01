// ==UserScript==
// @name         WorldBomb Script by Theus24
// @namespace    https://tampermonkey.net
// @version      1.32
// @description  Resoluções automaticas/legit no World Bomb :D
// @match        https://wordbomb.io/*
// @grant        GM_addStyle
// @grant        GM_xmlhttpRequest
// ==/UserScript==

(function () {
    'use strict';

    const WORD_LIST_URL = "https://raw.githubusercontent.com/Theus24/World-Bomb-Script/refs/heads/main/palavras.txt";

    let words = [];
    let realisticMode = true;
    let typingSpeed = 80; // velociade base de digitção
    let isTyping = false;
    let usedWords = new Set();

    // estado do envio das mensagens/dicionario
    let sendMsgEnabled = false;
    let sendMsgInterval = 60; // seconds
    let sendMsgText = "";
    let sendMsgTimer = null;
    const BRAZIL_WORD_URL = "https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/pt/pt_50k.txt";

    // carrega as palavras
    function loadWords() {
        solverStatusEl.textContent = "Carregando palavras…";

        GM_xmlhttpRequest({
            method: "GET",
            url: WORD_LIST_URL,
            onload: (res) => {
                words = res.responseText.split("\n")
                    .map(w => w.trim().toLowerCase())
                    .filter(w => w.length >= 4 && w.length <= 20);

                solverStatusEl.textContent = `✓ ${words.length.toLocaleString()} palavras carregadas`;
            },
            onerror: () => {
                solverStatusEl.textContent = "✗ Falha ao carregar palavras";
            }
        });
    }

    // procura a melhor palavra
    function findWord(prompt) {
        prompt = prompt.toLowerCase().trim();
        if (!prompt) return null;

        const matches = words.filter(w => w.includes(prompt) && !usedWords.has(w));
        if (matches.length === 0) {
            usedWords.clear();
            return words.find(w => w.includes(prompt)) || null;
        }

        matches.sort((a, b) => b.length - a.length);
        const top = matches.slice(0, 5);
        return top[Math.floor(Math.random() * top.length)];
    }

    // manda a key para o "corpo"
    function dispatchKey(char) {
        const target = document.body;

        target.dispatchEvent(new KeyboardEvent("keydown", {
            key: char,
            code: "Key" + char.toUpperCase(),
            keyCode: char.toUpperCase().charCodeAt(0),
            which: char.toUpperCase().charCodeAt(0),
            bubbles: true,
            cancelable: true
        }));

        target.dispatchEvent(new KeyboardEvent("keypress", {
            key: char,
            code: "Key" + char.toUpperCase(),
            keyCode: char.charCodeAt(0),
            which: char.charCodeAt(0),
            bubbles: true,
            cancelable: true
        }));

        target.dispatchEvent(new KeyboardEvent("keyup", {
            key: char,
            code: "Key" + char.toUpperCase(),
            keyCode: char.toUpperCase().charCodeAt(0),
            which: char.toUpperCase().charCodeAt(0),
            bubbles: true,
            cancelable: true
        }));
    }

    // localizar input do site (ignora nossa UI)
    function getSiteInput() {
        const els = Array.from(document.querySelectorAll('input, textarea'))
            .filter(el => !el.closest('#wb-solver-ui'))
            .filter(el => el.offsetParent !== null);

        return els[0] || null;
    }

    function dispatchEnter() {
        const target = document.body;

        target.dispatchEvent(new KeyboardEvent("keydown", {
            key: "Enter",
            code: "Enter",
            keyCode: 13,
            which: 13,
            bubbles: true,
            cancelable: true
        }));

        target.dispatchEvent(new KeyboardEvent("keyup", {
            key: "Enter",
            code: "Enter",
            keyCode: 13,
            which: 13,
            bubbles: true,
            cancelable: true
        }));
    }

    // type word
    async function typeWord(word) {
        if (!word || isTyping) return;

        isTyping = true;
        usedWords.add(word);
        promptInput.blur();

        // remove espaços/trailing whitespace acidentais e evita digitar espaços nada haver
        word = String(word).replace(/\s+$/g, '');

        // certifica que a velocidade seja um numero inteiro
        const baseSpeed = Math.max(5, parseInt(typingSpeed, 10) || 80);

        if (realisticMode) {
            for (const char of word) {
                if (char.trim() === '') continue; // ignora espaços invisíveis

                // +/- 40% da velocidade base
                const jitterRange = Math.max(1, Math.floor(baseSpeed * 0.8));
                const jitter = Math.floor(Math.random() * jitterRange) - Math.floor(jitterRange / 2);
                const delay = Math.max(5, baseSpeed + jitter);

                await new Promise(r => setTimeout(r, delay));
                dispatchKey(char);
            }

            // breve pausa
            await new Promise(r => setTimeout(r, Math.max(50, Math.floor(baseSpeed / 2))));
        } else {
            for (const char of word) {
                if (char.trim() === '') continue;
                dispatchKey(char);
                await new Promise(r => setTimeout(r, baseSpeed));
            }
        }

        // espera final após o envio
        await new Promise(r => setTimeout(r, Math.max(30, Math.floor(baseSpeed / 2))));
        dispatchEnter();

        lastWordEl.textContent = word;
        solverStatusEl.textContent = `Digitado: ${word}`;

        await new Promise(r => setTimeout(r, 300));

        isTyping = false;
        promptInput.value = "";
        promptInput.focus();
    }

    function handlePromptSubmit() {
        if (isTyping) return;

        const prompt = promptInput.value.trim();
        if (!prompt) return;

        if (words.length === 0) {
            solverStatusEl.textContent = "Palavras ainda carregando…";
            return;
        }

        const word = findWord(prompt);
        if (!word) {
            solverStatusEl.textContent = `Nenhuma palavra encontrada para "${prompt}"`;
            return;
        }

        solverStatusEl.textContent = `Encontrada: ${word}`;
        lastWordEl.textContent = "—";
        typeWord(word);
    }

    // manda a mensagem via input
    async function sendChatMessage(text) {
        if (!text.trim()) return;

        const chatInput = document.querySelector(".wb-chat-input") || document.querySelectorAll("input")[2];
        if (!chatInput) {
            miscStatusEl.textContent = "✗ Chat input not found";
            return;
        }

        chatInput.focus();
        chatInput.value = text;
        chatInput.dispatchEvent(new Event("input", { bubbles: true }));

        await new Promise(r => setTimeout(r, 100));

        chatInput.dispatchEvent(new KeyboardEvent("keydown", {
            key: "Enter",
            code: "Enter",
            keyCode: 13,
            which: 13,
            bubbles: true,
            cancelable: true
        }));

        chatInput.dispatchEvent(new KeyboardEvent("keyup", {
            key: "Enter",
            code: "Enter",
            keyCode: 13,
            which: 13,
            bubbles: true,
            cancelable: true
        }));

        chatInput.value = "";
        chatInput.dispatchEvent(new Event("input", { bubbles: true }));
        chatInput.blur();

        miscStatusEl.textContent = `Sent: "${text}"`;
    }

    function startSendMsg() {
        if (sendMsgTimer) clearInterval(sendMsgTimer);

        sendChatMessage(sendMsgText);
        sendMsgTimer = setInterval(() => sendChatMessage(sendMsgText), sendMsgInterval * 1000);
    }

    function stopSendMsg() {
        if (sendMsgTimer) {
            clearInterval(sendMsgTimer);
            sendMsgTimer = null;
        }

        miscStatusEl.textContent = "Stopped";
    }

    function formatInterval(secs) {
        if (secs < 60) return `${secs}s`;

        const m = Math.floor(secs / 60);
        const s = secs % 60;

        return s === 0 ? `${m}m` : `${m}m ${s}s`;
    }

    // interface
    const ui = document.createElement("div");
    ui.id = "wb-solver-ui";
    document.body.appendChild(ui);

    const uiHeader = document.createElement("div");
    uiHeader.id = "wb-header";
    uiHeader.textContent = "💣 WordBomb.io Cheat Menu";
    ui.appendChild(uiHeader);

    const tabBar = document.createElement("div");
    tabBar.id = "wb-tabs";
    ui.appendChild(tabBar);

    const tabContents = {};

    ["Solver", "Misc"].forEach((name, i) => {
        const tab = document.createElement("div");
        tab.className = "wb-tab" + (i === 0 ? " wb-tab-active" : "");
        // exibir rótulos em português, manter chaves internas
        tab.textContent = name === 'Solver' ? 'Solução' : (name === 'Misc' ? 'Diversos' : name);
        tab.dataset.tab = name;
        tabBar.appendChild(tab);

        const content = document.createElement("div");
        content.className = "wb-tab-content" + (i === 0 ? " wb-tab-content-active" : "");
        content.id = "wb-tab-" + name.toLowerCase();
        ui.appendChild(content);

        tabContents[name] = content;

        tab.addEventListener("click", () => {
            document.querySelectorAll(".wb-tab").forEach(t => t.classList.remove("wb-tab-active"));
            document.querySelectorAll(".wb-tab-content").forEach(c => c.classList.remove("wb-tab-content-active"));

            tab.classList.add("wb-tab-active");
            content.classList.add("wb-tab-content-active");
        });
    });

    // Solver tab
    const solverTab = tabContents["Solver"];

    const realisticRow = document.createElement("div");
    realisticRow.className = "wb-row";

    const realisticLabel = document.createElement("label");
    realisticLabel.className = "wb-toggle-label";

    const realisticCheck = document.createElement("input");
    realisticCheck.type = "checkbox";
    realisticCheck.checked = true;
    realisticCheck.addEventListener("change", () => {
        realisticMode = realisticCheck.checked;
    });

    realisticLabel.appendChild(realisticCheck);
    realisticLabel.appendChild(document.createTextNode(" Digitação realista"));
    realisticRow.appendChild(realisticLabel);
    solverTab.appendChild(realisticRow);
    solverTab.appendChild(Object.assign(document.createElement("div"), { className: "wb-divider" }));

    const inputRow = document.createElement("div");
    inputRow.className = "wb-row";

    const promptInput = document.createElement("input");
    promptInput.type = "text";
    promptInput.id = "wb-prompt-input";
    promptInput.placeholder = "Digite o prompt…";
    promptInput.maxLength = 6;
    promptInput.addEventListener("keydown", (e) => {
        e.stopPropagation();
        if (e.key === "Enter") handlePromptSubmit();
    });

    inputRow.appendChild(promptInput);

    const goBtn = document.createElement("button");
    goBtn.id = "wb-go-btn";
    goBtn.textContent = "Ir";
    goBtn.addEventListener("click", handlePromptSubmit);

    const resetBtn = document.createElement("button");
    resetBtn.id = "wb-reset-btn";
    resetBtn.textContent = "Reset";
    resetBtn.addEventListener("click", () => {
        usedWords.clear();
        solverStatusEl.textContent = 'Resetado — palavras liberadas';
    });

    inputRow.appendChild(goBtn);
    inputRow.appendChild(resetBtn);
    solverTab.appendChild(inputRow);
    solverTab.appendChild(Object.assign(document.createElement("div"), { className: "wb-divider" }));

    // velocidade de digitação
    const speedRow = document.createElement('div');
    speedRow.className = 'wb-row wb-col';

    const speedTop = document.createElement('div');
    speedTop.className = 'wb-row wb-slider-top';

    const speedLabel = document.createElement('span');
    speedLabel.className = 'wb-label';
    speedLabel.textContent = 'Velocidade (ms):';

    const speedVal = document.createElement('span');
    speedVal.className = 'wb-value';
    speedVal.textContent = typingSpeed + 'ms';

    speedTop.appendChild(speedLabel);
    speedTop.appendChild(speedVal);

    const speedSlider = document.createElement('input');
    speedSlider.type = 'range';
    speedSlider.className = 'wb-slider';
    speedSlider.min = 10;
    speedSlider.max = 300;
    speedSlider.value = typingSpeed;
    speedSlider.addEventListener('input', () => {
        typingSpeed = parseInt(speedSlider.value, 10);
        speedVal.textContent = typingSpeed + 'ms';
    });

    speedRow.appendChild(speedTop);
    speedRow.appendChild(speedSlider);
    solverTab.appendChild(speedRow);

    const lastWordRow = document.createElement("div");
    lastWordRow.className = "wb-row";

    const lastWordTitle = document.createElement("span");
    lastWordTitle.className = "wb-label";
    lastWordTitle.textContent = "Última palavra:";

    const lastWordEl = document.createElement("span");
    lastWordEl.className = "wb-value";
    lastWordEl.textContent = "—";

    lastWordRow.appendChild(lastWordTitle);
    lastWordRow.appendChild(lastWordEl);
    solverTab.appendChild(lastWordRow);

    const solverStatusRow = document.createElement("div");
    solverStatusRow.className = "wb-row";

    const solverStatusEl = document.createElement("span");
    solverStatusEl.className = "wb-status";
    solverStatusEl.textContent = "Inicializando…";

    solverStatusRow.appendChild(solverStatusEl);
    solverTab.appendChild(solverStatusRow);

    // Misc tab
    const miscTab = tabContents["Misc"];

    const miscStatusRow = document.createElement("div");
    miscStatusRow.className = "wb-row";

    const miscStatusEl = document.createElement("span");
    miscStatusEl.className = "wb-status";
    miscStatusEl.textContent = "—";

    miscStatusRow.appendChild(miscStatusEl);
    miscTab.appendChild(miscStatusRow);

    // --- parte legit
    const legitContainer = document.createElement('div');
    legitContainer.className = 'wb-legit-container';

    const legitRow = document.createElement('div');
    legitRow.className = 'wb-row';

    const legitInput = document.createElement('input');
    legitInput.type = 'text';
    legitInput.placeholder = 'Legit: digite o prompt…';
    legitInput.maxLength = 6;
    legitInput.className = 'wb-text-input';
    legitInput.addEventListener('keydown', (e) => { e.stopPropagation(); if (e.key === 'Enter') handleLegitSearch(); });

    const legitBtn = document.createElement('button');
    legitBtn.textContent = 'Buscar';
    legitBtn.className = 'wb-go-btn';
    legitBtn.addEventListener('click', handleLegitSearch);

    legitRow.appendChild(legitInput);
    legitRow.appendChild(legitBtn);

    const legitResult = document.createElement('div');
    legitResult.className = 'wb-value';
    legitResult.style.marginTop = '6px';
    legitResult.style.textAlign = 'right';
    legitResult.style.width = '100%';
    legitResult.style.paddingRight = '8px';
    legitResult.style.boxSizing = 'border-box';
    legitResult.textContent = '—';

    const legitStatus = document.createElement('div');
    legitStatus.className = 'wb-status';
    legitStatus.textContent = 'Inicializando…';

    legitContainer.appendChild(legitRow);
    legitContainer.appendChild(legitResult);
    legitContainer.appendChild(legitStatus);

    miscTab.appendChild(Object.assign(document.createElement('div'), { className: 'wb-divider' }));
    miscTab.appendChild(legitContainer);

    // armazem das palavras legit
    let wordsLegit = [];

    function loadWordsLegit() {
        legitStatus.textContent = 'Carregando palavras…';

        GM_xmlhttpRequest({
            method: 'GET',
            url: BRAZIL_WORD_URL,
            onload: (res) => {
                wordsLegit = res.responseText
                    .split('\n')
                    .map(w => w.split(' ')[0].toLowerCase())
                    .filter(w => w && w.length >= 4);

                legitStatus.textContent = `✓ ${wordsLegit.length.toLocaleString()} palavras carregadas`;
            },
            onerror: () => {
                legitStatus.textContent = '✗ Falha ao carregar palavras';
            }
        });
    }

    function findWordsLegit(prompt) {
        const q = String(prompt || '').toLowerCase().trim();
        if (!q) return [];

        const found = [];
        for (const w of wordsLegit) {
            if (w.includes(q)) {
                found.push(w);
                if (found.length >= 50) break;
            }
        }

        return found.sort((a, b) => b.length - a.length).slice(0, 5);
    }

    function handleLegitSearch() {
        const q = legitInput.value;
        if (!q) return;

        if (wordsLegit.length === 0) {
            legitResult.textContent = 'Carregando...';
            return;
        }

        const results = findWordsLegit(q);
        if (!results || results.length === 0) {
            legitResult.innerHTML = 'nenhuma';
        } else {
            legitResult.innerHTML = results.join('<br>');
        }
    }

    // carrega as legit words
    loadWordsLegit();

    let dragging = false;
    let dragOffX = 0;
    let dragOffY = 0;

    uiHeader.addEventListener("mousedown", (e) => {
        dragging = true;
        dragOffX = e.clientX - ui.getBoundingClientRect().left;
        dragOffY = e.clientY - ui.getBoundingClientRect().top;
        e.preventDefault();
    });

    document.addEventListener("mousemove", (e) => {
        if (!dragging) return;

        const x = e.clientX - dragOffX;
        const y = e.clientY - dragOffY;

        ui.style.cssText += `left:${x}px!important;top:${y}px!important;right:auto!important;bottom:auto!important;`;
    });
    document.addEventListener("mouseup", () => {
        dragging = false;
    });

    // Styles
    GM_addStyle(`
    @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&display=swap');

    #wb-solver-ui {
        position: fixed !important;
        top: 20px !important;
        right: 20px !important;
        width: 240px !important;
        background: #0f1117 !important;
        border: 1px solid rgba(255,255,255,0.08) !important;
        border-radius: 14px !important;
        padding: 0 0 12px 0 !important;
        z-index: 999999 !important;
        pointer-events: auto !important;
        box-shadow: 0 8px 32px rgba(0, 0, 0, 0.6) !important;
        font-family: 'DM Sans', system-ui, sans-serif !important;
        user-select: none !important;
    }

    #wb-header {
        background: #1a1d2e !important;
        color: #e8eaf0 !important;
        font-size: 13px !important;
        font-weight: 700 !important;
        padding: 10px 14px !important;
        border-radius: 14px 14px 0 0 !important;
        cursor: grab !important;
        border-bottom: 1px solid rgba(255,255,255,0.06) !important;
        letter-spacing: 0.2px !important;
    }

    #wb-header:active {
        cursor: grabbing !important;
    }

    #wb-tabs {
        display: flex !important;
        border-bottom: 1px solid rgba(255,255,255,0.06) !important;
    }

    .wb-tab {
        flex: 1 !important;
        text-align: center !important;
        padding: 8px 0 !important;
        font-size: 12px !important;
        font-weight: 600 !important;
        color: #6b7280 !important;
        cursor: pointer !important;
        font-family: 'DM Sans', system-ui, sans-serif !important;
        transition: color 0.15s, border-bottom 0.15s !important;
        border-bottom: 2px solid transparent !important;
    }

    .wb-tab:hover {
        color: #c4c7d4 !important;
    }

    .wb-tab-active {
        color: #0ea5e9 !important;
        border-bottom: 2px solid #0ea5e9 !important;
    }

    .wb-tab-content {
        display: none !important;
        padding-top: 4px !important;
    }

    .wb-tab-content-active {
        display: block !important;
    }

    .wb-row {
        display: flex !important;
        align-items: center !important;
        justify-content: space-between !important;
        padding: 6px 14px !important;
        gap: 8px !important;
    }

    .wb-col {
        flex-direction: column !important;
        align-items: stretch !important;
        gap: 4px !important;
    }

    .wb-slider-top {
        padding: 0 !important;
    }

    .wb-section-label {
        padding: 8px 14px 2px 14px !important;
        font-size: 11px !important;
        font-weight: 700 !important;
        color: #4b5563 !important;
        text-transform: uppercase !important;
        letter-spacing: 0.8px !important;
        font-family: 'DM Sans', system-ui, sans-serif !important;
    }

    .wb-toggle-label {
        display: flex !important;
        align-items: center !important;
        gap: 8px !important;
        font-size: 12.5px !important;
        color: #c4c7d4 !important;
        cursor: pointer !important;
        font-family: 'DM Sans', system-ui, sans-serif !important;
    }

    .wb-toggle-label input[type="checkbox"] {
        width: 14px !important;
        height: 14px !important;
        cursor: pointer !important;
        accent-color: #0ea5e9 !important;
    }

    .wb-divider {
        height: 1px !important;
        background: rgba(255,255,255,0.06) !important;
        margin: 6px 0 !important;
    }

    #wb-prompt-input, .wb-text-input {
        flex: 1 !important;
        background: #1e2333 !important;
        border: 1px solid rgba(255,255,255,0.1) !important;
        border-radius: 8px !important;
        padding: 7px 10px !important;
        font-size: 13px !important;
        font-family: 'DM Sans', system-ui, sans-serif !important;
        color: #e8eaf0 !important;
        outline: none !important;
        user-select: text !important;
        width: 100% !important;
        box-sizing: border-box !important;
    }

    #wb-prompt-input {
        text-transform: none !important;
        letter-spacing: 0.5px !important;
    }

    #wb-prompt-input::placeholder, .wb-text-input::placeholder {
        color: #4b5563 !important;
        text-transform: none !important;
        letter-spacing: 0 !important;
    }

    #wb-prompt-input:focus, .wb-text-input:focus {
        border-color: #0ea5e9 !important;
    }

    #wb-go-btn {
        background: #0ea5e9 !important;
        color: white !important;
        border: none !important;
        border-radius: 8px !important;
        padding: 7px 12px !important;
        font-size: 12.5px !important;
        font-weight: 600 !important;
        font-family: 'DM Sans', system-ui, sans-serif !important;
        cursor: pointer !important;
        transition: opacity 0.15s !important;
        flex-shrink: 0 !important;
    }

    #wb-go-btn:hover {
        opacity: 0.85 !important;
    }

    .wb-slider {
        width: 100% !important;
        accent-color: #0ea5e9 !important;
        cursor: pointer !important;
        margin: 2px 0 !important;
    }

    .wb-label {
        font-size: 11px !important;
        color: #6b7280 !important;
        font-family: 'DM Sans', system-ui, sans-serif !important;
        flex-shrink: 0 !important;
    }

    .wb-value {
        font-size: 12.5px !important;
        font-weight: 600 !important;
        color: #0ea5e9 !important;
        font-family: 'DM Sans', system-ui, sans-serif !important;
        word-break: break-all !important;
        text-align: right !important;
    }

    .wb-status {
        font-size: 11px !important;
        color: #6b7280 !important;
        font-family: 'DM Sans', system-ui, sans-serif !important;
        word-break: break-word !important;
    }
    `);

    loadWords();
})();
