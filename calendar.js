// ==========================================================
// calendar.js - 月間カレンダー描画 & サイドバーダッシュボード
// ==========================================================
(function (global) {
    const App = (global.MiyamotoApp = global.MiyamotoApp || {});

    const renderDashboard = () => {
        const dashboardTodayList = document.getElementById('dashboardTodayList');
        const dashboardWeekList = document.getElementById('dashboardWeekList');
        const myReservationsSection = document.getElementById('myReservationsSection');
        const myReservationList = document.getElementById('myReservationList');

        if (!dashboardTodayList || !dashboardWeekList) return;

        const { escapeHtml, toLocalYMD, groupReservations, translateType } = App.utils;
        const reservations = App.store.getReservations();
        const currentUserAccount = App.state.currentUserAccount;

        const today = new Date();
        today.setHours(0, 0, 0, 0);
        const todayStr = toLocalYMD(today);

        // --- 0. あなたの予約 ---
        if (myReservationsSection && myReservationList) {
            if (!currentUserAccount) {
                myReservationsSection.style.display = 'none';
            } else {
                myReservationsSection.style.display = 'block';
                myReservationList.innerHTML = '';

                const myResEvents = [];
                const sortedDates = Object.keys(reservations).sort();

                sortedDates.forEach(dStr => {
                    const parts = dStr.split('-').map(Number);
                    if (parts.length !== 3) return;
                    const rDate = new Date(parts[0], parts[1] - 1, parts[2]);
                    if (rDate >= today) {
                        const groupedDay = groupReservations(reservations[dStr] || []);
                        groupedDay.forEach(r => {
                            const isOwner = String(r.studentId) === String(currentUserAccount.studentId);
                            const isAttendee = r.additionalAttendees && Array.isArray(r.additionalAttendees) &&
                                r.additionalAttendees.some(a => String(a.id) === String(currentUserAccount.studentId));
                            if (isOwner || isAttendee) {
                                myResEvents.push({ ...r, dateStr: dStr, dateObj: rDate });
                            }
                        });
                    }
                });

                if (myResEvents.length === 0) {
                    myReservationList.innerHTML = '<div style="color:#718096; font-size:0.85rem;">現在、予約はありません</div>';
                } else {
                    myResEvents.sort((a, b) => {
                        if (a.dateStr !== b.dateStr) return a.dateObj - b.dateObj;
                        return String(a.timeSlot).localeCompare(String(b.timeSlot));
                    });

                    const MAX_MY_SHOW = 3;
                    let hasHiddenMyRes = false;

                    myResEvents.forEach((r, index) => {
                        const d = r.dateObj;
                        const dayName = App.WEEKDAYS[d.getDay()];
                        const dateDisplay = `${d.getMonth() + 1}/${d.getDate()}(${dayName})`;

                        const tag = r.privacyType === 'open'
                            ? '<span style="font-size:0.65rem; background:#ecc94b; color:white; padding:1px 3px; border-radius:2px; margin-left:4px;">同席可</span>'
                            : '';

                        const item = document.createElement('div');
                        item.style.cssText = 'margin-bottom:6px; padding:8px; background:#ebf8ff; border-left:3px solid #3182ce; border-radius:4px; cursor:pointer;';

                        if (index >= MAX_MY_SHOW) {
                            item.style.display = 'none';
                            item.classList.add('my-res-hidden');
                            hasHiddenMyRes = true;
                        }

                        const groupBadge = r.attendees > 1
                            ? `<span style="font-size:0.7rem; background:#38a169; color:white; padding:1px 5px; border-radius:4px; margin-left:8px;">グループ (${escapeHtml(r.attendees)}名)</span>`
                            : '<span style="font-size:0.7rem; background:#718096; color:white; padding:1px 5px; border-radius:4px; margin-left:8px;">個人</span>';

                        item.innerHTML = `
                            <div style="font-weight:700; color:#2c5282; display:flex; justify-content:space-between;">
                                <span>${escapeHtml(dateDisplay)} ${escapeHtml(String(r.timeSlot).split(' - ')[0])}~</span>
                                ${tag}
                            </div>
                            <div style="font-size:0.8rem; margin-top:2px; display:flex; align-items:center;">
                                <span>${escapeHtml(translateType(r.type))}</span>
                                ${groupBadge}
                            </div>
                        `;

                        item.addEventListener('click', () => App.booking.showReservationDetails(r, r.dateStr));
                        myReservationList.appendChild(item);
                    });

                    if (hasHiddenMyRes) {
                        const showAllBtn = document.createElement('button');
                        showAllBtn.textContent = 'すべて表示する';
                        showAllBtn.style.cssText = 'width:100%; padding:8px; margin-top:4px; background:#bee3f8; border:none; border-radius:4px; color:#2c5282; font-size:0.8rem; cursor:pointer; font-weight:bold;';

                        let isExpanded = false;
                        showAllBtn.addEventListener('click', () => {
                            const hiddenItems = document.querySelectorAll('.my-res-hidden');
                            isExpanded = !isExpanded;
                            hiddenItems.forEach(el => { el.style.display = isExpanded ? 'block' : 'none'; });
                            showAllBtn.textContent = isExpanded ? '折りたたむ' : 'すべて表示する';
                        });
                        myReservationList.appendChild(showAllBtn);
                    }
                }
            }
        }

        // --- 1. 今日の予約 ---
        const rawTodayRes = reservations[todayStr] || [];
        const todayGroups = groupReservations(rawTodayRes);
        todayGroups.sort((a, b) => String(a.timeSlot).localeCompare(String(b.timeSlot)));

        if (todayGroups.length === 0) {
            dashboardTodayList.innerHTML = '<div style="color:#a0aec0; font-size:0.8rem;">予約はありません</div>';
        } else {
            dashboardTodayList.innerHTML = '';
            todayGroups.forEach(r => {
                const item = document.createElement('div');
                item.style.cssText = 'margin-bottom:6px; padding:6px; background:#f7fafc; border-radius:6px; border-left:3px solid var(--color-primary); cursor:pointer;';

                const tag = r.privacyType === 'open'
                    ? '<span style="font-size:0.7rem; background:#ecc94b; color:white; padding:1px 4px; border-radius:3px; margin-left:4px;">同席可</span>'
                    : '';

                const groupBadge = r.attendees > 1
                    ? `<span style="font-size:0.7rem; background:#38a169; color:white; padding:1px 5px; border-radius:4px; margin-left:8px;">グループ (${escapeHtml(r.attendees)}名)</span>`
                    : '<span style="font-size:0.7rem; background:#718096; color:white; padding:1px 5px; border-radius:4px; margin-left:8px;">個人</span>';

                item.innerHTML = `
                    <div style="font-weight:700; color:#2d3748; display:flex; justify-content:space-between; align-items:center;">
                        <span>${escapeHtml(r.timeSlot)}${tag}</span>
                    </div>
                    <div style="font-size:0.8rem; display:flex; align-items:center; margin-top:2px;">
                        <span>${escapeHtml(r.name)} 様</span>
                        ${groupBadge}
                    </div>
                `;

                item.addEventListener('click', () => App.booking.showReservationDetails(r, todayStr));
                dashboardTodayList.appendChild(item);
            });
        }

        // --- 2. 今週の予約 (明日〜7日後) ---
        dashboardWeekList.innerHTML = '';
        let hasWeekRes = false;
        let weekResCount = 0;
        const MAX_WEEK_SHOW = 3;
        let hasHiddenItems = false;

        for (let i = 1; i <= 7; i++) {
            const nextDay = new Date(today);
            nextDay.setDate(today.getDate() + i);
            const nextDayStr = toLocalYMD(nextDay);
            const dayName = App.WEEKDAYS[nextDay.getDay()];

            const rawDayRes = reservations[nextDayStr] || [];
            if (rawDayRes.length > 0) {
                const dayGroups = groupReservations(rawDayRes);
                dayGroups.sort((a, b) => String(a.timeSlot).localeCompare(String(b.timeSlot)));
                hasWeekRes = true;

                const isHeaderHidden = weekResCount >= MAX_WEEK_SHOW;
                const dayHeader = document.createElement('div');
                dayHeader.style.cssText = 'font-size:0.85rem; font-weight:700; color:#718096; margin-top:10px; margin-bottom:4px;';
                dayHeader.textContent = `${nextDay.getMonth() + 1}/${nextDay.getDate()} (${dayName})`;
                if (isHeaderHidden) {
                    dayHeader.style.display = 'none';
                    dayHeader.classList.add('week-hidden-item');
                }
                dashboardWeekList.appendChild(dayHeader);

                dayGroups.forEach(r => {
                    weekResCount++;
                    const isItemHidden = weekResCount > MAX_WEEK_SHOW;
                    if (isItemHidden) hasHiddenItems = true;

                    const tag = r.privacyType === 'open'
                        ? '<span style="font-size:0.65rem; background:#ecc94b; color:white; padding:1px 3px; border-radius:2px; margin-left:4px;">同席可</span>'
                        : '';

                    const groupBadge = r.attendees > 1
                        ? `<span style="font-size:0.65rem; background:#38a169; color:white; padding:1px 4px; border-radius:4px; margin-left:6px;">グループ (${escapeHtml(r.attendees)}名)</span>`
                        : '<span style="font-size:0.65rem; background:#718096; color:white; padding:1px 4px; border-radius:4px; margin-left:6px;">個人</span>';

                    const item = document.createElement('div');
                    item.style.cssText = 'margin-bottom:4px; padding:4px 8px; border-left:2px solid #cbd5e0; cursor:pointer;';
                    if (isItemHidden) {
                        item.style.display = 'none';
                        item.classList.add('week-hidden-item');
                    }

                    item.innerHTML = `
                        <div style="display:flex; justify-content:space-between; align-items:start;">
                            <div>
                                <span style="font-weight:600; margin-right:6px;">${escapeHtml(r.timeSlot)}</span>${tag}<br>
                                <div style="font-size:0.8rem; display:flex; align-items:center; margin-top:2px;">
                                    <span>${escapeHtml(r.name)} 様</span>
                                    ${groupBadge}
                                </div>
                            </div>
                        </div>
                    `;

                    item.addEventListener('click', () => App.booking.showReservationDetails(r, nextDayStr));
                    dashboardWeekList.appendChild(item);
                });
            }
        }

        if (!hasWeekRes) {
            dashboardWeekList.innerHTML = '<div style="color:#a0aec0; font-size:0.8rem;">今週の予約はありません</div>';
        } else if (hasHiddenItems) {
            const showAllBtn = document.createElement('button');
            showAllBtn.textContent = 'すべて表示する';
            showAllBtn.style.cssText = 'width:100%; padding:8px; margin-top:8px; background:#e2e8f0; border:none; border-radius:4px; color:#4a5568; font-size:0.8rem; cursor:pointer;';

            let isExpanded = false;
            showAllBtn.addEventListener('click', () => {
                const hiddenItems = document.querySelectorAll('.week-hidden-item');
                isExpanded = !isExpanded;
                hiddenItems.forEach(el => { el.style.display = isExpanded ? 'block' : 'none'; });
                showAllBtn.textContent = isExpanded ? '折りたたむ' : 'すべて表示する';
            });
            dashboardWeekList.appendChild(showAllBtn);
        }
    };

    const buildSlotTooltip = (daysOpen, daysReservations, titleText) => {
        const tooltip = document.createElement('div');
        tooltip.className = 'cell-tooltip';
        let tooltipHtml = `<div class="tooltip-title">${App.utils.escapeHtml(titleText)}</div><div class="tooltip-grid">`;
        App.TIME_SLOTS.forEach(slot => {
            let className = 'tooltip-slot';
            const isOpen = daysOpen.some(s => s === slot || String(s).startsWith(slot + ' '));
            const isBooked = daysReservations.some(r => (r.timeSlot === slot || String(r.timeSlot).startsWith(slot + ' ')) && r.privacyType !== 'open');
            const hasOpenBooking = daysReservations.some(r => (r.timeSlot === slot || String(r.timeSlot).startsWith(slot + ' ')) && r.privacyType === 'open');

            if (isBooked) className += ' booked';
            else if (hasOpenBooking) className += ' shared';
            else if (!isOpen) className += ' blocked';
            else className += ' available';

            tooltipHtml += `<div class="${className}">${slot}</div>`;
        });
        tooltipHtml += '</div>';
        tooltip.innerHTML = tooltipHtml;
        return tooltip;
    };

    const renderCalendar = (date) => {
        const calendarGrid = document.getElementById('calendarGrid');
        const currentMonthDisplay = document.getElementById('currentMonthDisplay');
        if (!calendarGrid || !currentMonthDisplay) return;

        const { toLocalYMD, getUniqueBookings } = App.utils;
        calendarGrid.innerHTML = '';
        const year = date.getFullYear();
        const month = date.getMonth();

        currentMonthDisplay.textContent = `${year}年 ${month + 1}月`;

        // 曜日ヘッダー
        App.WEEKDAYS.forEach(day => {
            const el = document.createElement('div');
            el.className = 'calendar-cell header-cell';
            el.textContent = day;
            calendarGrid.appendChild(el);
        });

        const firstDayOfMonth = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        for (let i = 0; i < firstDayOfMonth; i++) {
            const el = document.createElement('div');
            el.className = 'calendar-cell empty-cell';
            calendarGrid.appendChild(el);
        }

        const todayMidnight = new Date();
        todayMidnight.setHours(0, 0, 0, 0);
        const todayYMD = toLocalYMD(new Date());

        const reservations = App.store.getReservations();
        const openSlotsMap = App.store.getOpenSlots();

        for (let i = 1; i <= daysInMonth; i++) {
            const d = new Date(year, month, i);
            const dateStr = toLocalYMD(d);
            const el = document.createElement('div');
            el.className = 'calendar-cell';

            if (todayYMD === dateStr) el.classList.add('is-today');

            const numberEl = document.createElement('span');
            numberEl.className = 'date-number';
            numberEl.textContent = i;
            el.appendChild(numberEl);

            const daysReservations = reservations[dateStr] || [];
            const daysOpen = openSlotsMap[dateStr] || [];
            const uniqueResList = getUniqueBookings(daysReservations);
            const isPast = d < todayMidnight;

            if (isPast) {
                el.classList.add('past-date');

                if (App.state.isAdminMode) {
                    if (uniqueResList.length > 0) {
                        const usedBadge = document.createElement('div');
                        usedBadge.className = 'past-usage-badge used';
                        usedBadge.textContent = `予約 ${uniqueResList.length}件`;
                        el.appendChild(usedBadge);
                        el.appendChild(buildSlotTooltip(daysOpen, daysReservations, '過去の実績（枠・予約）'));
                    } else if (daysOpen.length > 0) {
                        const unusedBadge = document.createElement('div');
                        unusedBadge.className = 'past-usage-badge unused';
                        unusedBadge.textContent = `開放 ${daysOpen.length}枠`;
                        el.appendChild(unusedBadge);
                        el.appendChild(buildSlotTooltip(daysOpen, daysReservations, '過去の実績（枠開放のみ）'));
                    }

                    el.addEventListener('click', () => {
                        App.admin.openAdminModal(d, dateStr);
                    });
                }
            } else {
                let availableCount = 0;
                daysOpen.forEach(slot => {
                    const resInSlot = daysReservations.filter(r => r.timeSlot === slot);
                    if (resInSlot.length === 0) {
                        availableCount++;
                    } else if (resInSlot.every(r => r.privacyType === 'open')) {
                        availableCount++;
                    }
                });

                const statusContainer = document.createElement('div');
                statusContainer.className = 'availability-indicator';
                if (daysOpen.length === 0) {
                    statusContainer.innerHTML = '<span class="dot inactive"></span>';
                } else if (availableCount <= 0) {
                    statusContainer.innerHTML = '<span class="dot full"></span>';
                } else if (availableCount <= 2) {
                    statusContainer.innerHTML = '<span class="dot few"></span>';
                } else {
                    statusContainer.innerHTML = '<span class="dot available"></span>';
                }
                el.appendChild(statusContainer);

                if (uniqueResList.length > 0) {
                    const earliestTime = String(uniqueResList[0].timeSlot).split(' - ')[0];
                    const countBadge = document.createElement('div');
                    countBadge.className = 'booking-count-badge';
                    countBadge.textContent = `${earliestTime} (${uniqueResList.length}件)`;
                    el.appendChild(countBadge);
                }

                if (availableCount > 0) {
                    const remainingBadge = document.createElement('div');
                    remainingBadge.className = 'remaining-count-badge';
                    remainingBadge.textContent = `残${availableCount}枠`;
                    el.appendChild(remainingBadge);
                }

                el.appendChild(buildSlotTooltip(daysOpen, daysReservations, '予約状況'));

                el.addEventListener('click', () => {
                    if (!App.state.isAdminMode) {
                        const dateConfig = App.store.getDateConfig();
                        const todayStr = toLocalYMD(new Date());
                        if (dateStr === todayStr) {
                            const config = dateConfig[dateStr] || {};
                            if (config.allowSameDay === false) {
                                alert('本日の当日予約は受け付けていません。');
                                return;
                            }
                        }
                        App.booking.openBookingModal(d, dateStr);
                    } else {
                        App.admin.openAdminModal(d, dateStr);
                    }
                });
            }

            calendarGrid.appendChild(el);
        }
    };

    const init = () => {
        const prevMonthBtn = document.getElementById('prevMonth');
        const nextMonthBtn = document.getElementById('nextMonth');

        if (prevMonthBtn) {
            prevMonthBtn.addEventListener('click', () => {
                App.state.currentDate.setMonth(App.state.currentDate.getMonth() - 1);
                renderCalendar(App.state.currentDate);
            });
        }
        if (nextMonthBtn) {
            nextMonthBtn.addEventListener('click', () => {
                App.state.currentDate.setMonth(App.state.currentDate.getMonth() + 1);
                renderCalendar(App.state.currentDate);
            });
        }
    };

    App.calendar = {
        renderCalendar,
        renderDashboard,
        init
    };
})(window);
