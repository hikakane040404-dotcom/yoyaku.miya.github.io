// ==========================================================
// admin.js - 管理者機能（予約枠UI・一括登録・全予約・オーナー/学生管理・履歴・過去整理）
// ==========================================================
(function (global) {
    const App = (global.MiyamotoApp = global.MiyamotoApp || {});

    // 日別予約枠ドラフト状態
    let adminDraftState = {
        dateStr: null,
        originalSet: new Set(),
        draftSet: new Set(),
        bookedBySlot: {},
        lastSelectedByPeriod: {},
        canEdit: false
    };

    let showingPastReservations = false;
    let editingOwnerIndex = -1;
    let currentUserSortKey = 'count';
    let currentUserSortOrder = 'desc';
    let historySortKey = 'studentId';
    let historySortOrder = 'asc';

    const isDraftDirty = () => {
        if (adminDraftState.originalSet.size !== adminDraftState.draftSet.size) return true;
        for (const s of adminDraftState.draftSet) {
            if (!adminDraftState.originalSet.has(s)) return true;
        }
        return false;
    };

    const syncAdminDraftUI = () => {
        const adminTimeSlots = document.getElementById('adminTimeSlots');
        if (!adminTimeSlots) return;

        adminTimeSlots.querySelectorAll('.slot-chip').forEach(btn => {
            const slot = btn.dataset.slot;
            btn.classList.toggle('active', adminDraftState.draftSet.has(slot));
        });

        adminTimeSlots.querySelectorAll('.period-slot-card').forEach(card => {
            const period = App.CLASS_PERIODS.find(p => p.id === card.dataset.periodId);
            const pill = card.querySelector('.period-count-pill');
            if (period && pill) {
                const count = period.slots.filter(s => adminDraftState.draftSet.has(s)).length;
                pill.textContent = `${count}/${period.slots.length}`;
                pill.classList.toggle('has-open', count > 0);
            }
        });

        const summaryEl = document.getElementById('adminSelectedSlotsSummary');
        if (summaryEl) summaryEl.textContent = `選択中: ${adminDraftState.draftSet.size}枠`;

        const saveBar = document.getElementById('adminSlotsSaveBar');
        const dirtyText = document.getElementById('adminSlotsDirtyText');
        if (saveBar) {
            const dirty = adminDraftState.canEdit && isDraftDirty();
            saveBar.style.display = dirty ? 'flex' : 'none';
            if (dirty && dirtyText) {
                dirtyText.innerHTML = `<i class="fas fa-exclamation-circle"></i> 未保存の変更あり（選択中: ${adminDraftState.draftSet.size}枠）`;
            }
        }
    };

    const createReservationListItem = (res, dateStr, index, callback) => {
        const { escapeHtml, translateFormat, translateType } = App.utils;
        const li = document.createElement('li');
        li.className = 'reservation-item';
        li.style.cssText = 'display: flex; justify-content: space-between; align-items: flex-start; padding: 10px; border-bottom: 1px solid #edf2f7; cursor: pointer; transition: background 0.2s;';
        li.title = 'クリックして詳細を確認';

        li.addEventListener('mouseenter', () => { li.style.background = '#f7fafc'; });
        li.addEventListener('mouseleave', () => { li.style.background = 'transparent'; });

        li.innerHTML = `
            <div class="reservation-info" style="flex:1;">
                <span class="reservation-time" style="font-weight:bold; color:#2c5282;">${escapeHtml(res.timeSlot)}</span>
                <span style="font-weight:500;">${escapeHtml(res.name)} <span style="font-size:0.9em; color:#718096;">(${escapeHtml(res.studentId)})</span></span>
                <div style="font-size:0.8rem; color:#718096; margin-top:2px;">${escapeHtml(res.email || 'No Email')}</div>
                <div style="font-size:0.8rem; margin-top:4px;">
                    <span style="background:#e6fffa; color:#2c7a7b; padding:1px 6px; border-radius:4px; margin-right:4px;">${escapeHtml(translateFormat(res.format))}</span>
                    <span style="background:#fffaf0; color:#9c4221; padding:1px 6px; border-radius:4px;">${escapeHtml(translateType(res.type))}</span>
                    ${res.privacyType === 'open' ? '<span style="background:#feebc8; color:#744210; padding:1px 6px; border-radius:4px; margin-left:4px;">同席可</span>' : ''}
                </div>
            </div>
            <button class="delete-btn" style="margin-left: 10px; color: #e53e3e; background: none; border: 1px solid #fed7d7; padding: 4px 8px; border-radius: 4px; font-size: 0.8rem; cursor: pointer; white-space: nowrap;">削除</button>
        `;

        li.addEventListener('click', () => App.booking.showReservationDetails(res, dateStr));

        const delBtn = li.querySelector('.delete-btn');
        delBtn.addEventListener('mouseenter', () => { delBtn.style.background = '#fed7d7'; });
        delBtn.addEventListener('mouseleave', () => { delBtn.style.background = 'none'; });
        delBtn.addEventListener('click', (e) => {
            e.stopPropagation();
            if (confirm(`【確認】\n${res.name} さんの予約を削除してもよろしいですか？\nこの操作は取り消せません。`)) {
                const targetKey = res.timestamp || (res.timeSlot + res.name);
                App.booking.deleteReservation(dateStr, targetKey, callback);
            }
        });
        return li;
    };

    const renderAdminReservationsList = (dateStr) => {
        const adminReservationsList = document.getElementById('adminReservationsList');
        if (!adminReservationsList) return;
        adminReservationsList.innerHTML = '';

        const reservations = App.store.getReservations();
        const dayReservations = [...(reservations[dateStr] || [])];
        dayReservations.sort((a, b) => String(a.timeSlot).localeCompare(String(b.timeSlot)));

        if (dayReservations.length === 0) {
            adminReservationsList.innerHTML = '<li style="color:#aaa; font-style:italic;">予約はありません</li>';
            return;
        }

        const MAX_SHOW = 3;
        const hasMore = dayReservations.length > MAX_SHOW;

        dayReservations.forEach((res, index) => {
            const li = createReservationListItem(res, dateStr, index, () => {
                renderAdminReservationsList(dateStr);
            });
            if (index >= MAX_SHOW) {
                li.style.display = 'none';
                li.classList.add('admin-res-hidden');
            }
            adminReservationsList.appendChild(li);
        });

        if (hasMore) {
            const btnLi = document.createElement('li');
            btnLi.style.cssText = 'list-style:none; padding:0; border:none; background:none; text-align:center; margin-top:8px;';

            const showMoreBtn = document.createElement('button');
            showMoreBtn.textContent = `すべて表示 (${dayReservations.length}件)`;
            showMoreBtn.style.cssText = 'width:100%; padding:8px; background:#edf2f7; color:#4a5568; border:none; border-radius:4px; font-size:0.85rem; cursor:pointer; font-weight:bold; transition: background 0.2s;';
            showMoreBtn.addEventListener('mouseenter', () => { showMoreBtn.style.background = '#e2e8f0'; });
            showMoreBtn.addEventListener('mouseleave', () => { showMoreBtn.style.background = '#edf2f7'; });

            let expanded = false;
            showMoreBtn.addEventListener('click', () => {
                expanded = !expanded;
                adminReservationsList.querySelectorAll('.admin-res-hidden').forEach(item => {
                    item.style.display = expanded ? 'flex' : 'none';
                });
                showMoreBtn.textContent = expanded ? '折りたたむ' : `すべて表示 (${dayReservations.length}件)`;
            });

            btnLi.appendChild(showMoreBtn);
            adminReservationsList.appendChild(btnLi);
        }
    };

    // 管理者用 日別設定モーダル
    const openAdminModal = (dateObj, dateStr) => {
        const adminDayModal = document.getElementById('adminDayModal');
        const adminDateTitle = document.getElementById('adminDateTitle');
        const adminTimeSlots = document.getElementById('adminTimeSlots');
        const dailyBatchStartTime = document.getElementById('dailyBatchStartTime');
        const dailyBatchEndTime = document.getElementById('dailyBatchEndTime');
        const dailyBatchApplyBtn = document.getElementById('dailyBatchApplyBtn');
        if (!adminDayModal || !adminDateTitle || !adminTimeSlots) return;

        const { toLocalYMD, getSlotEndTime, showToast } = App.utils;

        adminDateTitle.textContent = `${dateObj.getMonth() + 1}月${dateObj.getDate()} 日の設定`;
        adminDateTitle.dataset.date = dateStr;
        adminTimeSlots.innerHTML = '';

        const openSlotsMap = App.store.getOpenSlots();
        const daysOpenRaw = openSlotsMap[dateStr] || [];
        const reservations = App.store.getReservations();
        const daysReservations = reservations[dateStr] || [];

        const bookedBySlot = {};
        daysReservations.forEach(r => {
            const s = String(r.timeSlot).split(' - ')[0].trim();
            if (!bookedBySlot[s]) bookedBySlot[s] = [];
            if (!bookedBySlot[s].includes(r.name)) bookedBySlot[s].push(r.name);
        });

        const initialSet = new Set();
        App.TIME_SLOTS.forEach(slot => {
            if (daysOpenRaw.some(openSlot => openSlot === slot || String(openSlot).startsWith(slot + ' '))) {
                initialSet.add(slot);
            }
        });

        const curAdmin = App.state.currentAdminUser;
        const canEdit = !curAdmin || curAdmin.status === 'faculty' || curAdmin.status === 'admin';

        adminDraftState = {
            dateStr,
            originalSet: new Set(initialSet),
            draftSet: new Set(initialSet),
            bookedBySlot,
            lastSelectedByPeriod: {},
            canEdit
        };

        const dailyBatchBox = document.getElementById('dailyBatchControlsBox');
        if (canEdit && dailyBatchStartTime && dailyBatchEndTime) {
            dailyBatchStartTime.innerHTML = '';
            dailyBatchEndTime.innerHTML = '';
            if (dailyBatchApplyBtn) {
                dailyBatchApplyBtn.disabled = false;
                dailyBatchApplyBtn.style.opacity = '1';
            }
            App.TIME_SLOTS.forEach((slot, index) => {
                const optStart = document.createElement('option');
                optStart.value = index;
                optStart.textContent = slot;
                if (slot === '12:50') optStart.selected = true;
                dailyBatchStartTime.appendChild(optStart);

                const optEnd = document.createElement('option');
                optEnd.value = index;
                optEnd.textContent = getSlotEndTime(slot);
                if (slot === '16:10') optEnd.selected = true;
                dailyBatchEndTime.appendChild(optEnd);
            });
            if (dailyBatchBox) dailyBatchBox.style.display = 'block';
        } else if (dailyBatchBox) {
            dailyBatchBox.style.display = 'none';
        }

        // クイック操作バー
        const toolsBar = document.createElement('div');
        toolsBar.className = 'slot-tools-bar';

        if (!canEdit) {
            toolsBar.innerHTML = '<div style="color:#4a5568; font-size:0.84rem;"><i class="fas fa-lock"></i> 教員・管理者のみ予約枠を変更できます</div>';
        } else {
            const row1 = document.createElement('div');
            row1.className = 'slot-tools-row';
            row1.style.justifyContent = 'space-between';

            const leftBtns = document.createElement('div');
            leftBtns.className = 'slot-tools-row';

            const copyLastWeekBtn = document.createElement('button');
            copyLastWeekBtn.type = 'button';
            copyLastWeekBtn.className = 'slot-tool-btn accent';
            copyLastWeekBtn.innerHTML = '<i class="fas fa-copy"></i> 先週の同曜日をコピー';
            copyLastWeekBtn.addEventListener('click', () => {
                const parts = dateStr.split('-').map(Number);
                const prevWeekDate = new Date(parts[0], parts[1] - 1, parts[2] - 7);
                const prevStr = toLocalYMD(prevWeekDate);
                const prevSlots = App.store.getOpenSlots()[prevStr] || [];
                if (prevSlots.length === 0) {
                    showToast(`先週（${prevStr}）には設定された枠がありませんでした`);
                    return;
                }
                const nextSet = new Set();
                App.TIME_SLOTS.forEach(s => {
                    if (prevSlots.some(p => p === s || String(p).startsWith(s + ' '))) nextSet.add(s);
                });
                adminDraftState.draftSet = nextSet;
                syncAdminDraftUI();
                showToast(`先週（${prevStr}）の ${nextSet.size}枠 を読み込みました。「この日の枠を保存」で確定してください`);
            });
            leftBtns.appendChild(copyLastWeekBtn);

            const clearBtn = document.createElement('button');
            clearBtn.type = 'button';
            clearBtn.className = 'slot-tool-btn danger';
            clearBtn.innerHTML = '<i class="fas fa-eraser"></i> すべて解除';
            clearBtn.addEventListener('click', () => {
                const bookedCount = Object.keys(bookedBySlot).length;
                const msg = bookedCount > 0
                    ? `この日には既に ${bookedCount}枠 に予約が入っています。\nすべての枠を解除してもよろしいですか？`
                    : 'この日の選択をすべて解除しますか？';
                if (!confirm(msg)) return;
                adminDraftState.draftSet = new Set();
                syncAdminDraftUI();
            });
            leftBtns.appendChild(clearBtn);
            row1.appendChild(leftBtns);

            const dateConfig = App.store.getDateConfig();
            const currentConfig = dateConfig[dateStr] || {};
            const isAllowed = currentConfig.allowSameDay !== false;
            const sameDayLabel = document.createElement('label');
            sameDayLabel.style.cssText = 'display:inline-flex; align-items:center; gap:6px; font-size:0.8rem; font-weight:600; color:#2d3748; cursor:pointer;';
            sameDayLabel.innerHTML = '<input type="checkbox" id="adminSameDayToggle" style="width:auto;"> 当日予約を許可';
            const sameDayCheckbox = sameDayLabel.querySelector('#adminSameDayToggle');
            sameDayCheckbox.checked = isAllowed;
            sameDayCheckbox.addEventListener('change', () => {
                if (!dateConfig[dateStr]) dateConfig[dateStr] = {};
                dateConfig[dateStr].allowSameDay = sameDayCheckbox.checked;
                App.api.saveDateConfig(dateConfig, dateStr);
                showToast(sameDayCheckbox.checked ? '当日予約を許可しました' : '当日予約を不可にしました');
            });
            row1.appendChild(sameDayLabel);
            toolsBar.appendChild(row1);
        }
        adminTimeSlots.appendChild(toolsBar);

        // 時限ごとのチップカード
        App.CLASS_PERIODS.forEach(period => {
            const card = document.createElement('div');
            card.className = 'period-slot-card';
            card.dataset.periodId = period.id;

            const header = document.createElement('div');
            header.className = 'period-slot-header';

            const titleWrap = document.createElement('div');
            titleWrap.className = 'period-slot-title';
            titleWrap.innerHTML = `
                <span>${period.name}</span>
                <span class="period-slot-time">${period.start}〜${period.end}</span>
                <span class="period-count-pill">0/${period.slots.length}</span>
            `;
            header.appendChild(titleWrap);

            if (canEdit) {
                const quickWrap = document.createElement('div');
                quickWrap.className = 'period-quick-actions';

                const allOnBtn = document.createElement('button');
                allOnBtn.type = 'button';
                allOnBtn.className = 'period-quick-btn';
                allOnBtn.textContent = '全ON';
                allOnBtn.addEventListener('click', () => {
                    period.slots.forEach(s => adminDraftState.draftSet.add(s));
                    syncAdminDraftUI();
                });

                const applyIntervalFromAnchor = (step, labelText) => {
                    let startIdx = 0;
                    const lastSlot = adminDraftState.lastSelectedByPeriod[period.id];
                    if (lastSlot && adminDraftState.draftSet.has(lastSlot)) {
                        const foundLast = period.slots.indexOf(lastSlot);
                        if (foundLast !== -1) startIdx = foundLast;
                    } else {
                        const firstSelected = period.slots.findIndex(s => adminDraftState.draftSet.has(s));
                        if (firstSelected !== -1) startIdx = firstSelected;
                    }

                    for (let idx = startIdx; idx < period.slots.length; idx++) {
                        const s = period.slots[idx];
                        if ((idx - startIdx) % step === 0) adminDraftState.draftSet.add(s);
                        else if (!bookedBySlot[s]) adminDraftState.draftSet.delete(s);
                    }
                    syncAdminDraftUI();
                    showToast(`${period.slots[startIdx]} を起点に「${labelText}」で選択しました`);
                };

                const gap10Btn = document.createElement('button');
                gap10Btn.type = 'button';
                gap10Btn.className = 'period-quick-btn interval';
                gap10Btn.textContent = '10分空け';
                gap10Btn.title = '選んだ枠（未選択なら先頭）を起点に1枠飛ばし（10分休憩）で選択';
                gap10Btn.addEventListener('click', () => applyIntervalFromAnchor(2, '10分空け'));

                const gap20Btn = document.createElement('button');
                gap20Btn.type = 'button';
                gap20Btn.className = 'period-quick-btn interval';
                gap20Btn.textContent = '20分空け';
                gap20Btn.title = '選んだ枠（未選択なら先頭）を起点に2枠飛ばし（20分休憩）で選択';
                gap20Btn.addEventListener('click', () => applyIntervalFromAnchor(3, '20分空け'));

                const allOffBtn = document.createElement('button');
                allOffBtn.type = 'button';
                allOffBtn.className = 'period-quick-btn';
                allOffBtn.textContent = '全OFF';
                allOffBtn.addEventListener('click', () => {
                    const bookedInPeriod = period.slots.filter(s => bookedBySlot[s]);
                    if (bookedInPeriod.length > 0) {
                        if (!confirm(`${period.name}には既に予約済みの枠（${bookedInPeriod.join(', ')}）があります。\n本当にすべて解除しますか？`)) return;
                    }
                    period.slots.forEach(s => adminDraftState.draftSet.delete(s));
                    delete adminDraftState.lastSelectedByPeriod[period.id];
                    syncAdminDraftUI();
                });

                quickWrap.appendChild(allOnBtn);
                quickWrap.appendChild(gap10Btn);
                quickWrap.appendChild(gap20Btn);
                quickWrap.appendChild(allOffBtn);
                header.appendChild(quickWrap);
            }

            card.appendChild(header);

            const grid = document.createElement('div');
            grid.className = 'period-chips-grid';

            period.slots.forEach(slot => {
                const chip = document.createElement('button');
                chip.type = 'button';
                chip.className = 'slot-chip';
                chip.dataset.slot = slot;
                chip.disabled = !canEdit;

                const bookers = bookedBySlot[slot];
                if (bookers && bookers.length > 0) {
                    chip.classList.add('has-booking');
                    chip.title = `予約あり: ${bookers.join(', ')}`;
                    chip.innerHTML = `${slot}<i class="fas fa-lock chip-lock"></i>`;
                } else {
                    chip.textContent = slot;
                }

                chip.addEventListener('click', () => {
                    if (!canEdit) return;
                    if (adminDraftState.draftSet.has(slot)) {
                        if (bookers && bookers.length > 0) {
                            if (!confirm(`${slot} には ${bookers.join(', ')} さんの予約が入っています。\n本当にこの枠を閉じますか？`)) return;
                        }
                        adminDraftState.draftSet.delete(slot);
                        if (adminDraftState.lastSelectedByPeriod[period.id] === slot) {
                            delete adminDraftState.lastSelectedByPeriod[period.id];
                        }
                    } else {
                        adminDraftState.draftSet.add(slot);
                        adminDraftState.lastSelectedByPeriod[period.id] = slot;
                    }
                    syncAdminDraftUI();
                });

                grid.appendChild(chip);
            });

            card.appendChild(grid);
            adminTimeSlots.appendChild(card);
        });

        syncAdminDraftUI();
        renderAdminReservationsList(dateStr);
        adminDayModal.classList.add('show');
    };

    // 全予約一覧
    const renderAllReservations = () => {
        const allReservationsList = document.getElementById('allReservationsList');
        if (!allReservationsList) return;
        allReservationsList.innerHTML = '';

        const { toLocalYMD } = App.utils;
        const reservations = App.store.getReservations();
        let allRes = [];

        Object.keys(reservations).forEach(dateStr => {
            (reservations[dateStr] || []).forEach((res, index) => {
                allRes.push({ ...res, dateStr, originalIndex: index });
            });
        });

        const todayStr = toLocalYMD(new Date());
        allRes = showingPastReservations
            ? allRes.filter(r => r.dateStr < todayStr)
            : allRes.filter(r => r.dateStr >= todayStr);

        allRes.sort((a, b) => {
            const ta = new Date(a.dateStr + ' ' + String(a.timeSlot).split(' - ')[0]);
            const tb = new Date(b.dateStr + ' ' + String(b.timeSlot).split(' - ')[0]);
            return showingPastReservations ? tb - ta : ta - tb;
        });

        if (allRes.length === 0) {
            allReservationsList.innerHTML = '<li style="color:#aaa; font-style:italic;">予約はありません</li>';
            return;
        }

        let lastDate = '';
        allRes.forEach(res => {
            if (res.dateStr !== lastDate) {
                lastDate = res.dateStr;
                const parts = res.dateStr.split('-').map(Number);
                const d = parts.length === 3 ? new Date(parts[0], parts[1] - 1, parts[2]) : new Date(res.dateStr);
                const dayName = App.WEEKDAYS[d.getDay()];

                const dateHeader = document.createElement('div');
                dateHeader.style.cssText = 'background:#edf2f7; padding:6px 10px; margin-top:12px; margin-bottom:6px; border-radius:4px; font-weight:700; color:#2d3748; font-size:0.95rem; border-left:4px solid var(--color-primary);';
                dateHeader.textContent = `${res.dateStr} (${dayName})`;
                allReservationsList.appendChild(dateHeader);
            }

            const currentReservations = App.store.getReservations();
            const idx = (currentReservations[res.dateStr] || []).findIndex(r => r.timestamp === res.timestamp);
            if (idx !== -1) {
                const li = createReservationListItem(res, res.dateStr, idx, () => renderAllReservations());
                li.style.marginLeft = '0.5rem';
                allReservationsList.appendChild(li);
            }
        });
    };

    // オーナー管理
    const cancelEditOwner = () => {
        const addOwnerForm = document.getElementById('addOwnerForm');
        editingOwnerIndex = -1;
        if (addOwnerForm) {
            addOwnerForm.reset();
            const submitBtn = addOwnerForm.querySelector('button[type="submit"]');
            if (submitBtn) {
                submitBtn.textContent = '追加する';
                submitBtn.style.background = '';
            }
        }
        const notifyEl = document.getElementById('ownerNotify');
        if (notifyEl) notifyEl.checked = true;
        const ownerPwdInput = document.getElementById('ownerPassword');
        if (ownerPwdInput) {
            ownerPwdInput.required = true;
            ownerPwdInput.placeholder = 'パスワード (ログイン用)';
        }
        const cancelBtn = document.getElementById('cancelOwnerEditBtn');
        if (cancelBtn) cancelBtn.style.display = 'none';
    };

    const startEditOwner = (index, owner) => {
        const addOwnerForm = document.getElementById('addOwnerForm');
        const ownerManagementModal = document.getElementById('ownerManagementModal');
        editingOwnerIndex = index;

        document.getElementById('ownerName').value = owner.name;
        document.getElementById('ownerStatus').value = owner.status;
        document.getElementById('ownerEmail').value = owner.email;
        const ownerPwdInput = document.getElementById('ownerPassword');
        if (ownerPwdInput) {
            ownerPwdInput.value = '';
            ownerPwdInput.required = false;
            ownerPwdInput.placeholder = '変更する場合のみ入力（空欄で維持）';
        }
        document.getElementById('ownerNotify').checked = owner.notify !== false;

        if (addOwnerForm) {
            const submitBtn = addOwnerForm.querySelector('button[type="submit"]');
            submitBtn.textContent = '更新する';
            submitBtn.style.background = '#3182ce';

            let cancelBtn = document.getElementById('cancelOwnerEditBtn');
            if (!cancelBtn) {
                cancelBtn = document.createElement('button');
                cancelBtn.id = 'cancelOwnerEditBtn';
                cancelBtn.type = 'button';
                cancelBtn.textContent = 'キャンセル';
                cancelBtn.style.cssText = 'padding:0.5rem; font-size:0.9rem; background:#718096; color:white; border:none; border-radius:4px; margin-left:10px; cursor:pointer;';
                cancelBtn.addEventListener('click', cancelEditOwner);
                const actionsEl = addOwnerForm.querySelector('.actions');
                if (actionsEl) actionsEl.appendChild(cancelBtn);
                else submitBtn.parentNode.insertBefore(cancelBtn, submitBtn.nextSibling);
            }
            cancelBtn.style.display = 'inline-block';
        }
        if (ownerManagementModal) {
            const mc = ownerManagementModal.querySelector('.modal-content');
            if (mc) mc.scrollTop = 0;
        }
    };

    const renderOwnerList = () => {
        const ownerList = document.getElementById('ownerList');
        if (!ownerList) return;
        ownerList.innerHTML = '';

        const { escapeHtml, translateStatus, showSyncing, showToast } = App.utils;
        const owners = App.store.getOwners();
        if (owners.length === 0) {
            ownerList.innerHTML = '<li style="color:#aaa; font-style:italic;">登録されたオーナーはいません</li>';
            return;
        }

        const curAdmin = App.state.currentAdminUser;
        const hasFullAccess = !curAdmin || curAdmin.status === 'faculty' || curAdmin.status === 'admin';

        owners.forEach((owner, index) => {
            const li = document.createElement('li');
            li.className = 'reservation-item';

            const isSelf = curAdmin && owner.email === curAdmin.email && owner.name === curAdmin.name;
            const canEdit = hasFullAccess || isSelf;
            const canDelete = hasFullAccess;

            let buttonsHtml = '';
            if (canEdit) buttonsHtml += '<button class="owner-action-btn edit"><i class="fas fa-edit"></i> 編集</button>';
            if (canDelete) buttonsHtml += '<button class="owner-action-btn delete"><i class="fas fa-trash-alt"></i> 削除</button>';

            li.innerHTML = `
                <div class="reservation-info">
                    <span style="font-weight:600; color:var(--color-primary);">${escapeHtml(owner.name)}</span>
                    <span style="font-size:0.85em; background:#edf2f7; padding:2px 6px; border-radius:4px; margin-left:6px;">${escapeHtml(translateStatus(owner.status))}</span><br>
                    <span style="font-size:0.85em; color:#666;">${escapeHtml(owner.email)}</span>
                    ${owner.notify
                        ? '<span style="font-size:0.8em; color:var(--color-success); margin-left:4px;"><i class="fas fa-bell"></i> 通知ON</span>'
                        : '<span style="font-size:0.8em; color:#a0aec0; margin-left:4px;"><i class="fas fa-bell-slash"></i> 通知OFF</span>'}
                </div>
                <div class="reservation-actions">${buttonsHtml}</div>
            `;

            if (canDelete) {
                const delBtn = li.querySelector('.owner-action-btn.delete');
                if (delBtn) {
                    delBtn.addEventListener('click', async () => {
                        if (!confirm(`${owner.name} さんを削除してもよろしいですか？`)) return;
                        showSyncing('オーナーを削除中...');
                        try {
                            const res = await App.api.deleteOwner(index);
                            if (res && res.success) {
                                App.store.setOwners(res.updatedOwners || []);
                                renderOwnerList();
                                showToast(`${owner.name} さんを削除しました`);
                            } else {
                                alert('削除に失敗しました: ' + (res?.error || '不明なエラー'));
                            }
                        } catch (err) {
                            alert('通信エラーのため削除できませんでした。');
                        }
                    });
                }
            }

            if (canEdit) {
                const editBtn = li.querySelector('.owner-action-btn.edit');
                if (editBtn) editBtn.addEventListener('click', () => startEditOwner(index, owner));
            }

            ownerList.appendChild(li);
        });
    };

    // 学生ユーザー管理
    const renderUserList = () => {
        const userManagementList = document.getElementById('userManagementList');
        if (!userManagementList) return;
        userManagementList.innerHTML = '';

        const users = App.store.getUsers();
        if (users.length === 0) {
            userManagementList.innerHTML = '<li style="text-align:center; color:#718096; padding:1rem;">登録ユーザーはいません</li>';
            return;
        }

        const reservations = App.store.getReservations();
        const userStats = {};
        Object.values(reservations).forEach(dayList => {
            (dayList || []).forEach(res => {
                const sid = res.studentId;
                userStats[sid] = (userStats[sid] || 0) + 1;
            });
        });

        const usersWithCount = users.map(u => ({
            ...u,
            reservationCount: userStats[u.studentId] || 0
        }));

        usersWithCount.sort((a, b) => {
            let valA = a[currentUserSortKey === 'count' ? 'reservationCount' : currentUserSortKey];
            let valB = b[currentUserSortKey === 'count' ? 'reservationCount' : currentUserSortKey];
            if (valA === undefined || valA === null) valA = '';
            if (valB === undefined || valB === null) valB = '';

            let comparison = 0;
            if (currentUserSortKey === 'grade') {
                comparison = (App.GRADE_WEIGHT[valA] || 99) - (App.GRADE_WEIGHT[valB] || 99);
            } else if (typeof valA === 'number' && typeof valB === 'number') {
                comparison = valA - valB;
            } else {
                comparison = String(valA).localeCompare(String(valB));
            }
            return currentUserSortOrder === 'asc' ? comparison : -comparison;
        });

        usersWithCount.forEach(user => {
            const li = document.createElement('li');
            li.className = 'user-list-grid user-list-item';

            const nameDiv = document.createElement('div');
            nameDiv.textContent = user.name;
            nameDiv.style.fontWeight = '500';

            const idDiv = document.createElement('div');
            idDiv.textContent = user.studentId;

            const gradeDiv = document.createElement('div');
            gradeDiv.textContent = App.GRADE_DISPLAY[user.grade] || '-';
            gradeDiv.style.textAlign = 'center';

            const emailDiv = document.createElement('div');
            emailDiv.textContent = user.email;
            emailDiv.className = 'user-email-col';

            const countDiv = document.createElement('div');
            countDiv.innerHTML = `<span style="background:#ebf8ff; color:#2b6cb0; padding:2px 8px; border-radius:12px; font-weight:bold;">${user.reservationCount}件</span>`;
            countDiv.style.textAlign = 'center';

            const actionDiv = document.createElement('div');
            actionDiv.style.textAlign = 'center';
            const deleteBtn = document.createElement('button');
            deleteBtn.innerHTML = '<i class="fas fa-trash-alt"></i>';
            deleteBtn.className = 'delete-btn';
            deleteBtn.style.cssText = 'color:#e53e3e; padding:4px 8px;';
            deleteBtn.onclick = () => {
                if (!confirm(`${user.name} (${user.studentId}) を削除してもよろしいですか？`)) return;
                App.api.deleteUser(user.studentId, user.uid || null).then(result => {
                    if (result && result.success && result.updatedUsers) {
                        App.store.setUsers(result.updatedUsers);
                    }
                }).catch(err => console.error(err));

                const updatedUsers = App.store.getUsers().filter(u => String(u.studentId) !== String(user.studentId));
                App.store.setUsers(updatedUsers);
                li.remove();
                App.utils.showToast(`${user.name} を削除しました`);
            };
            actionDiv.appendChild(deleteBtn);

            li.appendChild(nameDiv);
            li.appendChild(idDiv);
            li.appendChild(gradeDiv);
            li.appendChild(emailDiv);
            li.appendChild(countDiv);
            li.appendChild(actionDiv);
            userManagementList.appendChild(li);
        });

        document.querySelectorAll('.sortable-header').forEach(header => {
            const key = header.dataset.sort;
            const icon = header.querySelector('i');
            if (key === currentUserSortKey) {
                header.style.color = 'var(--color-primary)';
                if (icon) icon.className = currentUserSortOrder === 'asc' ? 'fas fa-sort-up' : 'fas fa-sort-down';
            } else {
                header.style.color = '';
                if (icon) icon.className = 'fas fa-sort';
            }
        });
    };

    // 学生履歴モーダル
    const renderStudentHistory = (studentId) => {
        const historyContent = document.getElementById('studentHistoryContent');
        const futureContent = document.getElementById('studentFutureContent');
        const futureSection = document.getElementById('studentFutureSection');
        if (!historyContent) return;

        const { escapeHtml, translateFormat, translateType, createNoteHtml } = App.utils;

        historyContent.innerHTML = '';
        if (futureContent) futureContent.innerHTML = '';
        if (futureSection) futureSection.style.display = 'none';

        if (!studentId) {
            historyContent.innerHTML = '<div style="text-align:center; color:#718096; padding:20px;">学生を選択すると情報が表示されます</div>';
            return;
        }

        const reservations = App.store.getReservations() || {};
        const allReservations = [];
        Object.keys(reservations).forEach(dateStr => {
            const dayList = reservations[dateStr];
            if (Array.isArray(dayList)) {
                dayList.forEach(r => {
                    if (String(r.studentId) === String(studentId)) {
                        allReservations.push({ ...r, date: dateStr });
                    }
                });
            }
        });

        if (allReservations.length === 0) {
            historyContent.innerHTML = '<div style="text-align:center; padding:20px;">この学生の予約データはありません。</div>';
            return;
        }

        const now = new Date();
        const futureList = [];
        const pastList = [];

        allReservations.forEach(r => {
            const startTimeStr = String(r.timeSlot).split(' - ')[0];
            const rDateParts = r.date.split('-');
            if (rDateParts.length === 3) {
                const rDateTime = new Date(Number(rDateParts[0]), Number(rDateParts[1]) - 1, Number(rDateParts[2]));
                const timeParts = startTimeStr.split(':');
                if (timeParts.length === 2) rDateTime.setHours(Number(timeParts[0]), Number(timeParts[1]));
                if (rDateTime >= now) futureList.push(r);
                else pastList.push(r);
            } else {
                pastList.push(r);
            }
        });

        futureList.sort((a, b) => new Date(a.date) - new Date(b.date));
        pastList.sort((a, b) => new Date(b.date) - new Date(a.date));

        const createCard = (r, isFuture = false) => {
            const dateObj = new Date(r.date.replace(/-/g, '/'));
            const dayName = App.WEEKDAYS[dateObj.getDay()];
            const dateDisplay = `${dateObj.getFullYear()}/${dateObj.getMonth() + 1}/${dateObj.getDate()}(${dayName})`;
            const styleBorder = isFuture ? 'border-left: 5px solid #3182ce;' : '';
            const bg = isFuture ? '#ebf8ff' : 'white';
            const safeData = encodeURIComponent(JSON.stringify(r));

            return `
                <div style="background:${bg}; border:1px solid #e2e8f0; border-radius:8px; padding:1rem; margin-bottom:1rem; box-shadow:0 1px 2px rgba(0,0,0,0.05); ${styleBorder} position:relative;">
                    <button class="open-detail-trigger" data-res="${safeData}" data-date="${escapeHtml(r.date)}"
                        style="position:absolute; top:10px; right:10px; background:white; border:1px solid #cbd5e0; color:#4a5568; border-radius:4px; padding:4px 10px; cursor:pointer; font-size:0.8rem; box-shadow:0 1px 2px rgba(0,0,0,0.05); z-index:5;">
                        <i class="fas fa-edit"></i> 詳細・編集
                    </button>
                    <div style="display:flex; flex-direction:column; gap:4px; margin-bottom:0.5rem; border-bottom:1px solid #edf2f7; padding-bottom:0.8rem; padding-right:110px;">
                        <div style="font-weight:bold; color:#2b6cb0; font-size:1.05rem;">
                            ${escapeHtml(dateDisplay)} <span style="margin-left:8px;">${escapeHtml(r.timeSlot)}</span>
                        </div>
                        <div style="font-size:0.9rem; color:#4a5568;">
                            <span style="font-weight:bold; color:#2d3748; margin-right:6px;">[${escapeHtml(translateFormat(r.format))}]</span>
                            <span>${escapeHtml(translateType(r.type))}</span>
                        </div>
                    </div>
                    <div style="font-size:0.9rem; margin-bottom:0.5rem;">
                        <strong>備考:</strong> ${escapeHtml(r.remarks) || 'なし'}
                    </div>
                    <div style="display:grid; gap:10px; margin-top:10px;">
                        ${createNoteHtml('学生メモ', r.noteStudent, '#f7fafc', '#cbd5e0', '#718096')}
                        ${createNoteHtml('共有議事録・フィードバック', r.noteShared, '#fffaf0', '#ed8936', '#dd6b20')}
                        ${createNoteHtml('教員メモ (非公開)', r.noteFaculty, '#fff5f5', '#fc8181', '#e53e3e')}
                    </div>
                </div>
            `;
        };

        if (futureList.length > 0 && futureContent && futureSection) {
            futureSection.style.display = 'block';
            futureContent.innerHTML = futureList.map(r => createCard(r, true)).join('');
        }

        historyContent.innerHTML = pastList.length > 0
            ? '<div class="history-timeline">' + pastList.map(r => createCard(r, false)).join('') + '</div>'
            : '<div style="text-align:center; padding:10px; color:#a0aec0;">過去の履歴はありません。</div>';

        const container = document.getElementById('studentInfoContainer');
        if (container) {
            container.querySelectorAll('.open-detail-trigger').forEach(btn => {
                btn.onclick = (e) => {
                    e.stopPropagation();
                    try {
                        const rData = JSON.parse(decodeURIComponent(btn.getAttribute('data-res')));
                        const dateStr = btn.getAttribute('data-date');
                        App.booking.showReservationDetails(rData, dateStr);

                        const checkClose = setInterval(() => {
                            const modal = document.getElementById('reservationDetailsModal');
                            if (modal && !modal.classList.contains('show')) {
                                clearInterval(checkClose);
                                const activeItem = document.querySelector('#studentListSidebar li.active');
                                if (activeItem) {
                                    const idDiv = activeItem.querySelectorAll('div')[1];
                                    if (idDiv) setTimeout(() => renderStudentHistory(idDiv.textContent), 100);
                                }
                            }
                        }, 500);
                    } catch (err) {
                        console.error('Error opening details', err);
                    }
                };
            });

            container.querySelectorAll('.toggle-note-btn').forEach(btn => {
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

    const openStudentHistoryModal = () => {
        const modal = document.getElementById('studentHistoryModal');
        const content = document.getElementById('studentHistoryContent');
        const sidebarList = document.getElementById('studentListSidebar');
        const adminMenuModal = document.getElementById('adminMenuModal');
        if (!modal || !sidebarList) return;

        const { escapeHtml } = App.utils;
        sidebarList.innerHTML = '';

        const reservations = App.store.getReservations() || {};
        const users = App.store.getUsers() || [];
        const studentMap = new Map();

        users.forEach(u => {
            if (u.studentId) {
                studentMap.set(String(u.studentId), { name: u.name, grade: u.grade || 'Other', lastDate: '' });
            }
        });
        Object.values(reservations).forEach(dayList => {
            if (!Array.isArray(dayList)) return;
            dayList.forEach(r => {
                const sid = String(r.studentId || '');
                if (sid && r.name && !studentMap.has(sid)) {
                    studentMap.set(sid, { name: r.name, grade: 'Other', lastDate: r.timestamp || '' });
                }
            });
        });

        const studentList = Array.from(studentMap.entries()).map(([id, info]) => ({ id, ...info }));
        studentList.sort((a, b) => {
            let valA = a[historySortKey === 'studentId' ? 'id' : historySortKey];
            let valB = b[historySortKey === 'studentId' ? 'id' : historySortKey];
            if (historySortKey === 'grade') {
                valA = App.GRADE_WEIGHT[valA] || 99;
                valB = App.GRADE_WEIGHT[valB] || 99;
            }
            const cmp = (typeof valA === 'number' && typeof valB === 'number')
                ? valA - valB
                : String(valA).localeCompare(String(valB));
            return historySortOrder === 'asc' ? cmp : -cmp;
        });

        if (studentList.length === 0) {
            sidebarList.innerHTML = '<div style="padding:10px; color:#aaa; font-size:0.9rem;">学生が見つかりません</div>';
        }

        studentList.forEach(student => {
            const li = document.createElement('li');
            li.style.cssText = 'padding:10px; cursor:pointer; border-bottom:1px solid #f7fafc; transition:background 0.2s; font-size:0.9rem; position:relative;';

            const gradeBadge = student.grade && student.grade !== 'Other'
                ? `<span style="font-size:0.65rem; background:#edf2f7; padding:2px 4px; border-radius:4px; margin-left:4px; color:#4a5568;">${escapeHtml(student.grade)}</span>`
                : '';

            li.innerHTML = `
                <div style="font-weight:bold; color:#2d3748;">${escapeHtml(student.name)}${gradeBadge}</div>
                <div style="font-size:0.8rem; color:#718096;">${escapeHtml(student.id)}</div>
            `;

            li.addEventListener('mouseenter', () => { if (!li.classList.contains('active')) li.style.background = '#ebf8ff'; });
            li.addEventListener('mouseleave', () => { if (!li.classList.contains('active')) li.style.background = 'transparent'; });
            li.addEventListener('click', () => {
                Array.from(sidebarList.children).forEach(child => {
                    child.classList.remove('active');
                    child.style.background = 'transparent';
                    child.style.borderLeft = 'none';
                });
                li.classList.add('active');
                li.style.background = '#ebf8ff';
                li.style.borderLeft = '3px solid #3182ce';
                renderStudentHistory(student.id);
            });

            sidebarList.appendChild(li);
        });

        document.querySelectorAll('.student-sort-btn').forEach(btn => {
            const key = btn.dataset.key;
            const icon = btn.querySelector('i');
            if (key === historySortKey) {
                btn.style.color = '#3182ce';
                btn.style.fontWeight = 'bold';
                if (icon) icon.className = historySortOrder === 'asc' ? 'fas fa-sort-up' : 'fas fa-sort-down';
            } else {
                btn.style.color = '';
                btn.style.fontWeight = '';
                if (icon) icon.className = 'fas fa-sort';
            }
        });

        const searchInput = document.getElementById('studentSearchInput');
        if (searchInput) {
            searchInput.value = '';
            searchInput.oninput = () => {
                const term = searchInput.value.toLowerCase();
                Array.from(sidebarList.children).forEach(li => {
                    li.style.display = li.textContent.toLowerCase().includes(term) ? 'block' : 'none';
                });
            };
        }

        if (content) content.innerHTML = '<div style="text-align:center; color:#718096; padding:20px; margin-top:2rem;"><i class="fas fa-arrow-left"></i> 左のリストから学生を選択してください</div>';
        const futureContent = document.getElementById('studentFutureContent');
        const futureSection = document.getElementById('studentFutureSection');
        if (futureContent) futureContent.innerHTML = '';
        if (futureSection) futureSection.style.display = 'none';

        modal.classList.add('show');
        if (adminMenuModal) adminMenuModal.classList.remove('show');
    };

    const init = () => {
        const { toLocalYMD, getSlotEndTime, showToast, showSyncing, hideSyncing } = App.utils;

        // 日別予約枠 保存・戻すボタン
        const adminSlotsSaveBtn = document.getElementById('adminSlotsSaveBtn');
        const adminSlotsDiscardBtn = document.getElementById('adminSlotsDiscardBtn');
        if (adminSlotsSaveBtn) {
            adminSlotsSaveBtn.addEventListener('click', async () => {
                if (!adminDraftState.dateStr || !adminDraftState.canEdit) return;
                const sortedSlots = Array.from(adminDraftState.draftSet).sort();
                const origHtml = adminSlotsSaveBtn.innerHTML;
                adminSlotsSaveBtn.disabled = true;
                adminSlotsSaveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 保存中...';
                try {
                    const res = await App.api.saveOpenSlotsForDates({ [adminDraftState.dateStr]: sortedSlots });
                    if (res && res.success !== false) {
                        adminDraftState.originalSet = new Set(sortedSlots);
                        syncAdminDraftUI();
                        App.calendar.renderCalendar(App.state.currentDate);
                        App.calendar.renderDashboard();
                        showToast(`${adminDraftState.dateStr} の予約枠（${sortedSlots.length}枠）を保存しました`);
                    }
                } finally {
                    adminSlotsSaveBtn.disabled = false;
                    adminSlotsSaveBtn.innerHTML = origHtml;
                }
            });
        }
        if (adminSlotsDiscardBtn) {
            adminSlotsDiscardBtn.addEventListener('click', () => {
                adminDraftState.draftSet = new Set(adminDraftState.originalSet);
                syncAdminDraftUI();
                showToast('変更を元に戻しました');
            });
        }

        // 日別範囲選択の適用
        const dailyBatchApplyBtn = document.getElementById('dailyBatchApplyBtn');
        const dailyBatchStartTime = document.getElementById('dailyBatchStartTime');
        const dailyBatchEndTime = document.getElementById('dailyBatchEndTime');
        const adminDateTitle = document.getElementById('adminDateTitle');
        if (dailyBatchApplyBtn) {
            dailyBatchApplyBtn.addEventListener('click', () => {
                const dateStr = adminDateTitle?.dataset.date;
                if (!dateStr || !adminDraftState.canEdit) return;

                const startIndex = parseInt(dailyBatchStartTime.value, 10);
                const endIndex = parseInt(dailyBatchEndTime.value, 10);
                const intervalStep = Math.max(1, parseInt(document.getElementById('dailyBatchInterval')?.value || '1', 10));
                const mode = document.getElementById('dailyBatchMode')?.value || 'add';

                if (startIndex > endIndex) {
                    alert('終了時間は開始時間より後に設定してください。');
                    return;
                }
                if (mode === 'overwrite') adminDraftState.draftSet = new Set();
                for (let i = startIndex; i <= endIndex; i += intervalStep) {
                    adminDraftState.draftSet.add(App.TIME_SLOTS[i]);
                }
                syncAdminDraftUI();
                showToast('範囲を選択しました。「この日の枠を保存」で確定してください');
            });
        }

        // 全予約一覧
        const allReservationsBtn = document.getElementById('allReservationsBtn');
        const allReservationsModal = document.getElementById('allReservationsModal');
        const togglePastReservationsBtn = document.getElementById('togglePastReservationsBtn');
        const copyAllDataBtn = document.getElementById('copyAllDataBtn');
        const sidebarAllReservationsBtn = document.getElementById('sidebarAllReservationsBtn');

        if (allReservationsBtn && allReservationsModal) {
            allReservationsBtn.addEventListener('click', () => {
                showingPastReservations = false;
                if (togglePastReservationsBtn) {
                    togglePastReservationsBtn.innerHTML = '<i class="fas fa-history"></i> 過去の予約を表示';
                }
                renderAllReservations();
                allReservationsModal.classList.add('show');
            });
        }
        if (sidebarAllReservationsBtn) {
            sidebarAllReservationsBtn.addEventListener('click', () => {
                if (allReservationsBtn) allReservationsBtn.click();
            });
        }
        if (togglePastReservationsBtn) {
            togglePastReservationsBtn.addEventListener('click', () => {
                showingPastReservations = !showingPastReservations;
                renderAllReservations();
                togglePastReservationsBtn.innerHTML = showingPastReservations
                    ? '<i class="fas fa-calendar-alt"></i> 現在の予約を表示'
                    : '<i class="fas fa-history"></i> 過去の予約を表示';
            });
        }
        if (copyAllDataBtn) {
            copyAllDataBtn.addEventListener('click', () => {
                const text = JSON.stringify(App.store.getReservations(), null, 2);
                navigator.clipboard.writeText(text).then(() => {
                    alert('予約データをクリップボードにコピーしました（JSON形式）');
                });
            });
        }

        // 一括登録モーダル
        const batchRegistrationBtn = document.getElementById('batchRegistrationBtn');
        const batchRegistrationModal = document.getElementById('batchRegistrationModal');
        const batchRegistrationForm = document.getElementById('batchRegistrationForm');
        const batchStartDate = document.getElementById('batchStartDate');
        const batchEndDate = document.getElementById('batchEndDate');
        const batchStartTime = document.getElementById('batchStartTime');
        const batchEndTime = document.getElementById('batchEndTime');

        if (batchRegistrationBtn && batchRegistrationModal) {
            batchRegistrationBtn.addEventListener('click', () => {
                batchStartTime.innerHTML = '';
                batchEndTime.innerHTML = '';
                App.TIME_SLOTS.forEach((slot, index) => {
                    const optStart = document.createElement('option');
                    optStart.value = index;
                    optStart.textContent = slot;
                    batchStartTime.appendChild(optStart);

                    const optEnd = document.createElement('option');
                    optEnd.value = index;
                    optEnd.textContent = getSlotEndTime(slot);
                    if (index === App.TIME_SLOTS.length - 1) optEnd.selected = true;
                    batchEndTime.appendChild(optEnd);
                });

                const today = new Date();
                batchStartDate.value = toLocalYMD(today);
                const nextMonth = new Date(today);
                nextMonth.setMonth(today.getMonth() + 1);
                batchEndDate.value = toLocalYMD(nextMonth);
                batchRegistrationModal.classList.add('show');
            });
        }

        if (batchRegistrationForm) {
            batchRegistrationForm.addEventListener('submit', (e) => {
                e.preventDefault();
                const startDate = new Date(batchStartDate.value);
                const endDate = new Date(batchEndDate.value);
                const startIndex = parseInt(batchStartTime.value, 10);
                const endIndex = parseInt(batchEndTime.value, 10);

                if (startDate > endDate) {
                    alert('終了日は開始日より後に設定してください。');
                    return;
                }
                if (startIndex > endIndex) {
                    alert('終了時間は開始時間より後に設定してください。');
                    return;
                }

                const selectedDays = Array.from(document.querySelectorAll('input[name="batchDay"]:checked')).map(cb => parseInt(cb.value, 10));
                if (selectedDays.length === 0) {
                    alert('曜日を少なくとも1つ選択してください。');
                    return;
                }

                const updatesMap = {};
                const intervalStep = Math.max(1, parseInt(document.getElementById('batchInterval')?.value || '1', 10));
                const mode = document.getElementById('batchMode')?.value || 'add';
                const currentOpenSlots = App.store.getOpenSlots();

                for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
                    if (selectedDays.includes(d.getDay())) {
                        const dateStr = toLocalYMD(d);
                        const slotSet = (mode === 'add')
                            ? new Set((currentOpenSlots[dateStr] || []).map(s => String(s).split(' - ')[0].trim()))
                            : new Set();
                        for (let i = startIndex; i <= endIndex; i += intervalStep) {
                            slotSet.add(App.TIME_SLOTS[i]);
                        }
                        updatesMap[dateStr] = Array.from(slotSet).sort();
                    }
                }

                App.api.saveOpenSlotsForDates(updatesMap);
                App.calendar.renderCalendar(App.state.currentDate);
                App.calendar.renderDashboard();
                if (batchRegistrationModal) batchRegistrationModal.classList.remove('show');
                showToast('一括更新を完了しました');
            });
        }

        // オーナー管理
        const ownerManagementBtn = document.getElementById('ownerManagementBtn');
        const ownerManagementModal = document.getElementById('ownerManagementModal');
        const addOwnerForm = document.getElementById('addOwnerForm');

        if (ownerManagementBtn && ownerManagementModal) {
            ownerManagementBtn.addEventListener('click', () => {
                renderOwnerList();
                ownerManagementModal.classList.add('show');
            });
        }

        if (addOwnerForm) {
            addOwnerForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const name = document.getElementById('ownerName').value;
                const status = document.getElementById('ownerStatus').value;
                const email = document.getElementById('ownerEmail').value;
                const password = document.getElementById('ownerPassword').value;
                const notify = document.getElementById('ownerNotify').checked;

                const isEditing = editingOwnerIndex >= 0;
                const submitBtn = addOwnerForm.querySelector('button[type="submit"]');
                const origText = submitBtn.textContent;
                submitBtn.disabled = true;
                submitBtn.textContent = '保存中...';

                try {
                    const res = await App.api.upsertOwner({
                        editIndex: isEditing ? editingOwnerIndex : -1,
                        owner: { name, status, email, password, notify }
                    });
                    if (res && res.success) {
                        if (res.updatedOwners) {
                            App.store.setOwners(res.updatedOwners);
                        }
                        const updatedOwners = res.updatedOwners || App.store.getOwners();
                        if (isEditing) {
                            const curAdmin = App.state.currentAdminUser;
                            if (curAdmin && updatedOwners[editingOwnerIndex] && curAdmin.email === updatedOwners[editingOwnerIndex].email) {
                                Object.assign(curAdmin, updatedOwners[editingOwnerIndex]);
                                App.auth.updateAdminUI();
                            }
                            alert(`${name} さんの情報を更新しました。`);
                            cancelEditOwner();
                        } else {
                            addOwnerForm.reset();
                            document.getElementById('ownerNotify').checked = true;
                            alert(`${name} さんを追加しました。`);
                        }
                        renderOwnerList();
                    } else {
                        alert('保存に失敗しました: ' + (res?.error || '不明なエラー'));
                    }
                } catch (err) {
                    alert('通信エラーのため保存できませんでした。');
                } finally {
                    submitBtn.disabled = false;
                    submitBtn.textContent = origText;
                }
            });
        }

        // 学生ユーザー管理＆ソート
        const userManagementBtn = document.getElementById('userManagementBtn');
        const userManagementModal = document.getElementById('userManagementModal');
        if (userManagementBtn && userManagementModal) {
            userManagementBtn.addEventListener('click', () => {
                renderUserList();
                userManagementModal.classList.add('show');
            });
        }
        document.querySelectorAll('.sortable-header').forEach(header => {
            header.addEventListener('click', () => {
                const key = header.dataset.sort;
                if (currentUserSortKey === key) {
                    currentUserSortOrder = currentUserSortOrder === 'asc' ? 'desc' : 'asc';
                } else {
                    currentUserSortKey = key;
                    currentUserSortOrder = key === 'count' ? 'desc' : 'asc';
                }
                renderUserList();
            });
        });

        // 管理者メニューモーダル
        const adminMenuBtn = document.getElementById('adminMenuBtn');
        const adminMenuModal = document.getElementById('adminMenuModal');
        const menuOwnerManagementBtn = document.getElementById('menuOwnerManagementBtn');
        const menuUserManagementBtn = document.getElementById('menuUserManagementBtn');
        const menuChangePasswordBtn = document.getElementById('menuChangePasswordBtn');
        const menuForcePushBtn = document.getElementById('menuForcePushBtn');
        const changePasswordModal = document.getElementById('changePasswordModal');

        if (adminMenuBtn && adminMenuModal) {
            adminMenuBtn.addEventListener('click', () => adminMenuModal.classList.add('show'));
        }
        if (menuOwnerManagementBtn && ownerManagementModal) {
            menuOwnerManagementBtn.addEventListener('click', () => {
                if (adminMenuModal) adminMenuModal.classList.remove('show');
                renderOwnerList();
                ownerManagementModal.classList.add('show');
            });
        }
        if (menuUserManagementBtn && userManagementModal) {
            menuUserManagementBtn.addEventListener('click', () => {
                if (adminMenuModal) adminMenuModal.classList.remove('show');
                renderUserList();
                userManagementModal.classList.add('show');
                App.api.syncAll(true).then(renderUserList);
            });
        }
        if (menuChangePasswordBtn && changePasswordModal) {
            menuChangePasswordBtn.addEventListener('click', () => {
                if (adminMenuModal) adminMenuModal.classList.remove('show');
                changePasswordModal.classList.add('show');
            });
        }
        if (menuForcePushBtn) {
            menuForcePushBtn.addEventListener('click', async () => {
                if (!confirm('【警告】\n現在あなたのブラウザに保存されているデータで、サーバー上の全データを上書きします。\n\n他の人が登録した予約がサーバーにあっても消えてしまいます。\n\n「あなたの手元のデータが一番正しい」という確信がある場合のみ実行してください。\nよろしいですか？')) return;
                if (!confirm('本当に実行しますか？取り消しはできません。')) return;

                if (adminMenuModal) adminMenuModal.classList.remove('show');
                showSyncing('サーバーデータを初期化中...');
                try {
                    const owners = App.store.getOwners();
                    if (owners.length > 0) await App.api.pushData('owners', owners);

                    const globalPwd = localStorage.getItem('miyamoto_admin_password');
                    if (globalPwd) await App.api.pushData('admin_password', globalPwd);

                    await App.api.pushData('reservations', App.store.getReservations());
                    await App.api.pushData('users', App.store.getUsers());
                    await App.api.pushData('open_slots', App.store.getOpenSlots());
                    await App.api.pushData('date_config', App.store.getDateConfig());

                    hideSyncing();
                    showToast('サーバーデータを現在の手元のデータで上書きしました');
                } catch (e) {
                    console.error(e);
                    hideSyncing();
                    showToast('エラーが発生しました');
                }
            });
        }

        // 学生履歴モーダル＆ソート
        const menuStudentHistoryBtn = document.getElementById('menuStudentHistoryBtn');
        const sidebarStudentHistoryBtn = document.getElementById('sidebarStudentHistoryBtn');
        if (menuStudentHistoryBtn) menuStudentHistoryBtn.addEventListener('click', openStudentHistoryModal);
        if (sidebarStudentHistoryBtn) sidebarStudentHistoryBtn.addEventListener('click', openStudentHistoryModal);
        document.querySelectorAll('.student-sort-btn').forEach(btn => {
            btn.addEventListener('click', () => {
                const key = btn.dataset.key;
                if (historySortKey === key) {
                    historySortOrder = historySortOrder === 'asc' ? 'desc' : 'asc';
                } else {
                    historySortKey = key;
                    historySortOrder = 'asc';
                }
                openStudentHistoryModal();
            });
        });

        // 過去データの整理（1年以上前をCSV退避して削除）
        const cleanupDataBtn = document.getElementById('cleanupDataBtn');
        if (cleanupDataBtn) {
            cleanupDataBtn.addEventListener('click', async () => {
                if (!confirm('【警告】1年以上前の予約データをシステムから削除してもよろしいですか？\n削除されたデータは復元できません。\n※この操作は、システムの動作を軽くするために行います。')) return;

                cleanupDataBtn.disabled = true;
                cleanupDataBtn.textContent = '現在データを整理中...';

                const now = new Date();
                const oneYearAgo = new Date();
                oneYearAgo.setFullYear(now.getFullYear() - 1);

                const downloadCsv = (csvContent) => {
                    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                    const link = document.createElement('a');
                    const url = URL.createObjectURL(blob);
                    link.setAttribute('href', url);
                    link.setAttribute('download', `reservations_archive_${now.toISOString().split('T')[0]}.csv`);
                    link.style.visibility = 'hidden';
                    document.body.appendChild(link);
                    link.click();
                    document.body.removeChild(link);
                };

                try {
                    if (App.isFirestoreBackend() && App.firebaseDb) {
                        const { deletedCount, rows } = await App.firebaseDb.cleanupOldReservations(oneYearAgo);
                        if (deletedCount === 0) {
                            alert('削除対象となる1年以上前のデータはありませんでした。');
                        } else {
                            let csvContent = '\ufeff日付,時間帯,氏名,学籍番号,形式,内容,備考\n';
                            rows.forEach(r => {
                                const row = [
                                    r.date,
                                    `"${r.fullRange || (r.slots && r.slots[0]) || ''}"`,
                                    `"${r.name || ''}"`,
                                    `"${r.studentId || ''}"`,
                                    r.format || '',
                                    r.type || '',
                                    `"${(r.remarks || '').replace(/"/g, '""')}"`
                                ];
                                csvContent += row.join(',') + '\n';
                            });
                            downloadCsv(csvContent);
                            alert(`整理が完了しました。\n削除件数: ${deletedCount}件\n(CSVファイルとしてダウンロードされました)`);
                        }
                        return;
                    }

                    const fetchedData = await App.api.fetchKey('reservations');
                    const currentReservations = fetchedData || {};
                    let deletedCount = 0;
                    let csvContent = '\ufeff日付,時間帯,氏名,学籍番号,形式,内容,備考\n';

                    Object.keys(currentReservations).forEach(dateStr => {
                        const dateObj = new Date(dateStr);
                        if (dateObj < oneYearAgo) {
                            const list = currentReservations[dateStr];
                            if (Array.isArray(list)) {
                                list.forEach(r => {
                                    const row = [
                                        dateStr,
                                        `"${r.timeSlot}"`,
                                        `"${r.name}"`,
                                        `"${r.studentId}"`,
                                        r.format,
                                        r.type,
                                        `"${(r.remarks || '').replace(/"/g, '""')}"`
                                    ];
                                    csvContent += row.join(',') + '\n';
                                    deletedCount++;
                                });
                            }
                            delete currentReservations[dateStr];
                        }
                    });

                    if (deletedCount === 0) {
                        alert('削除対象となる1年以上前のデータはありませんでした。');
                        return;
                    }

                    downloadCsv(csvContent);
                    await App.api.pushData('reservations', currentReservations);
                    App.store.setReservations(currentReservations);
                    alert(`整理が完了しました。\n削除件数: ${deletedCount}件\n(CSVファイルとしてダウンロードされました)`);
                } catch (err) {
                    console.error('Cleanup Failed:', err);
                    alert('データ整理中にエラーが発生しました。');
                } finally {
                    cleanupDataBtn.disabled = false;
                    cleanupDataBtn.innerHTML = '<i class="fas fa-archive"></i> 過去データの整理';
                }
            });
        }
    };

    App.admin = {
        openAdminModal,
        renderAdminReservationsList,
        renderAllReservations,
        renderOwnerList,
        renderUserList,
        openStudentHistoryModal,
        renderStudentHistory,
        init
    };
})(window);
