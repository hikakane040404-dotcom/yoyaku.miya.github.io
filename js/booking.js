// ==========================================================
// booking.js - 予約作成・修正・キャンセル・詳細モーダル・マイページ
// ==========================================================
(function (global) {
    const App = (global.MiyamotoApp = global.MiyamotoApp || {});

    const resetEditMode = () => {
        const modeEl = document.getElementById('editMode');
        if (modeEl) modeEl.value = 'false';
        const tsEl = document.getElementById('originalTimestamp');
        if (tsEl) tsEl.value = '';
        const resIdEl = document.getElementById('originalResId');
        if (resIdEl) resIdEl.value = '';

        const dur = document.getElementById('duration');
        if (dur) {
            dur.disabled = false;
            Array.from(dur.options).forEach(opt => {
                if (opt.dataset.tempEdit === 'true') opt.remove();
                else opt.disabled = false;
            });
        }
        const hintEl = document.getElementById('durationHint');
        if (hintEl) hintEl.style.display = 'none';
        const tagWarnEl = document.getElementById('bookingTagWarningBanner');
        if (tagWarnEl) {
            tagWarnEl.style.display = 'none';
            tagWarnEl.innerHTML = '';
        }

        const reservationForm = document.getElementById('reservationForm');
        if (reservationForm) {
            const submitBtn = reservationForm.querySelector('.submit-btn');
            if (submitBtn) {
                submitBtn.textContent = '予約を確定する';
                submitBtn.style.background = 'var(--color-primary)';
            }
        }
    };

    // 選択された開始時刻から連続予約可能な最大枠数を計算し、所要時間選択肢を自動調整
    const updateDurationOptions = (dateStr, startSlot) => {
        const durSelect = document.getElementById('duration');
        const hintEl = document.getElementById('durationHint');
        if (!durSelect || !dateStr || !startSlot) return;

        Array.from(durSelect.options).forEach(opt => {
            if (opt.dataset.tempEdit === 'true') opt.remove();
        });

        const startIdx = App.TIME_SLOTS.indexOf(startSlot);
        if (startIdx === -1) return;

        const openSlotsMap = App.store.getOpenSlots();
        const reservations = App.store.getReservations();
        const dayOpen = openSlotsMap[dateStr] || [];
        const dayRes = reservations[dateStr] || [];
        const blockingEvents = App.store.getBlockingEventsForDate(dateStr);
        const eventSlotSet = new Set();
        blockingEvents.forEach(ev => {
            if (Array.isArray(ev.slots)) ev.slots.forEach(s => eventSlotSet.add(s));
        });
        const checkedPrivacy = document.querySelector('input[name="privacyType"]:checked');
        const myPrivacy = checkedPrivacy ? checkedPrivacy.value : 'private';

        let maxConsecutive = 0;
        for (let i = startIdx; i < App.TIME_SLOTS.length; i++) {
            const slot = App.TIME_SLOTS[i];
            if (eventSlotSet.has(slot)) break;
            const isOpen = dayOpen.some(s => s === slot || String(s).startsWith(slot + ' '));
            if (!isOpen) break;

            const existing = dayRes.filter(r => r.timeSlot === slot);
            if (existing.length > 0) {
                const hasPrivate = existing.some(r => r.privacyType !== 'open');
                if (hasPrivate) break;
                if (myPrivacy === 'private') break;
            }
            maxConsecutive++;
        }

        const effectiveMax = Math.max(1, maxConsecutive);
        const enabledValues = [];
        Array.from(durSelect.options).forEach(opt => {
            const val = parseInt(opt.value, 10);
            if (val > effectiveMax) {
                opt.disabled = true;
            } else {
                opt.disabled = false;
                enabledValues.push(val);
            }
        });

        const currentVal = parseInt(durSelect.value, 10);
        if (!enabledValues.includes(currentVal) && enabledValues.length > 0) {
            const preferred = enabledValues.includes(3) ? 3 : enabledValues[enabledValues.length - 1];
            durSelect.value = String(preferred);
        }

        if (hintEl) {
            if (effectiveMax < 9) {
                hintEl.textContent = `※この開始時刻は連続して最大 ${effectiveMax * 10}分 まで予約可能です`;
                hintEl.style.display = 'block';
            } else {
                hintEl.style.display = 'none';
            }
        }
    };

    // 選択中のスロット群とタグ条件の不一致をまとめてチェック（予約自体はブロックせず警告のみ）
    const collectTagWarningsForSlots = (dateStr, neededSlots, selectedFormat) => {
        const { getSlotEndTime, checkSlotTagMismatch } = App.utils;
        const slotTags = App.store.getSlotTags(dateStr) || {};
        const studentGrade = (!App.state.isAdminMode && App.state.currentUserAccount && App.state.currentUserAccount.grade)
            ? App.state.currentUserAccount.grade
            : null;

        // 同じタグの連続スロットをまとめて見やすい警告文を生成
        const tagRanges = [];
        let cur = null;
        (neededSlots || []).forEach(slot => {
            const tag = slotTags[slot];
            const key = tag && tag.label ? `${tag.label}|${tag.color || 'indigo'}` : '';
            if (!key) {
                if (cur) { tagRanges.push(cur); cur = null; }
                return;
            }
            if (cur && cur.key === key && getSlotEndTime(cur.endSlot) === slot) {
                cur.endSlot = slot;
            } else {
                if (cur) tagRanges.push(cur);
                cur = { key, tag, startSlot: slot, endSlot: slot };
            }
        });
        if (cur) tagRanges.push(cur);

        const warnings = [];
        const guestInfos = [];

        tagRanges.forEach(tr => {
            const rangeStr = `${tr.startSlot}〜${getSlotEndTime(tr.endSlot)}`;
            const res = checkSlotTagMismatch(tr.tag, studentGrade, selectedFormat);
            if (res.hasMismatch) {
                res.messages.forEach(msg => warnings.push(`${rangeStr} は${msg}`));
            } else if (!studentGrade && res.allowedGrades) {
                guestInfos.push(`${rangeStr} には「${tr.tag.label}」タグが設定されています`);
            }
        });

        return { warnings, guestInfos };
    };

    const updateBookingTagWarning = () => {
        const banner = document.getElementById('bookingTagWarningBanner');
        const modalDateTitle = document.getElementById('modalDateTitle');
        const startSlot = document.getElementById('timeSlot')?.value;
        const durEl = document.getElementById('duration');
        const formatEl = document.getElementById('format');
        if (!banner || !modalDateTitle || !startSlot || !durEl) return;

        const dateStr = modalDateTitle.dataset.date;
        const startIdx = App.TIME_SLOTS.indexOf(startSlot);
        const durSlots = parseInt(durEl.value, 10) || 1;
        if (!dateStr || startIdx === -1) {
            banner.style.display = 'none';
            banner.innerHTML = '';
            return;
        }

        const neededSlots = [];
        for (let i = 0; i < durSlots; i++) {
            if (startIdx + i < App.TIME_SLOTS.length) neededSlots.push(App.TIME_SLOTS[startIdx + i]);
        }

        const { escapeHtml } = App.utils;
        const { warnings, guestInfos } = collectTagWarningsForSlots(dateStr, neededSlots, formatEl ? formatEl.value : null);

        if (warnings.length > 0) {
            banner.style.display = 'block';
            banner.style.background = '#fffaf0';
            banner.style.border = '1px solid #ed8936';
            banner.style.color = '#744210';
            banner.innerHTML = `
                <div style="font-weight:700; margin-bottom:4px;">
                    <i class="fas fa-exclamation-triangle" style="color:#dd6b20;"></i> タグの設定と異なる条件が含まれています
                </div>
                <ul style="margin:0 0 4px 1.2rem; padding:0;">
                    ${warnings.map(w => `<li>${escapeHtml(w)}</li>`).join('')}
                </ul>
                <div style="font-size:0.78rem; color:#9c4221;">※対象外でも予約は可能ですが、内容をご確認のうえ予約してください。</div>
            `;
        } else if (guestInfos.length > 0) {
            banner.style.display = 'block';
            banner.style.background = '#ebf8ff';
            banner.style.border = '1px solid #90cdf4';
            banner.style.color = '#2c5282';
            banner.innerHTML = `
                <div style="font-weight:700; margin-bottom:2px;">
                    <i class="fas fa-info-circle"></i> この時間帯のタグ設定
                </div>
                <div>${guestInfos.map(g => `・${escapeHtml(g)}`).join('<br>')}</div>
            `;
        } else {
            banner.style.display = 'none';
            banner.innerHTML = '';
        }
    };

    const moveToBookingForm = (slots) => {
        if (!Array.isArray(slots)) slots = [slots];
        const modalDateTitle = document.getElementById('modalDateTitle');
        const bookingScheduleView = document.getElementById('bookingScheduleView');
        const bookingFormContainer = document.getElementById('bookingFormContainer');
        const dateStr = modalDateTitle ? modalDateTitle.dataset.date : '';

        const timeInput = document.getElementById('selectedTimeDisplay');
        const displayContainer = timeInput.parentElement;
        let timeSelect = document.getElementById('startTimeSelect');

        if (!timeSelect) {
            timeSelect = document.createElement('select');
            timeSelect.id = 'startTimeSelect';
            timeSelect.style.cssText = 'width:100%; padding:0.6rem; border:1px solid #e2e8f0; border-radius:6px; background:#f7fafc; font-weight:bold; color:var(--color-primary);';
            timeSelect.addEventListener('change', (e) => {
                document.getElementById('timeSlot').value = e.target.value;
                const currentDateStr = modalDateTitle ? modalDateTitle.dataset.date : '';
                updateDurationOptions(currentDateStr, e.target.value);
                updateBookingTagWarning();
            });
            timeInput.style.display = 'none';
            displayContainer.insertBefore(timeSelect, timeInput);
        } else {
            timeInput.style.display = 'none';
            timeSelect.style.display = 'block';
        }

        timeSelect.innerHTML = '';
        slots.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s;
            opt.textContent = `${s} ～`;
            timeSelect.appendChild(opt);
        });

        timeSelect.value = slots[0];
        document.getElementById('timeSlot').value = slots[0];

        // 対面のみ／リモート枠の場合は初期形式を自動セット
        const slotTags = App.store.getSlotTags(dateStr) || {};
        const firstTag = slotTags[slots[0]];
        const formatSelect = document.getElementById('format');
        if (firstTag && formatSelect && App.utils.parseTagConstraint) {
            const parsed = App.utils.parseTagConstraint(firstTag);
            if (parsed.requiredFormat) formatSelect.value = parsed.requiredFormat;
        }

        bookingScheduleView.style.display = 'none';
        bookingFormContainer.style.display = 'block';
        if (App.auth) App.auth.autoFillPersonalInfo();
        setTimeout(() => {
            updateDurationOptions(dateStr, slots[0]);
            updateBookingTagWarning();
        }, 0);
    };

    const renderScheduleList = (dateStr) => {
        const dailyScheduleList = document.getElementById('dailyScheduleList');
        if (!dailyScheduleList) return;
        dailyScheduleList.innerHTML = '';

        const { escapeHtml, getSlotEndTime } = App.utils;
        const reservations = App.store.getReservations();
        const openSlotsMap = App.store.getOpenSlots();
        const currentUserAccount = App.state.currentUserAccount;

        const daysReservations = reservations[dateStr] || [];
        const daysOpen = openSlotsMap[dateStr] || [];
        const dayEvents = App.store.getEventsForDate(dateStr);
        const blockingEvents = dayEvents.filter(ev => App.store.isBlockingEvent(ev));
        const effectiveTags = App.store.getEffectiveTagsForDate(dateStr);
        const slotTags = App.store.getSlotTags(dateStr);
        let hasAnySlots = false;

        // 1. この日の時間枠タグ・案内バナー
        if (effectiveTags.length > 0) {
            const tagBanner = document.createElement('div');
            tagBanner.style.cssText = 'margin-bottom:12px; padding:10px 12px; background:#f8fafc; border:1px solid #cbd5e0; border-radius:10px;';
            let inner = '<div style="display:flex; flex-wrap:wrap; gap:6px; align-items:center;">';
            effectiveTags.forEach(tag => {
                const pal = (App.TAG_COLORS && App.TAG_COLORS[tag.color]) || App.TAG_COLORS.indigo;
                const timeHint = (tag.slots && tag.slots.length > 0)
                    ? ` (${tag.slots[0]}〜 ${tag.slots.length}枠)`
                    : '';
                inner += `<span style="background:${pal.bg}; color:${pal.text}; border:1px solid ${pal.border}; padding:2px 10px; border-radius:999px; font-size:0.78rem; font-weight:700;"><i class="fas fa-tag"></i> ${escapeHtml(tag.label)}${escapeHtml(timeHint)}</span>`;
            });
            inner += '</div>';
            const notes = effectiveTags.filter(t => t.note).map(t => `<div style="font-size:0.82rem; color:#4a5568; margin-top:4px;">・${escapeHtml(t.label)}：${escapeHtml(t.note)}</div>`).join('');
            tagBanner.innerHTML = inner + notes;
            dailyScheduleList.appendChild(tagBanner);
        }

        // 2. この日の開催イベント・ワークショップカード
        if (dayEvents.length > 0) {
            const evtWrap = document.createElement('div');
            evtWrap.style.cssText = 'margin-bottom:14px; display:grid; gap:8px;';
            dayEvents.forEach(ev => {
                const pal = (App.TAG_COLORS && App.TAG_COLORS[App.store.resolveEventColor(ev)]) || App.TAG_COLORS.terracotta;
                const cat = (App.EVENT_CATEGORIES && App.EVENT_CATEGORIES[ev.category]) || App.EVENT_CATEGORIES.workshop;
                const regs = App.store.getRegistrationsForEvent(ev.eventId);
                const capText = ev.allowRegistration !== false
                    ? (ev.capacity > 0 ? `参加 ${regs.length}/${ev.capacity}名` : `参加 ${regs.length}名`)
                    : '案内のみ';

                const evTimeLabel = ev.displayUntil
                    ? `〜${String(ev.displayUntil).replace(/^\d{4}-0?/, '').replace(/-0?/, '/')}まで掲示`
                    : `${ev.startTime}〜${ev.endTime}`;

                const card = document.createElement('div');
                card.style.cssText = `padding:10px 14px; background:${pal.bg}; border:1px solid ${pal.border}; border-left:5px solid ${pal.solid}; border-radius:10px; cursor:pointer; display:flex; justify-content:space-between; align-items:center; gap:10px; flex-wrap:wrap;`;
                card.innerHTML = `
                    <div style="flex:1; min-width:180px;">
                        <div style="font-size:0.75rem; font-weight:700; color:${pal.text}; margin-bottom:2px;">
                            <i class="fas ${cat.icon}"></i> ${escapeHtml(ev.badgeText || cat.name)}（${escapeHtml(evTimeLabel)}）
                        </div>
                        <div style="font-weight:700; color:#1a202c; font-size:0.95rem;">${escapeHtml(ev.title)}</div>
                        ${ev.targetAudience ? `<div style="font-size:0.78rem; color:#4a5568; margin-top:2px;">対象: ${escapeHtml(ev.targetAudience)}</div>` : ''}
                    </div>
                    <div style="display:flex; align-items:center; gap:8px;">
                        <span style="font-size:0.75rem; background:#fff; color:${pal.text}; padding:2px 8px; border-radius:999px; font-weight:700;">${escapeHtml(capText)}</span>
                        <button type="button" style="background:${pal.solid}; color:#fff; border:none; padding:6px 12px; border-radius:6px; font-size:0.8rem; font-weight:700; cursor:pointer;">詳細・参加希望</button>
                    </div>
                `;
                card.addEventListener('click', () => {
                    if (App.events) App.events.openEventDetailModal(ev.eventId);
                });
                evtWrap.appendChild(card);
            });
            dailyScheduleList.appendChild(evtWrap);
        }

        App.CLASS_PERIODS.forEach(period => {
            const slotStatuses = period.slots.map(slot => {
                const hitEvent = blockingEvents.find(ev => Array.isArray(ev.slots) && ev.slots.includes(slot));
                const isOpen = daysOpen.some(s => s === slot || String(s).startsWith(slot + ' '));
                const resInSlot = daysReservations.filter(r => r.timeSlot === slot || String(r.timeSlot).startsWith(slot + ' '));
                const isBooked = resInSlot.length > 0;
                const slotTag = slotTags[slot] || null;
                const slotTagKey = slotTag ? `${slotTag.label}|${slotTag.color}` : '';

                let type = 'blocked';
                let label = '予約受付停止中';
                let resData = null;
                let eventData = null;

                if (hitEvent) {
                    type = 'event';
                    label = hitEvent.title;
                    eventData = hitEvent;
                } else if (!isOpen) {
                    type = 'blocked';
                } else if (isBooked) {
                    const hasPrivate = resInSlot.some(r => r.privacyType !== 'open');
                    if (hasPrivate) {
                        type = 'booked';
                        resData = resInSlot.find(r => r.privacyType !== 'open') || resInSlot[0];
                        label = resData.name;
                    } else {
                        type = 'shared';
                        label = resInSlot.map(r => r.name).join(', ');
                        resData = resInSlot[0];
                    }
                } else {
                    type = 'available';
                    label = '予約可能';
                }
                return { slot, type, label, resData, eventData, slotTag, slotTagKey, rawRes: resInSlot };
            });

            const groups = [];
            let currentGroup = null;
            slotStatuses.forEach(s => {
                const sameEvent = (!currentGroup?.eventData && !s.eventData) || (currentGroup?.eventData?.eventId === s.eventData?.eventId);
                if (currentGroup && s.type === currentGroup.type && s.label === currentGroup.label && s.slotTagKey === currentGroup.slotTagKey && sameEvent) {
                    currentGroup.slots.push(s.slot);
                    currentGroup.endSlot = s.slot;
                } else {
                    if (currentGroup) groups.push(currentGroup);
                    currentGroup = {
                        type: s.type,
                        label: s.label,
                        slots: [s.slot],
                        startSlot: s.slot,
                        endSlot: s.slot,
                        resData: s.resData,
                        eventData: s.eventData,
                        slotTag: s.slotTag,
                        slotTagKey: s.slotTagKey,
                        rawRes: s.rawRes
                    };
                }
            });
            if (currentGroup) groups.push(currentGroup);

            const details = document.createElement('details');
            details.style.cssText = 'margin-bottom:12px; background:white; border-radius:12px; box-shadow:var(--shadow-sm); overflow:hidden;';
            details.open = true;

            const summary = document.createElement('summary');
            summary.style.cssText = 'padding:12px 16px; font-weight:bold; background:#edf2f7; cursor:pointer; color:var(--color-primary); border-bottom:1px solid #e2e8f0; outline:none; user-select:none;';
            summary.textContent = `${period.name} (${period.start} ~ ${period.end})`;
            details.appendChild(summary);

            const contentDiv = document.createElement('div');
            contentDiv.style.padding = '8px';

            if (groups.length > 0) hasAnySlots = true;

            groups.forEach(g => {
                const groupDiv = document.createElement('div');
                groupDiv.className = `schedule-item ${g.type}`;

                const endTimeStr = getSlotEndTime(g.endSlot);
                const timeRangeStr = `${g.startSlot} - ${endTimeStr}`;
                const studentGrade = (!App.state.isAdminMode && currentUserAccount && currentUserAccount.grade)
                    ? currentUserAccount.grade
                    : null;
                const isOtherGradeSlot = !!(studentGrade && g.slotTag && App.utils.checkSlotTagMismatch(g.slotTag, studentGrade).gradeMismatch);
                const otherGradeSubLineHtml = isOtherGradeSlot
                    ? '<div style="font-size:0.72rem; color:#b7791f; font-weight:700; margin-top:2px; white-space:nowrap;"><i class="fas fa-exclamation-triangle" style="font-size:0.68rem;"></i> 対象学年外</div>'
                    : '';
                const slotTagBadgeHtml = g.slotTag ? (() => {
                    const p = (App.TAG_COLORS && App.TAG_COLORS[App.store.resolveSlotTagColor(g.slotTag)]) || App.TAG_COLORS.indigo;
                    return `<span style="background:${p.bg}; color:${p.text}; border:1px solid ${p.border}; padding:1px 7px; border-radius:999px; font-size:0.72rem; font-weight:700; white-space:nowrap;">${escapeHtml(g.slotTag.label)}</span>`;
                })() : '';

                if (g.type === 'event' && g.eventData) {
                    const ev = g.eventData;
                    const pal = (App.TAG_COLORS && App.TAG_COLORS[App.store.resolveEventColor(ev)]) || App.TAG_COLORS.terracotta;
                    const cat = (App.EVENT_CATEGORIES && App.EVENT_CATEGORIES[ev.category]) || App.EVENT_CATEGORIES.workshop;
                    groupDiv.style.background = pal.bg;
                    groupDiv.style.borderLeft = `4px solid ${pal.solid}`;
                    groupDiv.style.cursor = 'pointer';
                    groupDiv.innerHTML = `
                        <div class="time" style="width:105px; flex-shrink:0; white-space:nowrap; color:${pal.text}; font-weight:700;">${timeRangeStr}</div>
                        <div style="flex:1; min-width:0; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                            <div style="min-width:0; display:flex; align-items:center; flex-wrap:wrap; gap:5px;">
                                <span style="display:inline-block; background:${pal.solid}; color:#fff; font-size:0.7rem; padding:1px 6px; border-radius:4px; font-weight:700; white-space:nowrap;">
                                    <i class="fas ${cat.icon}"></i> ${escapeHtml(ev.badgeText || cat.shortLabel)}
                                </span>
                                <span style="font-size:0.88rem; font-weight:700; color:#1a202c; word-break:break-word;">${escapeHtml(ev.title)}</span>
                            </div>
                            <button type="button" class="select-slot-btn" style="background:${pal.solid};">詳細・参加</button>
                        </div>
                    `;
                    groupDiv.addEventListener('click', () => {
                        if (App.events) App.events.openEventDetailModal(ev.eventId);
                    });
                } else if (g.type === 'blocked') {
                    groupDiv.innerHTML = `
                        <div style="font-weight:600; color:#a0aec0; width:105px; flex-shrink:0; white-space:nowrap;">${timeRangeStr}</div>
                        <div class="status" style="display:flex; align-items:center; gap:8px;">
                            <span class="badge" style="background:#edf2f7; color:#a0aec0; border:1px solid #cbd5e0;">✕</span>
                            <span style="font-size:0.9rem; color:#a0aec0;">受付停止</span>
                        </div>
                    `;
                } else if (g.type === 'available') {
                    if (isOtherGradeSlot) groupDiv.classList.add('other-grade-slot');
                    const btnBg = isOtherGradeSlot ? '#d69e2e' : 'var(--color-primary)';
                    const statusColor = isOtherGradeSlot ? '#b7791f' : '#2f855a';
                    groupDiv.innerHTML = `
                        <div class="time" style="width:105px; flex-shrink:0; white-space:nowrap; font-weight:600;">${timeRangeStr}</div>
                        <div style="flex:1; min-width:0; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                            <div style="min-width:0;">
                                <div style="display:flex; align-items:center; flex-wrap:wrap; gap:6px;">
                                    <span style="font-size:0.88rem; color:${statusColor}; font-weight:600; white-space:nowrap;"><i class="far fa-circle"></i> 空きあり</span>
                                    ${slotTagBadgeHtml}
                                </div>
                                ${otherGradeSubLineHtml}
                            </div>
                            <button class="select-slot-btn" style="background:${btnBg};">予約する</button>
                        </div>
                    `;
                    groupDiv.addEventListener('click', () => {
                        moveToBookingForm(g.slots);
                        document.getElementsByName('privacyType').forEach(r => { if (r.value === 'private') r.checked = true; });
                    });
                } else if (g.type === 'booked') {
                    let canOpenDetail = false;
                    if (g.resData) {
                        const r = g.resData;
                        const isGuestRes = !r.uid;
                        const isAdmin = App.state.isAdminMode || (currentUserAccount && (currentUserAccount.status === 'faculty' || currentUserAccount.status === 'admin'));
                        const isOwner = currentUserAccount && (
                            (currentUserAccount.uid && r.uid && currentUserAccount.uid === r.uid) ||
                            String(r.studentId) === String(currentUserAccount.studentId)
                        );
                        const isAttendee = currentUserAccount && r.additionalAttendees && Array.isArray(r.additionalAttendees) &&
                            r.additionalAttendees.some(a => String(a.id) === String(currentUserAccount.studentId));
                        // 未ログインゲスト予約も詳細を開いて修正・取消できるようにする
                        if (isOwner || isAttendee || isAdmin || isGuestRes) canOpenDetail = true;
                    }

                    groupDiv.innerHTML = `
                        <div class="time" style="width:105px; flex-shrink:0; white-space:nowrap;">${timeRangeStr}</div>
                        <div class="status" style="flex:1; min-width:0; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                            <div style="display:flex; align-items:center; gap:8px;">
                                <span class="badge booked">予約済</span>
                                <span class="booker-name">${escapeHtml(g.label)} 様</span>
                            </div>
                            ${canOpenDetail ? '<button class="slot-edit-btn" style="font-size:0.8rem; padding:4px 8px; background:#3182ce; color:white; border:none; border-radius:4px; cursor:pointer;">詳細</button>' : ''}
                        </div>
                    `;
                    if (canOpenDetail) {
                        groupDiv.style.cursor = 'pointer';
                        groupDiv.addEventListener('click', () => showReservationDetails(g.resData, dateStr));
                    }
                } else if (g.type === 'shared') {
                    groupDiv.style.borderLeft = '4px solid #ecc94b';
                    const names = g.resData ? g.label : '';

                    groupDiv.innerHTML = `
                        <div class="time" style="width:105px; flex-shrink:0; white-space:nowrap; font-weight:600;">${timeRangeStr}</div>
                        <div style="flex:1; min-width:0; display:flex; justify-content:space-between; align-items:center; gap:8px;">
                            <div style="min-width:0;">
                                <div style="display:flex; align-items:center; flex-wrap:wrap; gap:6px;">
                                    <span style="font-size:0.88rem; color:#d97706; font-weight:600; white-space:nowrap;"><i class="fas fa-users"></i> 同席可</span>
                                    ${slotTagBadgeHtml}
                                </div>
                                <div style="font-size:0.74rem; color:#744210; margin-top:2px;">先約: ${escapeHtml(names)}</div>
                                ${otherGradeSubLineHtml}
                            </div>
                            <button class="select-slot-btn" style="background:#d97706; font-size:0.8rem;">予約(同席)</button>
                        </div>
                    `;
                    groupDiv.addEventListener('click', () => {
                        moveToBookingForm(g.slots);
                        document.getElementsByName('privacyType').forEach(r => { if (r.value === 'open') r.checked = true; });
                    });
                }

                contentDiv.appendChild(groupDiv);
            });

            details.appendChild(contentDiv);
            dailyScheduleList.appendChild(details);
        });

        if (!hasAnySlots) {
            dailyScheduleList.innerHTML = '<div style="padding:20px; text-align:center; color:#718096;">予約可能な枠がありません</div>';
        }
    };

    const openBookingModal = (dateObj, dateStr) => {
        const reservationModal = document.getElementById('reservationModal');
        const reservationForm = document.getElementById('reservationForm');
        const modalDateTitle = document.getElementById('modalDateTitle');
        const bookingScheduleView = document.getElementById('bookingScheduleView');
        const bookingFormContainer = document.getElementById('bookingFormContainer');
        const additionalAttendeesContainer = document.getElementById('additionalAttendeesContainer');

        resetEditMode();
        if (reservationForm) reservationForm.reset();
        if (additionalAttendeesContainer) additionalAttendeesContainer.innerHTML = '';
        if (modalDateTitle) {
            modalDateTitle.textContent = `${dateObj.getMonth() + 1}月${dateObj.getDate()}日の予約`;
            modalDateTitle.dataset.date = dateStr;
        }
        if (bookingScheduleView) bookingScheduleView.style.display = 'block';
        if (bookingFormContainer) bookingFormContainer.style.display = 'none';

        renderScheduleList(dateStr);
        if (reservationModal) reservationModal.classList.add('show');
    };

    // 予約キャンセル（サーバー側トランザクション）
    const cancelReservation = async (dateStr, timestamp, resId = null) => {
        const { showSyncing, showToast, translateType } = App.utils;
        const reservations = App.store.getReservations();
        const dayRes = reservations[dateStr] || [];
        const resToDelete = dayRes.find(r =>
            (resId && r.resId === resId) ||
            (r.timestamp || (r.timeSlot + r.name)) === timestamp
        );

        let notification = null;
        if (resToDelete && resToDelete.email) {
            const owners = App.store.getOwners();
            const ownerEmails = owners.filter(o => o.notify && o.email).map(o => o.email).join(',');
            notification = {
                to: resToDelete.email,
                cc: ownerEmails,
                subject: `【宮本研】予約キャンセルの完了 (${dateStr})`,
                body: `${resToDelete.name} 様\n\n以下の予約が取り消されました。\n\n日時: ${dateStr} ${resToDelete.timeSlot}\n内容: ${translateType(resToDelete.type)}\n\nまたのご利用をお待ちしております。`
            };
        }

        showSyncing('予約を取り消し中...');
        try {
            const result = await App.api.cancelReservation({
                date: dateStr,
                timestamp,
                resId: resId || (resToDelete ? resToDelete.resId : null),
                timeSlot: resToDelete ? resToDelete.timeSlot : '',
                name: resToDelete ? resToDelete.name : '',
                notification
            });

            if (result && result.success) {
                if (result.updatedReservations) App.store.setReservations(result.updatedReservations);
                App.calendar.renderDashboard();
                App.calendar.renderCalendar(App.state.currentDate);
                showToast('予約を取り消しました');
            } else {
                alert('予約の取り消しに失敗しました: ' + (result?.error || '不明なエラー'));
                await App.api.syncAll(true);
            }
        } catch (err) {
            alert('サーバー通信エラーのため予約を取り消せませんでした。');
        }
    };

    // 管理者・手動削除
    const deleteReservation = async (dateStr, targetKeyOrIndex, callback = null) => {
        const { showSyncing, showToast } = App.utils;
        const reservations = App.store.getReservations();
        const dayRes = reservations[dateStr] || [];
        const targetRes = (typeof targetKeyOrIndex === 'number')
            ? dayRes[targetKeyOrIndex]
            : dayRes.find(r => r.resId === targetKeyOrIndex || (r.timestamp || (r.timeSlot + r.name)) === targetKeyOrIndex);

        if (!targetRes) {
            alert('予約が見つかりませんでした。最新データを再同期します。');
            await App.api.syncAll(true);
            if (callback) callback();
            return;
        }

        const targetKey = targetRes.timestamp || (targetRes.timeSlot + targetRes.name);
        showSyncing('予約を削除中...');
        try {
            const result = await App.api.cancelReservation({
                date: dateStr,
                timestamp: targetKey,
                resId: targetRes.resId || null,
                timeSlot: targetRes.timeSlot,
                name: targetRes.name
            });

            if (result && result.success) {
                if (result.updatedReservations) App.store.setReservations(result.updatedReservations);
                App.calendar.renderDashboard();
                App.calendar.renderCalendar(App.state.currentDate);
                const adminDayModal = document.getElementById('adminDayModal');
                if (adminDayModal && adminDayModal.classList.contains('show') && App.admin) {
                    App.admin.renderAdminReservationsList(dateStr);
                }
                if (callback) callback();
                showToast('予約を削除しました');
            } else {
                alert('予約の削除に失敗しました: ' + (result?.error || '不明なエラー'));
                await App.api.syncAll(true);
                if (callback) callback();
            }
        } catch (err) {
            alert('通信エラーのため予約を削除できませんでした。');
        }
    };

    // 予約修正画面を開く
    const editReservation = (dateStr, r) => {
        const { escapeHtml } = App.utils;
        const reservationModal = document.getElementById('reservationModal');
        const bookingScheduleView = document.getElementById('bookingScheduleView');
        const bookingFormContainer = document.getElementById('bookingFormContainer');
        const modalDateTitle = document.getElementById('modalDateTitle');
        const additionalAttendeesContainer = document.getElementById('additionalAttendeesContainer');
        const reservationForm = document.getElementById('reservationForm');

        if (reservationModal) {
            reservationModal.classList.add('show');
            if (bookingScheduleView) bookingScheduleView.style.display = 'none';
            if (bookingFormContainer) bookingFormContainer.style.display = 'block';
        }

        const parts = dateStr.split('-').map(Number);
        const dateObj = parts.length === 3 ? new Date(parts[0], parts[1] - 1, parts[2]) : new Date(dateStr);
        if (modalDateTitle) {
            modalDateTitle.textContent = `${dateObj.getMonth() + 1}月${dateObj.getDate()}日の予約修正`;
            modalDateTitle.dataset.date = dateStr;
        }

        const existingSelect = document.getElementById('startTimeSelect');
        if (existingSelect) existingSelect.style.display = 'none';
        const displayEl = document.getElementById('selectedTimeDisplay');
        if (displayEl) displayEl.style.display = 'block';

        const reservations = App.store.getReservations();
        const dayRes = reservations[dateStr] || [];
        const targetKey = r.timestamp || (r.timeSlot + r.name);
        const matchingSlots = dayRes
            .filter(item => (item.timestamp || (item.timeSlot + item.name)) === targetKey)
            .map(item => String(item.timeSlot).split(' - ')[0].trim())
            .sort();

        const startSlotOnly = matchingSlots.length > 0
            ? matchingSlots[0]
            : String(r.timeSlot || '').split(' - ')[0].trim();
        const originalSlotCount = matchingSlots.length > 0 ? matchingSlots.length : 1;

        const safeVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ''; };
        safeVal('name', r.name);
        safeVal('studentId', r.studentId);
        safeVal('email', r.email);
        safeVal('attendees', r.attendees || 1);
        safeVal('selectedTimeDisplay', `${dateStr}  ${r.timeSlot}`);
        safeVal('timeSlot', startSlotOnly);

        const formatSelect = document.getElementById('format');
        if (formatSelect && r.format) formatSelect.value = r.format;
        const typeSelect = document.getElementById('type');
        if (typeSelect && r.type) typeSelect.value = r.type;

        const remarksArea = document.getElementById('remarks') || document.querySelector('#reservationForm textarea');
        if (remarksArea) remarksArea.value = r.remarks || '';

        document.getElementsByName('privacyType').forEach(radio => {
            if (radio.value === r.privacyType) radio.checked = true;
        });

        if (additionalAttendeesContainer) {
            additionalAttendeesContainer.innerHTML = '';
            if (r.additionalAttendees && r.additionalAttendees.length > 0) {
                r.additionalAttendees.forEach((a, index) => {
                    const div = document.createElement('div');
                    div.style.cssText = 'margin-bottom: 1.5rem; padding: 1rem; background-color: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0;';
                    div.innerHTML = `
                        <h5 style="font-size: 0.9rem; color: #4a5568; margin: 0 0 0.8rem 0;">参加者 ${index + 2} (同席)</h5>
                        <div class="form-group" style="margin-bottom: 0.5rem;">
                            <input type="text" class="add-name" placeholder="氏名" value="${escapeHtml(a.name)}" required style="width: 100%; padding: 10px; border: 1px solid #e2e8f0; border-radius: 8px;">
                        </div>
                        <div class="form-group" style="margin-bottom: 0.5rem;">
                            <input type="text" class="add-id" placeholder="学籍番号" value="${escapeHtml(a.id)}" required style="width: 100%; padding: 10px; border: 1px solid #e2e8f0; border-radius: 8px;">
                        </div>
                        <div class="form-group" style="margin-bottom: 0;">
                            <input type="email" class="add-email" placeholder="メールアドレス (任意)" value="${escapeHtml(a.email || '')}" style="width: 100%; padding: 10px; border: 1px solid #e2e8f0; border-radius: 8px;">
                        </div>
                    `;
                    additionalAttendeesContainer.appendChild(div);
                });
            }
        }

        const dur = document.getElementById('duration');
        if (dur) {
            Array.from(dur.options).forEach(opt => { opt.disabled = false; });
            const hasOption = Array.from(dur.options).some(opt => parseInt(opt.value, 10) === originalSlotCount);
            if (!hasOption) {
                const customOpt = document.createElement('option');
                customOpt.value = String(originalSlotCount);
                customOpt.textContent = `${originalSlotCount * 10}分`;
                customOpt.dataset.tempEdit = 'true';
                dur.appendChild(customOpt);
            }
            dur.value = String(originalSlotCount);
            dur.disabled = true;
        }
        const durationHint = document.getElementById('durationHint');
        if (durationHint) durationHint.style.display = 'none';

        const modeEl = document.getElementById('editMode');
        if (modeEl) modeEl.value = 'true';
        const tsEl = document.getElementById('originalTimestamp');
        if (tsEl) tsEl.value = targetKey;
        const resIdEl = document.getElementById('originalResId');
        if (resIdEl) resIdEl.value = r.resId || '';

        if (reservationForm) {
            const submitBtn = reservationForm.querySelector('.submit-btn');
            if (submitBtn) {
                submitBtn.textContent = '変更を保存する';
                submitBtn.style.background = '#3182ce';
            }
        }
    };

    // 予約詳細モーダル表示（メモ保存・修正・取消）
    const showReservationDetails = (r, dateStr) => {
        const reservationDetailsModal = document.getElementById('reservationDetailsModal');
        const reservationDetailsBody = document.getElementById('reservationDetailsBody');
        if (!reservationDetailsBody || !reservationDetailsModal) return;

        const { escapeHtml, translateFormat, translateType, translatePrivacy, showToast } = App.utils;
        const currentUserAccount = App.state.currentUserAccount;
        const isAdminMode = App.state.isAdminMode;

        const isOwner = currentUserAccount && (
            (currentUserAccount.uid && r.uid && currentUserAccount.uid === r.uid) ||
            String(r.studentId) === String(currentUserAccount.studentId)
        );
        const isAttendee = currentUserAccount && r.additionalAttendees && Array.isArray(r.additionalAttendees) &&
            r.additionalAttendees.some(a => String(a.id) === String(currentUserAccount.studentId));
        const isAdmin = isAdminMode || (currentUserAccount && (currentUserAccount.status === 'faculty' || currentUserAccount.status === 'admin'));
        const isGuestBooking = !r.uid;
        const isKnownGuestBrowser = isGuestBooking && App.firebaseDb && r.resId && App.firebaseDb.getGuestResIds().includes(r.resId);
        // 学籍番号は本人・同席者・管理者・予約した同一ブラウザのみ表示（第三者には非表示）
        const canSeePrivateFields = !!(isOwner || isAttendee || isAdmin || isKnownGuestBrowser);

        let attendeesHtml = '';
        if (r.attendees > 1 && r.additionalAttendees && r.additionalAttendees.length > 0) {
            attendeesHtml += '<div style="margin-top:0.5rem; padding-top:0.5rem; border-top:1px dashed #e2e8f0;">';
            r.additionalAttendees.forEach((a, index) => {
                const attendeeIdHtml = (canSeePrivateFields && a.id) ? ` (${escapeHtml(a.id)})` : '';
                attendeesHtml += `<div style="margin-bottom:0.2rem;"><strong>参加者 ${index + 2}:</strong> ${escapeHtml(a.name)}${attendeeIdHtml}</div>`;
            });
            attendeesHtml += '</div>';
        }

        const parts = dateStr.split('-').map(Number);
        const dateObj = parts.length === 3 ? new Date(parts[0], parts[1] - 1, parts[2]) : new Date(dateStr);
        const dateDisplay = `${dateObj.getMonth() + 1}/${dateObj.getDate()}`;

        reservationDetailsBody.innerHTML = `
            <div style="margin-bottom:0.5rem;"><strong>日時:</strong> ${escapeHtml(dateDisplay)} ${escapeHtml(r.timeSlot)}</div>
            <div style="margin-bottom:0.5rem;"><strong>氏名:</strong> ${escapeHtml(r.name)}</div>
            ${canSeePrivateFields ? `<div style="margin-bottom:0.5rem;"><strong>学籍番号:</strong> ${escapeHtml(r.studentId)}</div>` : ''}
            <div style="margin-bottom:0.5rem;"><strong>開催形式:</strong> ${escapeHtml(translateFormat(r.format, true))}</div>
            <div style="margin-bottom:0.5rem;"><strong>面談内容:</strong> ${escapeHtml(translateType(r.type))}</div>
            <div style="margin-bottom:0.5rem;"><strong>公開設定:</strong> ${escapeHtml(translatePrivacy(r.privacyType))}</div>
            ${attendeesHtml}
            <div style="margin-top:1rem; padding:0.5rem; background:#f7fafc; border-radius:4px;">
                <strong>備考/相談内容:</strong><br>
                <div style="white-space:pre-wrap;">${escapeHtml(r.remarks) || 'なし'}</div>
            </div>
        `;

        if ((isOwner || isAdmin) && r.email) {
            reservationDetailsBody.innerHTML += `<div style="margin-top:0.5rem; color:#718096; font-size:0.9rem;"><strong>連絡先:</strong> ${escapeHtml(r.email)}</div>`;
        }

        // メモ欄
        if (isOwner || isAdmin) {
            const memoSection = document.createElement('div');
            memoSection.style.cssText = 'margin-top:1rem; padding-top:1rem; border-top:1px dashed #cbd5e0;';

            let memoHtml = `
                <div style="margin-bottom:1rem;">
                    <label style="font-weight:bold; font-size:0.9rem; display:block; margin-bottom:4px;">学生用メモ <span style="font-weight:normal; font-size:0.8rem; color:#718096;">(備忘録)</span></label>
                    <textarea id="memoStudent" style="width:100%; border:1px solid #cbd5e0; border-radius:4px; padding:6px; font-size:0.9rem; resize:vertical; font-family:inherit;" rows="3" ${!isOwner ? 'disabled' : ''} placeholder="学習の振り返りや、次回への課題などを記録しましょう。">${escapeHtml(r.noteStudent || '')}</textarea>
                </div>
                <div style="margin-bottom:1rem;">
                    <label style="font-weight:bold; font-size:0.9rem; display:block; margin-bottom:4px; color:#2b6cb0;">共有議事録・フィードバック <span style="font-weight:normal; font-size:0.8rem; color:#718096;">(学生も閲覧可)</span></label>
                    <textarea id="memoShared" style="width:100%; border:1px solid #4299e1; border-radius:4px; padding:6px; font-size:0.9rem; resize:vertical; background:#ebf8ff; font-family:inherit;" rows="3" ${!isAdmin ? 'disabled' : ''} placeholder="面談の議事録や教員からのフィードバック（学生に公開されます）。">${escapeHtml(r.noteShared || '')}</textarea>
                </div>
            `;

            if (isAdmin) {
                memoHtml += `
                <div style="margin-bottom:1rem;">
                    <label style="font-weight:bold; font-size:0.9rem; display:block; margin-bottom:4px; color:#e53e3e;">教員用メモ <span style="font-weight:normal; font-size:0.8rem; color:#e53e3e;">(非公開)</span></label>
                    <textarea id="memoFaculty" style="width:100%; border:1px solid #fc8181; border-radius:4px; padding:6px; font-size:0.9rem; resize:vertical; background:#fff5f5; font-family:inherit;" rows="3" placeholder="指導記録、評価など（学生には見えません）。">${escapeHtml(r.noteFaculty || '')}</textarea>
                </div>`;
            }

            memoHtml += `<div style="text-align:right;">
                <button id="saveMemoBtn" style="background:#2b6cb0; color:white; border:none; padding:6px 16px; border-radius:4px; cursor:pointer; font-size:0.85rem; box-shadow:0 2px 4px rgba(0,0,0,0.1); font-weight:bold;">内容を保存</button>
            </div>`;

            memoSection.innerHTML = memoHtml;
            reservationDetailsBody.appendChild(memoSection);

            const saveBtn = memoSection.querySelector('#saveMemoBtn');
            if (saveBtn) {
                saveBtn.addEventListener('click', async () => {
                    const studentNoteEl = document.getElementById('memoStudent');
                    const sharedNoteEl = document.getElementById('memoShared');
                    const facultyNoteEl = document.getElementById('memoFaculty');

                    const studentNote = isOwner && studentNoteEl ? studentNoteEl.value : undefined;
                    const sharedNote = isAdmin && sharedNoteEl ? sharedNoteEl.value : undefined;
                    const facultyNote = isAdmin && facultyNoteEl ? facultyNoteEl.value : undefined;

                    const payload = {
                        date: dateStr,
                        timestamp: r.timestamp || (r.timeSlot + r.name),
                        resId: r.resId || null
                    };
                    if (studentNote !== undefined) payload.noteStudent = studentNote;
                    if (sharedNote !== undefined) payload.noteShared = sharedNote;
                    if (facultyNote !== undefined) payload.noteFaculty = facultyNote;

                    saveBtn.disabled = true;
                    saveBtn.textContent = '保存中...';
                    try {
                        const result = await App.api.updateMemo(payload);
                        if (result && result.success) {
                            if (result.updatedReservations) App.store.setReservations(result.updatedReservations);
                            if (studentNote !== undefined) r.noteStudent = studentNote;
                            if (sharedNote !== undefined) r.noteShared = sharedNote;
                            if (facultyNote !== undefined) r.noteFaculty = facultyNote;

                            showToast('メモ・内容を保存しました');
                            saveBtn.textContent = '保存済み';
                            saveBtn.style.background = '#48bb78';
                            setTimeout(() => {
                                saveBtn.textContent = '内容を保存';
                                saveBtn.style.background = '#2b6cb0';
                            }, 2000);
                        } else {
                            alert('メモの保存に失敗しました: ' + (result?.error || '不明なエラー'));
                            saveBtn.textContent = '内容を保存';
                        }
                    } catch (err) {
                        alert('通信エラーのためメモを保存できませんでした。');
                        saveBtn.textContent = '内容を保存';
                    } finally {
                        saveBtn.disabled = false;
                    }
                });
            }
        }

        // 修正・取消ボタン（本人・管理者・同ブラウザのゲスト予約は即表示、別端末のゲスト予約は確認ステップ後に表示）
        const appendEditCancelButtons = () => {
            const btnContainer = document.createElement('div');
            btnContainer.style.cssText = 'margin-top:1.5rem; display:flex; justify-content:center; gap:1rem;';
            btnContainer.innerHTML = `
                <button id="editReservationBtn" class="submit-btn" style="background:#3182ce; flex:1; max-width:200px;">修正する</button>
                <button id="cancelDetailsReservationBtn" class="submit-btn" style="background:#e53e3e; flex:1; max-width:200px;">取り消す</button>
            `;
            reservationDetailsBody.appendChild(btnContainer);

            btnContainer.querySelector('#editReservationBtn').addEventListener('click', () => {
                reservationDetailsModal.classList.remove('show');
                editReservation(dateStr, r);
            });

            btnContainer.querySelector('#cancelDetailsReservationBtn').addEventListener('click', () => {
                if (confirm('本当にこの予約を取り消しますか？\n(取り消すと復元できません)')) {
                    cancelReservation(dateStr, r.timestamp || (r.timeSlot + r.name), r.resId || null);
                    reservationDetailsModal.classList.remove('show');
                }
            });
        };

        if (isOwner || isAdmin || isAttendee || isKnownGuestBrowser) {
            appendEditCancelButtons();
        } else if (isGuestBooking) {
            const guestUnlockWrap = document.createElement('div');
            guestUnlockWrap.style.cssText = 'margin-top:1.25rem; text-align:center;';
            guestUnlockWrap.innerHTML = `
                <button type="button" id="guestUnlockEditBtn" class="text-btn" style="font-size:0.85rem; color:#3182ce; border:1px solid #bee3f8; padding:6px 14px; border-radius:6px; background:#ebf8ff;">
                    <i class="fas fa-edit"></i> ご本人の予約を修正・取り消す
                </button>
            `;
            reservationDetailsBody.appendChild(guestUnlockWrap);
            guestUnlockWrap.querySelector('#guestUnlockEditBtn').addEventListener('click', () => {
                const input = prompt('ご本人確認のため、予約時に入力した「学籍番号（またはID）」を入力してください:');
                if (!input) return;
                const clean = input.trim().toLowerCase();
                const matchId = String(r.studentId || '').trim().toLowerCase();
                if (matchId && clean === matchId) {
                    guestUnlockWrap.remove();
                    appendEditCancelButtons();
                } else {
                    alert('学籍番号（またはID）が一致しませんでした。');
                }
            });
        }

        reservationDetailsModal.classList.add('show');
    };

    // マイページ描画
    const renderMyPage = () => {
        const currentUserAccount = App.state.currentUserAccount;
        if (!currentUserAccount) return;
        const studentId = currentUserAccount.studentId;
        const { escapeHtml, translateFormat, translateType, createNoteHtml } = App.utils;

        const myPageStudentId = document.getElementById('myPageStudentId');
        const myPageStudentName = document.getElementById('myPageStudentName');
        const futureListEl = document.getElementById('myPageFutureList');
        const pastListEl = document.getElementById('myPagePastList');
        const futureSection = document.getElementById('myPageFutureSection');

        if (myPageStudentId) myPageStudentId.textContent = `学籍番号: ${studentId} `;
        if (myPageStudentName) myPageStudentName.textContent = currentUserAccount.name;

        const reservations = App.store.getReservations() || {};
        const allRes = [];
        Object.keys(reservations).forEach(dateStr => {
            const list = reservations[dateStr];
            if (Array.isArray(list)) {
                list.forEach(r => {
                    if (String(r.studentId) === String(studentId)) {
                        allRes.push({ ...r, date: dateStr });
                    }
                });
            }
        });

        const now = new Date();
        const futureList = [];
        const pastList = [];

        allRes.forEach(r => {
            const startTimeStr = String(r.timeSlot).split(' - ')[0];
            const dateParts = r.date.split('-');
            const rDateTime = new Date(Number(dateParts[0]), Number(dateParts[1]) - 1, Number(dateParts[2]));
            const timeParts = startTimeStr.split(':');
            if (timeParts.length === 2) rDateTime.setHours(Number(timeParts[0]), Number(timeParts[1]));

            if (rDateTime >= now) futureList.push(r);
            else pastList.push(r);
        });

        futureList.sort((a, b) => new Date(a.date) - new Date(b.date));
        pastList.sort((a, b) => new Date(b.date) - new Date(a.date));

        const createMyCard = (r, isFuture = false) => {
            const dateObj = new Date(r.date.replace(/-/g, '/'));
            const dayName = App.WEEKDAYS[dateObj.getDay()];
            const dateDisplay = `${dateObj.getFullYear()}/${dateObj.getMonth() + 1}/${dateObj.getDate()} (${dayName})`;
            const styleBorder = isFuture ? 'border-left: 5px solid #3182ce;' : '';
            const bg = isFuture ? '#ebf8ff' : 'white';
            const safeData = encodeURIComponent(JSON.stringify(r));

            return `
                <div style="background:${bg}; border:1px solid #e2e8f0; border-radius:8px; padding:1rem; margin-bottom:1rem; box-shadow:0 1px 2px rgba(0,0,0,0.05); ${styleBorder} position:relative; display:flex; flex-direction:column;">
                    <div style="display:flex; flex-direction:column; gap:4px; margin-bottom:0.5rem; border-bottom:1px solid #edf2f7; padding-bottom:0.8rem;">
                        <div style="font-weight:bold; color:#2b6cb0; font-size:1.05rem;">
                            ${escapeHtml(dateDisplay)} <span style="margin-left:8px;">${escapeHtml(r.timeSlot)}</span>
                        </div>
                        <div style="font-size:0.9rem; color:#4a5568;">
                            <span style="font-weight:bold; color:#2d3748; margin-right:6px;">[${escapeHtml(translateFormat(r.format))}]</span>
                            <span>${escapeHtml(translateType(r.type))}</span>
                        </div>
                    </div>
                    ${r.remarks ? `<div style="font-size:0.85rem; color:#4a5568; margin-bottom:10px;"><strong>備考:</strong> ${escapeHtml(r.remarks)}</div>` : ''}
                    <div style="display:grid; gap:8px; margin-bottom:10px;">
                        ${createNoteHtml('マイメモ (自分用)', r.noteStudent, '#f7fafc', '#cbd5e0', '#718096', '0.85rem')}
                        ${createNoteHtml('共有議事録・フィードバック', r.noteShared, '#fffaf0', '#ed8936', '#dd6b20', '0.85rem')}
                    </div>
                    <div style="text-align:right; margin-top:auto;">
                        <button class="open-detail-student-trigger" data-res="${safeData}" data-date="${escapeHtml(r.date)}"
                            style="background:white; border:1px solid #cbd5e0; color:#4a5568; border-radius:4px; padding:6px 14px; cursor:pointer; font-size:0.85rem; box-shadow:0 1px 2px rgba(0,0,0,0.05);">
                            <i class="fas fa-edit"></i> 詳細・修正/取消・メモ
                        </button>
                    </div>
                </div>
            `;
        };

        if (futureList.length > 0) {
            if (futureSection) futureSection.style.display = 'block';
            if (futureListEl) futureListEl.innerHTML = futureList.map(r => createMyCard(r, true)).join('');
        } else {
            if (futureSection) futureSection.style.display = 'none';
        }

        if (pastListEl) {
            pastListEl.innerHTML = pastList.length > 0
                ? pastList.map(r => createMyCard(r, false)).join('')
                : '<div style="text-align:center; padding:20px; color:#a0aec0;">過去の履歴はありません。</div>';
        }

        const currentModal = document.getElementById('myPageModal');
        if (currentModal) {
            currentModal.querySelectorAll('.open-detail-student-trigger').forEach(btn => {
                btn.onclick = () => {
                    const rData = JSON.parse(decodeURIComponent(btn.getAttribute('data-res')));
                    const dateStr = btn.getAttribute('data-date');
                    showReservationDetails(rData, dateStr);

                    const checkClose = setInterval(() => {
                        const detModal = document.getElementById('reservationDetailsModal');
                        if (detModal && !detModal.classList.contains('show')) {
                            clearInterval(checkClose);
                            renderMyPage();
                        }
                    }, 500);
                };
            });

            currentModal.querySelectorAll('.toggle-note-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const parent = btn.parentElement;
                    const shortEl = parent.querySelector('.note-short');
                    const fullEl = parent.querySelector('.note-full');
                    if (fullEl.style.display === 'none') {
                        fullEl.style.display = 'block';
                        shortEl.style.display = 'none';
                        btn.textContent = '閉じる';
                    } else {
                        fullEl.style.display = 'none';
                        shortEl.style.display = 'block';
                        btn.textContent = 'もっと見る';
                    }
                });
            });
        }
    };

    const openMyPageModal = () => {
        const myPageModal = document.getElementById('myPageModal');
        if (myPageModal) {
            renderMyPage();
            myPageModal.classList.add('show');
        }
    };

    const init = () => {
        const reservationForm = document.getElementById('reservationForm');
        const reservationModal = document.getElementById('reservationModal');
        const modalDateTitle = document.getElementById('modalDateTitle');
        const bookingScheduleView = document.getElementById('bookingScheduleView');
        const bookingFormContainer = document.getElementById('bookingFormContainer');
        const backToScheduleBtn = document.getElementById('backToScheduleBtn');
        const attendeesInput = document.getElementById('attendees');
        const additionalAttendeesContainer = document.getElementById('additionalAttendeesContainer');
        const myPageBtn = document.getElementById('myPageBtn');
        const myPageSettingsBtn = document.getElementById('myPageSettingsBtn');

        // 公開設定・所要時間・形式変更時に連続可能枠やタグ警告を再計算
        document.getElementsByName('privacyType').forEach(radio => {
            radio.addEventListener('change', () => {
                const isEdit = document.getElementById('editMode')?.value === 'true';
                if (!isEdit) {
                    const dStr = modalDateTitle?.dataset.date;
                    const sSlot = document.getElementById('timeSlot')?.value;
                    if (dStr && sSlot) updateDurationOptions(dStr, sSlot);
                    updateBookingTagWarning();
                }
            });
        });
        const durationSel = document.getElementById('duration');
        if (durationSel) durationSel.addEventListener('change', updateBookingTagWarning);
        const formatSel = document.getElementById('format');
        if (formatSel) formatSel.addEventListener('change', updateBookingTagWarning);

        if (backToScheduleBtn) {
            backToScheduleBtn.addEventListener('click', () => {
                if (bookingFormContainer) bookingFormContainer.style.display = 'none';
                if (bookingScheduleView) bookingScheduleView.style.display = 'block';
            });
        }

        // 追加参加者の動的入力欄
        if (attendeesInput && additionalAttendeesContainer) {
            attendeesInput.addEventListener('input', () => {
                const count = parseInt(attendeesInput.value, 10) || 1;
                additionalAttendeesContainer.innerHTML = '';

                if (count > 1) {
                    const users = App.store.getUsers();
                    const cur = App.state.currentUserAccount;
                    const otherUsers = cur ? users.filter(u => String(u.studentId) !== String(cur.studentId)) : users;
                    const { escapeHtml } = App.utils;

                    for (let i = 1; i < count; i++) {
                        const div = document.createElement('div');
                        div.style.cssText = 'margin-bottom: 1.5rem; padding: 1rem; background-color: #f8fafc; border-radius: 8px; border: 1px solid #e2e8f0; position: relative;';

                        let userOptions = '<option value="">登録ユーザーから選択 (任意)</option>';
                        otherUsers.forEach(u => {
                            userOptions += `<option value="${escapeHtml(u.studentId)}">${escapeHtml(u.name)} (${escapeHtml(u.studentId)})</option>`;
                        });

                        div.innerHTML = `
                            <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 0.8rem;">
                                <h5 style="font-size: 0.9rem; color: #4a5568; margin: 0;">参加者 ${i + 1}</h5>
                                <select class="user-picker" style="font-size: 0.75rem; padding: 4px 8px; border-radius: 6px; border: 1px solid #cbd5e0; background: white; cursor: pointer;">
                                    ${userOptions}
                                </select>
                            </div>
                            <div class="form-group" style="margin-bottom: 0.5rem;">
                                <input type="text" class="add-name" placeholder="氏名" required style="width: 100%; padding: 10px; border: 1px solid #e2e8f0; border-radius: 8px;">
                            </div>
                            <div class="form-group" style="margin-bottom: 0.5rem;">
                                <input type="text" class="add-id" placeholder="学籍番号" required style="width: 100%; padding: 10px; border: 1px solid #e2e8f0; border-radius: 8px;">
                            </div>
                            <div class="form-group" style="margin-bottom: 0;">
                                <input type="email" class="add-email" placeholder="メールアドレス (任意)" style="width: 100%; padding: 10px; border: 1px solid #e2e8f0; border-radius: 8px;">
                            </div>
                        `;

                        const picker = div.querySelector('.user-picker');
                        const nameInp = div.querySelector('.add-name');
                        const idInp = div.querySelector('.add-id');
                        const emailInp = div.querySelector('.add-email');

                        picker.addEventListener('change', (e) => {
                            const selectedId = e.target.value;
                            if (selectedId) {
                                const user = users.find(u => String(u.studentId) === String(selectedId));
                                if (user) {
                                    nameInp.value = user.name;
                                    idInp.value = user.studentId;
                                    emailInp.value = user.notify !== false ? user.email : '';
                                    [nameInp, idInp, emailInp].forEach(inp => {
                                        inp.style.backgroundColor = inp.value ? '#f0fff4' : '';
                                    });
                                }
                            } else {
                                nameInp.value = '';
                                idInp.value = '';
                                emailInp.value = '';
                                [nameInp, idInp, emailInp].forEach(inp => { inp.style.backgroundColor = ''; });
                            }
                        });

                        additionalAttendeesContainer.appendChild(div);
                    }
                }
            });
        }

        // 予約フォーム送信
        if (reservationForm) {
            reservationForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const { getSlotEndTime, translateType, showToast } = App.utils;
                const datesStr = modalDateTitle.dataset.date;
                const durationSlots = parseInt(document.getElementById('duration').value, 10);
                const startTimeSlot = document.getElementById('timeSlot').value;

                const startIndex = App.TIME_SLOTS.indexOf(startTimeSlot);
                if (startIndex === -1) {
                    alert('不正な時間枠です。');
                    return;
                }

                const neededSlots = [];
                for (let i = 0; i < durationSlots; i++) {
                    if (startIndex + i >= App.TIME_SLOTS.length) {
                        alert('営業時間外の枠が含まれるため予約できません。');
                        return;
                    }
                    neededSlots.push(App.TIME_SLOTS[startIndex + i]);
                }

                const endTime = getSlotEndTime(neededSlots[neededSlots.length - 1]);
                const displayTimeRange = `${neededSlots[0]} - ${endTime}`;

                const additionalAttendees = [];
                if (additionalAttendeesContainer) {
                    additionalAttendeesContainer.querySelectorAll('div[style*="margin-bottom: 1.5rem"]').forEach(el => {
                        const name = el.querySelector('.add-name')?.value;
                        const id = el.querySelector('.add-id')?.value;
                        const email = el.querySelector('.add-email')?.value;
                        if (name) additionalAttendees.push({ name, id, email });
                    });
                }

                const remarksEl = document.getElementById('remarks');
                const formData = {
                    name: document.getElementById('name').value,
                    studentId: document.getElementById('studentId').value,
                    email: document.getElementById('email').value,
                    format: document.getElementById('format').value,
                    timeSlot: displayTimeRange,
                    type: document.getElementById('type').value,
                    attendees: document.getElementById('attendees').value,
                    additionalAttendees,
                    privacyType: document.querySelector('input[name="privacyType"]:checked').value,
                    remarks: remarksEl ? remarksEl.value.trim() : '',
                    timestamp: new Date().toISOString(),
                    rawSlots: neededSlots
                };

                const reservations = App.store.getReservations();
                const openSlotsMap = App.store.getOpenSlots();
                const dayOpenSlots = openSlotsMap[datesStr] || [];
                const dayReservations = reservations[datesStr] || [];

                const isEditMode = document.getElementById('editMode')?.value === 'true';
                const originalTs = document.getElementById('originalTimestamp')?.value || '';
                const originalResId = document.getElementById('originalResId')?.value || '';

                for (const slot of neededSlots) {
                    const isOpen = dayOpenSlots.some(s => s === slot || String(s).startsWith(slot + ' '));
                    if (!isOpen) {
                        alert('申し訳ありません、選択された時間帯の一部が予約受付していない枠です。');
                        return;
                    }
                    const existingRes = dayReservations.filter(r => r.timeSlot === slot);
                    if (existingRes.length > 0) {
                        const others = isEditMode
                            ? existingRes.filter(r => (r.timestamp || (r.timeSlot + r.name)) !== originalTs)
                            : existingRes;
                        if (others.length > 0) {
                            if (others.some(r => r.privacyType !== 'open')) {
                                alert('申し訳ありません、選択された時間帯の一部が既に「予約済み（個別）」で埋まっています。');
                                return;
                            }
                            if (formData.privacyType === 'private') {
                                alert('この時間帯は「同席可（オープン枠）」として予約されています。\n個別面談を入れることはできません。「同席を許可」を選択するか、別の時間帯を選んでください。');
                                return;
                            }
                        }
                    }
                }

                // タグ設定との不一致がある場合は警告確認を表示（OKならそのまま予約可能）
                const { warnings: tagWarnings } = collectTagWarningsForSlots(datesStr, neededSlots, formData.format);
                if (tagWarnings.length > 0) {
                    const confirmMsg = `【確認】タグの設定と異なる内容で予約しようとしています\n\n${tagWarnings.map(w => `・${w}`).join('\n')}\n\nこのまま予約を確定してもよろしいですか？`;
                    if (!confirm(confirmMsg)) {
                        return;
                    }
                }

                const submitBtn = reservationForm.querySelector('.submit-btn');
                const originalBtnText = submitBtn.textContent;
                submitBtn.disabled = true;
                submitBtn.textContent = '保存中...';

                // 通知メール内容の作成
                const owners = App.store.getOwners();
                const ownerEmails = owners.filter(o => o.notify && o.email).map(o => o.email).join(',');
                const studentEmails = [];
                if (formData.email && formData.email.trim() !== '') studentEmails.push(formData.email);
                additionalAttendees.forEach(a => { if (a.email) studentEmails.push(a.email); });

                let attendeesStr = `${formData.name} (${formData.studentId})`;
                if (additionalAttendees.length > 0) {
                    attendeesStr += '\n';
                    additionalAttendees.forEach((a, idx) => { attendeesStr += `参加者${idx + 1}: ${a.name} (${a.id})\n`; });
                }

                const dParts = datesStr.split('-').map(Number);
                const jpDate = dParts.length === 3 ? `${dParts[1]}月${dParts[2]}日` : datesStr;
                const notificationData = {
                    to: studentEmails.join(','),
                    cc: ownerEmails,
                    subject: `【面談予約完了】宮本研面談予約 (${jpDate})`,
                    body: `以下の内容で面談予約を受け付けました。

日時: ${jpDate} ${formData.timeSlot}
氏名: ${formData.name}
形式: ${formData.format === 'presential' ? '対面' : 'リモート'}
内容: ${translateType(formData.type)}
備考: ${formData.remarks || 'なし'}

参加者:
${attendeesStr}

--------------------------------------------------
本メールは送信専用です。
`
                };

                try {
                    const result = await App.api.makeReservation({
                        date: datesStr,
                        newSlots: neededSlots,
                        formData,
                        originalTimestamp: (isEditMode && originalTs) ? originalTs : null,
                        originalResId: (isEditMode && originalResId) ? originalResId : null,
                        notification: notificationData
                    });

                    if (result && result.success) {
                        if (result.updatedReservations) App.store.setReservations(result.updatedReservations);
                        App.calendar.renderCalendar(App.state.currentDate);
                        App.calendar.renderDashboard();

                        reservationForm.reset();
                        if (additionalAttendeesContainer) additionalAttendeesContainer.innerHTML = '';
                        if (reservationModal) reservationModal.classList.remove('show');
                        resetEditMode();
                        showToast('予約が完了しました');
                    } else {
                        alert('予約に失敗しました: ' + (result?.error || '不明なエラー'));
                        App.api.syncAll();
                    }
                } catch (err) {
                    console.error('Booking Transaction Failed:', err);
                    alert('サーバー通信でエラーが発生しました。\nネットワーク接続を確認してください。');
                } finally {
                    submitBtn.disabled = false;
                    submitBtn.textContent = originalBtnText;
                }
            });
        }

        if (myPageBtn) myPageBtn.addEventListener('click', openMyPageModal);
        if (myPageSettingsBtn) {
            myPageSettingsBtn.addEventListener('click', () => {
                const myPageModal = document.getElementById('myPageModal');
                if (myPageModal) myPageModal.classList.remove('show');
                const userSettingsBtn = document.getElementById('userSettingsBtn');
                if (userSettingsBtn) userSettingsBtn.click();
                else {
                    const settModal = document.getElementById('userSettingsModal');
                    if (settModal) settModal.classList.add('show');
                }
            });
        }
    };

    App.booking = {
        openBookingModal,
        renderScheduleList,
        updateDurationOptions,
        moveToBookingForm,
        showReservationDetails,
        editReservation,
        cancelReservation,
        deleteReservation,
        resetEditMode,
        renderMyPage,
        openMyPageModal,
        init
    };
})(window);
