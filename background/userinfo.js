// background/userinfo.js
(function () {
    if (window.sfua_userinfo_loaded) {
        console.log('[SFUA] userinfo.js уже загружен — пропускаем');
        return;
    }
    window.sfua_userinfo_loaded = true;

    let TIMEZONES = null;

    async function loadTimezones() {
        try {
            const url = chrome.runtime.getURL('data/timezones.json');
            const response = await fetch(url);
            if (!response.ok) throw new Error('Не удалось загрузить timezones.json');
            TIMEZONES = await response.json();
            console.log('[SFUA] Часовые пояса загружены');
        } catch (error) {
            console.error('[SFUA] Ошибка загрузки timezones.json:', error);
            TIMEZONES = {};
        }
    }

    function findTimezone(regionName) {
        if (!regionName || regionName === 'Не найдено' || !TIMEZONES) return null;

        const normalized = regionName
            .toLowerCase()
            .replace(/[^а-яё\s-]/gi, '')
            .replace(/(область|край|республика|автономный округ|ао|город|г\.|район)\b/gi, '')
            .replace(/\s+/g, ' ')
            .trim();

        for (const [region, offset] of Object.entries(TIMEZONES)) {
            const normalizedRegion = region.toLowerCase();
            if (
                normalized === normalizedRegion ||
                normalized.includes(normalizedRegion) ||
                normalizedRegion.includes(normalized) ||
                regionName.toLowerCase().includes(normalizedRegion)
            ) {
                return offset;
            }
        }
        return null;
    }

    function formatDate(dateString) {
        if (!dateString || dateString === 'Не найдено') return dateString;
        
        // Попытка распарсить формат "16 декабря 2026"
        const monthsMap = {
            'января': 0, 'февраля': 1, 'марта': 2, 'апреля': 3,
            'мая': 4, 'июня': 5, 'июля': 6, 'августа': 7,
            'сентября': 8, 'октября': 9, 'ноября': 10, 'декабря': 11
        };
        
        const lowerStr = dateString.toLowerCase();
        for (const [monthName, monthIndex] of Object.entries(monthsMap)) {
            if (lowerStr.includes(monthName)) {
                const parts = lowerStr.match(/(\d+)\s+\w+\s+(\d+)/); 
                if (parts) {
                    const day = parseInt(parts[1]);
                    const year = parseInt(parts[2]);
                    return `${day.toString().padStart(2, '0')}.${(monthIndex + 1).toString().padStart(2, '0')}.${year}`;
                }
            }
        }
        
        // Если это ISO или другой формат
        try {
            const d = new Date(dateString);
            if (!isNaN(d.getTime())) {
                return d.toLocaleDateString('ru-RU');
            }
        } catch(e) {}
        
        return dateString;
    }

    async function initializeUserInfo() {
        await loadTimezones();

        const checkContent = () => {
            const mainContainer = document.querySelector('.appmetr-user-profile-info');
            const table = mainContainer?.querySelector('table.appmetr-user-profile-info__table');
            
            if (mainContainer && table) {
                processUserInfo(mainContainer, table);
            } else {
                setTimeout(checkContent, 500);
            }
        };
        checkContent();
    }

    function processUserInfo(mainContainer, tableElement) {
        const profileImage = mainContainer.querySelector('.appmetr-user-profile-info__avatar');
        if (profileImage) {
            profileImage.style.display = 'none';
        }

        const link = document.createElement('link');
        link.rel = 'stylesheet';
        link.href = chrome.runtime.getURL('background/styles/userinfo.css');
        document.head.appendChild(link);

        const rows = tableElement.querySelectorAll('tr.appmetr-user-profile-info__row');
        const dataMap = {}; 
        
        rows.forEach(row => {
            const th = row.querySelector('th.appmetr-user-profile-info__name');
            const td = row.querySelector('td.appmetr-user-profile-info__value');
            
            if (th && td) {
                const headerText = th.textContent.trim();
                let cellText = td.textContent.trim();

                if (headerText === "Версия приложения") {
                    const openParenIndex = cellText.indexOf('(');
                    if (openParenIndex !== -1) {
                        cellText = cellText.substring(0, openParenIndex).trim();
                        td.textContent = cellText; 
                    }
                }
                
                dataMap[headerText] = cellText;
            }
        });

        createUserInfoContainer(mainContainer, dataMap);
    }

    function generateInfoHTML(dataMap) {
        let html = '';
        
        // Вспомогательная функция для добавления строки
        // Используем структуру из вашего CSS: .userinfo_wrapper > .userinfo_title + .userinfo_data
        const addRow = (title, value, isWarning = false) => {
            if (value && value !== 'Не найдено' && value !== '') {
                const colorStyle = isWarning ? 'style="color: #e53e3e; font-weight: bold;"' : '';
                html += `
                    <div class="userinfo_wrapper">
                        <div class="userinfo_title">${title}:</div>
                        <div class="userinfo_data" ${colorStyle}>${value}</div>
                    </div>
                `;
            }
        };

        // 1. Устройство (Модель + ОС)
        const model = dataMap["Модель"] || dataMap["Device Model"];
        const os = dataMap["Операционная система"] || dataMap["OS"];
        if (model || os) {
            const deviceStr = [os, model].filter(Boolean).join(' ');
            addRow("Устройство", deviceStr);
        }

        // 2. Версия МП
        addRow("Версия МП", dataMap["Версия приложения"]);

        // 3. Оператор
        addRow("Оператор", dataMap["Оператор"]);

        // 4. Регион и Часовой пояс
        let regionValue = dataMap["Регион"] || dataMap["Город"] || 'Не найдено';
        addRow("Регион", regionValue);
        
        if (regionValue !== 'Не найдено') {
            const tzOffset = findTimezone(regionValue);
            if (tzOffset !== null) {
                const tzDisplay = tzOffset > 0 ? `+${tzOffset}` : `${tzOffset}`;
                // Создаем скрытый span для usertimezone.js
                // Важно: он должен быть внутри видимого контента или рядом, чтобы его нашли
                addRow("Часовой пояс", `<span class="userinfo_timezone" style="display:none;">${tzDisplay}</span>${tzDisplay} МСК`);
            }
        }

        // 5. Crashes
        const crashVal = dataMap["Крэши"] || dataMap["Crash"];
        if (crashVal) {
            addRow("Crash", crashVal, crashVal !== '0' && crashVal !== 'Нет');
        }

        // 6. Root
        const rootVal = dataMap["Root-статус"] || dataMap["Root"];
        if (rootVal) {
            addRow("Root", rootVal, rootVal !== 'Not Rooted' && rootVal !== 'нет');
        }

        // 7. ID устройства
        const appId = dataMap["Appmetrica ID"] || dataMap["appmetrica_device_id"] || dataMap["ID"];
        if (appId) {
            addRow("ID", appId);
        }

        // 8. Сессии и Последняя дата
        const sessionsCount = dataMap["Сессии"] || dataMap["Количество сессий"];
        let lastSessionDate = dataMap["Последняя сессия"] || 
                              dataMap["Дата последней сессии"] || 
                              dataMap["Активность"] ||
                              dataMap["Last Session"];

        if (sessionsCount) {
             let displaySessions = sessionsCount;
             
             if (lastSessionDate) {
                 displaySessions += ` (${formatDate(lastSessionDate)})`;
             } else {
                 // Сканируем все значения на предмет даты
                 for(const key in dataMap) {
                     const val = dataMap[key];
                     if (/^\d{1,2}\s+(янв|фев|мар|апр|май|июн|июл|авг|сен|окт|ноя|дек)/i.test(val) || /^\d{4}-\d{2}-\d{2}/.test(val)) {
                         displaySessions += ` (${formatDate(val)})`;
                         break;
                     }
                 }
             }
             addRow("Сессии (последняя)", displaySessions);
        } else if (lastSessionDate) {
             addRow("Последняя сессия", formatDate(lastSessionDate));
        }

        return html || '<div style="color: rgb(150, 150, 150); padding: 10px;">Данные не найдены</div>';
    }

    function createUserInfoContainer(parentContainer, dataMap) {
        if (document.querySelector('.sfua-userinfo-wrapper')) return;

        const wrapper = document.createElement('div');
        wrapper.className = 'sfua-userinfo-wrapper';
        // Убираем лишние инлайн-стили, которые могут ломать CSS из файла
        // wrapper.style.width = '100%'; 
        // wrapper.style.marginBottom = '10px';
        // wrapper.style.background = '#f7fafc';
        // wrapper.style.borderRadius = '4px';
        // wrapper.style.padding = '5px';
        // wrapper.style.boxSizing = 'border-box';

        const toggleButton = document.createElement('button');
        toggleButton.className = 'toggle-details-button';
        toggleButton.textContent = 'Показать кратко';
        
        chrome.storage.local.get(['sfua_userinfo_showCompact'], (result) => {
            const showCompact = result.sfua_userinfo_showCompact ?? false;
            if (showCompact) {
                toggleButton.textContent = 'Показать подробно';
            }
        });

        const compactContainer = document.createElement('div');
        compactContainer.className = 'userinfo_container';
        compactContainer.innerHTML = generateInfoHTML(dataMap);
        
        // Управление видимостью
        const initialShowCompact = !!chrome.storage.local.get(['sfua_userinfo_showCompact'])?.sfua_userinfo_showCompact;
        compactContainer.style.display = initialShowCompact ? 'block' : 'none';

        wrapper.appendChild(toggleButton);
        wrapper.appendChild(compactContainer);

        // Логика размещения: ПОСЛЕ .sfua-id-container
        const idContainer = parentContainer.querySelector('.sfua-id-container');
        const table = parentContainer.querySelector('table');

        if (idContainer && idContainer.parentNode === parentContainer) {
            idContainer.after(wrapper);
        } else if (table) {
            if (table.parentNode === parentContainer) {
                 parentContainer.insertBefore(wrapper, table);
            } else {
                 parentContainer.prepend(wrapper);
            }
        } else {
            parentContainer.prepend(wrapper);
        }

        toggleButton.addEventListener('click', () => {
            const isCurrentlyHidden = compactContainer.style.display === 'none';
            
            if (isCurrentlyHidden) {
                compactContainer.style.display = 'block';
                if (table) table.style.display = 'none';
                toggleButton.textContent = 'Показать подробно';
                chrome.storage.local.set({ sfua_userinfo_showCompact: true });
            } else {
                compactContainer.style.display = 'none';
                if (table) table.style.display = '';
                toggleButton.textContent = 'Показать кратко';
                chrome.storage.local.set({ sfua_userinfo_showCompact: false });
            }
        });
    }

    initializeUserInfo();
})();