// ==========================================================
// events.js - ワークショップ・イベント作成／詳細案内／参加希望（RSVP）
// ==========================================================
(function (global) {
    const App = (global.MiyamotoApp = global.MiyamotoApp || {});

    let currentOpenEventId = null;
    let selectedPresetId = null;
    let draftPresets = [];
    let newPresetColor = 'terracotta';

    const getColorOrder = () => {
        return (App.EVENT_COLOR_ORDER && App.EVENT_COLOR_ORDER.length > 0)
            ? App.EVENT_COLOR_ORDER
            : Object.keys(App.TAG_COLORS || {});
    };

    const getPalette = (colorKey) => {
        return (App.TAG_COLORS && App.TAG_COLORS[colorKey]) || App.TAG_COLORS.terracotta;
    };

    const getCategoryInfo = (catKey) => {
        return (App.EVENT_CATEGORIES && App.EVENT_CATEGORIES[catKey]) || App.EVENT_CATEGORIES.workshop;
    };

    const saveEventColorPresets = async (items) => {
        const nextCfg = { ...App.store.getDateConfig() };
        nextCfg._eventColorPresets = {
            items,
            updatedAt: new Date().toISOString()
        };
        App.store.setDateConfig(nextCfg);
        return await App.api.saveDateConfig(nextCfg, '_eventColorPresets');
    };

    const updateSelectedPresetPreview = (colorKey, labelText, categoryKey) => {
        const previewEl = document.getElementById('eventSelectedPresetPreview');
        const submitBtn = document.querySelector('#eventEditorForm button[type="submit"]');
        const pal = getPalette(colorKey);
        const cat = getCategoryInfo(categoryKey || 'other');
        const { escapeHtml } = App.utils;

        if (previewEl) {
            previewEl.style.background = pal.bg;
            previewEl.style.color = pal.text;
            previewEl.style.borderColor = pal.border;
            previewEl.innerHTML = `<i class="fas ${cat.icon}"></i> ${escapeHtml(labelText || cat.name)}`;
        }
        if (submitBtn) {
            submitBtn.style.background = pal.solid;
        }
    };

    const applyPresetToForm = (preset, syncBadgeText = true) => {
        if (!preset) return;
        selectedPresetId = preset.id;
        const catInput = document.getElementById('eventCategory');
        const colorInput = document.getElementById('eventBadgeColor');
        const badgeInput = document.getElementById('eventBadgeText');
        if (catInput) catInput.value = preset.category || 'other';
        if (colorInput) colorInput.value = preset.color || 'terracotta';
        if (badgeInput && syncBadgeText) {
            badgeInput.value = preset.label || '';
        }
        const displayLabel = (badgeInput && badgeInput.value.trim()) ? badgeInput.value.trim() : preset.label;
        updateSelectedPresetPreview(preset.color, displayLabel, preset.category);
    };

    const renderEventColorSwatches = () => {
        const container = document.getElementById('eventColorSwatches');
        if (!container) return;
        const { escapeHtml } = App.utils;
        const presets = App.store.getEventColorPresets();
        const curColor = document.getElementById('eventBadgeColor')?.value || 'terracotta';
        container.innerHTML = '';

        presets.forEach(preset => {
            const pal = getPalette(preset.color);
            const isSelected = selectedPresetId
                ? (preset.id === selectedPresetId)
                : (preset.color === curColor);

            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'event-purpose-chip' + (isSelected ? ' selected' : '');
            if (isSelected) {
                btn.style.background = pal.bg;
                btn.style.borderColor = pal.solid;
                btn.style.color = '#0f172a';
            }
            btn.setAttribute('aria-checked', isSelected ? 'true' : 'false');
            btn.innerHTML = `<span class="event-purpose-dot" style="background:${pal.solid};"></span><span>${escapeHtml(preset.label)}</span>`;
            btn.addEventListener('click', () => {
                applyPresetToForm(preset, true);
                renderEventColorSwatches();
            });
            container.appendChild(btn);
        });
    };

    const updateEventDurationAndPeriodUI = () => {
        const startSel = document.getElementById('eventStartTime');
        const endSel = document.getElementById('eventEndTime');
        const durBadge = document.getElementById('eventDurationBadge');
        const quickBar = document.getElementById('eventPeriodQuickBar');
        if (!startSel || !endSel) return;

        const sIdx = parseInt(startSel.value, 10);
        const eIdx = parseInt(endSel.value, 10);

        if (durBadge) {
            if (isNaN(sIdx) || isNaN(eIdx) || sIdx > eIdx) {
                durBadge.textContent = '時刻を確認';
                durBadge.classList.add('is-invalid');
            } else {
                const startStr = App.TIME_SLOTS[sIdx];
                const endStr = App.utils.getSlotEndTime(App.TIME_SLOTS[eIdx]);
                const [sh, sm] = startStr.split(':').map(Number);
                const [eh, em] = endStr.split(':').map(Number);
                const totalMin = (eh * 60 + em) - (sh * 60 + sm);
                const h = Math.floor(totalMin / 60);
                const m = totalMin % 60;
                durBadge.textContent = h > 0 ? (m > 0 ? `${h}時間${m}分` : `${h}時間`) : `${m}分`;
                durBadge.classList.remove('is-invalid');
            }
        }

        if (quickBar) {
            quickBar.querySelectorAll('.event-period-chip').forEach(btn => {
                const ps = parseInt(btn.dataset.startIdx, 10);
                const pe = parseInt(btn.dataset.endIdx, 10);
                btn.classList.toggle('active', sIdx === ps && eIdx === pe);
            });
        }
    };

    const renderEventPeriodQuickBar = () => {
        const quickBar = document.getElementById('eventPeriodQuickBar');
        const startSel = document.getElementById('eventStartTime');
        const endSel = document.getElementById('eventEndTime');
        if (!quickBar || !startSel || !endSel) return;

        quickBar.innerHTML = '';
        const items = App.CLASS_PERIODS.map(p => ({
            label: p.name === '昼休み' ? '昼' : p.name,
            title: `${p.name}（${p.start}〜${p.end}）`,
            startIdx: App.TIME_SLOTS.indexOf(p.slots[0]),
            endIdx: App.TIME_SLOTS.indexOf(p.slots[p.slots.length - 1])
        }));
        items.push({
            label: '終日',
            title: '終日（08:30〜20:00）',
            startIdx: 0,
            endIdx: App.TIME_SLOTS.length - 1
        });

        items.forEach(item => {
            if (item.startIdx < 0 || item.endIdx < 0) return;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'event-period-chip';
            btn.textContent = item.label;
            btn.title = item.title;
            btn.dataset.startIdx = String(item.startIdx);
            btn.dataset.endIdx = String(item.endIdx);
            btn.addEventListener('click', () => {
                startSel.value = String(item.startIdx);
                endSel.value = String(item.endIdx);
                updateEventDurationAndPeriodUI();
            });
            quickBar.appendChild(btn);
        });
    };

    const renderPresetManager = () => {
        const listEl = document.getElementById('eventPresetManagerList');
        const pickerEl = document.getElementById('newPresetColorPicker');
        const colorOrder = getColorOrder();

        if (listEl) {
            listEl.innerHTML = '';
            draftPresets.forEach((item, idx) => {
                const pal = getPalette(item.color);
                const row = document.createElement('div');
                row.className = 'event-preset-row';

                const dotBtn = document.createElement('button');
                dotBtn.type = 'button';
                dotBtn.className = 'color-picker-trigger-btn';
                dotBtn.title = '色を選択';
                dotBtn.innerHTML = `<span class="color-picker-dot" style="background:${pal.solid};"></span><i class="fas fa-chevron-down color-picker-caret"></i>`;
                dotBtn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    App.utils.openColorPickerPopover(dotBtn, item.color, (nextKey) => {
                        item.color = nextKey;
                        renderPresetManager();
                    });
                });

                const input = document.createElement('input');
                input.type = 'text';
                input.className = 'preset-row-label-input';
                input.maxLength = 16;
                input.value = item.label;
                input.placeholder = '用途名';
                input.addEventListener('input', () => {
                    item.label = input.value;
                });

                const delBtn = document.createElement('button');
                delBtn.type = 'button';
                delBtn.className = 'preset-row-del-btn';
                delBtn.title = 'この用途を削除';
                delBtn.innerHTML = '<i class="fas fa-times"></i>';
                delBtn.addEventListener('click', () => {
                    if (draftPresets.length <= 1) {
                        App.utils.showToast('用途は1つ以上残してください');
                        return;
                    }
                    draftPresets.splice(idx, 1);
                    renderPresetManager();
                });

                row.appendChild(dotBtn);
                row.appendChild(input);
                row.appendChild(delBtn);
                listEl.appendChild(row);
            });
        }

        if (pickerEl) {
            pickerEl.innerHTML = '';
            colorOrder.forEach(cKey => {
                const pal = getPalette(cKey);
                const btn = document.createElement('button');
                btn.type = 'button';
                btn.className = 'event-mini-swatch' + (cKey === newPresetColor ? ' selected' : '');
                btn.style.background = pal.solid;
                btn.style.setProperty('--swatch-ring', pal.border);
                btn.setAttribute('aria-label', cKey);
                btn.innerHTML = '<i class="fas fa-check"></i>';
                btn.addEventListener('click', () => {
                    newPresetColor = cKey;
                    renderPresetManager();
                });
                pickerEl.appendChild(btn);
            });
        }
    };

    // URLを安全にクリック可能なリンクへ変換（XSSエスケープ後）
    const linkifyEscaped = (rawText) => {
        const escaped = App.utils.escapeHtml(rawText || '');
        return escaped.replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener noreferrer" style="color:#2b6cb0; text-decoration:underline; word-break:break-all;">$1</a>');
    };

    // GoogleドライブURLからファイルIDを抽出
    const extractGoogleDriveFileId = (url) => {
        const s = String(url || '').trim();
        const m1 = s.match(/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/);
        if (m1) return m1[1];
        const m2 = s.match(/drive\.google\.com\/(?:open|uc)\?.*[?&]?id=([a-zA-Z0-9_-]+)/);
        if (m2) return m2[1];
        return null;
    };

    // 添付資料URLの安全性チェック＆プレビュー種別判定
    const buildAttachmentPreviewMeta = (rawUrl, mimeType, fileName) => {
        const url = String(rawUrl || '').trim();
        if (!/^https?:\/\//i.test(url)) return null;

        const lowerMime = String(mimeType || '').toLowerCase();
        const checkTarget = `${fileName || ''} ${url}`;
        const isImage = lowerMime.startsWith('image/') || /\.(png|jpe?g|webp|gif)(\?|$)/i.test(checkTarget);
        const isPdf = lowerMime === 'application/pdf' || /\.pdf(\?|$)/i.test(checkTarget);
        const driveId = extractGoogleDriveFileId(url);

        if (driveId) {
            const viewerParams = new URLSearchParams({
                id: driveId,
                type: isImage ? 'image' : 'pdf',
                title: String(fileName || (isImage ? 'チラシ画像' : '添付資料 (PDF)')).slice(0, 80)
            });
            return {
                openUrl: `viewer.html?${viewerParams.toString()}`,
                directDriveUrl: `https://drive.google.com/file/d/${driveId}/view`,
                previewUrl: `https://drive.google.com/file/d/${driveId}/preview`,
                imageUrl: isImage ? `https://drive.google.com/thumbnail?id=${driveId}&sz=w1200` : null,
                isImage,
                isPdf: isPdf || !isImage,
                isDrive: true
            };
        }

        return {
            openUrl: url,
            previewUrl: isPdf ? url : null,
            imageUrl: isImage ? url : null,
            isImage,
            isPdf,
            isDrive: false
        };
    };

    // 開始〜終了スロットインデックスから含まれる10分枠一覧を算出
    const computeEventSlots = (startIndex, endIndex) => {
        const slots = [];
        for (let i = startIndex; i <= endIndex; i++) {
            if (App.TIME_SLOTS[i]) slots.push(App.TIME_SLOTS[i]);
        }
        return slots;
    };

    // サイドバー「今後のイベント・ワークショップ」描画
    const renderSidebarEvents = () => {
        const section = document.getElementById('upcomingEventsSection');
        const listEl = document.getElementById('upcomingEventsList');
        if (!section || !listEl) return;

        const { escapeHtml, toLocalYMD } = App.utils;
        const todayStr = toLocalYMD(new Date());
        const upcoming = App.store.getEvents()
            .filter(ev => {
                const effectiveEnd = ev.displayUntil || ev.date;
                return effectiveEnd && effectiveEnd >= todayStr;
            })
            .sort((a, b) => {
                const aPinned = !!(a.displayUntil && a.displayUntil >= todayStr);
                const bPinned = !!(b.displayUntil && b.displayUntil >= todayStr);
                if (aPinned !== bPinned) return aPinned ? -1 : 1;
                return `${a.date} ${a.startTime}`.localeCompare(`${b.date} ${b.startTime}`);
            });

        if (upcoming.length === 0) {
            section.style.display = 'none';
            listEl.innerHTML = '';
            return;
        }

        section.style.display = 'block';
        listEl.innerHTML = '';

        const MAX_SHOW = 2;
        upcoming.forEach((ev, idx) => {
            const palette = getPalette(App.store.resolveEventColor(ev));
            const cat = getCategoryInfo(ev.category);
            const regs = App.store.getRegistrationsForEvent(ev.eventId);
            const parts = String(ev.date).split('-').map(Number);
            const dObj = parts.length === 3 ? new Date(parts[0], parts[1] - 1, parts[2]) : new Date(ev.date);
            const dateDisplay = `${dObj.getMonth() + 1}/${dObj.getDate()}(${App.WEEKDAYS[dObj.getDay()]})`;

            let timeLineHtml = `<i class="far fa-clock"></i> ${escapeHtml(dateDisplay)} ${escapeHtml(ev.startTime)}〜${escapeHtml(ev.endTime)}`;
            if (ev.displayUntil) {
                const uParts = String(ev.displayUntil).split('-').map(Number);
                const uObj = uParts.length === 3 ? new Date(uParts[0], uParts[1] - 1, uParts[2]) : new Date(ev.displayUntil);
                const untilDisplay = `${uObj.getMonth() + 1}/${uObj.getDate()}(${App.WEEKDAYS[uObj.getDay()]})`;
                timeLineHtml = `<i class="fas fa-bullhorn"></i> 〜${escapeHtml(untilDisplay)}まで掲示`;
            }

            const card = document.createElement('div');
            card.style.cssText = `margin-bottom:5px; padding:5px 8px; background:${palette.bg}; border-left:4px solid ${palette.solid}; border-radius:6px; cursor:pointer; transition:transform 0.15s;`;
            if (idx >= MAX_SHOW) {
                card.style.display = 'none';
                card.classList.add('upcoming-event-hidden');
            }

            const capText = ev.allowRegistration !== false
                ? (ev.capacity > 0 ? `参加 ${regs.length}/${ev.capacity}名` : `参加 ${regs.length}名`)
                : '案内のみ';

            card.innerHTML = `
                <div style="display:flex; justify-content:space-between; align-items:center; gap:4px; margin-bottom:2px;">
                    <span style="font-size:0.72rem; font-weight:700; color:${palette.text};">
                        <i class="fas ${cat.icon}"></i> ${escapeHtml(ev.badgeText || cat.name)}
                    </span>
                    <span style="font-size:0.7rem; background:rgba(255,255,255,0.85); color:${palette.text}; padding:1px 6px; border-radius:999px; font-weight:600;">${escapeHtml(capText)}</span>
                </div>
                <div style="font-weight:700; color:#1a202c; font-size:0.86rem; line-height:1.35;">${escapeHtml(ev.title)}${ev.attachmentUrl ? ' <i class="fas fa-paperclip" style="color:#718096; font-size:0.75rem;" title="チラシ・資料あり"></i>' : ''}</div>
                <div style="font-size:0.76rem; color:#4a5568; margin-top:2px;">
                    ${timeLineHtml}
                </div>
            `;

            card.addEventListener('click', () => openEventDetailModal(ev.eventId));
            listEl.appendChild(card);
        });

        if (upcoming.length > MAX_SHOW) {
            const toggleBtn = document.createElement('button');
            toggleBtn.type = 'button';
            toggleBtn.textContent = `すべて表示 (${upcoming.length}件)`;
            toggleBtn.style.cssText = 'width:100%; padding:6px; margin-top:4px; background:#edf2f7; border:none; border-radius:4px; color:#4a5568; font-size:0.78rem; font-weight:600; cursor:pointer;';
            let expanded = false;
            toggleBtn.addEventListener('click', () => {
                expanded = !expanded;
                listEl.querySelectorAll('.upcoming-event-hidden').forEach(el => {
                    el.style.display = expanded ? 'block' : 'none';
                });
                toggleBtn.textContent = expanded ? '折りたたむ' : `すべて表示 (${upcoming.length}件)`;
            });
            listEl.appendChild(toggleBtn);
        }
    };

    // イベント詳細＆参加希望モーダルを開く
    const openEventDetailModal = (eventId) => {
        const modal = document.getElementById('eventDetailModal');
        const body = document.getElementById('eventDetailBody');
        const titleEl = document.getElementById('eventDetailModalTitle');
        if (!modal || !body) return;

        const ev = App.store.getEvents().find(e => e.eventId === eventId);
        if (!ev) {
            App.utils.showToast('イベントが見つかりませんでした');
            return;
        }
        currentOpenEventId = eventId;

        const { escapeHtml, showToast } = App.utils;
        const palette = getPalette(App.store.resolveEventColor(ev));
        const cat = getCategoryInfo(ev.category);
        const regs = App.store.getRegistrationsForEvent(eventId);
        const curUser = App.state.currentUserAccount;
        const isAdmin = App.state.isAdminMode;

        const parts = String(ev.date).split('-').map(Number);
        const dObj = parts.length === 3 ? new Date(parts[0], parts[1] - 1, parts[2]) : new Date(ev.date);
        const dateDisplay = `${dObj.getFullYear()}年${dObj.getMonth() + 1}月${dObj.getDate()}日(${App.WEEKDAYS[dObj.getDay()]})`;

        if (titleEl) {
            titleEl.innerHTML = `<i class="fas ${cat.icon}" style="color:${palette.solid}; margin-right:6px;"></i>イベント詳細`;
        }

        // 自分の参加登録を特定（ログインUID一致 または 同ブラウザのゲスト登録）
        const guestRegIds = (App.firebaseDb && App.firebaseDb.getGuestEventRegIds) ? App.firebaseDb.getGuestEventRegIds() : [];
        const myReg = regs.find(r =>
            (curUser && curUser.uid && r.uid === curUser.uid) ||
            (curUser && curUser.studentId && r.studentId && String(r.studentId).toLowerCase() === String(curUser.studentId).toLowerCase()) ||
            (!r.uid && guestRegIds.includes(r.regId))
        );

        const isFull = ev.capacity > 0 && regs.length >= ev.capacity;
        const capBadge = ev.allowRegistration !== false
            ? (ev.capacity > 0
                ? `<span style="background:${isFull ? '#fed7d7' : '#e6fffa'}; color:${isFull ? '#c53030' : '#234e52'}; padding:2px 10px; border-radius:999px; font-size:0.8rem; font-weight:700;">参加希望: ${regs.length} / ${ev.capacity}名${isFull ? '（満席）' : `（残${ev.capacity - regs.length}席）`}</span>`
                : `<span style="background:#e6fffa; color:#234e52; padding:2px 10px; border-radius:999px; font-size:0.8rem; font-weight:700;">参加希望: ${regs.length}名（定員なし）</span>`)
            : '<span style="background:#edf2f7; color:#4a5568; padding:2px 10px; border-radius:999px; font-size:0.8rem; font-weight:600;">参加申込不要（案内のみ）</span>';

        let rsvpHtml = '';
        if (ev.allowRegistration !== false) {
            if (myReg) {
                rsvpHtml = `
                    <div style="margin-top:0.6rem; padding:0.65rem 0.85rem; background:#f0fff4; border:1px solid #9ae6b4; border-radius:8px;">
                        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
                            <div style="color:#22543d; font-weight:700; font-size:0.88rem;">
                                <i class="fas fa-check-circle"></i> 参加希望を登録済みです（${escapeHtml(myReg.name)}）
                            </div>
                            <button type="button" id="cancelMyEventRegBtn" style="background:#e53e3e; color:#fff; border:none; padding:4px 12px; border-radius:6px; font-size:0.8rem; font-weight:600; cursor:pointer;">
                                参加を取り消す
                            </button>
                        </div>
                        ${myReg.comment ? `<div style="font-size:0.78rem; color:#2f855a; margin-top:4px;">コメント: ${escapeHtml(myReg.comment)}</div>` : ''}
                    </div>
                `;
            } else if (isFull) {
                rsvpHtml = `
                    <div style="margin-top:0.6rem; padding:0.65rem; background:#fff5f5; border:1px solid #feb2b2; border-radius:8px; color:#c53030; font-size:0.86rem; font-weight:600; text-align:center;">
                        現在定員に達しているため参加申込を締め切っています。
                    </div>
                `;
            } else {
                const defaultName = curUser ? curUser.name : '';
                const defaultSid = curUser ? (curUser.studentId || '') : '';
                rsvpHtml = `
                    <form id="eventRsvpForm" style="margin-top:0.6rem; padding:0.65rem 0.8rem; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px;">
                        <h4 style="margin:0 0 0.45rem 0; font-size:0.86rem; color:var(--color-primary);">
                            <i class="fas fa-hand-paper"></i> このイベントに参加希望を出す
                        </h4>
                        <div style="display:grid; grid-template-columns:1fr 1fr; gap:0.5rem;">
                            <div class="form-group" style="margin-bottom:0.45rem;">
                                <label style="font-size:0.76rem; margin-bottom:2px;">氏名 <span style="color:#e53e3e;">*</span></label>
                                <input type="text" id="rsvpName" required value="${escapeHtml(defaultName)}" placeholder="宮本 太郎" style="padding:0.42rem 0.55rem; font-size:0.85rem;">
                            </div>
                            <div class="form-group" style="margin-bottom:0.45rem;">
                                <label style="font-size:0.76rem; margin-bottom:2px;">学籍番号 / 所属 (任意)</label>
                                <input type="text" id="rsvpStudentId" value="${escapeHtml(defaultSid)}" placeholder="00X0000 / 学外など" style="padding:0.42rem 0.55rem; font-size:0.85rem;">
                            </div>
                        </div>
                        <div style="display:flex; gap:0.5rem; align-items:flex-end; flex-wrap:wrap;">
                            <div class="form-group" style="flex:1; min-width:180px; margin-bottom:0;">
                                <label style="font-size:0.76rem; margin-bottom:2px;">ひとこと・質問など (任意)</label>
                                <input type="text" id="rsvpComment" placeholder="例：オンライン参加希望／途中参加" style="padding:0.42rem 0.55rem; font-size:0.85rem;">
                            </div>
                            <button type="submit" class="submit-btn" style="width:auto; background:${palette.solid}; padding:0.48rem 1.1rem; font-size:0.86rem; white-space:nowrap;">
                                <i class="fas fa-check"></i> 参加希望を登録
                            </button>
                        </div>
                    </form>
                `;
            }
        }

        // 参加者一覧
        let participantsHtml = '';
        if (ev.allowRegistration !== false) {
            if (regs.length === 0) {
                participantsHtml = '<div style="color:#a0aec0; font-size:0.8rem; padding:2px 0;">まだ参加希望者はいません</div>';
            } else {
                participantsHtml = '<ul style="list-style:none; padding:0; margin:0; display:grid; gap:4px;">' +
                    regs.map(r => {
                        const isSelfReg = !!(myReg && myReg.regId === r.regId);
                        const canSeeSid = isAdmin || isSelfReg;
                        const canGuestCancel = !r.uid && !isAdmin && !myReg;
                        const removeBtn = isAdmin
                            ? `<button type="button" class="admin-remove-reg-btn" data-reg-id="${escapeHtml(r.regId)}" data-name="${escapeHtml(r.name)}" style="background:none; border:1px solid #fed7d7; color:#e53e3e; border-radius:4px; padding:1px 7px; font-size:0.72rem; cursor:pointer;">削除</button>`
                            : (canGuestCancel
                                ? `<button type="button" class="guest-remove-reg-btn" data-reg-id="${escapeHtml(r.regId)}" style="background:none; border:1px solid #e2e8f0; color:#718096; border-radius:4px; padding:1px 7px; font-size:0.7rem; cursor:pointer;">本人取消</button>`
                                : '');
                        return `
                            <li style="display:flex; justify-content:space-between; align-items:center; gap:8px; padding:4px 8px; background:#fff; border:1px solid #edf2f7; border-radius:6px; font-size:0.82rem;">
                                <div>
                                    <strong>${escapeHtml(r.name)}</strong>
                                    ${(canSeeSid && r.studentId) ? `<span style="color:#718096; font-size:0.76rem; margin-left:4px;">(${escapeHtml(r.studentId)})</span>` : ''}
                                    ${r.comment ? `<span style="font-size:0.75rem; color:#4a5568; margin-left:6px;">💬 ${escapeHtml(r.comment)}</span>` : ''}
                                </div>
                                ${removeBtn}
                            </li>
                        `;
                    }).join('') +
                '</ul>';
            }
        }

        const adminActionsHtml = isAdmin ? `
            <div style="margin-top:0.65rem; padding-top:0.65rem; border-top:1px dashed #cbd5e0; display:flex; justify-content:flex-end; gap:0.6rem;">
                <button type="button" id="editEventFromDetailBtn" class="slot-bar-btn primary" style="background:#3182ce; padding:0.38rem 0.85rem; font-size:0.82rem;">
                    <i class="fas fa-edit"></i> イベントを編集
                </button>
                <button type="button" id="deleteEventFromDetailBtn" class="slot-bar-btn" style="background:#e53e3e; color:#fff; padding:0.38rem 0.85rem; font-size:0.82rem;">
                    <i class="fas fa-trash-alt"></i> イベントを削除
                </button>
            </div>
        ` : '';

        const attachMeta = buildAttachmentPreviewMeta(ev.attachmentUrl, ev.attachmentType, ev.attachmentName);
        let attachmentHtml = '';
        if (attachMeta) {
            const displayLabel = ev.attachmentName || (attachMeta.isImage ? 'チラシ画像' : (attachMeta.isPdf ? 'チラシ・配布資料 (PDF)' : '添付資料'));
            const iconClass = attachMeta.isImage ? 'fa-file-image' : (attachMeta.isPdf ? 'fa-file-pdf' : 'fa-paperclip');
            const iconColor = attachMeta.isImage ? '#2b6cb0' : (attachMeta.isPdf ? '#e53e3e' : '#4a5568');
            const canInlinePreview = !!(attachMeta.imageUrl || attachMeta.previewUrl);

            attachmentHtml = `
                <div style="margin-top:0.55rem; padding:0.55rem 0.8rem; background:#fff; border:1px solid #cbd5e0; border-radius:8px;">
                    <div style="display:flex; justify-content:space-between; align-items:center; gap:8px; flex-wrap:wrap;">
                        <div style="display:flex; align-items:center; gap:7px; min-width:0;">
                            <i class="fas ${iconClass}" style="color:${iconColor}; font-size:1.1rem; flex-shrink:0;"></i>
                            <div style="min-width:0;">
                                <div style="font-size:0.84rem; font-weight:700; color:#1a202c; word-break:break-all;">${escapeHtml(displayLabel)}</div>
                            </div>
                        </div>
                        <a href="${escapeHtml(attachMeta.openUrl)}" target="_blank" rel="noopener noreferrer"
                           style="display:inline-flex; align-items:center; gap:5px; background:#2b6cb0; color:#fff; text-decoration:none; padding:4px 10px; border-radius:6px; font-size:0.78rem; font-weight:700; white-space:nowrap;">
                            <i class="fas fa-external-link-alt"></i> 別タブで開く
                        </a>
                    </div>
                    ${canInlinePreview ? `
                        <details id="eventFlyerPreviewDetails" style="margin-top:0.45rem; border-top:1px dashed #e2e8f0; padding-top:0.4rem;">
                            <summary style="cursor:pointer; font-size:0.78rem; font-weight:700; color:#2b6cb0; user-select:none; outline:none;">
                                <i class="fas fa-eye"></i> プレビューを表示
                            </summary>
                            <div id="eventFlyerPreviewContainer" style="margin-top:0.45rem;"></div>
                        </details>
                    ` : ''}
                </div>
            `;
        }

        const descBlockHtml = ev.description
            ? `<div style="padding:0.55rem 0.8rem; background:#f7fafc; border-radius:8px; border:1px solid #edf2f7;">
                   <div style="font-weight:700; font-size:0.78rem; color:#4a5568; margin-bottom:2px;">詳細案内</div>
                   <div style="white-space:pre-wrap; font-size:0.86rem; line-height:1.5; color:#2d3748;">${linkifyEscaped(ev.description)}</div>
               </div>`
            : `<div style="padding:0.45rem 0.8rem; background:#f7fafc; border-radius:8px; border:1px solid #edf2f7; font-size:0.82rem; color:#718096;">詳細案内：随時案内されます。</div>`;

        let noticePeriodHtml = '';
        if (ev.displayUntil) {
            const uParts = String(ev.displayUntil).split('-').map(Number);
            const uObj = uParts.length === 3 ? new Date(uParts[0], uParts[1] - 1, uParts[2]) : new Date(ev.displayUntil);
            const untilFull = `${uObj.getFullYear()}年${uObj.getMonth() + 1}月${uObj.getDate()}日(${App.WEEKDAYS[uObj.getDay()]})`;
            noticePeriodHtml = `<div><strong><i class="fas fa-bullhorn" style="width:16px; color:${palette.solid};"></i>掲示期間:</strong> ${escapeHtml(dateDisplay)} 〜 ${escapeHtml(untilFull)}</div>`;
        }

        body.innerHTML = `
            <div style="background:${palette.bg}; border:1px solid ${palette.border}; border-radius:10px; padding:0.7rem 0.85rem; margin-bottom:0.55rem;">
                <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:0.35rem;">
                    <span style="display:inline-flex; align-items:center; gap:5px; background:${palette.solid}; color:#fff; padding:2px 9px; border-radius:999px; font-size:0.74rem; font-weight:700;">
                        <i class="fas ${cat.icon}"></i> ${escapeHtml(ev.badgeText || cat.name)}
                    </span>
                    ${capBadge}
                </div>
                <h4 style="margin:0.15rem 0 0.35rem 0; font-size:1.05rem; color:#1a202c;">${escapeHtml(ev.title)}</h4>
                <div style="font-size:0.84rem; color:#2d3748; display:grid; gap:2px;">
                    ${noticePeriodHtml || `<div><strong><i class="far fa-calendar-alt" style="width:16px; color:${palette.solid};"></i>日時:</strong> ${escapeHtml(dateDisplay)} ${escapeHtml(ev.startTime)} 〜 ${escapeHtml(ev.endTime)}</div>`}
                    ${ev.location ? `<div><strong><i class="fas fa-map-marker-alt" style="width:16px; color:${palette.solid};"></i>場所・URL:</strong> ${linkifyEscaped(ev.location)}</div>` : ''}
                    ${ev.targetAudience ? `<div><strong><i class="fas fa-user-friends" style="width:16px; color:${palette.solid};"></i>対象:</strong> ${escapeHtml(ev.targetAudience)}</div>` : ''}
                    ${(ev.blockSlots !== false && !ev.displayUntil) ? `<div style="font-size:0.76rem; color:${palette.text}; margin-top:1px;"><i class="fas fa-info-circle"></i> この時間帯は通常面談予約を停止しています</div>` : ''}
                </div>
            </div>

            ${descBlockHtml}

            ${attachmentHtml}

            ${rsvpHtml}

            ${ev.allowRegistration !== false ? `
                <div style="margin-top:0.65rem;">
                    <div style="font-weight:700; font-size:0.82rem; color:#4a5568; margin-bottom:0.35rem;">
                        <i class="fas fa-users"></i> 参加希望者一覧 (${regs.length}名)
                    </div>
                    ${participantsHtml}
                </div>
            ` : ''}

            ${adminActionsHtml}
        `;

        // チラシ・資料のオンデマンドプレビュー（開いた時だけiframe/imgを生成して速度影響ゼロ）
        const previewDetails = body.querySelector('#eventFlyerPreviewDetails');
        const previewContainer = body.querySelector('#eventFlyerPreviewContainer');
        if (previewDetails && previewContainer && attachMeta) {
            let loaded = false;
            previewDetails.addEventListener('toggle', () => {
                if (!previewDetails.open || loaded) return;
                loaded = true;
                if (attachMeta.imageUrl) {
                    const img = document.createElement('img');
                    img.src = attachMeta.imageUrl;
                    img.alt = ev.attachmentName || 'イベントチラシ';
                    img.loading = 'lazy';
                    img.style.cssText = 'width:100%; max-height:480px; object-fit:contain; border-radius:6px; border:1px solid #e2e8f0; background:#f8fafc;';
                    img.onerror = () => {
                        if (attachMeta.previewUrl) {
                            previewContainer.innerHTML = `<iframe src="${escapeHtml(attachMeta.previewUrl)}" style="width:100%; height:440px; border:1px solid #e2e8f0; border-radius:6px;" allow="autoplay"></iframe>`;
                        }
                    };
                    previewContainer.appendChild(img);
                } else if (attachMeta.previewUrl) {
                    const iframe = document.createElement('iframe');
                    iframe.src = attachMeta.previewUrl;
                    iframe.title = ev.attachmentName || '資料プレビュー';
                    iframe.style.cssText = 'width:100%; height:440px; border:1px solid #e2e8f0; border-radius:6px; background:#f8fafc;';
                    iframe.setAttribute('allow', 'autoplay');
                    previewContainer.appendChild(iframe);
                }
            });
        }

        // RSVP フォーム送信
        const rsvpForm = body.querySelector('#eventRsvpForm');
        if (rsvpForm) {
            rsvpForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const submitBtn = rsvpForm.querySelector('button[type="submit"]');
                const origHtml = submitBtn.innerHTML;
                submitBtn.disabled = true;
                submitBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 登録中...';
                try {
                    const res = await App.api.registerForEvent({
                        eventId: ev.eventId,
                        name: document.getElementById('rsvpName').value,
                        studentId: document.getElementById('rsvpStudentId').value,
                        comment: document.getElementById('rsvpComment').value
                    });
                    if (res && res.success) {
                        showToast('イベントへの参加希望を登録しました');
                    } else {
                        alert(res?.error || '参加登録に失敗しました。');
                    }
                } finally {
                    submitBtn.disabled = false;
                    submitBtn.innerHTML = origHtml;
                }
            });
        }

        // 自分の参加取消
        const cancelMyBtn = body.querySelector('#cancelMyEventRegBtn');
        if (cancelMyBtn && myReg) {
            cancelMyBtn.addEventListener('click', async () => {
                if (!confirm('このイベントへの参加希望を取り消しますか？')) return;
                const res = await App.api.cancelEventRegistration(myReg.regId);
                if (res && res.success) showToast('参加希望を取り消しました');
                else alert(res?.error || '取り消しに失敗しました。');
            });
        }

        // 管理者による参加者削除
        body.querySelectorAll('.admin-remove-reg-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                if (!confirm(`${btn.dataset.name} さんの参加登録を削除しますか？`)) return;
                const res = await App.api.cancelEventRegistration(btn.dataset.regId);
                if (res && res.success) showToast('参加登録を削除しました');
                else alert(res?.error || '削除に失敗しました。');
            });
        });

        // ゲスト別端末からの本人確認取消
        body.querySelectorAll('.guest-remove-reg-btn').forEach(btn => {
            btn.addEventListener('click', async () => {
                const targetReg = regs.find(r => r.regId === btn.dataset.regId);
                if (!targetReg) return;
                const targetSid = String(targetReg.studentId || '').trim().toLowerCase();
                const targetName = String(targetReg.name || '').trim().toLowerCase();

                let matched = false;
                if (targetSid) {
                    const input = prompt('ご本人確認のため、登録時に入力した「学籍番号 / 所属」を入力してください:');
                    if (!input) return;
                    matched = input.trim().toLowerCase() === targetSid;
                } else {
                    const input = prompt('ご本人確認のため、登録時に入力した「お名前」を入力してください:');
                    if (!input) return;
                    matched = input.trim().toLowerCase() === targetName;
                }

                if (matched) {
                    const res = await App.api.cancelEventRegistration(targetReg.regId);
                    if (res && res.success) showToast('参加希望を取り消しました');
                    else alert(res?.error || '取り消しに失敗しました。');
                } else {
                    alert('入力内容が一致しませんでした。');
                }
            });
        });

        // 管理者：編集・削除
        const editBtn = body.querySelector('#editEventFromDetailBtn');
        if (editBtn) {
            editBtn.addEventListener('click', () => {
                modal.classList.remove('show');
                openEventEditorModal(ev);
            });
        }
        const delBtn = body.querySelector('#deleteEventFromDetailBtn');
        if (delBtn) {
            delBtn.addEventListener('click', async () => {
                if (!confirm(`イベント「${ev.title}」を削除しますか？\n（登録されている参加希望もすべて削除されます）`)) return;
                const res = await App.api.deleteEvent(ev.eventId);
                if (res && res.success) {
                    modal.classList.remove('show');
                    currentOpenEventId = null;
                    showToast('イベントを削除しました');
                } else {
                    alert(res?.error || '削除に失敗しました。');
                }
            });
        }

        modal.classList.add('show');
    };

    const refreshOpenEventDetailModal = () => {
        const modal = document.getElementById('eventDetailModal');
        if (modal && modal.classList.contains('show') && currentOpenEventId) {
            const exists = App.store.getEvents().some(e => e.eventId === currentOpenEventId);
            if (exists) openEventDetailModal(currentOpenEventId);
            else {
                modal.classList.remove('show');
                currentOpenEventId = null;
            }
        }
    };

    // 管理者向け イベント作成／編集モーダルを開く
    const openEventEditorModal = (existingEvent = null, presetDateStr = null) => {
        const modal = document.getElementById('eventEditorModal');
        const form = document.getElementById('eventEditorForm');
        const titleHeading = document.getElementById('eventEditorModalTitle');
        const startSel = document.getElementById('eventStartTime');
        const endSel = document.getElementById('eventEndTime');
        if (!modal || !form || !startSel || !endSel) return;

        const { toLocalYMD, getSlotEndTime } = App.utils;

        // 時間プルダウン生成（時限グループ見出し付きで見やすく）
        startSel.innerHTML = '';
        endSel.innerHTML = '';
        App.CLASS_PERIODS.forEach(period => {
            const ogStart = document.createElement('optgroup');
            ogStart.label = `${period.name}（${period.start}〜${period.end}）`;
            const ogEnd = document.createElement('optgroup');
            ogEnd.label = `${period.name}（${period.start}〜${period.end}）`;

            period.slots.forEach(slot => {
                const idx = App.TIME_SLOTS.indexOf(slot);
                if (idx < 0) return;

                const o1 = document.createElement('option');
                o1.value = idx;
                o1.textContent = slot;
                ogStart.appendChild(o1);

                const o2 = document.createElement('option');
                o2.value = idx;
                o2.textContent = getSlotEndTime(slot);
                ogEnd.appendChild(o2);
            });

            startSel.appendChild(ogStart);
            endSel.appendChild(ogEnd);
        });
        renderEventPeriodQuickBar();

        form.reset();
        const isEdit = !!(existingEvent && existingEvent.eventId);
        document.getElementById('eventEditId').value = isEdit ? existingEvent.eventId : '';
        if (titleHeading) {
            titleHeading.innerHTML = isEdit
                ? '<i class="fas fa-edit" style="color:#d45a28; margin-right:6px;"></i>イベントを編集'
                : '<i class="fas fa-calendar-plus" style="color:#d45a28; margin-right:6px;"></i>イベントを作成';
        }

        const presets = App.store.getEventColorPresets();
        const managerPanel = document.getElementById('eventPresetManagerPanel');
        if (managerPanel) managerPanel.style.display = 'none';

        if (isEdit) {
            const evColor = App.store.resolveEventColor(existingEvent);
            const evCat = existingEvent.category || 'workshop';
            const evBadge = existingEvent.badgeText || getCategoryInfo(evCat).name;
            const matchedPreset = (existingEvent.presetId ? presets.find(p => p.id === existingEvent.presetId) : null)
                || presets.find(p => p.label === evBadge)
                || presets.find(p => p.color === evColor)
                || null;

            selectedPresetId = matchedPreset ? matchedPreset.id : null;
            document.getElementById('eventCategory').value = evCat;
            document.getElementById('eventTitle').value = existingEvent.title || '';
            document.getElementById('eventBadgeText').value = evBadge;
            document.getElementById('eventBadgeColor').value = evColor;
            updateSelectedPresetPreview(evColor, evBadge, evCat);

            document.getElementById('eventDate').value = existingEvent.date || toLocalYMD(new Date());
            document.getElementById('eventLocation').value = existingEvent.location || '';
            document.getElementById('eventTargetAudience').value = existingEvent.targetAudience || '';
            document.getElementById('eventDescription').value = existingEvent.description || '';
            document.getElementById('eventCapacity').value = existingEvent.capacity > 0 ? existingEvent.capacity : '';
            document.getElementById('eventAllowReg').checked = existingEvent.allowRegistration !== false;
            document.getElementById('eventBlockSlots').checked = existingEvent.blockSlots !== false;
            const urlInput = document.getElementById('eventAttachmentUrl');
            const nameInput = document.getElementById('eventAttachmentName');
            const typeInput = document.getElementById('eventAttachmentType');
            if (urlInput) urlInput.value = existingEvent.attachmentUrl || '';
            if (nameInput) nameInput.value = existingEvent.attachmentName || '';
            if (typeInput) typeInput.value = existingEvent.attachmentType || '';

            const sIdx = App.TIME_SLOTS.indexOf(existingEvent.startTime);
            const lastSlot = Array.isArray(existingEvent.slots) && existingEvent.slots.length > 0
                ? existingEvent.slots[existingEvent.slots.length - 1]
                : existingEvent.startTime;
            const eIdx = App.TIME_SLOTS.indexOf(lastSlot);
            startSel.value = sIdx >= 0 ? sIdx : App.TIME_SLOTS.indexOf('14:40');
            endSel.value = eIdx >= 0 ? eIdx : App.TIME_SLOTS.indexOf('16:10');
        } else {
            const firstPreset = presets[0] || { id: 'ws', color: 'terracotta', label: 'ワークショップ', category: 'workshop' };
            applyPresetToForm(firstPreset, true);
            document.getElementById('eventDate').value = presetDateStr || toLocalYMD(new Date());
            document.getElementById('eventAllowReg').checked = true;
            document.getElementById('eventBlockSlots').checked = true;
            const urlInput = document.getElementById('eventAttachmentUrl');
            const nameInput = document.getElementById('eventAttachmentName');
            const typeInput = document.getElementById('eventAttachmentType');
            if (urlInput) urlInput.value = '';
            if (nameInput) nameInput.value = '';
            if (typeInput) typeInput.value = '';
            const defStart = App.TIME_SLOTS.indexOf('14:40');
            const defEnd = App.TIME_SLOTS.indexOf('16:10');
            startSel.value = defStart >= 0 ? defStart : 0;
            endSel.value = defEnd >= 0 ? defEnd : Math.min(App.TIME_SLOTS.length - 1, 9);
        }

        const displayUntilInput = document.getElementById('eventDisplayUntil');
        const secretNoticeBox = document.getElementById('eventAdminSecretNoticeBox');
        if (displayUntilInput) {
            displayUntilInput.value = (isEdit && existingEvent.displayUntil) ? existingEvent.displayUntil : '';
        }
        if (secretNoticeBox) {
            // 通常は非表示（教員の視認性を落とさない）。既に掲示終了日が設定済みのイベント編集時のみ自動展開
            secretNoticeBox.style.display = (isEdit && existingEvent.displayUntil) ? 'block' : 'none';
        }

        renderEventColorSwatches();
        updateEventDurationAndPeriodUI();

        const fileInput = document.getElementById('eventFlyerFileInput');
        if (fileInput) fileInput.value = '';
        const statusEl = document.getElementById('eventFlyerUploadStatus');
        const flyerBadge = document.getElementById('eventFlyerSummaryBadge');
        const flyerDetails = document.getElementById('eventFlyerDetails');
        const advDetails = document.getElementById('eventAdvancedDetails');
        const hasAttachment = !!(isEdit && existingEvent.attachmentUrl);
        if (statusEl) {
            if (hasAttachment) {
                statusEl.style.color = '#2f855a';
                statusEl.textContent = `✅ 添付済み: ${existingEvent.attachmentName || existingEvent.attachmentUrl}`;
            } else {
                statusEl.style.color = '#4a5568';
                statusEl.textContent = '※ PDF・画像（iPhoneのHEICも可／8MBまで）に対応しています';
            }
        }
        if (flyerBadge) {
            flyerBadge.textContent = hasAttachment ? '添付済み' : '未添付';
            flyerBadge.classList.toggle('attached', hasAttachment);
        }
        if (flyerDetails) flyerDetails.open = hasAttachment;
        if (advDetails) {
            advDetails.open = !!(isEdit && (existingEvent.capacity > 0 || existingEvent.targetAudience));
        }

        const submitBtn = form.querySelector('button[type="submit"]');
        if (submitBtn) submitBtn.textContent = isEdit ? 'イベントを更新する' : 'イベントを公開する';

        modal.classList.add('show');
    };

    const init = () => {
        const { getSlotEndTime, showToast } = App.utils;

        const sidebarCreateEventBtn = document.getElementById('sidebarCreateEventBtn');
        const createEventToolbarBtn = document.getElementById('createEventToolbarBtn');
        const eventEditorForm = document.getElementById('eventEditorForm');
        const eventEditorModal = document.getElementById('eventEditorModal');

        if (sidebarCreateEventBtn) {
            sidebarCreateEventBtn.addEventListener('click', () => openEventEditorModal(null, null));
        }
        if (createEventToolbarBtn) {
            createEventToolbarBtn.addEventListener('click', () => openEventEditorModal(null, null));
        }

        // 開始・終了時刻の変更時に所要時間と時限ハイライトを即時更新
        const startSelEl = document.getElementById('eventStartTime');
        const endSelEl = document.getElementById('eventEndTime');
        if (startSelEl) {
            startSelEl.addEventListener('change', () => {
                if (endSelEl && parseInt(startSelEl.value, 10) > parseInt(endSelEl.value, 10)) {
                    endSelEl.value = startSelEl.value;
                }
                updateEventDurationAndPeriodUI();
            });
        }
        if (endSelEl) {
            endSelEl.addEventListener('change', updateEventDurationAndPeriodUI);
        }

        // バッジ文字を手動上書きした際もプレビューへ即時反映
        const badgeTextInput = document.getElementById('eventBadgeText');
        if (badgeTextInput) {
            badgeTextInput.addEventListener('input', () => {
                const curColor = document.getElementById('eventBadgeColor')?.value || 'terracotta';
                const curCat = document.getElementById('eventCategory')?.value || 'other';
                updateSelectedPresetPreview(curColor, badgeTextInput.value.trim(), curCat);
            });
        }

        // 用途・カラー管理パネルの開閉・追加・リセット・保存
        const toggleManagerBtn = document.getElementById('togglePresetManagerBtn');
        const managerPanel = document.getElementById('eventPresetManagerPanel');
        const closeManagerBtn = document.getElementById('closePresetManagerBtn');
        const addPresetBtn = document.getElementById('addEventPresetBtn');
        const newPresetInput = document.getElementById('newPresetLabelInput');
        const resetPresetsBtn = document.getElementById('resetEventPresetsBtn');
        const savePresetsBtn = document.getElementById('saveEventPresetsBtn');

        if (toggleManagerBtn && managerPanel) {
            toggleManagerBtn.addEventListener('click', () => {
                const isOpen = managerPanel.style.display !== 'none';
                if (isOpen) {
                    managerPanel.style.display = 'none';
                } else {
                    draftPresets = App.store.getEventColorPresets().map(p => ({ ...p }));
                    const used = new Set(draftPresets.map(p => p.color));
                    const nextUnused = getColorOrder().find(c => !used.has(c));
                    newPresetColor = nextUnused || 'terracotta';
                    if (newPresetInput) newPresetInput.value = '';
                    renderPresetManager();
                    managerPanel.style.display = 'block';
                }
            });
        }

        if (closeManagerBtn && managerPanel) {
            closeManagerBtn.addEventListener('click', () => {
                managerPanel.style.display = 'none';
            });
        }

        if (addPresetBtn && newPresetInput) {
            const handleAddPreset = () => {
                const label = newPresetInput.value.trim();
                if (!label) {
                    showToast('追加する用途名を入力してください');
                    newPresetInput.focus();
                    return;
                }
                draftPresets.push({
                    id: `custom_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                    color: newPresetColor,
                    label,
                    category: 'other'
                });
                newPresetInput.value = '';
                const order = getColorOrder();
                const nextIdx = (order.indexOf(newPresetColor) + 1) % order.length;
                newPresetColor = order[nextIdx];
                renderPresetManager();
            };
            addPresetBtn.addEventListener('click', handleAddPreset);
            newPresetInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    handleAddPreset();
                }
            });
        }

        if (resetPresetsBtn) {
            resetPresetsBtn.addEventListener('click', () => {
                if (!confirm('用途・カラーの一覧を初期設定に戻しますか？\n（「用途設定を保存」を押すと確定します）')) return;
                draftPresets = (App.DEFAULT_EVENT_COLOR_PRESETS || []).map(p => ({ ...p }));
                renderPresetManager();
            });
        }

        if (savePresetsBtn && managerPanel) {
            savePresetsBtn.addEventListener('click', async () => {
                const cleaned = draftPresets
                    .map(p => ({
                        id: p.id || `p_${Math.random().toString(36).slice(2, 7)}`,
                        color: p.color || 'terracotta',
                        label: String(p.label || '').trim(),
                        category: p.category || 'other'
                    }))
                    .filter(p => p.label.length > 0);

                if (cleaned.length === 0) {
                    alert('用途名を1つ以上入力してください。');
                    return;
                }

                const origHtml = savePresetsBtn.innerHTML;
                savePresetsBtn.disabled = true;
                savePresetsBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 保存中...';
                try {
                    const prevPresets = App.store.getEventColorPresets();
                    const res = await saveEventColorPresets(cleaned);
                    if (res && res.success !== false) {
                        // すでに登録済みのイベントにも新しい色・用途名を自動同期
                        let updatedCount = 0;
                        const allEvents = App.store.getEvents();
                        const updateJobs = [];
                        allEvents.forEach(ev => {
                            let targetPreset = ev.presetId ? cleaned.find(p => p.id === ev.presetId) : null;
                            if (!targetPreset) {
                                const prevByLabel = prevPresets.find(p => p.label === String(ev.badgeText || '').trim());
                                if (prevByLabel) {
                                    targetPreset = cleaned.find(p => p.id === prevByLabel.id) || null;
                                }
                            }
                            if (!targetPreset) {
                                targetPreset = cleaned.find(p => p.label === String(ev.badgeText || '').trim()) || null;
                            }
                            if (targetPreset) {
                                const needColor = targetPreset.color !== ev.badgeColor;
                                const needLabel = targetPreset.label !== ev.badgeText;
                                const needPid = targetPreset.id !== ev.presetId;
                                if (needColor || needLabel || needPid) {
                                    updatedCount++;
                                    updateJobs.push(App.api.saveEvent({
                                        ...ev,
                                        presetId: targetPreset.id,
                                        badgeColor: targetPreset.color,
                                        badgeText: targetPreset.label
                                    }));
                                }
                            }
                        });
                        if (updateJobs.length > 0) {
                            await Promise.all(updateJobs);
                        }

                        const matched = cleaned.find(p => p.id === selectedPresetId) || cleaned[0];
                        if (matched) applyPresetToForm(matched, true);
                        renderEventColorSwatches();
                        updateEventDurationAndPeriodUI();
                        if (App.calendar) App.calendar.renderCalendar(App.state.currentDate);
                        renderSidebarEvents();
                        managerPanel.style.display = 'none';
                        showToast(updatedCount > 0
                            ? `用途設定を保存し、既存イベント ${updatedCount}件 にも反映しました`
                            : 'イベントの用途・カラー設定を保存しました');
                    } else {
                        alert(res?.error || '用途設定の保存に失敗しました。');
                    }
                } finally {
                    savePresetsBtn.disabled = false;
                    savePresetsBtn.innerHTML = origHtml;
                }
            });
        }

        // HEIC/HEIF 変換ライブラリ（HEICファイル選択時のみオンデマンド読込・普段の速度影響ゼロ）
        let heicLibPromise = null;
        const loadHeic2Any = () => {
            if (typeof global.heic2any === 'function') return Promise.resolve(global.heic2any);
            if (!heicLibPromise) {
                heicLibPromise = new Promise((resolve, reject) => {
                    const s = document.createElement('script');
                    s.src = 'https://cdn.jsdelivr.net/npm/heic2any@0.0.4/dist/heic2any.min.js';
                    s.onload = () => {
                        if (typeof global.heic2any === 'function') resolve(global.heic2any);
                        else reject(new Error('HEIC変換ライブラリの初期化に失敗しました。'));
                    };
                    s.onerror = () => {
                        heicLibPromise = null;
                        reject(new Error('HEIC変換ライブラリの読み込みに失敗しました。通信環境をご確認ください。'));
                    };
                    document.head.appendChild(s);
                });
            }
            return heicLibPromise;
        };

        const convertHeicToJpegIfNeeded = async (file, onStatus) => {
            const isHeic = /\.(heic|heif)$/i.test(file.name || '') || /image\/hei[cf]/i.test(file.type || '');
            if (!isHeic) return file;

            if (onStatus) onStatus('⏳ iPhone写真（HEIC）をJPEG形式へ変換中...（数秒かかります）');
            const heic2any = await loadHeic2Any();

            const toJpegBlob = async (quality) => {
                const out = await heic2any({ blob: file, toType: 'image/jpeg', quality });
                return Array.isArray(out) ? out[0] : out;
            };

            let jpegBlob = await toJpegBlob(0.88);
            if (jpegBlob && jpegBlob.size > 8 * 1024 * 1024) {
                jpegBlob = await toJpegBlob(0.7);
            }
            const nextName = (file.name || 'image.heic').replace(/\.(heic|heif)$/i, '.jpg');
            try {
                return new File([jpegBlob], nextName, { type: 'image/jpeg' });
            } catch (e) {
                jpegBlob.name = nextName;
                return jpegBlob;
            }
        };

        // チラシPDF・画像アップロード共通関数（「ドライブへ保存」ボタン・公開時自動保存の両方から利用）
        const uploadFlyerBtn = document.getElementById('uploadEventFlyerBtn');
        const clearAttachBtn = document.getElementById('clearEventAttachmentBtn');
        const attachUrlInput = document.getElementById('eventAttachmentUrl');
        const flyerFileInput = document.getElementById('eventFlyerFileInput');

        const uploadSelectedFlyerFile = async (rawFile) => {
            const statusEl = document.getElementById('eventFlyerUploadStatus');
            const origHtml = uploadFlyerBtn ? uploadFlyerBtn.innerHTML : '';
            if (uploadFlyerBtn) {
                uploadFlyerBtn.disabled = true;
                uploadFlyerBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 処理中...';
            }
            try {
                const file = await convertHeicToJpegIfNeeded(rawFile, (msg) => {
                    if (statusEl) {
                        statusEl.style.color = '#2b6cb0';
                        statusEl.textContent = msg;
                    }
                });
                if (uploadFlyerBtn) uploadFlyerBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> アップロード中...';
                if (statusEl) {
                    statusEl.style.color = '#2b6cb0';
                    statusEl.textContent = `⏳ 「${file.name}」をGoogleドライブへ送信中...（数秒かかります）`;
                }
                const res = await App.api.uploadEventFile(file);
                if (res && res.success && res.viewUrl) {
                    const urlEl = document.getElementById('eventAttachmentUrl');
                    const nameEl = document.getElementById('eventAttachmentName');
                    const typeEl = document.getElementById('eventAttachmentType');
                    if (urlEl) urlEl.value = res.viewUrl;
                    if (nameEl) nameEl.value = res.fileName || file.name;
                    if (typeEl) typeEl.value = res.mimeType || file.type || '';
                    if (flyerFileInput) flyerFileInput.value = '';
                    if (statusEl) {
                        statusEl.style.color = '#2f855a';
                        statusEl.textContent = `✅ アップロード完了: ${res.fileName || file.name}`;
                    }
                    const flyerBadge = document.getElementById('eventFlyerSummaryBadge');
                    if (flyerBadge) {
                        flyerBadge.textContent = '添付済み';
                        flyerBadge.classList.add('attached');
                    }
                    return { success: true };
                }
                const errMsg = res?.error || 'アップロードに失敗しました。';
                if (statusEl) {
                    statusEl.style.color = '#c53030';
                    statusEl.textContent = `❌ ${errMsg}`;
                }
                return { success: false, error: errMsg };
            } catch (err) {
                const errMsg = err?.message || 'ファイルの変換またはアップロードに失敗しました。';
                if (statusEl) {
                    statusEl.style.color = '#c53030';
                    statusEl.textContent = `❌ ${errMsg}`;
                }
                return { success: false, error: errMsg };
            } finally {
                if (uploadFlyerBtn) {
                    uploadFlyerBtn.disabled = false;
                    uploadFlyerBtn.innerHTML = origHtml;
                }
            }
        };

        if (flyerFileInput) {
            flyerFileInput.addEventListener('change', () => {
                const f = flyerFileInput.files && flyerFileInput.files[0];
                const statusEl = document.getElementById('eventFlyerUploadStatus');
                const flyerBadge = document.getElementById('eventFlyerSummaryBadge');
                if (f) {
                    if (statusEl) {
                        statusEl.style.color = '#2b6cb0';
                        statusEl.textContent = `📎 選択中: ${f.name}（「ドライブへ保存」または下の「公開／更新」で自動保存されます）`;
                    }
                    if (flyerBadge) {
                        flyerBadge.textContent = '選択済み';
                        flyerBadge.classList.add('attached');
                    }
                }
            });
        }

        if (uploadFlyerBtn) {
            uploadFlyerBtn.addEventListener('click', async () => {
                const rawFile = flyerFileInput && flyerFileInput.files && flyerFileInput.files[0];
                if (!rawFile) {
                    alert('先にアップロードするPDFまたは画像ファイルを選択してください。');
                    return;
                }
                const result = await uploadSelectedFlyerFile(rawFile);
                if (result.success) {
                    showToast('チラシをGoogleドライブへアップロードしました');
                } else {
                    alert(result.error || 'アップロードに失敗しました。');
                }
            });
        }

        if (clearAttachBtn) {
            clearAttachBtn.addEventListener('click', () => {
                const fileInput = document.getElementById('eventFlyerFileInput');
                const urlEl = document.getElementById('eventAttachmentUrl');
                const nameEl = document.getElementById('eventAttachmentName');
                const typeEl = document.getElementById('eventAttachmentType');
                const statusEl = document.getElementById('eventFlyerUploadStatus');
                if (fileInput) fileInput.value = '';
                if (urlEl) urlEl.value = '';
                if (nameEl) nameEl.value = '';
                if (typeEl) typeEl.value = '';
                if (statusEl) {
                    statusEl.style.color = '#4a5568';
                    statusEl.textContent = '※ PDF・画像（iPhoneのHEICも可／8MBまで）に対応しています';
                }
                const flyerBadge = document.getElementById('eventFlyerSummaryBadge');
                if (flyerBadge) {
                    flyerBadge.textContent = '未添付';
                    flyerBadge.classList.remove('attached');
                }
            });
        }

        if (attachUrlInput) {
            attachUrlInput.addEventListener('input', () => {
                const nameEl = document.getElementById('eventAttachmentName');
                const typeEl = document.getElementById('eventAttachmentType');
                if (nameEl) nameEl.value = '';
                if (typeEl) typeEl.value = '';
                const flyerBadge = document.getElementById('eventFlyerSummaryBadge');
                if (flyerBadge) {
                    const hasUrl = !!attachUrlInput.value.trim();
                    flyerBadge.textContent = hasUrl ? '添付済み' : '未添付';
                    flyerBadge.classList.toggle('attached', hasUrl);
                }
            });
        }

        if (eventEditorForm) {
            eventEditorForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const startIdx = parseInt(document.getElementById('eventStartTime').value, 10);
                const endIdx = parseInt(document.getElementById('eventEndTime').value, 10);
                if (startIdx > endIdx) {
                    alert('終了時刻は開始時刻より後に設定してください。');
                    return;
                }

                const dateStr = document.getElementById('eventDate').value;
                const displayUntil = (document.getElementById('eventDisplayUntil')?.value || '').trim();
                const slots = computeEventSlots(startIdx, endIdx);
                const startTime = App.TIME_SLOTS[startIdx];
                const endTime = getSlotEndTime(App.TIME_SLOTS[endIdx]);
                const blockSlots = document.getElementById('eventBlockSlots').checked;

                // 既存の通常予約と重なる場合は事前に確認（掲示期間設定のお知らせは枠を停止しないため除外）
                if (blockSlots && !displayUntil) {
                    const dayRes = App.store.getReservations()[dateStr] || [];
                    const overlapRes = dayRes.filter(r => slots.includes(String(r.timeSlot).split(' - ')[0].trim()));
                    if (overlapRes.length > 0) {
                        const names = Array.from(new Set(overlapRes.map(r => r.name))).join('、');
                        if (!confirm(`選択した時間帯には既に ${names} さんの通常予約が入っています。\nこのままイベントを登録してもよろしいですか？（既存予約は自動削除されません）`)) {
                            return;
                        }
                    }
                }

                const existingId = document.getElementById('eventEditId').value || null;
                const existingObj = existingId ? App.store.getEvents().find(ev => ev.eventId === existingId) : null;

                const submitBtn = eventEditorForm.querySelector('button[type="submit"]');
                const origText = submitBtn.textContent;
                submitBtn.disabled = true;
                submitBtn.textContent = '保存中...';

                try {
                    // 未保存のチラシファイルが選択されたまま公開を押された場合、自動でドライブへ保存してから公開
                    const pendingFile = flyerFileInput && flyerFileInput.files && flyerFileInput.files[0];
                    if (pendingFile) {
                        submitBtn.textContent = 'チラシ保存中...';
                        const upRes = await uploadSelectedFlyerFile(pendingFile);
                        if (!upRes.success) {
                            alert('チラシの保存に失敗したため公開を中止しました。\n' + (upRes.error || ''));
                            return;
                        }
                        submitBtn.textContent = '保存中...';
                    }

                    const attachUrl = (document.getElementById('eventAttachmentUrl')?.value || '').trim();
                    const res = await App.api.saveEvent({
                        eventId: existingId || undefined,
                        createdAt: existingObj?.createdAt,
                        createdBy: existingObj?.createdBy,
                        date: dateStr,
                        displayUntil: (document.getElementById('eventDisplayUntil')?.value || '').trim(),
                        startTime,
                        endTime,
                        slots,
                        category: document.getElementById('eventCategory').value,
                        presetId: selectedPresetId || '',
                        title: document.getElementById('eventTitle').value.trim(),
                        badgeText: document.getElementById('eventBadgeText').value.trim() || getCategoryInfo(document.getElementById('eventCategory').value).name,
                        badgeColor: document.getElementById('eventBadgeColor').value,
                        location: document.getElementById('eventLocation').value.trim(),
                        targetAudience: document.getElementById('eventTargetAudience').value.trim(),
                        description: document.getElementById('eventDescription').value.trim(),
                        attachmentUrl: attachUrl,
                        attachmentName: attachUrl ? (document.getElementById('eventAttachmentName')?.value || '').trim() : '',
                        attachmentType: attachUrl ? (document.getElementById('eventAttachmentType')?.value || '').trim() : '',
                        capacity: parseInt(document.getElementById('eventCapacity').value || '0', 10) || 0,
                        allowRegistration: document.getElementById('eventAllowReg').checked,
                        blockSlots
                    });

                    if (res && res.success) {
                        if (eventEditorModal) eventEditorModal.classList.remove('show');
                        showToast(existingId ? 'イベントを更新しました' : 'イベントを作成しました');
                    } else {
                        alert(res?.error || 'イベントの保存に失敗しました。');
                    }
                } finally {
                    submitBtn.disabled = false;
                    submitBtn.textContent = origText;
                }
            });
        }

        // システム管理者専用の隠しトリガー（タイトルをダブルクリック or Alt+Shift+D）
        const editorTitleHeading = document.getElementById('eventEditorModalTitle');
        const secretNoticeBox = document.getElementById('eventAdminSecretNoticeBox');
        const hideSecretBtn = document.getElementById('hideSecretNoticeBoxBtn');
        const clearUntilBtn = document.getElementById('clearEventDisplayUntilBtn');
        const toggleSecretNoticeBox = (forceShow = null) => {
            if (!secretNoticeBox) return;
            const nextShow = forceShow !== null ? forceShow : (secretNoticeBox.style.display === 'none');
            secretNoticeBox.style.display = nextShow ? 'block' : 'none';
            if (nextShow) secretNoticeBox.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        };

        if (editorTitleHeading && secretNoticeBox) {
            editorTitleHeading.addEventListener('dblclick', () => {
                if (!App.state.isAdminMode) return;
                toggleSecretNoticeBox();
            });
        }
        if (hideSecretBtn) {
            hideSecretBtn.addEventListener('click', () => toggleSecretNoticeBox(false));
        }
        if (clearUntilBtn) {
            clearUntilBtn.addEventListener('click', () => {
                const el = document.getElementById('eventDisplayUntil');
                if (el) el.value = '';
            });
        }
        document.addEventListener('keydown', (e) => {
            if (e.altKey && e.shiftKey && e.key.toLowerCase() === 'd') {
                const modal = document.getElementById('eventEditorModal');
                if (modal && modal.classList.contains('show') && App.state.isAdminMode) {
                    e.preventDefault();
                    toggleSecretNoticeBox();
                }
            }
        });

        // ブラウザコンソールからの管理者コマンド（window.MiyamotoAdmin）
        global.MiyamotoAdmin = {
            openNoticeOptions: () => {
                toggleSecretNoticeBox(true);
                return '掲示終了期間オプションを表示しました';
            },
            listEvents: () => {
                const list = App.store.getEvents().map(ev => ({
                    eventId: ev.eventId,
                    title: ev.title,
                    date: ev.date,
                    displayUntil: ev.displayUntil || '(未設定)'
                }));
                console.table(list);
                return list;
            },
            setNoticeUntil: async (queryOrId, untilYMD = '') => {
                if (!App.state.isAdminMode) {
                    console.warn('管理者モードをONにしてから実行してください。');
                    return { success: false, error: '管理者モードが必要です' };
                }
                const q = String(queryOrId || '').trim();
                const events = App.store.getEvents();
                const target = events.find(e => e.eventId === q) || events.find(e => String(e.title || '').includes(q));
                if (!target) {
                    console.warn(`該当イベントが見つかりません: "${q}"（MiyamotoAdmin.listEvents() で確認できます）`);
                    return { success: false, error: 'イベントが見つかりません' };
                }
                const cleanUntil = untilYMD ? String(untilYMD).trim() : '';
                if (cleanUntil && !/^\d{4}-\d{2}-\d{2}$/.test(cleanUntil)) {
                    console.warn('日付は "YYYY-MM-DD" 形式で指定してください（例: "2026-12-20"）');
                    return { success: false, error: '日付形式エラー' };
                }
                const res = await App.api.saveEvent({ ...target, displayUntil: cleanUntil });
                if (res && res.success) {
                    showToast(cleanUntil
                        ? `「${target.title}」を ${cleanUntil} まで掲示設定にしました`
                        : `「${target.title}」の掲示終了日を解除しました`);
                    console.log('✅ 更新完了:', target.title, 'displayUntil =', cleanUntil || '(解除)');
                }
                return res;
            }
        };
    };

    App.events = {
        getPalette,
        getCategoryInfo,
        renderSidebarEvents,
        openEventDetailModal,
        refreshOpenEventDetailModal,
        openEventEditorModal,
        init
    };
})(window);
