// ==========================================================
// admin.js - 管理者機能（予約枠UI・一括登録・全予約・オーナー/学生管理・履歴・過去整理）
// ==========================================================
(function (global) {
    const App = (global.MiyamotoApp = global.MiyamotoApp || {});

    // 日別予約枠＆枠タグ ドラフト状態（枠開放＋タグ付け統合UI）
    let adminDraftState = {
        dateStr: null,
        originalSet: new Set(),
        draftSet: new Set(),
        originalSlotTags: {},
        draftSlotTags: {},
        activeTool: { type: 'normal' }, // { type: 'normal' } | { type: 'tag', label, color } | { type: 'eraser' }
        bookedBySlot: {},
        eventBySlot: {},
        lastSelectedByPeriod: {},
        canEdit: false
    };

    const getSlotColorOrder = () => {
        return (App.EVENT_COLOR_ORDER && App.EVENT_COLOR_ORDER.length > 0)
            ? App.EVENT_COLOR_ORDER
            : Object.keys(App.TAG_COLORS || {});
    };

    const saveSlotTagPresets = async (items) => {
        const nextCfg = { ...App.store.getDateConfig() };
        nextCfg._slotTagPresets = {
            items,
            updatedAt: new Date().toISOString()
        };
        App.store.setDateConfig(nextCfg);
        return await App.api.saveDateConfig(nextCfg, '_slotTagPresets');
    };

    let slotTagManagerOpen = false;
    let draftSlotTagPresets = [];
    let newSlotTagColor = 'indigo';
    let customQuickStampColor = 'indigo';

    let showingPastReservations = false;
    let editingOwnerIndex = -1;
    let currentUserSortKey = 'count';
    let currentUserSortOrder = 'desc';
    let historySortKey = 'studentId';
    let historySortOrder = 'asc';

    const areSlotTagsEqual = (a, b) => {
        const ka = Object.keys(a || {}).sort();
        const kb = Object.keys(b || {}).sort();
        if (ka.length !== kb.length) return false;
        for (let i = 0; i < ka.length; i++) {
            const k = ka[i];
            if (k !== kb[i]) return false;
            if ((a[k]?.label || '') !== (b[k]?.label || '') || (a[k]?.color || '') !== (b[k]?.color || '')) return false;
        }
        return true;
    };

    const isDraftDirty = () => {
        if (adminDraftState.originalSet.size !== adminDraftState.draftSet.size) return true;
        for (const s of adminDraftState.draftSet) {
            if (!adminDraftState.originalSet.has(s)) return true;
        }
        if (!areSlotTagsEqual(adminDraftState.originalSlotTags, adminDraftState.draftSlotTags)) return true;
        return false;
    };

    const switchAdminDayTab = (tabName) => {
        document.querySelectorAll('.admin-day-tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.adminTab === tabName);
        });
        document.querySelectorAll('.admin-day-panel').forEach(panel => {
            panel.style.display = panel.dataset.adminPanel === tabName ? 'block' : 'none';
        });
    };

    const renderSlotChipContent = (btn, slot) => {
        const { escapeHtml } = App.utils;
        const bookers = adminDraftState.bookedBySlot[slot];
        const slotEvent = adminDraftState.eventBySlot[slot];
        const tag = adminDraftState.draftSlotTags[slot];
        const isActive = adminDraftState.draftSet.has(slot);

        let topHtml = `<span class="slot-chip-time">${escapeHtml(slot)}`;
        if (slotEvent) {
            topHtml += '<i class="fas fa-star chip-event-icon"></i>';
        } else if (bookers && bookers.length > 0) {
            topHtml += '<i class="fas fa-lock chip-lock"></i>';
        }
        topHtml += '</span>';

        let tagHtml = '';
        if (tag && tag.label) {
            const pal = (App.TAG_COLORS && App.TAG_COLORS[App.store.resolveSlotTagColor(tag)]) || App.TAG_COLORS.indigo;
            tagHtml = `<span class="slot-chip-tag-mini"><span class="slot-chip-tag-dot" style="background:${pal.solid};"></span>${escapeHtml(tag.label)}</span>`;
        } else if (isActive && !slotEvent) {
            tagHtml = '<span class="slot-chip-tag-mini is-plain">開放</span>';
        }

        btn.innerHTML = `${topHtml}${tagHtml}`;
    };

    const syncAdminDraftUI = () => {
        const adminTimeSlots = document.getElementById('adminTimeSlots');
        if (!adminTimeSlots) return;

        const tool = adminDraftState.activeTool || { type: 'normal' };
        const isEraser = tool.type === 'eraser';
        const isTagTool = tool.type === 'tag';

        const stampBar = document.getElementById('slotTagStampBar');
        if (stampBar) stampBar.style.display = adminDraftState.canEdit ? 'block' : 'none';

        adminTimeSlots.querySelectorAll('.slot-chip').forEach(btn => {
            const slot = btn.dataset.slot;
            const isOpen = adminDraftState.draftSet.has(slot);
            btn.classList.toggle('active', isOpen);
            const tag = adminDraftState.draftSlotTags[slot];
            const hasTag = !!(isOpen && tag && tag.label && !btn.classList.contains('has-event'));
            btn.classList.toggle('has-slot-tag', hasTag);
            if (hasTag) {
                const pal = (App.TAG_COLORS && App.TAG_COLORS[App.store.resolveSlotTagColor(tag)]) || App.TAG_COLORS.indigo;
                btn.style.background = '#ffffff';
                btn.style.borderColor = '#94a3b8';
                btn.style.borderLeft = `4px solid ${pal.solid}`;
            } else {
                btn.style.background = '';
                btn.style.borderColor = '';
                btn.style.borderLeft = '';
            }
            renderSlotChipContent(btn, slot);
        });

        adminTimeSlots.querySelectorAll('.period-slot-card').forEach(card => {
            const period = App.CLASS_PERIODS.find(p => p.id === card.dataset.periodId);
            const pill = card.querySelector('.period-count-pill');
            if (period && pill) {
                const count = period.slots.filter(s => adminDraftState.draftSet.has(s)).length;
                pill.textContent = `${count}/${period.slots.length}`;
                pill.classList.toggle('has-open', count > 0);
            }
            const openQuick = card.querySelector('.period-quick-open');
            const tagQuick = card.querySelector('.period-quick-tag');
            if (openQuick) {
                openQuick.style.display = isEraser ? 'none' : 'flex';
                const allOnBtn = openQuick.querySelector('[data-quick="all-on"]');
                if (allOnBtn) {
                    if (isTagTool) {
                        const pal = (App.TAG_COLORS && App.TAG_COLORS[tool.color]) || App.TAG_COLORS.indigo;
                        allOnBtn.innerHTML = `<span class="stamp-color-dot" style="background:${pal.solid};"></span>全ON(${App.utils.escapeHtml(tool.label)})`;
                        allOnBtn.style.background = '#f8fafc';
                        allOnBtn.style.color = '#1e293b';
                        allOnBtn.style.borderColor = '#94a3b8';
                    } else {
                        allOnBtn.textContent = '全ON';
                        allOnBtn.style.background = '';
                        allOnBtn.style.color = '';
                        allOnBtn.style.borderColor = '';
                    }
                }
            }
            if (tagQuick) {
                tagQuick.style.display = isEraser ? 'flex' : 'none';
                const paintBtn = tagQuick.querySelector('.period-paint-btn');
                if (paintBtn) {
                    paintBtn.textContent = 'この時限のタグを全消し';
                    paintBtn.style.background = '#fff';
                    paintBtn.style.color = '#991b1b';
                    paintBtn.style.borderColor = '#e2e8f0';
                }
            }
        });

        const tagCount = Object.keys(adminDraftState.draftSlotTags).filter(s => adminDraftState.draftSet.has(s)).length;
        const summaryEl = document.getElementById('adminSelectedSlotsSummary');
        if (summaryEl) {
            summaryEl.textContent = tagCount > 0
                ? `選択中: ${adminDraftState.draftSet.size}枠 / タグ: ${tagCount}枠`
                : `選択中: ${adminDraftState.draftSet.size}枠`;
        }

        const saveBar = document.getElementById('adminSlotsSaveBar');
        const dirtyText = document.getElementById('adminSlotsDirtyText');
        if (saveBar) {
            const dirty = adminDraftState.canEdit && isDraftDirty();
            saveBar.style.display = dirty ? 'flex' : 'none';
            if (dirty && dirtyText) {
                dirtyText.innerHTML = `<i class="fas fa-exclamation-circle"></i> 未保存の変更あり（枠:${adminDraftState.draftSet.size} / タグ:${tagCount}）`;
            }
        }
    };

    const renderSlotStampBar = () => {
        const stampBar = document.getElementById('slotTagStampBar');
        if (!stampBar) return;
        const { escapeHtml, showToast } = App.utils;
        const tool = adminDraftState.activeTool || { type: 'normal' };

        let guideText = '「通常枠」選択中：時間枠クリックで ON / OFF（枠を閉じるとタグも解除）';
        if (tool.type === 'tag') {
            guideText = `「${escapeHtml(tool.label)}」選択中：枠クリック・時限ボタン・範囲指定で、このタグ付きのまま予約枠を開放！`;
        } else if (tool.type === 'eraser') {
            guideText = '「タグのみ消す」選択中：枠の開放状態はそのままに、クリックした枠のタグだけを外します';
        }

        const applyAllBtnHtml = tool.type === 'tag'
            ? `<button type="button" id="applyStampToOpenBtn" class="slot-tool-btn accent" style="margin-left:auto;"><i class="fas fa-fill-drip"></i> 開放中の全枠に「${escapeHtml(tool.label)}」</button>`
            : (tool.type === 'eraser'
                ? `<button type="button" id="applyStampToOpenBtn" class="slot-tool-btn danger" style="margin-left:auto;"><i class="fas fa-eraser"></i> この日のタグを全消し</button>`
                : '');

        const presets = App.store.getSlotTagPresets();
        const colorOrder = getSlotColorOrder();
        const quickPal = (App.TAG_COLORS && App.TAG_COLORS[customQuickStampColor]) || App.TAG_COLORS.indigo;
        const prevQuickInput = stampBar.querySelector('#customStampInput')?.value || '';

        stampBar.innerHTML = `
            <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:6px;">
                <div style="font-size:0.78rem; font-weight:700; color:#334155;">
                    <i class="fas fa-tags" style="color:#64748b; margin-right:3px;"></i>${guideText}
                </div>
                <button type="button" id="toggleSlotTagManagerBtn" class="event-preset-manage-btn">
                    <i class="fas fa-sliders-h"></i> タグを登録・編集
                </button>
            </div>
            <div class="stamp-palette-row" id="stampPaletteRow"></div>
            <div style="display:flex; gap:6px; align-items:center; flex-wrap:wrap; margin-top:8px;">
                <input type="text" id="customStampInput" placeholder="自由タグ (例: 中間発表)" maxlength="10" value="${escapeHtml(prevQuickInput)}" style="width:155px; padding:4px 8px; border:1px solid #cbd5e0; border-radius:6px; font-size:0.78rem; background:#fff;">
                <button type="button" id="customStampColorBtn" class="color-picker-trigger-btn" title="色を選択">
                    <span class="color-picker-dot" style="background:${quickPal.solid};"></span>
                    <i class="fas fa-chevron-down color-picker-caret"></i>
                </button>
                <button type="button" id="applyCustomStampBtn" style="background:#334155; color:#fff; border:none; padding:4px 10px; border-radius:6px; font-size:0.76rem; font-weight:700; cursor:pointer;">このタグを選択</button>
                ${applyAllBtnHtml}
            </div>
            <div id="slotTagManagerPanel" class="event-preset-manager" style="display:${slotTagManagerOpen ? 'block' : 'none'};">
                <div class="event-preset-manager-head">
                    <span>登録済みのタグ（●▾ で色を変更）</span>
                    <button type="button" id="resetSlotTagPresetsBtn" class="event-preset-reset-btn">初期値に戻す</button>
                </div>
                <div id="slotTagManagerList" class="event-preset-manager-list"></div>
                <div class="event-preset-add-box">
                    <div class="event-preset-add-label">新しいタグを登録</div>
                    <div id="newSlotTagColorPicker" class="event-mini-swatches"></div>
                    <div class="event-preset-add-row">
                        <input type="text" id="newSlotTagLabelInput" maxlength="10" placeholder="タグ名（例：中間発表、卒論審査）">
                        <button type="button" id="addSlotTagPresetBtn" class="event-preset-add-btn">追加</button>
                    </div>
                </div>
                <div class="event-preset-manager-footer">
                    <button type="button" id="closeSlotTagManagerBtn" class="event-preset-close-btn">閉じる</button>
                    <button type="button" id="saveSlotTagPresetsBtn" class="event-preset-save-btn">
                        <i class="fas fa-save"></i> タグ設定を保存
                    </button>
                </div>
            </div>
        `;

        const row = stampBar.querySelector('#stampPaletteRow');

        // 通常枠（タグなし）ボタン
        const normalBtn = document.createElement('button');
        normalBtn.type = 'button';
        normalBtn.className = 'stamp-pill-btn' + (tool.type === 'normal' ? ' selected' : '');
        normalBtn.style.background = tool.type === 'normal' ? 'var(--color-primary)' : '#ffffff';
        normalBtn.style.color = tool.type === 'normal' ? '#ffffff' : '#334155';
        normalBtn.style.borderColor = tool.type === 'normal' ? 'var(--color-primary)' : '#cbd5e0';
        normalBtn.innerHTML = '<i class="far fa-check-square"></i> 通常枠（タグなし）';
        normalBtn.addEventListener('click', () => {
            adminDraftState.activeTool = { type: 'normal' };
            renderSlotStampBar();
            syncAdminDraftUI();
        });
        row.appendChild(normalBtn);

        // 登録済みタグボタン（白ベース＋小さな色ドットで落ち着いた視認性）
        presets.forEach(p => {
            const pal = App.TAG_COLORS[p.color] || App.TAG_COLORS.indigo;
            const isSel = tool.type === 'tag' && tool.label === p.label && tool.color === p.color;
            const btn = document.createElement('button');
            btn.type = 'button';
            btn.className = 'stamp-pill-btn' + (isSel ? ' selected' : '');
            btn.style.background = isSel ? pal.bg : '#ffffff';
            btn.style.color = isSel ? '#0f172a' : '#334155';
            btn.style.borderColor = isSel ? pal.solid : '#cbd5e0';
            btn.innerHTML = `<span class="stamp-color-dot" style="background:${pal.solid};"></span>${escapeHtml(p.label)}`;
            btn.addEventListener('click', () => {
                adminDraftState.activeTool = { type: 'tag', label: p.label, color: p.color };
                renderSlotStampBar();
                syncAdminDraftUI();
            });
            row.appendChild(btn);
        });

        // 自由ラベル選択中バッジ
        if (tool.type === 'tag' && !presets.some(p => p.label === tool.label && p.color === tool.color)) {
            const pal = App.TAG_COLORS[tool.color] || App.TAG_COLORS.indigo;
            const customBadge = document.createElement('span');
            customBadge.className = 'stamp-pill-btn selected';
            customBadge.style.background = pal.bg;
            customBadge.style.color = '#0f172a';
            customBadge.style.borderColor = pal.solid;
            customBadge.innerHTML = `<span class="stamp-color-dot" style="background:${pal.solid};"></span>自由: ${escapeHtml(tool.label)}`;
            row.appendChild(customBadge);
        }

        // タグのみ消す（消しゴム）ボタン
        const eraserBtn = document.createElement('button');
        eraserBtn.type = 'button';
        eraserBtn.className = 'stamp-pill-btn' + (tool.type === 'eraser' ? ' selected' : '');
        eraserBtn.style.background = tool.type === 'eraser' ? '#fff5f5' : '#ffffff';
        eraserBtn.style.color = tool.type === 'eraser' ? '#991b1b' : '#64748b';
        eraserBtn.style.borderColor = tool.type === 'eraser' ? '#dc2626' : '#cbd5e0';
        eraserBtn.innerHTML = '<i class="fas fa-eraser"></i> タグのみ消す';
        eraserBtn.addEventListener('click', () => {
            adminDraftState.activeTool = { type: 'eraser' };
            renderSlotStampBar();
            syncAdminDraftUI();
        });
        row.appendChild(eraserBtn);

        // 自由タグの色選択ポップアップ
        const quickColorBtn = stampBar.querySelector('#customStampColorBtn');
        if (quickColorBtn) {
            quickColorBtn.addEventListener('click', (e) => {
                e.stopPropagation();
                App.utils.openColorPickerPopover(quickColorBtn, customQuickStampColor, (nextKey) => {
                    customQuickStampColor = nextKey;
                    const nextPal = (App.TAG_COLORS && App.TAG_COLORS[nextKey]) || App.TAG_COLORS.indigo;
                    const dot = quickColorBtn.querySelector('.color-picker-dot');
                    if (dot) dot.style.background = nextPal.solid;
                });
            });
        }

        stampBar.querySelector('#applyCustomStampBtn').addEventListener('click', () => {
            const label = stampBar.querySelector('#customStampInput').value.trim();
            if (!label) { alert('設定したいタグ文字を入力してください。'); return; }
            adminDraftState.activeTool = { type: 'tag', label, color: customQuickStampColor };
            renderSlotStampBar();
            syncAdminDraftUI();
            showToast(`タグ「${label}」を選択しました（枠をクリックするとタグ付きで開放されます）`);
        });

        // インライン「タグを登録・編集」パネルの描画・操作
        const renderSlotTagManagerBody = () => {
            const listEl = stampBar.querySelector('#slotTagManagerList');
            const pickerEl = stampBar.querySelector('#newSlotTagColorPicker');
            if (listEl) {
                listEl.innerHTML = '';
                draftSlotTagPresets.forEach((item, idx) => {
                    const pal = (App.TAG_COLORS && App.TAG_COLORS[item.color]) || App.TAG_COLORS.indigo;
                    const r = document.createElement('div');
                    r.className = 'event-preset-row';

                    const dotBtn = document.createElement('button');
                    dotBtn.type = 'button';
                    dotBtn.className = 'color-picker-trigger-btn';
                    dotBtn.title = '色を選択';
                    dotBtn.innerHTML = `<span class="color-picker-dot" style="background:${pal.solid};"></span><i class="fas fa-chevron-down color-picker-caret"></i>`;
                    dotBtn.addEventListener('click', (e) => {
                        e.stopPropagation();
                        App.utils.openColorPickerPopover(dotBtn, item.color, (nextKey) => {
                            item.color = nextKey;
                            renderSlotTagManagerBody();
                        });
                    });

                    const input = document.createElement('input');
                    input.type = 'text';
                    input.className = 'preset-row-label-input';
                    input.maxLength = 10;
                    input.value = item.label;
                    input.placeholder = 'タグ名';
                    input.addEventListener('input', () => {
                        item.label = input.value;
                    });

                    const delBtn = document.createElement('button');
                    delBtn.type = 'button';
                    delBtn.className = 'preset-row-del-btn';
                    delBtn.title = 'このタグを削除';
                    delBtn.innerHTML = '<i class="fas fa-times"></i>';
                    delBtn.addEventListener('click', () => {
                        if (draftSlotTagPresets.length <= 1) {
                            showToast('タグは1つ以上残してください');
                            return;
                        }
                        draftSlotTagPresets.splice(idx, 1);
                        renderSlotTagManagerBody();
                    });

                    r.appendChild(dotBtn);
                    r.appendChild(input);
                    r.appendChild(delBtn);
                    listEl.appendChild(r);
                });
            }
            if (pickerEl) {
                pickerEl.innerHTML = '';
                colorOrder.forEach(cKey => {
                    const pal = (App.TAG_COLORS && App.TAG_COLORS[cKey]) || App.TAG_COLORS.indigo;
                    const b = document.createElement('button');
                    b.type = 'button';
                    b.className = 'event-mini-swatch' + (cKey === newSlotTagColor ? ' selected' : '');
                    b.style.background = pal.solid;
                    b.style.setProperty('--swatch-ring', pal.border);
                    b.innerHTML = '<i class="fas fa-check"></i>';
                    b.addEventListener('click', () => {
                        newSlotTagColor = cKey;
                        renderSlotTagManagerBody();
                    });
                    pickerEl.appendChild(b);
                });
            }
        };

        if (slotTagManagerOpen) renderSlotTagManagerBody();

        const toggleMgrBtn = stampBar.querySelector('#toggleSlotTagManagerBtn');
        if (toggleMgrBtn) {
            toggleMgrBtn.addEventListener('click', () => {
                slotTagManagerOpen = !slotTagManagerOpen;
                if (slotTagManagerOpen) {
                    draftSlotTagPresets = App.store.getSlotTagPresets().map(p => ({ ...p }));
                    const used = new Set(draftSlotTagPresets.map(p => p.color));
                    newSlotTagColor = colorOrder.find(c => !used.has(c)) || 'indigo';
                }
                renderSlotStampBar();
            });
        }

        const closeMgrBtn = stampBar.querySelector('#closeSlotTagManagerBtn');
        if (closeMgrBtn) {
            closeMgrBtn.addEventListener('click', () => {
                slotTagManagerOpen = false;
                renderSlotStampBar();
            });
        }

        const addMgrBtn = stampBar.querySelector('#addSlotTagPresetBtn');
        const newTagInput = stampBar.querySelector('#newSlotTagLabelInput');
        if (addMgrBtn && newTagInput) {
            const doAddTag = () => {
                const label = newTagInput.value.trim();
                if (!label) {
                    showToast('追加するタグ名を入力してください');
                    newTagInput.focus();
                    return;
                }
                draftSlotTagPresets.push({
                    id: `st_${Date.now()}_${Math.random().toString(36).slice(2, 5)}`,
                    label,
                    color: newSlotTagColor
                });
                newTagInput.value = '';
                newSlotTagColor = colorOrder[(colorOrder.indexOf(newSlotTagColor) + 1) % colorOrder.length];
                renderSlotTagManagerBody();
            };
            addMgrBtn.addEventListener('click', doAddTag);
            newTagInput.addEventListener('keydown', (e) => {
                if (e.key === 'Enter') {
                    e.preventDefault();
                    doAddTag();
                }
            });
        }

        const resetMgrBtn = stampBar.querySelector('#resetSlotTagPresetsBtn');
        if (resetMgrBtn) {
            resetMgrBtn.addEventListener('click', () => {
                if (!confirm('タグ一覧を初期設定に戻しますか？\n（「タグ設定を保存」を押すと確定します）')) return;
                draftSlotTagPresets = (App.DEFAULT_SLOT_TAG_PRESETS || []).map(p => ({ ...p }));
                renderSlotTagManagerBody();
            });
        }

        const saveMgrBtn = stampBar.querySelector('#saveSlotTagPresetsBtn');
        if (saveMgrBtn) {
            saveMgrBtn.addEventListener('click', async () => {
                const cleaned = draftSlotTagPresets
                    .map(p => ({
                        id: p.id || `st_${Math.random().toString(36).slice(2, 7)}`,
                        label: String(p.label || '').trim(),
                        color: p.color || 'indigo'
                    }))
                    .filter(p => p.label.length > 0);
                if (cleaned.length === 0) {
                    alert('タグ名を1つ以上入力してください。');
                    return;
                }
                const origHtml = saveMgrBtn.innerHTML;
                saveMgrBtn.disabled = true;
                saveMgrBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 保存中...';
                try {
                    const prevPresets = App.store.getSlotTagPresets();
                    const res = await saveSlotTagPresets(cleaned);
                    if (res && res.success !== false) {
                        // 旧タグ名 → 新タグ名・新色の対応表を作成し、すでに設定済みの全日付へ自動反映
                        const labelTransition = new Map();
                        prevPresets.forEach(prev => {
                            const cur = cleaned.find(p => p.id === prev.id);
                            if (cur) labelTransition.set(prev.label, { label: cur.label, color: cur.color });
                        });
                        cleaned.forEach(cur => {
                            if (!labelTransition.has(cur.label)) {
                                labelTransition.set(cur.label, { label: cur.label, color: cur.color });
                            }
                        });

                        const nextCfg = { ...App.store.getDateConfig() };
                        const saveJobs = [];
                        let updatedDatesCount = 0;

                        Object.keys(nextCfg).forEach(key => {
                            if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return;
                            const dayCfg = nextCfg[key];
                            if (!dayCfg || typeof dayCfg !== 'object') return;
                            let changed = false;

                            const nextSlotTags = dayCfg.slotTags ? { ...dayCfg.slotTags } : null;
                            if (nextSlotTags) {
                                Object.keys(nextSlotTags).forEach(s => {
                                    const t = nextSlotTags[s];
                                    if (!t || !t.label) return;
                                    const mapped = labelTransition.get(t.label);
                                    if (mapped && (t.label !== mapped.label || t.color !== mapped.color)) {
                                        nextSlotTags[s] = { ...t, label: mapped.label, color: mapped.color };
                                        changed = true;
                                    }
                                });
                            }

                            let nextDayTags = dayCfg.dayTags;
                            if (Array.isArray(dayCfg.dayTags)) {
                                nextDayTags = dayCfg.dayTags.map(dt => {
                                    if (!dt || !dt.label) return dt;
                                    const mapped = labelTransition.get(dt.label);
                                    if (mapped && (dt.label !== mapped.label || dt.color !== mapped.color)) {
                                        changed = true;
                                        return { ...dt, label: mapped.label, color: mapped.color };
                                    }
                                    return dt;
                                });
                            }

                            if (changed) {
                                updatedDatesCount++;
                                nextCfg[key] = {
                                    ...dayCfg,
                                    ...(nextSlotTags ? { slotTags: nextSlotTags } : {}),
                                    ...(Array.isArray(nextDayTags) ? { dayTags: nextDayTags } : {})
                                };
                                saveJobs.push(App.api.saveDateConfig(nextCfg, key));
                            }
                        });

                        // 現在開いている日別モーダルのドラフト＆選択ツールにも即時反映
                        [adminDraftState.draftSlotTags, adminDraftState.originalSlotTags].forEach(map => {
                            if (!map) return;
                            Object.keys(map).forEach(s => {
                                const t = map[s];
                                if (!t || !t.label) return;
                                const mapped = labelTransition.get(t.label);
                                if (mapped) map[s] = { ...t, label: mapped.label, color: mapped.color };
                            });
                        });
                        if (adminDraftState.activeTool && adminDraftState.activeTool.type === 'tag') {
                            const mappedTool = labelTransition.get(adminDraftState.activeTool.label);
                            if (mappedTool) {
                                adminDraftState.activeTool = { type: 'tag', label: mappedTool.label, color: mappedTool.color };
                            }
                        }

                        if (saveJobs.length > 0) {
                            await Promise.all(saveJobs);
                        }

                        slotTagManagerOpen = false;
                        renderSlotStampBar();
                        syncAdminDraftUI();
                        if (App.calendar) App.calendar.renderCalendar(App.state.currentDate);
                        showToast(updatedDatesCount > 0
                            ? `タグ設定を保存し、設定済みの ${updatedDatesCount}日分 にも反映しました`
                            : '時間枠タグのプリセット設定を保存しました');
                    } else {
                        alert(res?.error || 'タグ設定の保存に失敗しました。');
                    }
                } finally {
                    saveMgrBtn.disabled = false;
                    saveMgrBtn.innerHTML = origHtml;
                }
            });
        }

        const applyAllBtn = stampBar.querySelector('#applyStampToOpenBtn');
        if (applyAllBtn) {
            applyAllBtn.addEventListener('click', () => {
                if (tool.type === 'tag') {
                    if (adminDraftState.draftSet.size === 0) {
                        showToast('先に開放する枠を選択してください');
                        return;
                    }
                    adminDraftState.draftSet.forEach(s => {
                        adminDraftState.draftSlotTags[s] = { label: tool.label, color: tool.color };
                    });
                    syncAdminDraftUI();
                    showToast(`開放中の ${adminDraftState.draftSet.size}枠 に「${tool.label}」を設定しました`);
                } else if (tool.type === 'eraser') {
                    adminDraftState.draftSlotTags = {};
                    syncAdminDraftUI();
                    showToast('この日の枠タグをすべて解除しました（開放枠は維持）');
                }
            });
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
        const dayEvents = App.store.getEventsForDate(dateStr);
        const eventBySlot = {};
        dayEvents.forEach(ev => {
            if (ev.blockSlots !== false && Array.isArray(ev.slots)) {
                ev.slots.forEach(s => { eventBySlot[s] = ev; });
            }
        });
        const initialSlotTags = JSON.parse(JSON.stringify(App.store.getSlotTags(dateStr) || {}));

        adminDraftState = {
            dateStr,
            originalSet: new Set(initialSet),
            draftSet: new Set(initialSet),
            originalSlotTags: JSON.parse(JSON.stringify(initialSlotTags)),
            draftSlotTags: initialSlotTags,
            activeTool: { type: 'normal' },
            bookedBySlot,
            eventBySlot,
            lastSelectedByPeriod: {},
            canEdit
        };

        // タブの件数バッジ更新＆初期タブを「予約枠・タグ」へ
        const resCountBadge = document.getElementById('adminDayResCountBadge');
        if (resCountBadge) resCountBadge.textContent = String(App.utils.getUniqueBookings(daysReservations).length);
        const updateEvtBadge = () => {
            const evtCountBadge = document.getElementById('adminDayEvtCountBadge');
            if (evtCountBadge) {
                evtCountBadge.textContent = String(App.store.getEventsForDate(dateStr).length);
            }
        };
        updateEvtBadge();
        switchAdminDayTab('slots');

        slotTagManagerOpen = false;
        renderSlotStampBar();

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
                const prevTags = App.store.getSlotTags(prevStr) || {};
                const nextTags = {};
                App.TIME_SLOTS.forEach(s => {
                    if (prevSlots.some(p => p === s || String(p).startsWith(s + ' '))) {
                        nextSet.add(s);
                        if (prevTags[s] && prevTags[s].label) {
                            nextTags[s] = { label: prevTags[s].label, color: prevTags[s].color || 'indigo' };
                        }
                    }
                });
                adminDraftState.draftSet = nextSet;
                adminDraftState.draftSlotTags = nextTags;
                syncAdminDraftUI();
                const copiedTagCnt = Object.keys(nextTags).length;
                showToast(`先週（${prevStr}）の ${nextSet.size}枠${copiedTagCnt > 0 ? `（タグ${copiedTagCnt}枠）` : ''}を読み込みました。保存で確定してください`);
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
                adminDraftState.draftSlotTags = {};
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

        // --- Tab 3: この日のイベント・ワークショップ管理エリア ---
        const eventsContainer = document.getElementById('adminDayEventsContainer');
        const tagsContainer = document.getElementById('adminDayTagsContainer');
        if (eventsContainer) {
            eventsContainer.innerHTML = '';
            const dayEventsBox = document.createElement('div');
            dayEventsBox.style.cssText = 'margin:0 0 0.9rem 0; padding:0.85rem; background:#fff7f2; border:1px solid #f4b898; border-radius:10px;';
            const dayEventsHeader = document.createElement('div');
            dayEventsHeader.style.cssText = 'display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:6px; margin-bottom:0.5rem;';
            dayEventsHeader.innerHTML = `<span style="font-size:0.88rem; font-weight:700; color:#9a3412;"><i class="fas fa-chalkboard-teacher"></i> この日のイベント (${dayEvents.length}件)</span>`;
            if (canEdit) {
                const addEvBtn = document.createElement('button');
                addEvBtn.type = 'button';
                addEvBtn.style.cssText = 'background:#d45a28; color:#fff; border:none; padding:5px 12px; border-radius:6px; font-size:0.8rem; font-weight:700; cursor:pointer;';
                addEvBtn.innerHTML = '<i class="fas fa-plus"></i> この日にイベント作成';
                addEvBtn.addEventListener('click', () => {
                    adminDayModal.classList.remove('show');
                    if (App.events) App.events.openEventEditorModal(null, dateStr);
                });
                dayEventsHeader.appendChild(addEvBtn);
            }
            dayEventsBox.appendChild(dayEventsHeader);

            if (dayEvents.length === 0) {
                const emptyEv = document.createElement('div');
                emptyEv.style.cssText = 'font-size:0.82rem; color:#718096;';
                emptyEv.textContent = 'この日に登録されたイベントはありません';
                dayEventsBox.appendChild(emptyEv);
            } else {
                dayEvents.forEach(ev => {
                    const pal = (App.TAG_COLORS && App.TAG_COLORS[App.store.resolveEventColor(ev)]) || App.TAG_COLORS.terracotta;
                    const regs = App.store.getRegistrationsForEvent(ev.eventId);
                    const row = document.createElement('div');
                    row.style.cssText = `display:flex; justify-content:space-between; align-items:center; gap:8px; padding:7px 10px; margin-top:6px; background:#fff; border-left:4px solid ${pal.solid}; border-radius:6px; cursor:pointer; font-size:0.84rem;`;
                    row.innerHTML = `
                        <div>
                            <strong style="color:#2d3748;">${App.utils.escapeHtml(ev.startTime)}〜${App.utils.escapeHtml(ev.endTime)} ${App.utils.escapeHtml(ev.title)}</strong>
                            <span style="margin-left:6px; font-size:0.74rem; color:${pal.text}; background:${pal.bg}; padding:1px 6px; border-radius:999px;">参加 ${regs.length}名</span>
                        </div>
                        <span style="font-size:0.78rem; color:#3182ce; font-weight:600;">詳細・編集 &rsaquo;</span>
                    `;
                    row.addEventListener('click', () => {
                        adminDayModal.classList.remove('show');
                        if (App.events) App.events.openEventDetailModal(ev.eventId);
                    });
                    dayEventsBox.appendChild(row);
                });
            }
            eventsContainer.appendChild(dayEventsBox);
        }

        // --- Tab 3: 旧・日マークが残っている日付のみ整理用パネルを表示（新規設定は時間枠タグへ一本化） ---
        if (tagsContainer) {
            const renderLegacyDayTagsNotice = () => {
                tagsContainer.innerHTML = '';
                const legacyTags = App.store.getDayTags(dateStr);
                if (legacyTags.length === 0) return;

                const card = document.createElement('div');
                card.style.cssText = 'padding:0.75rem 0.85rem; background:#fffaf0; border:1px solid #fbd38d; border-radius:10px;';
                const chipsHtml = legacyTags.map(t => {
                    const pal = App.TAG_COLORS[t.color] || App.TAG_COLORS.indigo;
                    return `<span style="display:inline-flex; align-items:center; background:${pal.bg}; color:${pal.text}; border:1px solid ${pal.border}; padding:2px 9px; border-radius:999px; font-size:0.76rem; font-weight:700;">${App.utils.escapeHtml(t.label)}</span>`;
                }).join('');
                card.innerHTML = `
                    <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px; margin-bottom:6px;">
                        <span style="font-size:0.82rem; font-weight:700; color:#744210;">
                            <i class="fas fa-info-circle"></i> 旧バージョンで設定された日マークが残っています
                        </span>
                        ${canEdit ? '<button type="button" id="clearLegacyDayTagsBtn" style="background:#fff; color:#c53030; border:1px solid #feb2b2; padding:3px 10px; border-radius:6px; font-size:0.76rem; font-weight:700; cursor:pointer;">旧・日マークを削除</button>' : ''}
                    </div>
                    <div style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:4px;">${chipsHtml}</div>
                    <div style="font-size:0.75rem; color:#744210;">※今後は「予約枠・タグ」タブの時間枠タグで管理されます（ホバーツールチップ・予約画面に表示）。</div>
                `;
                const clearLegacyBtn = card.querySelector('#clearLegacyDayTagsBtn');
                if (clearLegacyBtn) {
                    clearLegacyBtn.addEventListener('click', () => {
                        const nextCfg = { ...App.store.getDateConfig() };
                        const curDay = { ...(nextCfg[dateStr] || {}) };
                        curDay.dayTags = [];
                        nextCfg[dateStr] = curDay;
                        App.api.saveDateConfig(nextCfg, dateStr);
                        renderLegacyDayTagsNotice();
                        showToast('旧・日マークを削除しました');
                    });
                }
                tagsContainer.appendChild(card);
            };
            renderLegacyDayTagsNotice();
        }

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
                quickWrap.className = 'period-quick-actions period-quick-open';

                const allOnBtn = document.createElement('button');
                allOnBtn.type = 'button';
                allOnBtn.className = 'period-quick-btn';
                allOnBtn.dataset.quick = 'all-on';
                allOnBtn.textContent = '全ON';
                allOnBtn.addEventListener('click', () => {
                    const tool = adminDraftState.activeTool || { type: 'normal' };
                    period.slots.forEach(s => {
                        adminDraftState.draftSet.add(s);
                        if (tool.type === 'tag') {
                            adminDraftState.draftSlotTags[s] = { label: tool.label, color: tool.color };
                        }
                    });
                    syncAdminDraftUI();
                });

                const applyIntervalFromAnchor = (step, labelText) => {
                    const tool = adminDraftState.activeTool || { type: 'normal' };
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
                        if ((idx - startIdx) % step === 0) {
                            adminDraftState.draftSet.add(s);
                            if (tool.type === 'tag') {
                                adminDraftState.draftSlotTags[s] = { label: tool.label, color: tool.color };
                            }
                        } else if (!bookedBySlot[s]) {
                            adminDraftState.draftSet.delete(s);
                            delete adminDraftState.draftSlotTags[s];
                        }
                    }
                    syncAdminDraftUI();
                    const tagSuffix = tool.type === 'tag' ? `（タグ: ${tool.label}）` : '';
                    showToast(`${period.slots[startIdx]} を起点に「${labelText}」${tagSuffix}で選択しました`);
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
                    period.slots.forEach(s => {
                        adminDraftState.draftSet.delete(s);
                        delete adminDraftState.draftSlotTags[s];
                    });
                    delete adminDraftState.lastSelectedByPeriod[period.id];
                    syncAdminDraftUI();
                });

                quickWrap.appendChild(allOnBtn);
                quickWrap.appendChild(gap10Btn);
                quickWrap.appendChild(gap20Btn);
                quickWrap.appendChild(allOffBtn);
                header.appendChild(quickWrap);

                // タグ消しゴム選択時：1クリックで時限丸ごとタグのみ消すボタン
                const tagQuickWrap = document.createElement('div');
                tagQuickWrap.className = 'period-quick-actions period-quick-tag';
                tagQuickWrap.style.display = 'none';
                const paintPeriodBtn = document.createElement('button');
                paintPeriodBtn.type = 'button';
                paintPeriodBtn.className = 'period-quick-btn period-paint-btn';
                paintPeriodBtn.addEventListener('click', () => {
                    period.slots.forEach(s => {
                        delete adminDraftState.draftSlotTags[s];
                    });
                    syncAdminDraftUI();
                });
                tagQuickWrap.appendChild(paintPeriodBtn);
                header.appendChild(tagQuickWrap);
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
                const slotEvent = eventBySlot[slot];
                if (slotEvent) {
                    chip.classList.add('has-event');
                    chip.title = `イベント開催中: ${slotEvent.title}`;
                } else if (bookers && bookers.length > 0) {
                    chip.classList.add('has-booking');
                    chip.title = `予約あり: ${bookers.join(', ')}`;
                }

                chip.addEventListener('click', () => {
                    if (!canEdit) return;
                    const tool = adminDraftState.activeTool || { type: 'normal' };

                    if (tool.type === 'eraser') {
                        // タグのみ消去（枠の開放状態はそのまま）
                        delete adminDraftState.draftSlotTags[slot];
                        syncAdminDraftUI();
                        return;
                    }

                    if (tool.type === 'tag') {
                        // タグ選択時：同じタグが付いた開放枠を再クリックでOFF、それ以外は開放＋タグ付与を同時に実行
                        const cur = adminDraftState.draftSlotTags[slot];
                        const isSameTag = cur && cur.label === tool.label && cur.color === tool.color;
                        if (adminDraftState.draftSet.has(slot) && isSameTag) {
                            if (bookers && bookers.length > 0) {
                                if (!confirm(`${slot} には ${bookers.join(', ')} さんの予約が入っています。\n本当にこの枠を閉じますか？`)) return;
                            }
                            adminDraftState.draftSet.delete(slot);
                            delete adminDraftState.draftSlotTags[slot];
                            if (adminDraftState.lastSelectedByPeriod[period.id] === slot) {
                                delete adminDraftState.lastSelectedByPeriod[period.id];
                            }
                        } else {
                            adminDraftState.draftSet.add(slot);
                            adminDraftState.draftSlotTags[slot] = { label: tool.label, color: tool.color };
                            adminDraftState.lastSelectedByPeriod[period.id] = slot;
                        }
                        syncAdminDraftUI();
                        return;
                    }

                    // 通常枠（タグなし）モード：枠のON/OFF（OFF時はタグも解除）
                    if (adminDraftState.draftSet.has(slot)) {
                        if (bookers && bookers.length > 0) {
                            if (!confirm(`${slot} には ${bookers.join(', ')} さんの予約が入っています。\n本当にこの枠を閉じますか？`)) return;
                        }
                        adminDraftState.draftSet.delete(slot);
                        delete adminDraftState.draftSlotTags[slot];
                        if (adminDraftState.lastSelectedByPeriod[period.id] === slot) {
                            delete adminDraftState.lastSelectedByPeriod[period.id];
                        }
                    } else {
                        adminDraftState.draftSet.add(slot);
                        delete adminDraftState.draftSlotTags[slot];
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

        // 管理者日別モーダル 3タブ切替
        document.querySelectorAll('.admin-day-tab-btn').forEach(btn => {
            btn.addEventListener('click', () => switchAdminDayTab(btn.dataset.adminTab));
        });

        // 日別予約枠＆枠タグ 保存・戻すボタン
        const adminSlotsSaveBtn = document.getElementById('adminSlotsSaveBtn');
        const adminSlotsDiscardBtn = document.getElementById('adminSlotsDiscardBtn');
        if (adminSlotsSaveBtn) {
            adminSlotsSaveBtn.addEventListener('click', async () => {
                if (!adminDraftState.dateStr || !adminDraftState.canEdit) return;
                const dateStr = adminDraftState.dateStr;
                const sortedSlots = Array.from(adminDraftState.draftSet).sort();
                // 閉じた枠に紐づく不要な枠タグをクリーンアップしてから比較・保存
                const cleanedSlotTags = {};
                sortedSlots.forEach(s => {
                    const t = adminDraftState.draftSlotTags[s];
                    if (t && t.label) cleanedSlotTags[s] = { label: t.label, color: t.color || 'indigo' };
                });
                const tagsChanged = !areSlotTagsEqual(adminDraftState.originalSlotTags, cleanedSlotTags);
                const origHtml = adminSlotsSaveBtn.innerHTML;
                adminSlotsSaveBtn.disabled = true;
                adminSlotsSaveBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 保存中...';
                try {
                    const res = await App.api.saveOpenSlotsForDates({ [dateStr]: sortedSlots });
                    if (res && res.success !== false) {
                        adminDraftState.originalSet = new Set(sortedSlots);
                        adminDraftState.draftSlotTags = JSON.parse(JSON.stringify(cleanedSlotTags));
                        if (tagsChanged) {
                            const nextCfg = { ...App.store.getDateConfig() };
                            const curDay = { ...(nextCfg[dateStr] || {}) };
                            curDay.slotTags = cleanedSlotTags;
                            nextCfg[dateStr] = curDay;
                            App.api.saveDateConfig(nextCfg, dateStr);
                            adminDraftState.originalSlotTags = JSON.parse(JSON.stringify(cleanedSlotTags));
                        }
                        syncAdminDraftUI();
                        App.calendar.renderCalendar(App.state.currentDate);
                        App.calendar.renderDashboard();
                        const savedTagCnt = Object.keys(cleanedSlotTags).length;
                        showToast(`${dateStr} の予約枠（${sortedSlots.length}枠${savedTagCnt > 0 ? `・タグ${savedTagCnt}枠` : ''}）を保存しました`);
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
                adminDraftState.draftSlotTags = JSON.parse(JSON.stringify(adminDraftState.originalSlotTags));
                syncAdminDraftUI();
                showToast('変更を元に戻しました');
            });
        }

        // 日別範囲選択の適用（選択中のタグがあれば同時に付与）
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
                const tool = adminDraftState.activeTool || { type: 'normal' };

                if (startIndex > endIndex) {
                    alert('終了時間は開始時間より後に設定してください。');
                    return;
                }
                if (mode === 'overwrite') {
                    adminDraftState.draftSet = new Set();
                    adminDraftState.draftSlotTags = {};
                }
                for (let i = startIndex; i <= endIndex; i += intervalStep) {
                    const slot = App.TIME_SLOTS[i];
                    adminDraftState.draftSet.add(slot);
                    if (tool.type === 'tag') {
                        adminDraftState.draftSlotTags[slot] = { label: tool.label, color: tool.color };
                    }
                }
                syncAdminDraftUI();
                const tagSuffix = tool.type === 'tag' ? `（タグ: ${tool.label}）` : '';
                showToast(`範囲を選択しました${tagSuffix}。「この日の枠・タグを保存」で確定してください`);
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
