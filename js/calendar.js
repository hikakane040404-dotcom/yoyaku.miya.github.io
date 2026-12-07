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
        if (App.events) App.events.renderSidebarEvents();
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

                    const MAX_MY_SHOW = 2;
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
                        showAllBtn.type = 'button';
                        showAllBtn.textContent = `すべて表示 (${myResEvents.length}件)`;
                        showAllBtn.style.cssText = 'width:100%; padding:6px; margin-top:4px; background:#bee3f8; border:none; border-radius:4px; color:#2c5282; font-size:0.78rem; cursor:pointer; font-weight:bold;';

                        let isExpanded = false;
                        showAllBtn.addEventListener('click', () => {
                            const hiddenItems = myReservationList.querySelectorAll('.my-res-hidden');
                            isExpanded = !isExpanded;
                            hiddenItems.forEach(el => { el.style.display = isExpanded ? 'block' : 'none'; });
                            showAllBtn.textContent = isExpanded ? '折りたたむ' : `すべて表示 (${myResEvents.length}件)`;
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
            const MAX_TODAY_SHOW = 2;
            let hasHiddenToday = false;

            todayGroups.forEach((r, idx) => {
                const item = document.createElement('div');
                item.style.cssText = 'margin-bottom:6px; padding:6px; background:#f7fafc; border-radius:6px; border-left:3px solid var(--color-primary); cursor:pointer;';
                if (idx >= MAX_TODAY_SHOW) {
                    item.style.display = 'none';
                    item.classList.add('today-hidden-item');
                    hasHiddenToday = true;
                }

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

            if (hasHiddenToday) {
                const showAllBtn = document.createElement('button');
                showAllBtn.type = 'button';
                showAllBtn.textContent = `すべて表示 (${todayGroups.length}件)`;
                showAllBtn.style.cssText = 'width:100%; padding:6px; margin-top:4px; background:#edf2f7; border:none; border-radius:4px; color:#4a5568; font-size:0.78rem; font-weight:600; cursor:pointer;';

                let isExpanded = false;
                showAllBtn.addEventListener('click', () => {
                    const hiddenItems = dashboardTodayList.querySelectorAll('.today-hidden-item');
                    isExpanded = !isExpanded;
                    hiddenItems.forEach(el => { el.style.display = isExpanded ? 'block' : 'none'; });
                    showAllBtn.textContent = isExpanded ? '折りたたむ' : `すべて表示 (${todayGroups.length}件)`;
                });
                dashboardTodayList.appendChild(showAllBtn);
            }
        }

        // --- 2. 今週の予約 (明日〜7日後) ---
        dashboardWeekList.innerHTML = '';
        let hasWeekRes = false;
        let weekResCount = 0;
        const MAX_WEEK_SHOW = 2;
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
            showAllBtn.type = 'button';
            showAllBtn.textContent = `すべて表示 (${weekResCount}件)`;
            showAllBtn.style.cssText = 'width:100%; padding:6px; margin-top:6px; background:#edf2f7; border:none; border-radius:4px; color:#4a5568; font-size:0.78rem; font-weight:600; cursor:pointer;';

            let isExpanded = false;
            showAllBtn.addEventListener('click', () => {
                const hiddenItems = dashboardWeekList.querySelectorAll('.week-hidden-item');
                isExpanded = !isExpanded;
                hiddenItems.forEach(el => { el.style.display = isExpanded ? 'block' : 'none'; });
                showAllBtn.textContent = isExpanded ? '折りたたむ' : `すべて表示 (${weekResCount}件)`;
            });
            dashboardWeekList.appendChild(showAllBtn);
        }
    };

    const getPeriodInfoForSlot = (slot) => {
        const clean = String(slot || '').split(' - ')[0].trim();
        const found = (App.CLASS_PERIODS || []).find(p => Array.isArray(p.slots) && p.slots.includes(clean));
        if (!found) return { id: 'other', shortName: '他' };
        return { id: found.id, shortName: found.id === 'l' ? '昼' : found.name };
    };

    const buildSlotTooltip = (daysOpen, daysReservations, titleText, dayEvents = [], slotTags = {}, effectiveTags = [], studentGrade = null) => {
        const { escapeHtml, getSlotEndTime, checkSlotTagMismatch } = App.utils;
        const tooltip = document.createElement('div');
        tooltip.className = 'cell-tooltip';

        const blockingEvents = (dayEvents || []).filter(ev => App.store.isBlockingEvent(ev));
        const nonBlockingEvents = (dayEvents || []).filter(ev => !App.store.isBlockingEvent(ev));

        // 受付停止（グレー枠）を除外し、時限内かつ連続する同状態の枠を時間帯レンジでまとめる
        const rows = [];
        let current = null;

        App.TIME_SLOTS.forEach(slot => {
            const hitEvent = blockingEvents.find(ev => Array.isArray(ev.slots) && ev.slots.includes(slot));
            const isOpen = daysOpen.some(s => s === slot || String(s).startsWith(slot + ' '));
            const isBooked = daysReservations.some(r => (r.timeSlot === slot || String(r.timeSlot).startsWith(slot + ' ')) && r.privacyType !== 'open');
            const hasOpenBooking = daysReservations.some(r => (r.timeSlot === slot || String(r.timeSlot).startsWith(slot + ' ')) && r.privacyType === 'open');

            if (!hitEvent && !isOpen && !isBooked && !hasOpenBooking) {
                if (current) { rows.push(current); current = null; }
                return;
            }

            const periodInfo = getPeriodInfoForSlot(slot);
            let type = 'available';
            let statusText = '空き';
            let eventData = null;
            let tag = null;

            if (hitEvent) {
                type = 'event';
                statusText = hitEvent.title || hitEvent.badgeText || 'イベント';
                eventData = hitEvent;
            } else if (isBooked) {
                type = 'booked';
                statusText = '予約済';
            } else if (hasOpenBooking) {
                type = 'shared';
                statusText = '同席可';
                tag = (slotTags && slotTags[slot]) || null;
            } else {
                type = 'available';
                statusText = '空き';
                tag = (slotTags && slotTags[slot]) || null;
            }

            const tagKey = tag && tag.label ? `${tag.label}|${tag.color || 'indigo'}` : '';
            const eventId = eventData ? eventData.eventId : '';
            const samePeriodOrEvent = (type === 'event') || (current && current.periodId === periodInfo.id);
            const isConsecutive = current
                && current.type === type
                && current.eventId === eventId
                && current.tagKey === tagKey
                && samePeriodOrEvent
                && getSlotEndTime(current.endSlot) === slot;

            if (isConsecutive) {
                current.endSlot = slot;
            } else {
                if (current) rows.push(current);
                current = {
                    type,
                    statusText,
                    startSlot: slot,
                    endSlot: slot,
                    periodId: periodInfo.id,
                    periodShortName: periodInfo.shortName,
                    eventId,
                    eventData,
                    tag,
                    tagKey
                };
            }
        });
        if (current) rows.push(current);

        // 通常枠をブロックしないイベントも時間帯順に混ぜて表示
        nonBlockingEvents.forEach(ev => {
            const pInfo = getPeriodInfoForSlot(ev.startTime);
            rows.push({
                type: 'event',
                statusText: ev.title || ev.badgeText || 'イベント',
                startSlot: ev.startTime || '',
                endSlot: '',
                explicitEndTime: ev.endTime || '',
                periodId: pInfo.id,
                periodShortName: pInfo.shortName,
                eventId: ev.eventId || '',
                eventData: ev,
                tag: null,
                tagKey: ''
            });
        });
        rows.sort((a, b) => String(a.startSlot).localeCompare(String(b.startSlot)));

        // 旧・日マークのみ存在する場合は上部に控えめ表示
        const legacyTags = (effectiveTags || []).filter(t => t.isLegacyDayTag);
        let legacyHtml = '';
        if (legacyTags.length > 0) {
            const pills = legacyTags.map(tag => {
                const pal = (App.TAG_COLORS && App.TAG_COLORS[tag.color]) || App.TAG_COLORS.indigo;
                return `<span class="tooltip-tag-pill" style="background:${pal.bg}; color:${pal.text}; border-color:${pal.border};">${escapeHtml(tag.label)}</span>`;
            }).join('');
            legacyHtml = `<div style="display:flex; flex-wrap:wrap; gap:4px; justify-content:center; margin-bottom:5px;">${pills}</div>`;
        }

        let bodyHtml = '';
        if (rows.length === 0) {
            bodyHtml = '<div class="tooltip-empty">開放枠はありません</div>';
        } else {
            const MAX_ROWS = 10;
            const visibleRows = rows.slice(0, MAX_ROWS);
            const hasAnyTag = visibleRows.some(r => r.tag && r.tag.label);
            if (hasAnyTag) tooltip.classList.add('has-tags');

            // 時限ごとにグルーピング（左端に時限ラベル＋時限間に薄い区切り線）
            const periodGroups = [];
            visibleRows.forEach(row => {
                const lastGroup = periodGroups[periodGroups.length - 1];
                if (lastGroup && lastGroup.periodId === row.periodId) {
                    lastGroup.rows.push(row);
                } else {
                    periodGroups.push({
                        periodId: row.periodId,
                        periodShortName: row.periodShortName,
                        rows: [row]
                    });
                }
            });

            bodyHtml = '<div class="tooltip-period-groups">' + periodGroups.map(group => {
                const rowsHtml = group.rows.map(row => {
                    const endTime = row.explicitEndTime || getSlotEndTime(row.endSlot);
                    const rangeText = `${row.startSlot}〜${endTime}`;
                    let iconHtml = '<i class="fas fa-circle tooltip-icon"></i>';
                    let inlineStyle = '';
                    let tagCellHtml = '';

                    if (row.type === 'event') {
                        const evColor = App.store.resolveEventColor(row.eventData);
                        const pal = (App.TAG_COLORS && App.TAG_COLORS[evColor]) || App.TAG_COLORS.terracotta;
                        iconHtml = '<i class="fas fa-star tooltip-icon"></i>';
                        inlineStyle = `style="background:${pal.bg}; color:${pal.text}; border-color:${pal.border};"`;
                    } else if (row.type === 'booked') {
                        iconHtml = '<i class="fas fa-times tooltip-icon"></i>';
                    } else if (row.type === 'shared') {
                        iconHtml = '<i class="fas fa-users tooltip-icon"></i>';
                    }

                    if (hasAnyTag && row.type !== 'event') {
                        if (row.tag && row.tag.label) {
                            const tagColor = App.store.resolveSlotTagColor(row.tag);
                            const pal = (App.TAG_COLORS && App.TAG_COLORS[tagColor]) || App.TAG_COLORS.indigo;
                            tagCellHtml = `<span class="tooltip-range-tag"><span class="tooltip-tag-pill" style="background:${pal.bg}; color:${pal.text}; border-color:${pal.border};">${escapeHtml(row.tag.label)}</span></span>`;
                        } else {
                            tagCellHtml = '<span class="tooltip-range-tag"></span>';
                        }
                    }

                    const isOtherGrade = !!(studentGrade && (row.type === 'available' || row.type === 'shared') && row.tag && checkSlotTagMismatch(row.tag, studentGrade).gradeMismatch);

                    return `
                        <div class="tooltip-range-row ${row.type}${isOtherGrade ? ' is-other-grade' : ''}" ${inlineStyle}>
                            <span class="tooltip-range-time">${iconHtml}${escapeHtml(rangeText)}</span>
                            <span class="tooltip-range-status">${escapeHtml(row.statusText)}</span>
                            ${tagCellHtml}
                        </div>
                    `;
                }).join('');

                return `
                    <div class="tooltip-period-group">
                        <div class="tooltip-period-label">${escapeHtml(group.periodShortName)}</div>
                        <div class="tooltip-period-rows">${rowsHtml}</div>
                    </div>
                `;
            }).join('') + '</div>';

            if (rows.length > MAX_ROWS) {
                bodyHtml += `<div class="tooltip-more-hint">他 +${rows.length - MAX_ROWS}件（クリックして詳細確認）</div>`;
            }
        }

        tooltip.innerHTML = `<div class="tooltip-title">${escapeHtml(titleText)}</div>${legacyHtml}${bodyHtml}`;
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
        const totalWeekRows = Math.ceil((firstDayOfMonth + daysInMonth) / 7);
        calendarGrid.classList.toggle('rows-6', totalWeekRows >= 6);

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

            const isToday = todayYMD === dateStr;
            if (isToday) el.classList.add('is-today');

            const daysReservations = reservations[dateStr] || [];
            const daysOpen = openSlotsMap[dateStr] || [];
            const dayEvents = App.store.getEventsForDate(dateStr);
            const blockingEvents = dayEvents.filter(ev => App.store.isBlockingEvent(ev));
            const slotTags = App.store.getSlotTags(dateStr);
            const effectiveTags = App.store.getEffectiveTagsForDate(dateStr);
            const uniqueResList = getUniqueBookings(daysReservations);
            const isPast = d < todayMidnight;

            // 上段：日付番号（＋今日バッジ）＋ 空き状況ドットを1行に集約
            const topRow = document.createElement('div');
            topRow.className = 'cal-cell-top';
            const dateLeft = document.createElement('div');
            dateLeft.className = 'cal-date-left';
            const numberEl = document.createElement('span');
            numberEl.className = 'date-number';
            numberEl.textContent = i;
            dateLeft.appendChild(numberEl);
            if (isToday) {
                const todayBadge = document.createElement('span');
                todayBadge.className = 'today-badge';
                todayBadge.textContent = '今日';
                dateLeft.appendChild(todayBadge);
            }
            topRow.appendChild(dateLeft);
            el.appendChild(topRow);

            // 中段：面談予約エリア
            const bookingZone = document.createElement('div');
            bookingZone.className = 'cal-booking-zone';
            el.appendChild(bookingZone);

            // 下段：イベント専用ボタンゾーン（常に1行に収めて枠伸び防止・面談と視覚分離）
            const appendEventZone = () => {
                if (dayEvents.length === 0) return;
                const eventZone = document.createElement('div');
                eventZone.className = 'cal-event-zone';

                const primaryEv = dayEvents[0];
                const primaryColor = App.store.resolveEventColor(primaryEv);
                const palette = (App.TAG_COLORS && App.TAG_COLORS[primaryColor]) || App.TAG_COLORS.terracotta;
                const cat = (App.EVENT_CATEGORIES && App.EVENT_CATEGORIES[primaryEv.category]) || App.EVENT_CATEGORIES.workshop;

                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'cal-event-pill';
                btn.style.background = palette.solid;
                btn.style.color = '#ffffff';
                btn.title = primaryEv.displayUntil
                    ? `お知らせ詳細を開く: ${primaryEv.title}`
                    : `イベント詳細を開く: ${primaryEv.startTime}〜${primaryEv.endTime} ${primaryEv.title}`;
                btn.innerHTML = `<span class="cal-event-pill-main"><i class="fas ${cat.icon}"></i> <span class="cal-event-pill-text">${App.utils.escapeHtml(primaryEv.title || primaryEv.badgeText || cat.shortLabel)}</span></span><span class="cal-event-pill-arrow">&rsaquo;</span>`;
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    if (App.events) App.events.openEventDetailModal(primaryEv.eventId);
                });
                eventZone.appendChild(btn);

                if (dayEvents.length > 1) {
                    const moreBtn = document.createElement('button');
                    moreBtn.type = 'button';
                    moreBtn.className = 'cal-event-more-btn';
                    moreBtn.textContent = `+${dayEvents.length - 1}`;
                    moreBtn.title = dayEvents.slice(1).map(ev => `${ev.startTime}〜 ${ev.title}`).join(' / ');
                    moreBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        if (dayEvents.length === 2 && App.events) {
                            App.events.openEventDetailModal(dayEvents[1].eventId);
                        } else if (App.state.isAdminMode) {
                            App.admin.openAdminModal(d, dateStr);
                        } else {
                            App.booking.openBookingModal(d, dateStr);
                        }
                    });
                    eventZone.appendChild(moreBtn);
                }

                el.appendChild(eventZone);
            };

            if (isPast) {
                el.classList.add('past-date');

                if (App.state.isAdminMode) {
                    if (uniqueResList.length > 0) {
                        const usedBadge = document.createElement('div');
                        usedBadge.className = 'past-usage-badge used';
                        usedBadge.textContent = `予約 ${uniqueResList.length}件`;
                        bookingZone.appendChild(usedBadge);
                        el.appendChild(buildSlotTooltip(daysOpen, daysReservations, '過去の実績（枠・予約）', dayEvents, slotTags, effectiveTags));
                    } else if (daysOpen.length > 0) {
                        const unusedBadge = document.createElement('div');
                        unusedBadge.className = 'past-usage-badge unused';
                        unusedBadge.textContent = `開放 ${daysOpen.length}枠`;
                        bookingZone.appendChild(unusedBadge);
                        el.appendChild(buildSlotTooltip(daysOpen, daysReservations, '過去の実績（枠開放のみ）', dayEvents, slotTags, effectiveTags));
                    }

                    el.addEventListener('click', () => {
                        App.admin.openAdminModal(d, dateStr);
                    });
                }

                if (dayEvents.length > 0) appendEventZone();
            } else {
                const studentGrade = (!App.state.isAdminMode && App.state.currentUserAccount && App.state.currentUserAccount.grade)
                    ? App.state.currentUserAccount.grade
                    : null;
                const { checkSlotTagMismatch } = App.utils;

                const blockedSlotSet = new Set();
                blockingEvents.forEach(ev => {
                    if (Array.isArray(ev.slots)) ev.slots.forEach(s => blockedSlotSet.add(s));
                });

                let totalAvailableCount = 0;
                let matchedAvailableCount = 0;
                daysOpen.forEach(slot => {
                    const cleanSlot = String(slot).split(' - ')[0].trim();
                    if (blockedSlotSet.has(cleanSlot) || blockedSlotSet.has(slot)) return;
                    const resInSlot = daysReservations.filter(r => r.timeSlot === slot || r.timeSlot === cleanSlot);
                    const isBookable = resInSlot.length === 0 || resInSlot.every(r => r.privacyType === 'open');
                    if (!isBookable) return;

                    totalAvailableCount++;
                    if (!studentGrade) {
                        matchedAvailableCount++;
                    } else {
                        const sTag = slotTags[cleanSlot] || null;
                        if (!sTag || !checkSlotTagMismatch(sTag, studentGrade).gradeMismatch) {
                            matchedAvailableCount++;
                        }
                    }
                });

                const statusContainer = document.createElement('div');
                statusContainer.className = 'availability-indicator';
                if (daysOpen.length === 0) {
                    statusContainer.innerHTML = '<span class="dot inactive"></span>';
                } else if (totalAvailableCount <= 0) {
                    statusContainer.innerHTML = '<span class="dot full"></span>';
                } else if (studentGrade && matchedAvailableCount <= 0) {
                    statusContainer.innerHTML = '<span class="dot other-grade" title="他学年向け枠のみ開放中"></span>';
                } else if (matchedAvailableCount <= 2) {
                    statusContainer.innerHTML = '<span class="dot few"></span>';
                } else {
                    statusContainer.innerHTML = '<span class="dot available"></span>';
                }
                topRow.appendChild(statusContainer);

                // 中段：面談予約エリア（ログイン時は学年タグに合う残枠数を優先表示）
                if (totalAvailableCount > 0) {
                    const remainingBadge = document.createElement('div');
                    if (studentGrade && matchedAvailableCount !== totalAvailableCount) {
                        const gLabel = (App.GRADE_DISPLAY && App.GRADE_DISPLAY[studentGrade]) || studentGrade;
                        if (matchedAvailableCount > 0) {
                            remainingBadge.className = 'remaining-count-badge';
                            remainingBadge.innerHTML = `残${matchedAvailableCount}枠<span class="cal-booking-prefix"> (全${totalAvailableCount})</span>`;
                            remainingBadge.title = `${gLabel}向け: 残${matchedAvailableCount}枠 / 全体: 残${totalAvailableCount}枠`;
                        } else {
                            remainingBadge.className = 'remaining-count-badge other-grade';
                            remainingBadge.innerHTML = `<span class="cal-booking-prefix">他学年 </span>残${totalAvailableCount}枠`;
                            remainingBadge.title = `${gLabel}対象外の枠が ${totalAvailableCount}枠 あります（確認のうえ予約可）`;
                        }
                    } else {
                        remainingBadge.className = 'remaining-count-badge';
                        remainingBadge.innerHTML = `<span class="cal-booking-prefix">面談 </span>残${totalAvailableCount}枠`;
                    }
                    bookingZone.appendChild(remainingBadge);
                }

                if (uniqueResList.length > 0) {
                    const earliestTime = String(uniqueResList[0].timeSlot).split(' - ')[0];
                    const countBadge = document.createElement('div');
                    countBadge.className = 'booking-count-badge';
                    countBadge.innerHTML = `<span class="cal-booking-time-prefix">${App.utils.escapeHtml(earliestTime)} </span><span class="cal-booking-count-desktop">(${uniqueResList.length}件)</span><span class="cal-booking-count-mobile">予約${uniqueResList.length}件</span>`;
                    bookingZone.appendChild(countBadge);
                }

                // 下段：イベント専用ボタンゾーン
                appendEventZone();

                el.appendChild(buildSlotTooltip(daysOpen, daysReservations, '予約状況', dayEvents, slotTags, effectiveTags, studentGrade));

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
