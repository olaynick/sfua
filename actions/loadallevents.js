// actions/loadallevents.js
(async function () {
    console.log("Скрипт 'Все события' запущен (CAB Layout v7 - Recursive Load All for Events)");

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

    // Рекурсивная функция загрузки всех событий
    async function loadAllEventsRecursive(iteration = 1) {
        const maxIterations = 20; // Защита от бесконечного цикла
        if (iteration > maxIterations) {
            console.warn('[loadallevents] Достигнут лимит итераций.');
            proceedToNextStep();
            return;
        }

        // Ищем ТОЛЬКО кнопки "Все оставшиеся события" или "Показать все"
        // Исключаем "Ещё N", так как они могут быть промежуточными
        const allSpans = document.querySelectorAll('span.button__text');
        const targets = [];

        for (const span of allSpans) {
            const text = span.textContent.trim();
            
            // Паттерн для "Все ... событий"
            // Примеры: "Все оставшиеся события (28)", "Показать все события"
            if (/Все\s+(оставшиеся\s+)?\d+\s*(событи[яй]|событие)/i.test(text) || 
                /Показать\s+все/i.test(text)) {
                
                let btn = span.closest('button');
                if (!btn) btn = span.parentElement;

                // Проверяем, не нажимали ли мы эту кнопку в этой сессии выполнения
                if (btn && !btn.hasAttribute('data-sfua-loadall-done')) {
                    targets.push({ element: btn, text: text });
                }
            }
        }

        const count = targets.length;
        console.log(`[loadallevents] Итерация ${iteration}: Найдено кнопок "Все события": ${count}`);

        if (count === 0) {
            console.log('[loadallevents] Больше нет кнопок "Все события". Завершение загрузки.');
            proceedToNextStep();
            return;
        }

        // Обновляем прогресс бар
        if (typeof window.sfuaProgress !== 'undefined') {
            window.sfuaProgress.setStep(2, "Загружаю события");
            const updateProgress = window.sfuaProgress.startProgress("Загружаю события", count);
            
            for (let i = 0; i < count; i++) {
                const { element: btn, text } = targets[i];
                
                try {
                    btn.setAttribute('data-sfua-loadall-done', 'true');
                    console.log(`[loadallevents] Клик ${i + 1}/${count}: ${text}`);
                    
                    // Dispatch event for React compatibility
                    btn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
                    
                    if (updateProgress && typeof window.sfuaProgress?.updateProgress === 'function') {
                        window.sfuaProgress.updateProgress(() => updateProgress(i + 1));
                    }

                    await new Promise(r => setTimeout(r, getRandomPause(count).value));
                } catch (err) {
                    console.error('[loadallevents] Ошибка клика:', err);
                }
            }
        } else {
             for (const { element: btn } of targets) {
                btn.click();
                await new Promise(r => setTimeout(r, 300));
            }
        }

        // Ждем обновления DOM после кликов, чтобы увидеть, появились ли новые кнопки
        await new Promise(r => setTimeout(r, 2000));
        
        // Рекурсивный вызов для проверки новых кнопок
        await loadAllEventsRecursive(iteration + 1);
    }

    function proceedToNextStep() {
        console.log('[loadallevents] Переход к следующему шагу (clickpluselements)...');
        setTimeout(() => {
            chrome.runtime.sendMessage({ action: "executeClickPlusElement" });
        }, 2000);
    }

    // Запуск
    setTimeout(() => {
        loadAllEventsRecursive(1);
    }, 1500);
})();