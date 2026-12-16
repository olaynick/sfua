// modal_error.js
(function () {
    console.log("🔧 modal_error.js: Инициализация (CAB Layout v4 - Stable State)");
    
    let modal = null;
    let currentId = null;      // Текущий ID элемента для прокрутки
    let currentFullText = '';  // Текущий полный текст для копирования
    let autoCloseTimer = null;
    let hasScrolledFromModal = false;
    
    // Хранилище полных текстов (на случай, если нужно обратиться по старому ID, 
    // хотя основная логика теперь использует currentFullText)
    const fullTextStore = {}; 

    function getContainerBottom() {
        const container = document.querySelector('.sfua_error_container');
        if (!container) return 400;
        const rect = container.getBoundingClientRect();
        return rect.bottom;
    }

    function updateModalPosition() {
        if (!modal) return;
        const left = window.innerWidth * 0.25;
        modal.style.top = `${getContainerBottom() + 30}px`;
        modal.style.left = `${left}px`;
    }

    function resetAutoCloseTimer() {
        if (autoCloseTimer) clearTimeout(autoCloseTimer);
        autoCloseTimer = setTimeout(() => {
            hideModal();
        }, 15000); // 15 секунд
    }

    function createModal() {
        if (modal) return;
        modal = document.createElement('div');
        modal.className = 'sfua_error_modal';
        modal.style.cssText = `
            position: fixed;
            top: 0;
            left: 25%;
            transform: scale(0);
            max-width: 700px;
            min-width: 200px;
            background: white;
            border: 1px solid #e2e8f0;
            border-radius: 8px;
            box-shadow: 0 4px 12px rgba(0, 0, 0, 0.15);
            padding: 16px;
            font-size: 14px;
            color: #4a5568;
            z-index: 2147483647;
            white-space: pre-wrap;
            word-break: break-word;
            line-height: 1.5;
            transform-origin: top;
            transition: transform 0.3s ease, opacity 0.3s ease;
            opacity: 0;
            display: flex;
            align-items: flex-start;
            gap: 16px;
        `;

        const textEl = document.createElement('div');
        textEl.style.flex = '1';
        textEl.className = 'sfua_error_modal_text';
        modal.appendChild(textEl);

        const buttonsContainer = document.createElement('div');
        buttonsContainer.style.cssText = `
            display: flex;
            flex-direction: column;
            gap: 10px;
            align-items: center;
        `;
        modal.appendChild(buttonsContainer);

        // === Кнопка "Скролл к ошибке" ===
        const scrollBtn = document.createElement('div');
        scrollBtn.style.cssText = `
            width: 40px;
            height: 40px;
            border-radius: 20%;
            background-color: rgb(237, 242, 247);
            color: rgb(74, 85, 104);
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            transition: background-color 0.2s ease;
        `;
        scrollBtn.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <line x1="12" y1="5" x2="12" y2="19"></line>
                <polyline points="19 12 12 19 5 12"></polyline>
            </svg>
        `;
        
        // Обработчик клика на скролл
        scrollBtn.addEventListener('click', () => {
            // Проверка: есть ли актуальный ID?
            if (!currentId) {
                console.warn('[Modal] Нет активного ID для прокрутки');
                return;
            }

            const target = document.getElementById(currentId);
            
            if (!target) {
                console.warn(`[Modal] Элемент с ID ${currentId} не найден в DOM`);
                return;
            }
            
            // Подсветка цели
            target.style.transition = 'background-color 0.3s ease';
            target.style.backgroundColor = '#fff4f4';
            setTimeout(() => {
                target.style.backgroundColor = '';
            }, 5000);
            
            requestAnimationFrame(() => {
                try {
                    target.scrollIntoView({ behavior: 'smooth', block: 'center' });
                } catch (e) {
                    console.error('Ошибка прокрутки:', e);
                }
            });
            
            hasScrolledFromModal = true;
            // Уведомляем progress, что был скролл (меняем глаз на синий)
            window.sfuaErrorProgress?.onScrollFromModal?.(currentId);
            
            // ВАЖНО: Не закрываем модалку здесь! Пользователь просил оставить её открытой.
            // hideModal(); <- УБРАЛИ ЭТУ СТРОКУ
        });
        buttonsContainer.appendChild(scrollBtn);

        // === Кнопка "Копировать" ===
        const copyBtn = document.createElement('div');
        copyBtn.style.cssText = `
            width: 40px;
            height: 40px;
            border-radius: 20%;
            background-color: rgb(237, 242, 247);
            color: rgb(74, 85, 104);
            display: flex;
            align-items: center;
            justify-content: center;
            cursor: pointer;
            transition: all 0.2s ease;
            position: relative;
        `;
        copyBtn.innerHTML = `
            <svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
                <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
            </svg>
        `;
        
        // Tooltip для подтверждения копирования
        const tooltip = document.createElement('span');
        tooltip.textContent = 'Скопировано!';
        tooltip.style.cssText = `
            position: absolute;
            bottom: -30px;
            left: 50%;
            transform: translateX(-50%);
            background: #48bb78;
            color: white;
            padding: 4px 8px;
            border-radius: 4px;
            font-size: 12px;
            opacity: 0;
            transition: opacity 0.2s ease;
            pointer-events: none;
            white-space: nowrap;
        `;
        copyBtn.appendChild(tooltip);

        // Обработчик клика на копирование
        copyBtn.addEventListener('click', async () => {
            // Берем текст из глобальной переменной currentFullText
            // Она обновляется каждый раз при открытии новой модалки
            const textToCopy = currentFullText; 
            
            if (!textToCopy) {
                console.warn('[Modal] Нет текста для копирования');
                return;
            }

            try {
                await navigator.clipboard.writeText(textToCopy);
                
                // Визуальная обратная связь
                tooltip.style.opacity = '1';
                copyBtn.style.backgroundColor = '#48bb78';
                copyBtn.style.color = 'white';
                
                setTimeout(() => {
                    tooltip.style.opacity = '0';
                    copyBtn.style.backgroundColor = 'rgb(237, 242, 247)';
                    copyBtn.style.color = 'rgb(74, 85, 104)';
                }, 1500);
                
                // Сбрасываем таймер автозакрытия при взаимодействии
                resetAutoCloseTimer();
            } catch (err) {
                console.error('Не удалось скопировать', err);
            }
        });
        buttonsContainer.appendChild(copyBtn);

        document.body.appendChild(modal);
        updateModalPosition();
    }

    function showModal(text, id) {
        // Если кликнули по той же самой ошибке — закрываем
        if (currentId === id && modal) {
            hideModal();
            return;
        }

        // Обновляем состояние МОДУЛЯ
        currentId = id;
        currentFullText = text; // Сохраняем полный текст
        
        // Также сохраняем в стор для безопасности
        fullTextStore[id] = text; 
        
        hasScrolledFromModal = false;

        // Функция обрезки текста для отображения (до 200 символов)
        const truncateText = (str, limit = 200) => {
            if (str.length <= limit) return str;
            return str.substring(0, limit) + '...';
        };

        if (modal) {
            // Модалка уже открыта — обновляем контент без закрытия
            const textEl = modal.querySelector('.sfua_error_modal_text');
            textEl.style.opacity = '0.3';
            setTimeout(() => {
                textEl.textContent = truncateText(text);
                textEl.style.opacity = '1';
            }, 50);
            updateModalPosition();
            resetAutoCloseTimer(); // Перезапускаем таймер
            return;
        }

        // Модалки нет — создаем новую
        hideModal(); // Очищаем возможный мусор
        
        setTimeout(() => {
            createModal();
            const textEl = modal.querySelector('.sfua_error_modal_text');
            textEl.textContent = truncateText(text);
            updateModalPosition();
            modal.style.opacity = '1';
            modal.style.transform = 'scale(1)';
            resetAutoCloseTimer(); // Запускаем таймер 15 сек
        }, 10);
    }

    function hideModal() {
        // НЕ сбрасываем currentId и currentFullText полностью, 
        // чтобы избежать гонок, но можно очистить их для чистоты
        // Лучше оставить их до следующего открытия, чтобы кнопки работали, 
        // пока анимация закрытия идет.
        
        // Но так как мы закрываем модалку, эти данные становятся нерелевантными.
        // Оставим их, пока не откроется новая.
        
        if (autoCloseTimer) {
            clearTimeout(autoCloseTimer);
            autoCloseTimer = null;
        }
        
        if (modal) {
            modal.style.transform = 'scale(0)';
            modal.style.opacity = '0';
            setTimeout(() => {
                if (modal) {
                    modal.remove();
                    modal = null;
                }
                // Опционально: сбросить state после полного удаления
                // currentId = null; 
                // currentFullText = '';
            }, 300);
        }
    }

    // === Слушатели для обновления позиции ===
    function onScrollOrResize() {
        if (modal) {
            updateModalPosition();
        }
    }

    function setupListeners() {
        window.addEventListener('scroll', onScrollOrResize, { passive: true });
        window.addEventListener('resize', onScrollOrResize, { passive: true });
        const container = document.querySelector('.sfua_error_container');
        if (container) {
            const resizeObserver = new ResizeObserver(onScrollOrResize);
            resizeObserver.observe(container);
        }
    }

    // === Клик вне — закрыть ===
    document.addEventListener('click', (e) => {
        if (!modal) return;
        
        // Проверка: клик по кнопке результата прогресса
        const progressButton = e.target.closest('.sfua_error_result_item');
        if (progressButton) {
            return; // Обработка идет в progress_error.js
        }
        
        // Проверка: клик внутри самой модалки (кнопки, текст)
        if (modal.contains(e.target)) {
            return;
        }

        // Клик в пустое место — закрываем
        hideModal();
    });

    // === Нажатие Esc — закрыть ===
    document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            hideModal();
        }
    });

    // === Глобальный интерфейс ===
    window.sfuaErrorModal = {
        showModal,
        hideModal,
        onButtonEnter() {
            if (modal) {
                updateModalPosition();
            }
        },
        onButtonLeave() {},
        hasScrolled() {
            return hasScrolledFromModal;
        }
    };

    setupListeners();
    console.log("✅ modal_error.js: Готов");
})();