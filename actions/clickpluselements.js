// actions/clickpluselements.js
(async function () {
    console.log("Скрипт 'Загрузить дополнительные события (+N)' запущен (CAB Layout v9 - Deep Search for Events)");
    
    let eventType = 0;
    try {
        const paramsResponse = await chrome.runtime.sendMessage({ action: "getSearchParams" });
        eventType = paramsResponse.eventType ?? 0;
    } catch (error) {
        console.error("Ошибка при получении параметров:", error);
        return;
    }

    const eventMapping = {
        0: "tap", 1: "open_screen", 2: "condition", 3: "event",
        4: "authorization", 5: "tabbar", 6: "Deeplink", 7: "tech",
        8: "error", 9: "open_error", 10: "open_error_screen",
        11: "errorMetric", 12: "offline_tap"
    };
    const selectedEventName = eventMapping[eventType] || "tap";
    console.log(`[clickpluselements] Ищем детали только для события: "${selectedEventName}"`);

    function getRandomPause(count) {
        let pause;
        if (count >= 1 && count <= 50) pause = Math.random() * (300 - 100) + 100;
        else if (count >= 51 && count <= 200) pause = Math.random() * (500 - 300) + 300;
        else if (count >= 201 && count <= 500) pause = Math.random() * (700 - 500) + 500;
        else if (count >= 501 && count <= 1000) pause = Math.random() * (1000 - 700) + 700;
        else if (count >= 1001 && count <= 2000) pause = Math.random() * (2000 - 1000) + 1000;
        else if (count > 2000) pause = Math.random() * (4000 - 2000) + 2000;
        else pause = 300;
        return { value: pause };
    }

    /**
     * Глобальный поиск кнопок "+N" с глубокой проверкой контекста
     */
    function findUnexpandedPlusButtons(selectedEventName) {
        // 1. Находим ВСЕ span.button__text во всем документе
        const allSpans = Array.from(document.querySelectorAll('span.button__text'));
        
        // 2. Фильтруем те, которые выглядят как "+цифра"
        const plusSpans = allSpans.filter(el => /^\+\d+$/.test(el.textContent.trim()));
        
        const targets = [];

        for (const textEl of plusSpans) {
            // 3. Определяем родительский блок события
            // В CAB карточка события обычно имеет класс .appmetr-timeline-item
            let contextItem = textEl.closest('.appmetr-timeline-item');
            
            // Если не нашли по жесткому классу, пропускаем
            if (!contextItem) continue;

            // 4. Проверяем имя события внутри этого контекста
            // Ищем любой элемент, который содержит текст имени события.
            // Это может быть span.link__inner, div.name, или просто текстовый узел.
            
            // Вариант А: Точный поиск по известным классам
            let nameSpan = contextItem.querySelector('.appmetr-timeline-item__name span.link__inner') || 
                           contextItem.querySelector('.link__inner');
            
            let itemName = null;
            if (nameSpan) {
                itemName = nameSpan.textContent.trim().toLowerCase();
            } else {
                // Вариант Б: Эвристика — ищем любое слово, совпадающее с названием события,
                // но исключаем само название кнопки "+N"
                const fullText = contextItem.innerText.toLowerCase();
                if (fullText.includes(selectedEventName)) {
                     // Допустим, это оно, но нужно исключить ложные срабатывания
                     // Для простоты предположим, что если класс timeline-item найден, 
                     // и там есть текст события, то это наш кандидат.
                     itemName = selectedEventName; // Принудительно считаем, что это наше событие, если найдено в тексте
                }
            }

            // Строгая проверка типа
            if (itemName !== selectedEventName.toLowerCase()) {
                continue;
            }

            // 5. Находим кликабельного родителя (обычно button)
            let clickTarget = textEl.closest('button');
            if (!clickTarget) clickTarget = textEl.parentElement;

            // 6. Проверка на уже обработанные
            if (clickTarget && !clickTarget.hasAttribute('data-sfua-plus-clicked')) {
                targets.push({
                    element: clickTarget,
                    textElement: textEl,
                    parentItem: contextItem
                });
            }
        }

        return targets;
    }

    async function clickRelevantElementsWithRetry(maxWaves = 10) {
        let waveNum = 1;
        let totalClicked = 0;

        while (waveNum <= maxWaves) {
            console.log(`[Wave ${waveNum}] Поиск нераскрытых '+N' для "${selectedEventName}"...`);
            
            const unexpandedButtons = findUnexpandedPlusButtons(selectedEventName);
            const count = unexpandedButtons.length;
            
            console.log(`[Wave ${waveNum}] Найдено новых кнопок: ${count}`);

            if (count === 0) {
                if (waveNum === 1) {
                    console.log('[clickpluselements] С первого раза ничего не найдено. Ждем загрузки DOM...');
                    await new Promise(r => setTimeout(r, 2000)); // Даём время на рендер после loadallevents
                    waveNum++; 
                    continue;
                }
                console.log('[clickpluselements] Больше нет нераскрытых деталей. Завершение.');
                break;
            }

            totalClicked += count;

            if (typeof window.sfuaProgress !== 'undefined') {
                window.sfuaProgress.setStep(3, `Раскрываю детали (${selectedEventName}): волна ${waveNum}`);
                const updateProgress = window.sfuaProgress.startProgress(`Раскрываю детали`, count);
                
                for (let i = 0; i < count; i++) {
                    const { element: clickTarget, textElement } = unexpandedButtons[i];
                    
                    try {
                        clickTarget.setAttribute('data-sfua-plus-clicked', 'true');
                        console.log(`[Wave ${waveNum}] Клик ${i + 1}/${count}: ${textElement.textContent}`);
                        
                        // Dispatch event for React compatibility
                        clickTarget.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));

                        if (updateProgress && typeof window.sfuaProgress?.updateProgress === 'function') {
                            window.sfuaProgress.updateProgress(() => updateProgress(i + 1));
                        }

                        await new Promise(resolve => setTimeout(resolve, getRandomPause(count).value));
                    } catch (error) {
                        console.error('Ошибка при клике:', error);
                    }
                }
            } else {
                for (let i = 0; i < count; i++) {
                    const { element: clickTarget, textElement } = unexpandedButtons[i];
                    clickTarget.setAttribute('data-sfua-plus-clicked', 'true');
                    clickTarget.click();
                    await new Promise(r => setTimeout(r, getRandomPause(count).value));
                }
            }

            // Ждем обновления DOM после массовых кликов
            await new Promise(resolve => setTimeout(resolve, 1500));
            waveNum++;
        }

        console.log(`Все детали (+N) раскрыты. Всего кликов: ${totalClicked}. Переход к clickeventelements.js`);
        setTimeout(() => {
            chrome.runtime.sendMessage({ action: "executeClickEventElements" });
        }, 1000);
    }

    // Запускаем с небольшой задержкой, чтобы loadallevents успел отработать
    setTimeout(() => {
        clickRelevantElementsWithRetry();
    }, 500);
})();