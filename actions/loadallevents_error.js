// actions/loadallevents_error.js
(async function () {
    console.log("Скрипт 'Поиск ошибок: Все события' запущен (CAB Layout v2 - No Iframe)");

    function getRandomPause(count) {
        let pause;
        if (count >= 1 && count <= 50) pause = Math.random() * (300 - 100) + 100;
        else if (count >= 51 && count <= 200) pause = Math.random() * (500 - 300) + 300;
        else if (count >= 201 && count <= 500) pause = Math.random() * (700 - 500) + 500;
        else if (count >= 501 && count <= 1000) pause = Math.random() * (1000 - 700) + 700;
        else if (count >= 1001 && count <= 2000) pause = Math.random() * (2000 - 1000) + 1000;
        else if (count > 2000) pause = Math.random() * (4000 - 2000) + 2000;
        else pause = 300;
        return { value: Math.max(100, pause) };
    }

    function loadAllEvents() {
        setTimeout(() => {
            // Ищем все элементы .button__text во всем документе
            const allButtonTexts = document.querySelectorAll('.button__text');
            const targets = [];

            for (const textEl of allButtonTexts) {
                const text = textEl.textContent.trim();
                
                // Проверяем наличие слов "Все", "Оставшиеся", "Показать"
                if (/Все\s+\d+/.test(text) || 
                    /Оставшиеся/i.test(text) || 
                    /Показать\s+все/i.test(text)) {
                    
                    let clickTarget = textEl.closest('button');
                    if (!clickTarget) clickTarget = textEl.parentElement;

                    if (clickTarget && !clickTarget.hasAttribute('data-sfua-loadall-error-clicked')) {
                        targets.push({ element: clickTarget, text: text });
                    }
                }
            }

            const count = targets.length;
            console.log(`[loadallevents_error] Найдено кнопок "Все события": ${count}`);

            if (count === 0) {
                console.log('[loadallevents_error] Нет элементов для клика — переходим дальше');
                proceedToNextStep();
                return;
            }

            if (window.sfuaErrorProgress) {
                window.sfuaErrorProgress.setStep(2, `Загружаю события: 0 из ${count}`);
            }

            let index = 0;
            async function clickLoop() {
                if (index < targets.length) {
                    const { element: btn, text } = targets[index];
                    
                    try {
                        btn.setAttribute('data-sfua-loadall-error-clicked', 'true');
                        console.log(`[loadallevents_error] Клик ${index + 1}/${count}: ${text}`);
                        
                        btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
                        
                        if (window.sfuaErrorProgress) {
                            window.sfuaErrorProgress.setStep(2, `Загружаю события: ${index + 1} из ${count}`);
                        }

                        index++;
                        const pause = getRandomPause(count).value;
                        await new Promise(r => setTimeout(r, pause));
                        clickLoop();
                    } catch (err) {
                        console.error('[loadallevents_error] Ошибка клика:', err);
                        index++;
                        await new Promise(r => setTimeout(r, 500));
                        clickLoop();
                    }
                } else {
                    console.log(`[loadallevents_error] ✅ Все клики выполнены.`);
                    if (window.sfuaErrorProgress) {
                        window.sfuaErrorProgress.setStep(3, "Ищу ошибки");
                    }
                    proceedToNextStep();
                }
            }
            clickLoop();
        }, 1000);
    }

    function proceedToNextStep() {
        console.log('[loadallevents_error] Переход к found_error.js...');
        setTimeout(() => {
            chrome.runtime.sendMessage({ action: "executeFoundError" });
        }, 3000);
    }

    loadAllEvents();
})();