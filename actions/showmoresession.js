// actions/showmoresession.js
(function () {
    console.log("Скрипт 'Показать больше сессий' запущен (CAB Layout - Event Search)");
    
    let clickCount = 0;
    const maxClicksBeforeDelay = 10;
    const shortDelay = 3000;
    const longDelay = 5000;

    function findLoadMoreButton() {
        // Ищем кнопку "Показать больше сессий" или аналогичную в основном документе
        // В CAB это часто button с текстом внутри span.button__text
        const buttons = Array.from(document.querySelectorAll('button'));
        
        return buttons.find(btn => {
            const textSpan = btn.querySelector('.button__text') || btn;
            const text = textSpan.textContent.trim().toLowerCase();
            // Проверяем наличие слов "больше", "ещё", "загрузить"
            return text.includes('показать больше') || 
                   text.includes('загрузить ещё') || 
                   text.includes('ещё сессии');
        });
    }

    function isElementVisible(element) {
        if (!element) return false;
        return element.offsetWidth > 0 &&
               element.offsetHeight > 0 &&
               getComputedStyle(element).visibility !== 'hidden' &&
               getComputedStyle(element).display !== 'none';
    }

    function clickShowMoreButton() {
        const button = findLoadMoreButton();

        if (button && isElementVisible(button)) {
            console.log(`Кликаем на 'Показать больше сессий' (клик #${++clickCount})`);
            
            // Dispatching event to ensure React/Angular handlers catch it
            const clickEvent = new MouseEvent('click', {
                bubbles: true,
                cancelable: true,
                view: window
            });
            button.dispatchEvent(clickEvent);
            
            // Also try direct .click() as fallback
            try { button.click(); } catch(e) {}

            const delay = clickCount >= maxClicksBeforeDelay ? longDelay : shortDelay;
            setTimeout(clickShowMoreButton, delay);
        } else {
            console.log("Кнопка 'Показать больше' не найдена или скрыта. Завершаем.");
            
            // === Обновляем прогресс-бар ===
            if (typeof window.sfuaProgress !== 'undefined') {
                window.sfuaProgress.setStep(2, "Загружаю события");
            }
            
            // === Запускаем следующий скрипт (loadallevents.js) ===
            chrome.runtime.sendMessage({ action: "executeLoadAllEvents" });
        }
    }

    // Запускаем с небольшой задержкой, чтобы UI успел отрисовать первую пачку сессий
    setTimeout(() => {
        clickShowMoreButton();
    }, 1000);
})();