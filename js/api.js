// ==========================================================
// api.js - サーバー通信層（Firestore リアルタイム / GAS 切替対応）
// ==========================================================
(function (global) {
    const App = (global.MiyamotoApp = global.MiyamotoApp || {});

    const getSyncBtn = () => document.getElementById('syncDataBtn');
    const useFs = () => App.isFirestoreBackend && App.isFirestoreBackend() && App.firebaseDb;

    // 汎用 GAS POST アクションヘルパー
    const postAction = async (payload, timeoutMs = 30000) => {
        const controller = new AbortController();
        const timerId = setTimeout(() => controller.abort(), timeoutMs);
        const syncDataBtn = getSyncBtn();
        try {
            const base = App.GAS_API_URL;
            const url = `${base}${base.includes('?') ? '&' : '?'}cb=${Date.now()}`;
            const res = await fetch(url, {
                method: 'POST',
                redirect: 'follow',
                signal: controller.signal,
                headers: { 'Content-Type': 'text/plain' },
                body: JSON.stringify(payload)
            });
            clearTimeout(timerId);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);
            const result = await res.json();
            if (result && result.success && syncDataBtn) {
                syncDataBtn.classList.remove('sync-error');
            }
            return result;
        } catch (err) {
            clearTimeout(timerId);
            console.error(`GAS Action (${payload.action}) failed:`, err);
            if (syncDataBtn) syncDataBtn.classList.add('sync-error');
            throw err;
        }
    };

    const pushData = async (key, data) => {
        try {
            const payload = typeof data === 'object' ? JSON.stringify(data) : data;
            return await postAction({ action: 'saveData', key, data: payload });
        } catch (err) {
            console.error('GAS Save failed:', err);
            return { success: false, error: err.message };
        }
    };

    const fetchKey = async (key) => {
        try {
            const url = `${App.GAS_API_URL}?key=${encodeURIComponent(key)}&cb=${Date.now()}`;
            const response = await fetch(url, { cache: 'no-store' });
            let data = await response.json();
            for (let i = 0; i < 2; i++) {
                if (typeof data === 'string') {
                    try { data = JSON.parse(data); } catch (e) { break; }
                }
            }
            return data;
        } catch (err) {
            console.error(`Fetch ${key} failed:`, err);
            return null;
        }
    };

    // 全データ同期（Firestoreモードではリアルタイムリスナー再接続／GASモードでは一括GET）
    const syncAll = async (isSilent = false, retryCount = 0) => {
        const { showSyncing, showToast } = App.utils;

        if (useFs()) {
            try {
                if (!isSilent) showSyncing('リアルタイム接続を確認中...');
                await App.firebaseDb.startPublicListeners();
                if (App.state.isAdminMode) await App.firebaseDb.startAdminListeners();
                if (!isSilent) showToast('リアルタイム同期中です（最新データ取得済み）');
                return true;
            } catch (err) {
                console.error('Firestore sync error:', err);
                if (!isSilent) showToast('Firestoreへの接続に失敗しました。通信状況をご確認ください。');
                return false;
            }
        }

        const syncDataBtn = getSyncBtn();
        if (!isSilent) showSyncing(retryCount > 0 ? '再接続中...' : '最新データを同期中...');
        if (syncDataBtn) {
            syncDataBtn.classList.remove('sync-error');
            syncDataBtn.classList.add('syncing');
        }

        try {
            const controller = new AbortController();
            const timerId = setTimeout(() => controller.abort(), 30000);
            const base = App.GAS_API_URL;
            const url = `${base}${base.includes('?') ? '&' : '?'}key=&cb=${Date.now()}`;

            const response = await fetch(url, {
                signal: controller.signal,
                cache: 'no-store'
            });
            clearTimeout(timerId);
            if (!response.ok) throw new Error(`HTTP ${response.status}`);

            let remoteRaw = await response.json();
            let remoteData = remoteRaw;
            if (typeof remoteRaw === 'string') {
                try { remoteData = JSON.parse(remoteRaw); } catch (e) { }
            }

            if (remoteData && typeof remoteData === 'object' && !remoteData.error) {
                const processAndStore = (localKey, remoteKey) => {
                    const val = remoteData[remoteKey];
                    if (val === undefined || val === null) return;

                    let parsed = val;
                    for (let i = 0; i < 3; i++) {
                        if (typeof parsed === 'string' && parsed !== '') {
                            try {
                                const tried = JSON.parse(parsed);
                                if (tried && (typeof tried === 'object' || Array.isArray(tried))) parsed = tried;
                                else break;
                            } catch (e) { break; }
                        } else { break; }
                    }

                    if (remoteKey === 'reservations' || remoteKey === 'open_slots') {
                        const normalized = {};
                        Object.keys(parsed).forEach(key => {
                            if (/^\d{4}-\d{2}-\d{2}$/.test(key)) {
                                normalized[key] = parsed[key];
                            } else {
                                const d = new Date(key);
                                if (!isNaN(d.getTime())) {
                                    const y = d.getFullYear();
                                    const m = ('0' + (d.getMonth() + 1)).slice(-2);
                                    const dia = ('0' + d.getDate()).slice(-2);
                                    normalized[`${y}-${m}-${dia}`] = parsed[key];
                                }
                            }
                        });
                        parsed = normalized;
                    }
                    localStorage.setItem(localKey, JSON.stringify(parsed));
                };

                processAndStore('miyamoto_reservations', 'reservations');
                processAndStore('miyamoto_open_slots', 'open_slots');
                processAndStore('miyamoto_users', 'users');
                processAndStore('miyamoto_owners', 'owners');
                processAndStore('miyamoto_date_config', 'date_config');

                const resCount = Object.keys(App.store.getReservations()).length;
                const slotCount = Object.keys(App.store.getOpenSlots()).length;

                if (App.calendar) {
                    App.calendar.renderCalendar(App.state.currentDate);
                    App.calendar.renderDashboard();
                }
                const ownerModal = document.getElementById('ownerManagementModal');
                if (ownerModal && ownerModal.classList.contains('show') && App.admin) {
                    App.admin.renderOwnerList();
                }

                if (syncDataBtn) syncDataBtn.classList.remove('syncing');
                if (!isSilent) showToast(`同期完了: 予約${resCount}日分, 枠設定${slotCount}日分`);
                return true;
            }
            throw new Error(remoteData?.error || 'Invalid GAS response');
        } catch (err) {
            console.error('GAS sync failed:', err);
            if (retryCount < 1) return await syncAll(isSilent, retryCount + 1);
            if (syncDataBtn) {
                syncDataBtn.classList.remove('syncing');
                syncDataBtn.classList.add('sync-error');
            }
            if (!isSilent) showToast('サーバーとの同期に失敗しました。時間をおいて「最新に更新」を押してください。');
            return false;
        }
    };

    const saveOpenSlotsForDates = async (updatesMap) => {
        if (useFs()) return await App.firebaseDb.saveOpenSlotsForDates(updatesMap);

        const open = App.store.getOpenSlots();
        Object.keys(updatesMap).forEach(dateStr => {
            const slots = updatesMap[dateStr];
            if (!Array.isArray(slots) || slots.length === 0) delete open[dateStr];
            else open[dateStr] = slots;
        });
        App.store.setOpenSlots(open);

        try {
            const result = await postAction({ action: 'updateOpenSlots', updates: updatesMap });
            if (result && result.success && result.updatedOpenSlots) {
                App.store.setOpenSlots(result.updatedOpenSlots);
            }
            return result;
        } catch (err) {
            App.utils.showToast('枠設定の保存に失敗しました。通信状況をご確認ください。');
            return { success: false, error: err.message };
        }
    };

    const saveDateConfig = (configMap, targetDateStr = null) => {
        App.store.setDateConfig(configMap);
        let resultPromise = Promise.resolve({ success: true });
        if (useFs()) {
            resultPromise = App.firebaseDb.saveDateConfig(configMap, targetDateStr);
        } else if (targetDateStr) {
            resultPromise = postAction({ action: 'updateDateConfig', date: targetDateStr, config: configMap[targetDateStr] || {} })
                .then(res => {
                    if (res && res.success && res.updatedDateConfig) App.store.setDateConfig(res.updatedDateConfig);
                    return res;
                })
                .catch(err => ({ success: false, error: err?.message }));
        } else {
            resultPromise = pushData('date_config', configMap);
        }
        if (App.calendar) App.calendar.renderCalendar(App.state.currentDate);
        return resultPromise;
    };

    App.api = {
        postAction,
        pushData,
        fetchKey,
        syncAll,
        saveOpenSlotsForDates,
        saveDateConfig,

        makeReservation: (params) => useFs()
            ? App.firebaseDb.makeReservation(params)
            : postAction({ action: 'makeReservation', ...params }),

        cancelReservation: (params) => useFs()
            ? App.firebaseDb.cancelReservation(params)
            : postAction({ action: 'cancelReservation', ...params }),

        updateMemo: (params) => useFs()
            ? App.firebaseDb.updateMemo(params)
            : postAction({ action: 'updateMemo', ...params }),

        registerUser: (newUser) => useFs()
            ? App.firebaseDb.registerStudent(newUser)
            : postAction({ action: 'registerUser', data: newUser }),

        loginUser: (params, legacyPassword) => {
            if (useFs()) {
                return App.firebaseDb.loginStudent(
                    typeof params === 'object' ? params : { loginType: 'studentId', identifier: params, password: legacyPassword }
                );
            }
            const sid = typeof params === 'object' ? params.identifier : params;
            const pwd = typeof params === 'object' ? params.password : legacyPassword;
            return postAction({ action: 'loginUser', studentId: sid, password: pwd });
        },

        sendPasswordReset: (identifier) => useFs()
            ? App.firebaseDb.sendPasswordReset(identifier)
            : Promise.resolve({ success: false, error: 'パスワード再設定はFirebase認証モードでのみ利用可能です。' }),

        updateUserProfile: (params) => useFs()
            ? App.firebaseDb.updateStudentProfile(params)
            : postAction({ action: 'updateUserProfile', ...params }),

        deleteUser: (studentId, uid = null) => useFs()
            ? App.firebaseDb.deleteUserByAdmin(studentId, uid)
            : postAction({ action: 'deleteUser', studentId }),

        deleteSelfAccount: (studentId) => useFs()
            ? App.firebaseDb.deleteSelfAccount()
            : postAction({ action: 'deleteUser', studentId }),

        loginAdmin: (params) => useFs()
            ? App.firebaseDb.loginAdmin(params)
            : postAction({ action: 'loginAdmin', ownerKey: params.ownerKey, password: params.password }),

        changeAdminPassword: (params) => useFs()
            ? App.firebaseDb.changeAdminPassword(params)
            : postAction({ action: 'changeAdminPassword', ...params }),

        upsertOwner: (params) => useFs()
            ? App.firebaseDb.upsertOwner(params)
            : postAction({ action: 'upsertOwner', ...params }),

        deleteOwner: (deleteIndex) => useFs()
            ? App.firebaseDb.deleteOwner(deleteIndex)
            : postAction({ action: 'deleteOwner', deleteIndex }),

        saveEvent: (eventData) => useFs()
            ? App.firebaseDb.saveEvent(eventData)
            : Promise.resolve({ success: false, error: 'イベント機能はFirestoreモードでのみ利用可能です。' }),

        deleteEvent: (eventId) => useFs()
            ? App.firebaseDb.deleteEvent(eventId)
            : Promise.resolve({ success: false, error: 'イベント機能はFirestoreモードでのみ利用可能です。' }),

        registerForEvent: (params) => useFs()
            ? App.firebaseDb.registerForEvent(params)
            : Promise.resolve({ success: false, error: 'イベント参加機能はFirestoreモードでのみ利用可能です。' }),

        cancelEventRegistration: (regId) => useFs()
            ? App.firebaseDb.cancelEventRegistration(regId)
            : Promise.resolve({ success: false, error: 'イベント参加取消はFirestoreモードでのみ利用可能です。' }),

        uploadEventFile: (file) => useFs()
            ? App.firebaseDb.uploadEventFile(file)
            : Promise.resolve({ success: false, error: 'ファイルアップロードはFirestoreモードでのみ利用可能です。' })
    };
})(window);
