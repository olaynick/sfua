// background/updateId.js
(function initIdUpdater() {
    console.log('[SFUA] Инициализация редактора ID (CAB Layout)');

    const injectStyles = () => {
        return new Promise((resolve) => {
            if (document.querySelector('link[href*="updateId.css"]')) {
                resolve();
                return;
            }
            const styleLink = document.createElement('link');
            styleLink.rel = 'stylesheet';
            styleLink.href = chrome.runtime.getURL('background/styles/updateId.css');
            styleLink.onload = resolve;
            document.head.appendChild(styleLink);
        });
    };

    const createIdInput = () => {
        const container = document.createElement('div');
        container.className = 'sfua-id-container';
        
        const input = document.createElement('input');
        input.type = 'text';
        input.className = 'sfua-id-input';
        input.placeholder = 'ID Appmetrica';
        
        const button = document.createElement('button');
        button.className = 'sfua-id-submit';
        button.disabled = true;
        button.innerHTML = `
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
                <path d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"/>
            </svg>
        `;
        
        container.appendChild(input);
        container.appendChild(button);
        return { container, input, button };
    };

    const updateUrlWithNewId = (newId) => {
        const currentUrl = new URL(window.location.href);
        currentUrl.searchParams.set('profileId', newId);
        currentUrl.searchParams.set('deviceId', newId);
        window.location.href = currentUrl.toString();
    };

    const init = async () => {
        // Ищем элемент ID в основном документе (CAB)
        const profileIdElement = document.querySelector('.appmetr-user-profile-info__profile-id');
        
        if (!profileIdElement) {
            setTimeout(init, 500);
            return;
        }

        try {
            await injectStyles();

            // Если уже добавлено, выходим
            if (document.querySelector('.sfua-id-container')) return;

            const { container, input, button } = createIdInput();

            // Вставляем ПОСЛЕ элемента с ID
            if (profileIdElement.parentNode) {
                profileIdElement.parentNode.insertBefore(container, profileIdElement.nextSibling);
            } else {
                console.warn('[SFUA] Не удалось найти родителя для ID элемента');
                return;
            }

            const getCurrentId = () => {
                const urlParams = new URLSearchParams(window.location.search);
                return urlParams.get('profileId') || profileIdElement.textContent.trim();
            };

            const currentId = getCurrentId();
            
            const checkId = () => {
                const newId = input.value.trim();
                if (!newId) {
                    button.disabled = true;
                    input.classList.remove('error', 'warning');
                    return;
                }
                if (newId === currentId) {
                    input.classList.add('warning');
                    input.classList.remove('error');
                    button.disabled = true;
                } else if (!/^\d{15,}$/.test(newId)) {
                    input.classList.add('error');
                    input.classList.remove('warning');
                    button.disabled = true;
                } else {
                    input.classList.remove('error', 'warning');
                    button.disabled = false;
                }
            };

            input.addEventListener('input', checkId);
            button.addEventListener('click', () => {
                if (!button.disabled) updateUrlWithNewId(input.value.trim());
            });
            input.addEventListener('keypress', (e) => {
                if (e.key === 'Enter' && !button.disabled) updateUrlWithNewId(input.value.trim());
            });

        } catch (error) {
            console.error('[SFUA] Ошибка инициализации ID:', error);
            setTimeout(init, 1000);
        }
    };

    setTimeout(init, 500);
})();