// actions/found_error.js
(async function () {
    console.log("Скрипт 'Поиск ошибок: Ищу ошибки' запущен (CAB Layout v6 - Full Text & Crash Highlight)");

    // 1. Находим все элементы с красной точкой (ошибки/крэши)
    const redDots = document.querySelectorAll('.appmetr-timeline-item__dot_view_red');
    
    const errorElements = [];
    const seenIds = new Set(); 

    for (const dot of redDots) {
        const timelineItem = dot.closest('.appmetr-timeline-item');
        if (!timelineItem) continue;

        // Уникализация ID элемента, чтобы не добавлять дубликаты
        let itemId = timelineItem.getAttribute('data-id') || 
                     timelineItem.id || 
                     `${timelineItem.offsetTop}-${timelineItem.offsetLeft}`;

        if (seenIds.has(itemId)) continue;
        
        seenIds.add(itemId);
        errorElements.push(timelineItem);
    }

    console.log(`✅ Найдено ${errorElements.length} потенциальных ошибок (включая Крэш)`);

    if (window.sfuaErrorProgress) {
        window.sfuaErrorProgress.setStep(3, `Ищу ошибки: 0 из ${errorElements.length}`);
    }

    if (errorElements.length === 0) {
        if (window.sfuaErrorProgress && typeof window.sfuaErrorProgress.searchComplete === 'function') {
            window.sfuaErrorProgress.searchComplete(0, 0);
        }
        return;
    }

    let crashCount = 0;
    
    function delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    for (let i = 0; i < errorElements.length; i++) {
        const item = errorElements[i];
        
        const errorId = `error_found_${Date.now()}_${i}`;
        item.id = errorId; // Присваиваем ID для прокрутки

        // 2. Определяем тип (Crash или обычная ошибка)
        // В CAB крэши часто имеют слово "Crash" в названии кнопки-переключателя
        const toggleBtn = item.querySelector('.appmetr-timeline-item__toggle');
        let nameText = 'ошибка';
        let isCrash = false;

        if (toggleBtn) {
            const btnText = toggleBtn.textContent.trim().toLowerCase();
            nameText = btnText || 'ошибка';
            
            // Проверяем, является ли это "Крэшем"
            if (btnText.includes('crash') || btnText.includes('крэш')) {
                isCrash = true;
            }
        } else {
            // Fallback: если нет кнопки, пробуем найти имя через link__inner
            const nameEl = item.querySelector('.appmetr-timeline-item__name span.link__inner, .link__inner');
            if (nameEl) {
                nameText = nameEl.textContent.trim().toLowerCase();
                if (nameText.includes('crash') || nameText.includes('крэш')) {
                    isCrash = true;
                }
            }
        }

        if (isCrash) crashCount++;

        // 3. Получаем контекст даты и времени
        const sessionParent = item.closest('.appmetr-user-profile-session');
        const dateEl = sessionParent?.querySelector('.appmetr-user-profile-session__header span');
        const timeEl = item.querySelector('.appmetr-timeline-item__time, [class*="time"]');
        
        const fullDateText = dateEl?.textContent.trim() || 'дата не найдена';
        const shortDateText = fullDateText.split(' в ')[0].trim();
        const timeText = timeEl?.textContent.trim() || 'время не найдено';

        // 4. ВАЖНО: Кликаем по кнопке, чтобы раскрыть детали и получить текст ошибки
        // Для крэшей текст может быть доступен сразу, но для унификации логики кликаем всегда
        let errorTextContent = 'Текст ошибки не найден';

        if (toggleBtn) {
            try {
                // Раскрываем детали
                toggleBtn.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, view: window }));
                toggleBtn.click();
                
                // Ждем появления блока с текстом
                await delay(800); 

                // Ищем pre с классом appmetr-user-profile-event-details__text
                const detailsWrapper = item.querySelector('.appmetr-timeline-item__details-wrapper') || 
                                       item.querySelector('[class*="details-wrapper"]') ||
                                       item; 
                
                const preElement = detailsWrapper.querySelector('pre.appmetr-user-profile-event-details__text') ||
                                   detailsWrapper.querySelector('pre[class*="event-details__text"]');
                
                if (preElement) {
                    errorTextContent = preElement.textContent.trim();
                } else {
                    // Fallback: если pre не найден, берем весь текст из wrapper, исключая лишнее
                    const allTexts = Array.from(detailsWrapper.querySelectorAll('*'));
                    const meaningfulText = allTexts.find(el => el.children.length === 0 && el.textContent.trim().length > 10);
                    if (meaningfulText) {
                         errorTextContent = meaningfulText.textContent.trim();
                    }
                }
            } catch (e) {
                console.warn('Ошибка при раскрытии деталей:', e);
            }
        } else {
             // Если нет кнопки, пробуем найти текст напрямую в item
             const preElement = item.querySelector('pre.appmetr-user-profile-event-details__text');
             if (preElement) {
                 errorTextContent = preElement.textContent.trim();
             }
        }

        // 5. Добавляем результат в прогресс-бар
        // Передаем ПОЛНЫЙ текст в fullText. Обрезка произойдет в modal_error.js
        if (window.sfuaErrorProgress) {
            window.sfuaErrorProgress.addResult({
                id: errorId,
                shortText: `${shortDateText} в ${timeText}`,
                fullText: errorTextContent, 
                isCrash: isCrash
            });
        }

        // Обновляем прогресс
        if (window.sfuaErrorProgress) {
            window.sfuaErrorProgress.setStep(3, `Ищу ошибки: ${i + 1} из ${errorElements.length}`);
        }
        
        await delay(200);
    }

    // Завершение поиска
    if (window.sfuaErrorProgress && typeof window.sfuaErrorProgress.searchComplete === 'function') {
        window.sfuaErrorProgress.searchComplete(errorElements.length, crashCount);
    }
})();