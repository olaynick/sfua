// actions/showmoresession_error.js
(function () {
    console.log("Скрипт 'Поиск ошибок: Показать больше сессий' запущен (CAB Layout)");
    
    let clickCount = 0;
    const maxClicksBeforeDelay = 10;
    const shortDelay = 3000;
    const longDelay = 5000;

    function findLoadMoreButton() {
        // Ищем кнопку "Показать больше" или аналогичную в основном документе
        const buttons = Array.from(document.querySelectorAll('button'));
        
        return buttons.find(btn => {
            const textSpan = btn.querySelector('.button__text') || btn;
            const text = textSpan.textContent.trim().toLowerCase();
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
            
            const clickEvent = new MouseEvent('click', {
                bubbles: true,
                cancelable: true,
                view: window
            });
            button.dispatchEvent(clickEvent);
            try { button.click(); } catch(e) {}

            const delay = clickCount >= maxClicksBeforeDelay ? longDelay : shortDelay;
            setTimeout(clickShowMoreButton, delay);
        } else {
            console.log("Кнопка 'Показать больше' не найдена или скрыта. Завершаем.");
            
            // === Обновляем прогресс-бар ===
            if (window.sfuaErrorProgress) {
                window.sfuaErrorProgress.setStep(2, "Загружаю события");
            }
            
            // === Запускаем следующий скрипт (loadallevents_error.js) ===
            chrome.runtime.sendMessage({ action: "executeLoadAllEventsError" });
        }
    }

    // Запускаем с небольшой задержкой
    setTimeout(() => {
        clickShowMoreButton();
    }, 1000);
})();