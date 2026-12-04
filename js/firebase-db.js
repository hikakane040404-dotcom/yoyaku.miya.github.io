// ==========================================================
// firebase-db.js - Firestore リアルタイムDB & Firebase Auth 基盤
// ==========================================================
(function (global) {
    const App = (global.MiyamotoApp = global.MiyamotoApp || {});

    let sdkPromise = null;
    let publicUnsubs = [];
    let adminUnsubs = [];
    let authUnsub = null;

    // メモリ内キャッシュ（1予約＝1ドキュメントを保持）
    let bookingDocsMap = {};   // resId -> bookingDoc
    let facultyNotesMap = {};  // resId -> noteFaculty (管理者のみ購読・保持)

    const waitForSdk = () => {
        if (global.FirebaseSDK) return Promise.resolve(global.FirebaseSDK);
        if (!sdkPromise) {
            sdkPromise = new Promise((resolve, reject) => {
                const timer = setTimeout(() => reject(new Error('Firebase SDK の読み込みがタイムアウトしました。')), 15000);
                global.addEventListener('firebase-sdk-ready', () => {
                    clearTimeout(timer);
                    resolve(global.FirebaseSDK);
                }, { once: true });
            });
        }
        return sdkPromise;
    };

    const isTestMode = () => App.ENV_CONFIG && App.ENV_CONFIG.MODE === 'test';

    // コレクションパス解決（admins は本番・テスト共通、それ以外は test_env/default/... へ分離）
    const colPathSegments = (name) => {
        if (name === 'admins') return ['admins'];
        return isTestMode() ? ['test_env', 'default', name] : [name];
    };

    const getColRef = (sdk, name) => sdk.firestore.collection(sdk.db, ...colPathSegments(name));
    const getDocRef = (sdk, name, id) => sdk.firestore.doc(sdk.db, ...colPathSegments(name), String(id));

    const normalizeStudentId = (sid) => String(sid || '').trim().toLowerCase();

    // 日本語エラーメッセージ変換
    const translateAuthError = (err) => {
        const code = err?.code || '';
        const map = {
            'auth/invalid-credential': 'メールアドレス（または学籍番号）かパスワードが正しくありません。\n※旧パスワードが5文字以下だった場合や、管理者と同じメールアドレスを使っている場合は「パスワードを忘れた方はこちら」から再設定してください。',
            'auth/wrong-password': 'パスワードが正しくありません。',
            'auth/user-not-found': 'アカウントが見つかりません。',
            'auth/invalid-email': 'メールアドレスの形式が正しくありません。',
            'auth/email-already-in-use': 'このメールアドレスは既に登録されています。',
            'auth/weak-password': 'パスワードは6文字以上で入力してください。',
            'auth/too-many-requests': '試行回数が多すぎます。しばらく時間をおいて再度お試しください。',
            'auth/requires-recent-login': 'セキュリティのため、一度ログアウトして再ログインしてから再度お試しください。',
            'auth/network-request-failed': 'ネットワークエラーが発生しました。通信環境をご確認ください。',
            'auth/operation-not-allowed': 'Firebase コンソールで「メール／パスワード」認証を有効にしてください。',
            'permission-denied': 'アクセス権限がありません。ログイン状態または Firestore ルールをご確認ください。'
        };
        return map[code] || err?.message || '予期しないエラーが発生しました。';
    };

    // bookingDocsMap + facultyNotesMap を既存UI互換の reservations[dateStr] 形式へ展開
    const rebuildReservationsCache = () => {
        const isAdmin = App.state.isAdminMode;
        const users = App.store.getUsers();
        const userEmailByUid = {};
        const userEmailBySid = {};
        users.forEach(u => {
            if (u.uid && u.email) userEmailByUid[u.uid] = u.email;
            if (u.studentId && u.email) userEmailBySid[normalizeStudentId(u.studentId)] = u.email;
        });

        const curUser = App.state.currentUserAccount;
        const expanded = {};

        Object.keys(bookingDocsMap).forEach(resId => {
            const b = bookingDocsMap[resId];
            if (!b || !b.date) return;
            const dateStr = b.date;
            if (!expanded[dateStr]) expanded[dateStr] = [];

            const slots = Array.isArray(b.slots) && b.slots.length > 0
                ? b.slots
                : [String(b.fullRange || b.timeSlot || '').split(' - ')[0]].filter(Boolean);

            // メールアドレスは本人または管理者のみメモリ結合（公開データには含めない）
            let resolvedEmail = '';
            if (isAdmin) {
                resolvedEmail = userEmailByUid[b.uid] || userEmailBySid[normalizeStudentId(b.studentId)] || b.email || '';
            } else if (curUser && (curUser.uid === b.uid || normalizeStudentId(curUser.studentId) === normalizeStudentId(b.studentId))) {
                resolvedEmail = curUser.email || '';
            }

            const noteFaculty = isAdmin ? (facultyNotesMap[resId] || '') : '';

            slots.forEach(slot => {
                expanded[dateStr].push({
                    resId,
                    uid: b.uid || '',
                    timeSlot: slot,
                    fullRange: slots.length > 1 ? (b.fullRange || '') : '',
                    name: b.name || '',
                    studentId: String(b.studentId || ''),
                    email: resolvedEmail,
                    format: b.format || 'presential',
                    type: b.type || 'research',
                    attendees: b.attendees || 1,
                    additionalAttendees: Array.isArray(b.additionalAttendees) ? b.additionalAttendees : [],
                    privacyType: b.privacyType || 'private',
                    remarks: b.remarks || '',
                    noteStudent: b.noteStudent || '',
                    noteShared: b.noteShared || '',
                    noteFaculty,
                    timestamp: b.timestamp || resId
                });
            });
        });

        App.store.setReservations(expanded);
        refreshVisibleViews();
    };

    const refreshVisibleViews = () => {
        if (App.calendar) {
            App.calendar.renderCalendar(App.state.currentDate);
            App.calendar.renderDashboard();
        }
        const myPageModal = document.getElementById('myPageModal');
        if (myPageModal && myPageModal.classList.contains('show') && App.booking) {
            App.booking.renderMyPage();
        }
        const allResModal = document.getElementById('allReservationsModal');
        if (allResModal && allResModal.classList.contains('show') && App.admin) {
            App.admin.renderAllReservations();
        }
        const adminDayModal = document.getElementById('adminDayModal');
        const adminDateTitle = document.getElementById('adminDateTitle');
        if (adminDayModal && adminDayModal.classList.contains('show') && adminDateTitle?.dataset.date && App.admin) {
            App.admin.renderAdminReservationsList(adminDateTitle.dataset.date);
        }
        const summaryModal = document.getElementById('usageSummaryModal');
        if (summaryModal && summaryModal.classList.contains('show') && App.summary) {
            App.summary.renderUsageSummary();
        }
    };

    // 公開コレクションのリアルタイム購読（ログイン不要で即時起動）
    const startPublicListeners = async () => {
        const sdk = await waitForSdk();
        stopPublicListeners();

        const syncBtn = document.getElementById('syncDataBtn');
        const markOnline = () => { if (syncBtn) syncBtn.classList.remove('sync-error', 'syncing'); };
        const markError = (err) => {
            console.error('Firestore listener error:', err);
            if (syncBtn) syncBtn.classList.add('sync-error');
        };

        // 1. reservations
        publicUnsubs.push(
            sdk.firestore.onSnapshot(getColRef(sdk, 'reservations'), (snap) => {
                const nextMap = {};
                snap.forEach(docSnap => {
                    nextMap[docSnap.id] = { resId: docSnap.id, ...docSnap.data() };
                });
                bookingDocsMap = nextMap;
                rebuildReservationsCache();
                markOnline();
            }, markError)
        );

        // 2. openSlots
        publicUnsubs.push(
            sdk.firestore.onSnapshot(getColRef(sdk, 'openSlots'), (snap) => {
                const openMap = {};
                snap.forEach(docSnap => {
                    const data = docSnap.data();
                    if (Array.isArray(data.slots) && data.slots.length > 0) {
                        openMap[docSnap.id] = data.slots;
                    }
                });
                App.store.setOpenSlots(openMap);
                refreshVisibleViews();
                markOnline();
            }, markError)
        );

        // 3. dateConfigs
        publicUnsubs.push(
            sdk.firestore.onSnapshot(getColRef(sdk, 'dateConfigs'), (snap) => {
                const cfgMap = {};
                snap.forEach(docSnap => {
                    cfgMap[docSnap.id] = docSnap.data();
                });
                App.store.setDateConfig(cfgMap);
                if (App.calendar) App.calendar.renderCalendar(App.state.currentDate);
                markOnline();
            }, markError)
        );

        // 4. admins（ログイン選択プルダウン & ゲスト予約通知CC用に公開購読・パスワード非保持）
        publicUnsubs.push(
            sdk.firestore.onSnapshot(getColRef(sdk, 'admins'), (snap) => {
                const list = [];
                snap.forEach(docSnap => {
                    list.push({ uid: docSnap.id, ...docSnap.data() });
                });
                App.store.setOwners(list);
                const ownerModal = document.getElementById('ownerManagementModal');
                if (ownerModal && ownerModal.classList.contains('show') && App.admin) {
                    App.admin.renderOwnerList();
                }
            }, (err) => console.warn('admins public listener skipped (rules update needed):', err.message))
        );
    };

    const stopPublicListeners = () => {
        publicUnsubs.forEach(fn => { try { fn(); } catch (e) { } });
        publicUnsubs = [];
    };

    // 管理者専用コレクションのリアルタイム購読（facultyNotes, users）
    const startAdminListeners = async () => {
        const sdk = await waitForSdk();
        stopAdminListeners();

        // 1. facultyNotes（学生からはルールで物理ブロック）
        adminUnsubs.push(
            sdk.firestore.onSnapshot(getColRef(sdk, 'facultyNotes'), (snap) => {
                const nextNotes = {};
                snap.forEach(docSnap => {
                    nextNotes[docSnap.id] = docSnap.data()?.noteFaculty || '';
                });
                facultyNotesMap = nextNotes;
                rebuildReservationsCache();
            }, (err) => console.error('facultyNotes listener error:', err))
        );

        // 2. users
        adminUnsubs.push(
            sdk.firestore.onSnapshot(getColRef(sdk, 'users'), (snap) => {
                const list = [];
                snap.forEach(docSnap => {
                    list.push({ uid: docSnap.id, ...docSnap.data() });
                });
                App.store.setUsers(list);
                rebuildReservationsCache();
                const userModal = document.getElementById('userManagementModal');
                if (userModal && userModal.classList.contains('show') && App.admin) {
                    App.admin.renderUserList();
                }
            }, (err) => console.error('users listener error:', err))
        );
    };

    const stopAdminListeners = () => {
        adminUnsubs.forEach(fn => { try { fn(); } catch (e) { } });
        adminUnsubs = [];
        facultyNotesMap = {};
        // 管理者終了時は学生一覧キャッシュと教員メモをローカルから消去
        App.store.setUsers([]);
        rebuildReservationsCache();
    };

    // Firebase Auth 状態の監視
    const startAuthObserver = async () => {
        const sdk = await waitForSdk();
        if (authUnsub) authUnsub();

        authUnsub = sdk.authApi.onAuthStateChanged(sdk.auth, async (fbUser) => {
            if (!fbUser) {
                App.state.currentUserAccount = null;
                App.store.setCurrentUser(null);
                if (App.state.isAdminMode) {
                    App.state.isAdminMode = false;
                    App.state.currentAdminUser = null;
                    stopAdminListeners();
                    if (App.auth) App.auth.updateAdminUI();
                }
                if (App.auth) {
                    App.auth.updateAccountUI();
                    App.auth.resetAutoFillBackground();
                }
                rebuildReservationsCache();
                return;
            }

            const authRole = sessionStorage.getItem('miyamoto_auth_role') || 'student';

            // 1. 管理者かどうか確認
            let adminDocData = null;
            try {
                const adminSnap = await sdk.firestore.getDoc(getDocRef(sdk, 'admins', fbUser.uid));
                if (adminSnap.exists()) {
                    adminDocData = { uid: fbUser.uid, ...adminSnap.data() };
                }
            } catch (e) {
                console.warn('Admin check skipped:', e.message);
            }

            // 管理者認証モーダルからログインした場合：学生側アカウントを勝手にログインさせない
            if (authRole === 'admin' && adminDocData) {
                App.state.currentUserAccount = null;
                App.store.setCurrentUser(null);
                App.state.currentAdminUser = adminDocData;
                App.state.isAdminMode = true;
                await startAdminListeners();

                if (App.auth) {
                    App.auth.updateAccountUI();
                    App.auth.updateAdminUI();
                }
                rebuildReservationsCache();
                return;
            }

            // 2. 学生ログインとしてログインした場合：学生プロフィールのみ読み込む
            let studentDocData = null;
            try {
                const userSnap = await sdk.firestore.getDoc(getDocRef(sdk, 'users', fbUser.uid));
                if (userSnap.exists()) {
                    studentDocData = { uid: fbUser.uid, ...userSnap.data() };
                }
            } catch (e) {
                console.warn('Student profile fetch failed:', e.message);
            }

            if (studentDocData) {
                App.state.currentUserAccount = studentDocData;
                App.store.setCurrentUser(studentDocData);
            } else {
                App.state.currentUserAccount = null;
                App.store.setCurrentUser(null);
            }

            if (adminDocData && sessionStorage.getItem('miyamoto_admin_mode') === 'true') {
                App.state.currentAdminUser = adminDocData;
                App.state.isAdminMode = true;
                await startAdminListeners();
            } else if (App.state.isAdminMode) {
                App.state.isAdminMode = false;
                App.state.currentAdminUser = null;
                stopAdminListeners();
            }

            if (App.auth) {
                App.auth.updateAccountUI();
                App.auth.updateAdminUI();
            }
            rebuildReservationsCache();
        });
    };

    // 裏方GASへメール送信だけ非同期依頼（画面応答を待たせない）
    const fireEmailViaGas = (notification) => {
        if (!notification || (!notification.to && !notification.cc)) return;
        const payload = {
            action: 'send_email',
            to: notification.to || '',
            cc: notification.cc || '',
            subject: notification.subject || '【宮本研予約システム】通知',
            body: notification.body || ''
        };
        fetch(App.GAS_API_URL, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify(payload)
        }).catch(err => console.warn('Email dispatch failed:', err));
    };

    // resId 解決ヘルパー（timestamp または resId から対象予約ドキュメントIDを特定）
    const findResId = (dateStr, targetKey, explicitResId = null) => {
        if (explicitResId && bookingDocsMap[explicitResId]) return explicitResId;
        if (targetKey && bookingDocsMap[targetKey]) return targetKey;
        const match = Object.values(bookingDocsMap).find(b =>
            b.date === dateStr && (
                String(b.timestamp || '') === String(targetKey) ||
                String((b.fullRange || (b.slots && b.slots[0]) || '') + (b.name || '')) === String(targetKey)
            )
        );
        return match ? match.resId : null;
    };

    // ==========================================================
    // 予約トランザクション（未ログインゲストも対応＋同時予約の二重ブッキング防止）
    // ==========================================================
    const getGuestResIds = () => {
        try { return JSON.parse(localStorage.getItem('miyamoto_guest_res_ids') || '[]'); } catch (e) { return []; }
    };
    const rememberGuestResId = (resId) => {
        const ids = getGuestResIds();
        if (!ids.includes(resId)) {
            ids.push(resId);
            localStorage.setItem('miyamoto_guest_res_ids', JSON.stringify(ids.slice(-50)));
        }
    };

    const makeReservation = async ({ date, newSlots, formData, originalTimestamp, originalResId, notification }) => {
        const sdk = await waitForSdk();
        const fbUser = sdk.auth.currentUser; // 未ログイン（ゲスト）の場合は null
        const actorUid = fbUser ? fbUser.uid : '';

        if (!date || !Array.isArray(newSlots) || newSlots.length === 0) {
            return { success: false, error: '予約パラメータが不正です。' };
        }

        const oldResId = (originalResId || originalTimestamp)
            ? findResId(date, originalTimestamp, originalResId)
            : null;
        const targetResId = oldResId || `res_${date.replace(/-/g, '')}_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`;

        const openRef = getDocRef(sdk, 'openSlots', date);
        const lockRef = getDocRef(sdk, 'slotStatus', date);
        const resRef = getDocRef(sdk, 'reservations', targetResId);

        try {
            await sdk.firestore.runTransaction(sdk.db, async (tx) => {
                const openSnap = await tx.get(openRef);
                const dayOpen = openSnap.exists() && Array.isArray(openSnap.data().slots) ? openSnap.data().slots : [];

                for (const reqSlot of newSlots) {
                    const isSlotOpen = dayOpen.some(s => s === reqSlot || String(s).startsWith(reqSlot + ' '));
                    if (!isSlotOpen) {
                        throw new Error(`選択された時間帯（${reqSlot}）は現在予約受付していません。`);
                    }
                }

                const lockSnap = await tx.get(lockRef);
                const slotMap = (lockSnap.exists() && lockSnap.data().slots) ? { ...lockSnap.data().slots } : {};

                // 衝突判定（編集時は自分自身の oldResId を除外）
                for (const slot of newSlots) {
                    const existing = Array.isArray(slotMap[slot]) ? slotMap[slot].filter(e => e.resId !== oldResId) : [];
                    if (existing.length > 0) {
                        const hasPrivate = existing.some(e => e.privacyType !== 'open');
                        if (hasPrivate) {
                            throw new Error(`選択された時間帯（${slot}）は既に予約済みです。`);
                        }
                        if (formData.privacyType === 'private') {
                            throw new Error(`この時間帯（${slot}）は同席可枠のため、個別予約は入れられません。`);
                        }
                    }
                }

                // 編集時は既存のメモと元の作成者UIDを引き継ぐ
                let preserved = { noteStudent: '', noteShared: '', uid: actorUid, timestamp: formData.timestamp || new Date().toISOString() };
                if (oldResId) {
                    const oldSnap = await tx.get(resRef);
                    if (oldSnap.exists()) {
                        const oldData = oldSnap.data();
                        preserved.noteStudent = oldData.noteStudent || '';
                        preserved.noteShared = oldData.noteShared || '';
                        preserved.uid = (oldData.uid !== undefined && oldData.uid !== null) ? oldData.uid : actorUid;
                        preserved.timestamp = oldData.timestamp || preserved.timestamp;
                    }
                }

                // slotStatus から oldResId の旧枠を除去し、新枠を登録
                if (oldResId) {
                    Object.keys(slotMap).forEach(s => {
                        const filtered = (slotMap[s] || []).filter(e => e.resId !== oldResId);
                        if (filtered.length > 0) slotMap[s] = filtered;
                        else delete slotMap[s];
                    });
                }
                newSlots.forEach(slot => {
                    const list = Array.isArray(slotMap[slot]) ? [...slotMap[slot]] : [];
                    list.push({ resId: targetResId, privacyType: formData.privacyType || 'private', uid: preserved.uid });
                    slotMap[slot] = list;
                });

                // 公開予約ドキュメント（※noteFaculty や email は含めない）
                const docData = {
                    resId: targetResId,
                    date,
                    slots: [...newSlots].sort(),
                    fullRange: formData.timeSlot || '',
                    uid: preserved.uid,
                    name: formData.name || '',
                    studentId: String(formData.studentId || ''),
                    format: formData.format || 'presential',
                    type: formData.type || 'research',
                    attendees: Number(formData.attendees) || 1,
                    additionalAttendees: Array.isArray(formData.additionalAttendees)
                        ? formData.additionalAttendees.map(a => ({ name: a.name || '', id: a.id || '' }))
                        : [],
                    privacyType: formData.privacyType || 'private',
                    remarks: formData.remarks || '',
                    noteStudent: preserved.noteStudent,
                    noteShared: preserved.noteShared,
                    timestamp: preserved.timestamp,
                    updatedAt: new Date().toISOString()
                };

                tx.set(resRef, docData);
                tx.set(lockRef, { slots: slotMap, updatedAt: new Date().toISOString() });
            });

            if (!fbUser) {
                rememberGuestResId(targetResId);
            }

            // 通知メール送信（非同期）
            fireEmailViaGas(notification);
            return { success: true, resId: targetResId };
        } catch (err) {
            console.error('Firestore makeReservation failed:', err);
            return { success: false, error: translateAuthError(err) };
        }
    };

    // 予約キャンセル／削除トランザクション（未ログインゲスト予約も削除可）
    const cancelReservation = async ({ date, timestamp, resId, notification }) => {
        const sdk = await waitForSdk();
        const targetResId = findResId(date, timestamp, resId);
        if (!targetResId) {
            return { success: false, error: '対象の予約が見つかりませんでした（既に削除されている可能性があります）。' };
        }

        const resRef = getDocRef(sdk, 'reservations', targetResId);
        const lockRef = getDocRef(sdk, 'slotStatus', date);

        try {
            await sdk.firestore.runTransaction(sdk.db, async (tx) => {
                const lockSnap = await tx.get(lockRef);
                tx.delete(resRef);
                if (lockSnap.exists()) {
                    const slotMap = { ...(lockSnap.data().slots || {}) };
                    Object.keys(slotMap).forEach(s => {
                        const filtered = (slotMap[s] || []).filter(e => e.resId !== targetResId);
                        if (filtered.length > 0) slotMap[s] = filtered;
                        else delete slotMap[s];
                    });
                    tx.set(lockRef, { slots: slotMap, updatedAt: new Date().toISOString() });
                }
            });

            // 管理者なら教員メモも合わせて削除
            if (App.state.isAdminMode) {
                sdk.firestore.deleteDoc(getDocRef(sdk, 'facultyNotes', targetResId)).catch(() => { });
            }

            fireEmailViaGas(notification);
            return { success: true };
        } catch (err) {
            console.error('Firestore cancelReservation failed:', err);
            return { success: false, error: translateAuthError(err) };
        }
    };

    // メモ保存（noteFaculty は物理分離コレクション facultyNotes へ保存）
    const updateMemo = async ({ date, timestamp, resId, noteStudent, noteShared, noteFaculty }) => {
        const sdk = await waitForSdk();
        const fbUser = sdk.auth.currentUser;
        if (!fbUser) return { success: false, error: 'ログインが必要です。' };

        const targetResId = findResId(date, timestamp, resId);
        if (!targetResId) return { success: false, error: '対象の予約が見つかりませんでした。' };

        try {
            const pubPatch = {};
            if (noteStudent !== undefined) pubPatch.noteStudent = String(noteStudent);
            if (noteShared !== undefined && App.state.isAdminMode) pubPatch.noteShared = String(noteShared);

            if (Object.keys(pubPatch).length > 0) {
                pubPatch.updatedAt = new Date().toISOString();
                await sdk.firestore.updateDoc(getDocRef(sdk, 'reservations', targetResId), pubPatch);
            }

            if (noteFaculty !== undefined && App.state.isAdminMode) {
                await sdk.firestore.setDoc(getDocRef(sdk, 'facultyNotes', targetResId), {
                    resId: targetResId,
                    noteFaculty: String(noteFaculty),
                    updatedAt: new Date().toISOString(),
                    updatedBy: fbUser.uid
                }, { merge: true });
            }

            return { success: true };
        } catch (err) {
            console.error('Firestore updateMemo failed:', err);
            return { success: false, error: translateAuthError(err) };
        }
    };

    // 予約枠の一括更新（バッチ書込）
    const saveOpenSlotsForDates = async (updatesMap) => {
        const sdk = await waitForSdk();
        try {
            const batch = sdk.firestore.writeBatch(sdk.db);
            Object.keys(updatesMap).forEach(dateStr => {
                const slots = updatesMap[dateStr];
                const ref = getDocRef(sdk, 'openSlots', dateStr);
                if (!Array.isArray(slots) || slots.length === 0) {
                    batch.delete(ref);
                } else {
                    batch.set(ref, { slots: [...slots].sort(), updatedAt: new Date().toISOString() });
                }
            });
            await batch.commit();
            return { success: true };
        } catch (err) {
            console.error('Firestore saveOpenSlotsForDates failed:', err);
            App.utils.showToast('枠設定の保存に失敗しました: ' + translateAuthError(err));
            return { success: false, error: translateAuthError(err) };
        }
    };

    // 日別設定保存
    const saveDateConfig = async (configMap, targetDateStr) => {
        const sdk = await waitForSdk();
        try {
            if (targetDateStr) {
                await sdk.firestore.setDoc(getDocRef(sdk, 'dateConfigs', targetDateStr), {
                    ...(configMap[targetDateStr] || {}),
                    updatedAt: new Date().toISOString()
                });
            }
            return { success: true };
        } catch (err) {
            console.error('Firestore saveDateConfig failed:', err);
            App.utils.showToast('設定の保存に失敗しました: ' + translateAuthError(err));
            return { success: false, error: translateAuthError(err) };
        }
    };

    // ==========================================================
    // 認証（学籍番号 or メールアドレス選択式 + パスワードリセット）
    // ==========================================================
    const resolveEmailByStudentId = async (studentId) => {
        const sdk = await waitForSdk();
        const key = normalizeStudentId(studentId);
        if (!key) return null;
        const snap = await sdk.firestore.getDoc(getDocRef(sdk, 'studentLookup', key));
        return snap.exists() ? (snap.data().email || null) : null;
    };

    const loginStudent = async ({ loginType, identifier, password }) => {
        const sdk = await waitForSdk();
        try {
            let email = String(identifier || '').trim();
            if (loginType === 'studentId' || !email.includes('@')) {
                const foundEmail = await resolveEmailByStudentId(email);
                if (!foundEmail) {
                    return { success: false, error: 'この学籍番号は登録されていません。メールアドレスでのログインまたは新規登録をお試しください。' };
                }
                email = foundEmail;
            }

            const requestedSid = (loginType === 'studentId' || !String(identifier || '').includes('@'))
                ? normalizeStudentId(identifier)
                : '';

            sessionStorage.setItem('miyamoto_auth_role', 'student');
            const cred = await sdk.authApi.signInWithEmailAndPassword(sdk.auth, email, password);
            const uid = cred.user.uid;
            const userSnap = await sdk.firestore.getDoc(getDocRef(sdk, 'users', uid));
            if (userSnap.exists()) {
                const profile = { uid, ...userSnap.data() };
                // 入力した学籍番号とプロフィールが別人の場合は誤ログインを防止
                if (requestedSid && normalizeStudentId(profile.studentId) !== requestedSid) {
                    sessionStorage.removeItem('miyamoto_auth_role');
                    await sdk.authApi.signOut(sdk.auth);
                    return {
                        success: false,
                        error: `このメールアドレスは別の学籍番号（${profile.studentId}）に紐づいています。アカウントごとに異なるメールアドレスをご使用ください。`
                    };
                }
                return { success: true, user: profile };
            }
            const adminSnap = await sdk.firestore.getDoc(getDocRef(sdk, 'admins', uid));
            if (adminSnap.exists()) {
                const a = adminSnap.data();
                return {
                    success: true,
                    user: { uid, name: a.name, studentId: a.studentId || 'ADMIN', email: a.email || email, grade: 'Other', status: a.status || 'admin', notify: a.notify !== false }
                };
            }
            return { success: true, user: { uid, name: email.split('@')[0], studentId: '', email, grade: 'Other', notify: true } };
        } catch (err) {
            console.error('Firebase loginStudent failed:', err);
            return { success: false, error: translateAuthError(err) };
        }
    };

    const registerStudent = async ({ name, studentId, email, password, grade, notify }) => {
        const sdk = await waitForSdk();
        const sidClean = String(studentId || '').trim();
        const sidKey = normalizeStudentId(sidClean);
        const emailClean = String(email || '').trim();

        if (!sidKey) return { success: false, error: '学籍番号を入力してください。' };
        if (!password || password.length < 6) return { success: false, error: 'パスワードは6文字以上で入力してください。' };

        try {
            // 学籍番号の重複チェック
            const existing = await sdk.firestore.getDoc(getDocRef(sdk, 'studentLookup', sidKey));
            if (existing.exists()) {
                return { success: false, error: 'この学籍番号は既に登録されています。' };
            }

            sessionStorage.setItem('miyamoto_auth_role', 'student');
            const cred = await sdk.authApi.createUserWithEmailAndPassword(sdk.auth, emailClean, password);
            const uid = cred.user.uid;
            const profile = {
                uid,
                name: String(name || '').trim(),
                studentId: sidClean,
                email: emailClean,
                grade: String(grade || 'B3'),
                notify: notify !== false,
                joinedAt: new Date().toISOString()
            };

            const batch = sdk.firestore.writeBatch(sdk.db);
            batch.set(getDocRef(sdk, 'users', uid), profile);
            batch.set(getDocRef(sdk, 'studentLookup', sidKey), {
                uid,
                studentId: sidClean,
                email: emailClean
            });
            await batch.commit();

            return { success: true, user: profile };
        } catch (err) {
            console.error('Firebase registerStudent failed:', err);
            return { success: false, error: translateAuthError(err) };
        }
    };

    const sendPasswordReset = async (identifier) => {
        const sdk = await waitForSdk();
        try {
            let email = String(identifier || '').trim();
            if (!email) return { success: false, error: 'メールアドレスまたは学籍番号を入力してください。' };
            if (!email.includes('@')) {
                const foundEmail = await resolveEmailByStudentId(email);
                if (!foundEmail) {
                    return { success: false, error: '該当する学籍番号が見つかりませんでした。登録済みのメールアドレスを直接入力してお試しください。' };
                }
                email = foundEmail;
            }
            await sdk.authApi.sendPasswordResetEmail(sdk.auth, email);
            return { success: true, email };
        } catch (err) {
            console.error('Password reset failed:', err);
            return { success: false, error: translateAuthError(err) };
        }
    };

    const signOutAll = async () => {
        const sdk = await waitForSdk();
        sessionStorage.removeItem('miyamoto_admin_mode');
        sessionStorage.removeItem('miyamoto_auth_role');
        stopAdminListeners();
        await sdk.authApi.signOut(sdk.auth);
    };

    const updateStudentProfile = async ({ grade, notify, currentPassword, newPassword }) => {
        const sdk = await waitForSdk();
        const fbUser = sdk.auth.currentUser;
        if (!fbUser) return { success: false, error: 'ログインが必要です。' };

        try {
            if (newPassword) {
                if (!currentPassword) return { success: false, error: '現在のパスワードを入力してください。' };
                if (newPassword.length < 6) return { success: false, error: '新しいパスワードは6文字以上にしてください。' };
                const cred = sdk.authApi.EmailAuthProvider.credential(fbUser.email, currentPassword);
                await sdk.authApi.reauthenticateWithCredential(fbUser, cred);
                await sdk.authApi.updatePassword(fbUser, newPassword);
            }

            const patch = {
                grade: String(grade || ''),
                notify: !!notify,
                updatedAt: new Date().toISOString()
            };
            await sdk.firestore.setDoc(getDocRef(sdk, 'users', fbUser.uid), patch, { merge: true });
            const updatedSnap = await sdk.firestore.getDoc(getDocRef(sdk, 'users', fbUser.uid));
            return { success: true, user: { uid: fbUser.uid, ...(updatedSnap.data() || {}) } };
        } catch (err) {
            console.error('updateStudentProfile failed:', err);
            return { success: false, error: translateAuthError(err) };
        }
    };

    const deleteSelfAccount = async () => {
        const sdk = await waitForSdk();
        const fbUser = sdk.auth.currentUser;
        if (!fbUser) return { success: false, error: 'ログインが必要です。' };

        try {
            const cur = App.state.currentUserAccount;
            const batch = sdk.firestore.writeBatch(sdk.db);
            batch.delete(getDocRef(sdk, 'users', fbUser.uid));
            batch.delete(getDocRef(sdk, 'fcmTokens', fbUser.uid));
            if (cur && cur.studentId) {
                batch.delete(getDocRef(sdk, 'studentLookup', normalizeStudentId(cur.studentId)));
            }
            await batch.commit();
            await sdk.authApi.deleteUser(fbUser);
            return { success: true };
        } catch (err) {
            console.error('deleteSelfAccount failed:', err);
            return { success: false, error: translateAuthError(err) };
        }
    };

    // 管理者による学生削除（Firestoreプロフィール＋Lookup削除）
    const deleteUserByAdmin = async (studentId, uid = null) => {
        const sdk = await waitForSdk();
        try {
            const users = App.store.getUsers();
            const target = uid
                ? users.find(u => u.uid === uid)
                : users.find(u => normalizeStudentId(u.studentId) === normalizeStudentId(studentId));
            const batch = sdk.firestore.writeBatch(sdk.db);
            if (target && target.uid) {
                batch.delete(getDocRef(sdk, 'users', target.uid));
                batch.delete(getDocRef(sdk, 'fcmTokens', target.uid));
            }
            if (studentId) {
                batch.delete(getDocRef(sdk, 'studentLookup', normalizeStudentId(studentId)));
            }
            await batch.commit();
            return { success: true };
        } catch (err) {
            console.error('deleteUserByAdmin failed:', err);
            return { success: false, error: translateAuthError(err) };
        }
    };

    // 管理者ログイン（Firebase Auth + admins/{uid} チェック・学生側アカウントには干渉しない）
    const loginAdmin = async ({ email, password }) => {
        const sdk = await waitForSdk();
        try {
            sessionStorage.setItem('miyamoto_auth_role', 'admin');
            sessionStorage.setItem('miyamoto_admin_mode', 'true');
            const cred = await sdk.authApi.signInWithEmailAndPassword(sdk.auth, String(email || '').trim(), password);
            const uid = cred.user.uid;
            const adminSnap = await sdk.firestore.getDoc(getDocRef(sdk, 'admins', uid));
            if (!adminSnap.exists()) {
                sessionStorage.removeItem('miyamoto_auth_role');
                sessionStorage.removeItem('miyamoto_admin_mode');
                await sdk.authApi.signOut(sdk.auth);
                return { success: false, error: 'このアカウントには管理者権限がありません。' };
            }
            const adminData = { uid, ...adminSnap.data() };
            App.state.currentUserAccount = null;
            App.store.setCurrentUser(null);
            App.state.currentAdminUser = adminData;
            App.state.isAdminMode = true;
            await startAdminListeners();
            if (App.auth) App.auth.updateAccountUI();
            return { success: true, owner: adminData };
        } catch (err) {
            sessionStorage.removeItem('miyamoto_admin_mode');
            console.error('loginAdmin failed:', err);
            return { success: false, error: translateAuthError(err) };
        }
    };

    // 既にログイン済みの管理者がワンクリックで管理者モードを有効化
    const tryEnableAdminForCurrentUser = async () => {
        const sdk = await waitForSdk();
        const fbUser = sdk.auth.currentUser;
        if (!fbUser) return null;
        try {
            const adminSnap = await sdk.firestore.getDoc(getDocRef(sdk, 'admins', fbUser.uid));
            if (!adminSnap.exists()) return null;
            const adminData = { uid: fbUser.uid, ...adminSnap.data() };
            App.state.currentAdminUser = adminData;
            App.state.isAdminMode = true;
            sessionStorage.setItem('miyamoto_admin_mode', 'true');
            await startAdminListeners();
            return adminData;
        } catch (e) {
            return null;
        }
    };

    const disableAdminMode = async () => {
        App.state.isAdminMode = false;
        App.state.currentAdminUser = null;
        sessionStorage.removeItem('miyamoto_admin_mode');
        stopAdminListeners();
        // 管理者専用でログインしていた場合はFirebase Authからもログアウトして学生ログインに影響させない
        if (sessionStorage.getItem('miyamoto_auth_role') === 'admin') {
            sessionStorage.removeItem('miyamoto_auth_role');
            try {
                const sdk = await waitForSdk();
                await sdk.authApi.signOut(sdk.auth);
            } catch (e) { }
        }
    };

    // 管理者自身のパスワード変更
    const changeAdminPassword = async ({ currentPassword, newPassword }) => {
        const sdk = await waitForSdk();
        const fbUser = sdk.auth.currentUser;
        if (!fbUser) return { success: false, error: 'ログインが必要です。' };
        if (!newPassword || newPassword.length < 6) return { success: false, error: '新しいパスワードは6文字以上にしてください。' };
        try {
            const cred = sdk.authApi.EmailAuthProvider.credential(fbUser.email, currentPassword);
            await sdk.authApi.reauthenticateWithCredential(fbUser, cred);
            await sdk.authApi.updatePassword(fbUser, newPassword);
            return { success: true };
        } catch (err) {
            return { success: false, error: translateAuthError(err) };
        }
    };

    // オーナー追加・編集（新規時はセカンダリAppでAuth作成し、現管理者のログインを維持）
    const upsertOwner = async ({ editIndex, owner }) => {
        const sdk = await waitForSdk();
        const owners = App.store.getOwners();
        try {
            if (editIndex >= 0 && owners[editIndex] && owners[editIndex].uid) {
                const targetUid = owners[editIndex].uid;
                await sdk.firestore.setDoc(getDocRef(sdk, 'admins', targetUid), {
                    name: owner.name,
                    status: owner.status,
                    email: owner.email,
                    notify: !!owner.notify,
                    updatedAt: new Date().toISOString()
                }, { merge: true });
                return { success: true };
            }

            // 新規オーナー登録
            if (!owner.password || owner.password.length < 6) {
                return { success: false, error: '初期パスワードは6文字以上で設定してください。' };
            }
            const secApp = sdk.authApi.initializeApp(sdk.firebaseConfig, `admin_create_${Date.now()}`);
            try {
                const secAuth = sdk.authApi.getAuth(secApp);
                const cred = await sdk.authApi.createUserWithEmailAndPassword(secAuth, owner.email.trim(), owner.password);
                const newUid = cred.user.uid;
                await sdk.firestore.setDoc(getDocRef(sdk, 'admins', newUid), {
                    uid: newUid,
                    name: owner.name.trim(),
                    status: owner.status || 'faculty',
                    email: owner.email.trim(),
                    notify: !!owner.notify,
                    createdAt: new Date().toISOString()
                });
                await sdk.authApi.signOut(secAuth);
                return { success: true };
            } finally {
                await sdk.authApi.deleteApp(secApp);
            }
        } catch (err) {
            console.error('upsertOwner failed:', err);
            return { success: false, error: translateAuthError(err) };
        }
    };

    const deleteOwner = async (deleteIndex) => {
        const sdk = await waitForSdk();
        const owners = App.store.getOwners();
        const target = owners[deleteIndex];
        if (!target || !target.uid) return { success: false, error: '削除対象が見つかりません。' };
        if (sdk.auth.currentUser && target.uid === sdk.auth.currentUser.uid) {
            return { success: false, error: '現在ログイン中の自分自身の管理者権限は削除できません。' };
        }
        try {
            await sdk.firestore.deleteDoc(getDocRef(sdk, 'admins', target.uid));
            return { success: true };
        } catch (err) {
            return { success: false, error: translateAuthError(err) };
        }
    };

    // 1年以上前の予約データ整理（CSV出力用オブジェクト返却＋Firestore削除）
    const cleanupOldReservations = async (cutoffDate) => {
        const sdk = await waitForSdk();
        const toDelete = [];
        Object.values(bookingDocsMap).forEach(b => {
            if (b.date && new Date(b.date) < cutoffDate) toDelete.push(b);
        });
        if (toDelete.length === 0) return { deletedCount: 0, rows: [] };

        const batch = sdk.firestore.writeBatch(sdk.db);
        toDelete.forEach(b => {
            batch.delete(getDocRef(sdk, 'reservations', b.resId));
            batch.delete(getDocRef(sdk, 'facultyNotes', b.resId));
        });
        await batch.commit();
        return { deletedCount: toDelete.length, rows: toDelete };
    };

    // FCMトークン保存・削除（Firestore + 後方互換でGASへも同期）
    const saveFcmToken = async (token) => {
        const sdk = await waitForSdk();
        const fbUser = sdk.auth.currentUser;
        if (!fbUser || !token) return;
        const cur = App.state.currentUserAccount;
        await sdk.firestore.setDoc(getDocRef(sdk, 'fcmTokens', fbUser.uid), {
            uid: fbUser.uid,
            studentId: cur ? String(cur.studentId || '') : '',
            tokens: sdk.firestore.arrayUnion(token),
            updatedAt: new Date().toISOString()
        }, { merge: true });
    };

    const deleteFcmToken = async (token) => {
        const sdk = await waitForSdk();
        const fbUser = sdk.auth.currentUser;
        if (!fbUser || !token) return;
        await sdk.firestore.setDoc(getDocRef(sdk, 'fcmTokens', fbUser.uid), {
            tokens: sdk.firestore.arrayRemove(token),
            updatedAt: new Date().toISOString()
        }, { merge: true });
    };

    const init = async () => {
        await startPublicListeners();
        await startAuthObserver();
    };

    App.firebaseDb = {
        init,
        waitForSdk,
        startPublicListeners,
        startAdminListeners,
        stopAdminListeners,
        makeReservation,
        cancelReservation,
        updateMemo,
        saveOpenSlotsForDates,
        saveDateConfig,
        loginStudent,
        registerStudent,
        sendPasswordReset,
        signOutAll,
        updateStudentProfile,
        deleteSelfAccount,
        deleteUserByAdmin,
        loginAdmin,
        tryEnableAdminForCurrentUser,
        disableAdminMode,
        changeAdminPassword,
        upsertOwner,
        deleteOwner,
        cleanupOldReservations,
        saveFcmToken,
        deleteFcmToken,
        getGuestResIds
    };
})(window);
