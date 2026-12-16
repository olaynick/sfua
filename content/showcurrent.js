// content/showcurrent.js
if (!window.__SFUA_SHOWCURRENT_LOADED__) {
    window.__SFUA_SHOWCURRENT_LOADED__ = true;
    console.log('SFUA ShowCurrent инициализирован (CAB Layout v3 - Correct Order)');

    // Типы событий, которые мы считаем важными для раскрытия
    const ALLOWED_EVENT_TYPES = new Set([
        'tap', 'condition', 'open_screen', 'event', 'tabbar', 'authorization',
        'offline_tap', 'offline_open_screen', 'errorMetric', 'error', 'Deeplink',
        'tech', 'push', 'open_error_screen'
    ]);

    function addStyles() {
        if (document.querySelector('link[data-sfua-showcurrent]')) return;
        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = chrome.runtime.getURL('content/styles/showcurrent.css');
        link.setAttribute('data-sfua-showcurrent', 'true');
        document.head.appendChild(link);
    }

    /**
     * Ищет все сессии на странице и добавляет кнопку "Развернуть события"
     */
    function processSessions() {
        let sessions = document.querySelectorAll('.appmetr-user-profile-session:not(.sfua-processed)');
        
        // Fallback для поиска сессий
        if (sessions.length === 0) {
            const dateElements = document.querySelectorAll('[class*="__date"], [class*="session-date"]');
            sessions = Array.from(dateElements).map(el => el.closest('[class*="session"]') || el.parentElement);
            sessions = [...new Set(sessions)].filter(Boolean);
        }

        if (sessions.length === 0) return;

        sessions.forEach(session => {
            if (session.classList.contains('sfua-processed')) return;
            session.classList.add('sfua-processed');

            // 1. Находим элемент с датой/временем для позиционирования кнопки
            let dateElement = session.querySelector('.appmetr-user-profile-session__header span');
            
            if (!dateElement) {
                const allTexts = Array.from(session.querySelectorAll('*'));
                dateElement = allTexts.find(el => {
                    const text = el.textContent.trim();
                    return /\d{1,2}\s+(янв|фев|мар|апр|май|июн|июл|авг|сен|окт|ноя|дек)/i.test(text) && 
                           (el.tagName.toLowerCase() === 'span' || el.tagName.toLowerCase() === 'div');
                });
            }

            if (!dateElement) {
                console.warn('[SFUA ShowCurrent] Не удалось найти элемент даты в сессии', session);
                return;
            }

            // Проверяем, нет ли уже нашей кнопки рядом
            if (dateElement.nextElementSibling?.classList.contains('btn_current_show_btn')) return;

            // 2. Создаем КНОПКУ
            const btn = document.createElement('button');
            btn.className = 'btn_current_show_btn';
            
            btn.style.cssText = `
                margin-left: 10px;
                cursor: pointer;
                color: #04b;
                font-size: 12px;
                display: inline-block;
                vertical-align: middle;
                background: transparent;
                border: 1px solid #04b;
                border-radius: 8px;
                padding: 2px 6px;
                transition: all 0.2s ease;
                white-space: nowrap;
            `;
            btn.textContent = "Развернуть события";

            // 3. Вставляем кнопку СПРАВА от элемента с датой
            dateElement.insertAdjacentElement('afterend', btn);

            // 4. Логика клика
            btn.addEventListener('click', async () => {
                btn.disabled = true;
                btn.textContent = "Раскрываю события...";
                btn.style.opacity = '0.7';
                btn.style.cursor = 'default';

                try {
                    await expandSessionEvents(session);
                    
                    btn.textContent = "События загружены";
                    btn.style.color = '#0a0';
                    btn.style.borderColor = '#0a0';
                    btn.style.opacity = '1';
                    // Оставляем кнопку активной, но с новым статусом
                    
                } catch (err) {
                    console.error('[SFUA ShowCurrent] Ошибка при раскрытии:', err);
                    btn.textContent = "Ошибка";
                    btn.style.color = "#e53e3e";
                    btn.style.borderColor = "#e53e3e";
                    btn.style.opacity = '1';
                    btn.disabled = false;
                }
            });
        });
    }

    /**
     * Основная функция раскрытия событий в конкретной сессии
     * Порядок действий:
     * 1. Нажать "Все оставшиеся события" (Load All)
     * 2. Нажать "+N" (Expand Details)
     * 3. Повторная проверка "+N" (если появились новые)
     * 4. Раскрыть аккордеоны самих событий
     */
    async function expandSessionEvents(sessionContainer) {
        
        // === ШАГ 1: Кликаем по кнопке "Все оставшиеся события" / "Показать ещё" ===
        // Сначала грузим весь список событий, чтобы потом работать с ними
        
        const loadAllButtons = sessionContainer.querySelectorAll('.button__text');
        let loadedAll = false;

        for (const textEl of loadAllButtons) {
            const text = textEl.textContent.trim().toLowerCase();
            
            // Ищем именно глобальную загрузку всех событий
            if (text.includes('все оставшиеся') || text.includes('показать все') || text.includes('ещё')) {
                 let clickTarget = textEl.closest('button, div[class*="button"], a');
                 
                if (!clickTarget) {
                    clickTarget = textEl.parentElement;
                }

                if (clickTarget && !clickTarget.classList.contains('sfua-clicked-loadall')) {
                    clickTarget.click();
                    clickTarget.classList.add('sfua-clicked-loadall');
                    loadedAll = true;
                    // Ждем дольше, так как это может вызвать запрос к API
                    await new Promise(r => setTimeout(r, 1500)); 
                }
            }
        }

        // Если не нашли явную кнопку "Все", но есть "Ещё N", кликнем её тоже (на всякий случай)
        if (!loadedAll) {
             for (const textEl of loadAllButtons) {
                const text = textEl.textContent.trim().toLowerCase();
                if (text.startsWith('ещё')) {
                     let clickTarget = textEl.closest('button, div[class*="button"], a');
                    if (!clickTarget) clickTarget = textEl.parentElement;

                    if (clickTarget && !clickTarget.classList.contains('sfua-clicked-loadmore-initial')) {
                        clickTarget.click();
                        clickTarget.classList.add('sfua-clicked-loadmore-initial');
                        await new Promise(r => setTimeout(r, 800));
                    }
                }
            }
        }

        // === ШАГ 2 & 3: Кликаем по всем кнопкам "+N" (Раскрытие деталей) ===
        // Делаем это циклом, пока остаются неподтвержденные "+"
        
        let hasPlusButtons = true;
        let iterationCount = 0;
        const MAX_ITERATIONS = 5; // Защита от бесконечного цикла

        while (hasPlusButtons && iterationCount < MAX_ITERATIONS) {
            iterationCount++;
            hasPlusButtons = false;

            const plusButtons = sessionContainer.querySelectorAll('.button__text');
            
            for (const textEl of plusButtons) {
                const text = textEl.textContent.trim();
                
                // Регулярка для "+цифра"
                if (/^\+\d+$/.test(text)) {
                    let clickTarget = textEl.closest('button, div[class*="button"], a');
                    if (!clickTarget) {
                        clickTarget = textEl.parentElement;
                    }

                    // Если еще не кликали по этому конкретному элементу в этой итерации
                    if (clickTarget && !clickTarget.classList.contains('sfua-clicked-plus-current')) {
                        clickTarget.click();
                        clickTarget.classList.add('sfua-clicked-plus-current');
                        hasPlusButtons = true; // Флаг, что были найдены новые кнопки
                        
                        // Небольшая пауза между кликами, чтобы интерфейс успел отреагировать
                        await new Promise(r => setTimeout(r, 300));
                    }
                }
            }
            
            // Если были клики, ждем немного, прежде чем проверять снова (возможны каскадные открытия)
            if (hasPlusButtons) {
                await new Promise(r => setTimeout(r, 500));
            }
        }

        // === ШАГ 4: Раскрываем сами события (аккордеоны) ===
        // Теперь, когда все данные загружены и детали (+N) раскрыты, открываем карточки событий
        
        const timelineItems = sessionContainer.querySelectorAll('.appmetr-timeline-item');
        
        for (const item of timelineItems) {
            // Ищем переключатель (стрелочку или заголовок события)
            const toggle = item.querySelector('.appmetr-timeline-item__toggle, .appmetr-timeline-item__expander');
            
            if (toggle && !toggle.classList.contains('sfua-expanded')) {
                // Проверяем тип события
                const nameSpan = item.querySelector('.appmetr-timeline-item__name span.link__inner, .link__inner');
                
                if (nameSpan) {
                    const eventType = nameSpan.textContent.trim().toLowerCase();
                    if (ALLOWED_EVENT_TYPES.has(eventType)) {
                        toggle.click();
                        toggle.classList.add('sfua-expanded');
                        // Пауза между кликами по разным событиям
                        await new Promise(r => setTimeout(r, 150));
                    }
                }
            }
        }
        
        // Дополнительная страховка: поиск скрытых блоков по стилям (max-height: 0)
        // Иногда React/Vue оставляет контент в DOM, но скрывает его через стили
        const collapsedBlocks = sessionContainer.querySelectorAll('[style*="max-height: 0px"], [style*="height: 0px"]');
        for (const block of collapsedBlocks) {
             const trigger = block.previousElementSibling?.querySelector('[class*="toggle"], [class*="expander"]') ||
                             block.parentElement?.querySelector('[class*="toggle"], [class*="expander"]');
             if (trigger && !trigger.classList.contains('sfua-force-opened')) {
                 trigger.click();
                 trigger.classList.add('sfua-force-opened');
                 await new Promise(r => setTimeout(r, 100));
             }
        }
    }

    function init() {
        addStyles();
        processSessions();

        // Следим за динамической подгрузкой новых сессий
        const observer = new MutationObserver((mutations) => {
            let needsProcessing = false;
            mutations.forEach((mutation) => {
                if (mutation.addedNodes.length) {
                    mutation.addedNodes.forEach(node => {
                        if (node.nodeType === Node.ELEMENT_NODE) {
                            if (node.matches('.appmetr-user-profile-session') || node.querySelector('.appmetr-user-profile-session')) {
                                needsProcessing = true;
                            }
                        }
                    });
                }
            });
            if (needsProcessing) {
                setTimeout(processSessions, 200);
            }
        });

        const targetNode = document.querySelector('.appmetr-user-profile-screen__content') || 
                           document.querySelector('.screen__content-wrapper') || 
                           document.body;
        
        if (targetNode) {
            observer.observe(targetNode, { childList: true, subtree: true });
        }
    }

    if (document.readyState === 'complete') {
        init();
    } else {
        window.addEventListener('load', init);
    }
}