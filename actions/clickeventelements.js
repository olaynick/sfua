// actions/clickeventelements.js
(async function () {
    console.log("Скрипт 'Клик по событиям' запущен (CAB Layout v10 - Double Flagging)");

    let eventType, key, value;
    try {
        const paramsResponse = await chrome.runtime.sendMessage({ action: "getSearchParams" });
        eventType = paramsResponse.eventType ?? 0;
        key = paramsResponse.key ?? '%';
        value = paramsResponse.value ?? 'обновить данные';
    } catch (error) {
        console.error("Ошибка при получении параметров поиска:", error);
        window.sfuaProgress?.searchComplete(false, 'Не удалось получить параметры поиска');
        return;
    }

    const eventMapping = {
        0: "tap", 1: "open_screen", 2: "condition", 3: "event",
        4: "authorization", 5: "tabbar", 6: "Deeplink", 7: "tech",
        8: "error", 9: "open_error", 10: "open_error_screen",
        11: "errorMetric", 12: "offline_tap"
    };
    const selectedEventName = eventMapping[eventType] || "tap";
    
    if (window.__SFUA_CLICK_EVENTS_RUNNING__) return;
    window.__SFUA_CLICK_EVENTS_RUNNING__ = true;

    function convertToRegex(str) {
        const trimmed = str.trim();
        if (trimmed === '%') return /.+/;
        const escaped = trimmed.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        return new RegExp(escaped.replace(/%/g, '.*'), 'i');
    }

    const regexKey = convertToRegex(key);
    const regexValue = convertToRegex(value);

    function delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    function getRandomPause(count) {
        const map = [
            [1, 50, 100, 300],
            [51, 200, 300, 500],
            [201, 500, 500, 700],
            [501, 1000, 700, 1000],
            [1001, 2000, 1000, 2000],
            [2001, Infinity, 2000, 4000]
        ];
        for (const [min, max, minMs, maxMs] of map) {
            if (count >= min && count <= max) {
                return Math.random() * (maxMs - minMs) + minMs;
            }
        }
        return 300;
    }

    async function clickAndSearch() {
        // 1. Собираем список всех кнопок нужного типа ДО начала цикла
        const toggleButtons = Array.from(document.querySelectorAll('.appmetr-timeline-item__toggle'));
        
        const relevantEvents = [];
        
        for (const btn of toggleButtons) {
            const itemName = btn.textContent.trim().toLowerCase();
            
            if (itemName === selectedEventName.toLowerCase()) {
                const timelineItem = btn.closest('.appmetr-timeline-item');
                if (timelineItem) {
                    relevantEvents.push({ button: btn, item: timelineItem });
                }
            }
        }

        const total = relevantEvents.length;
        console.log(`[clickeventelements] Найдено "${selectedEventName}" событий: ${total}`);

        if (total === 0) {
            window.sfuaProgress?.searchComplete(true, 'Совпадений не найдено');
            return;
        }

        if (typeof window.sfuaProgress !== 'undefined') {
            window.sfuaProgress.setStep(4, "Кликаю по событиям и осуществляю поиск");
        }

        const updateProgress = window.sfuaProgress?.startProgress
            ? window.sfuaProgress.startProgress("Кликаю по событиям и осуществляю поиск", total)
            : null;

        let foundAny = false;
        let eventCounter = 1;

        // 2. Обрабатываем каждое событие отдельно
        for (let i = 0; i < total; i++) {
            const { button, item } = relevantEvents[i];
            
            // Помечаем кнопку как обработанную
            button.classList.add('sfua-event-clicked');

            // 3. Кликаем по кнопке, чтобы раскрыть детали
            try {
                button.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
                button.click();
            } catch (e) {
                console.warn('Ошибка клика по кнопке события:', e);
            }

            // Ждем анимации раскрытия
            await delay(600); 

            // 4. Ищем параметры ТОЛЬКО внутри текущего item
            const nameElements = Array.from(item.querySelectorAll('span.appmetr-user-profile-event-details__name'));
            
            for (const nameEl of nameElements) {
                
                // --- ЛОГИКА ЗАЩИТЫ ОТ ДУБЛЕЙ (Аналог check_has_already_been_performed) ---
                
                // Проверяем, был ли уже обработан КЛЮЧ
                if (nameEl.classList.contains('sfua-param-checked')) continue;
                
                // Находим значение
                let parentContainer = nameEl.parentElement;
                let valueEl = parentContainer?.querySelector('span.appmetr-user-profile-event-details__value');
                
                // Если не нашли в прямом родителе, пробуем уровень выше (в пределах item)
                if (!valueEl && parentContainer?.parentElement && item.contains(parentContainer.parentElement)) {
                     valueEl = parentContainer.parentElement.querySelector('span.appmetr-user-profile-event-details__value');
                }

                // Если значения нет, пропускаем эту запись (некорректная пара)
                if (!valueEl) {
                    // Помечаем имя, чтобы не пытаться искать значение повторно для этого же имени
                    nameEl.classList.add('sfua-param-checked'); 
                    continue;
                }

                // Проверяем, был ли уже обработан ЗНАЧЕНИЕ (дополнительная защита)
                if (valueEl.classList.contains('sfua-param-checked')) {
                    // Если значение уже проверено, значит пара была обработана ранее.
                    // Помечаем и имя, чтобы синхронизировать состояние.
                    nameEl.classList.add('sfua-param-checked');
                    continue;
                }

                // --- КОНЕЦ ЛОГИКИ ЗАЩИТЫ ---

                const keyText = nameEl.textContent.trim();
                const valueText = valueEl.textContent.trim();
                
                // 5. Проверка совпадения
                if (regexKey.test(keyText) && regexValue.test(valueText)) {
                    foundAny = true;
                    
                    // Подсветка
                    valueEl.style.color = '#008D00'; 
                    nameEl.style.color = '#008D00';
                    nameEl.style.border = 'none'; 
                    
                    // Получаем контекст даты/времени
                    const sessionParent = item.closest('.appmetr-user-profile-session');
                    const dateEl = sessionParent?.querySelector('.appmetr-user-profile-session__header span');
                    const timeEl = item.querySelector('.appmetr-timeline-item__time, [class*="time"]');
                    
                    const timeText = timeEl?.textContent.trim() || 'время не найдено';
                    const dateText = dateEl?.textContent.trim() || 'дата не найдена';
                    const shortDateText = dateText.split(' ').slice(0, 2).join(' ');

                    const anchorId = `found_event_${Date.now()}_${eventCounter++}`;
                    nameEl.id = anchorId;
                    
                    window.sfuaProgress?.addResult({ id: anchorId, shortDateText, timeText });
                }

                // ВАЖНО: Помечаем ОБА элемента после обработки (успешной или неудачной)
                // Это гарантирует, что следующая итерация скана не тронет эту пару
                nameEl.classList.add('sfua-param-checked');
                valueEl.classList.add('sfua-param-checked');
            }

            // Обновляем прогресс бар
            if (updateProgress && typeof window.sfuaProgress?.updateProgress === 'function') {
                window.sfuaProgress.updateProgress(() => {
                    updateProgress(i + 1);
                });
            }
            
            await delay(getRandomPause(total));
        }

        window.sfuaProgress?.searchComplete(true, foundAny ? undefined : 'Совпадений не найдено');
    }

    try {
        await delay(1000);
        await clickAndSearch();
    } catch (err) {
        console.error("Ошибка в clickeventelements:", err);
        window.sfuaProgress?.searchComplete(false, 'Ошибка: ' + err.message);
    } finally {
        delete window.__SFUA_CLICK_EVENTS_RUNNING__;
    }
})();