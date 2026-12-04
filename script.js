document.addEventListener('DOMContentLoaded', () => {
    // State
    let currentDate = new Date();
    currentDate.setDate(1); // Set to 1st of the month to avoid overflow when navigating
    let isAdminMode = false;
    let currentAdminUser = null; // Stores the currently logged in owner object
    let currentUserAccount = null; // Stores the currently logged in student user
    const DEFAULT_PASSWORD = 'admin'; // Initial password

    // Initialize Notification Manager
    let notificationManager = null;
    if (window.NotificationManager) {
        notificationManager = new window.NotificationManager();
        // Initialize after Firebase is loaded
        setTimeout(() => {
            if (window.firebaseApp) {
                notificationManager.init(window.firebaseApp);
            }
        }, 1000);
    }

    const classPeriods = [
        { id: 'p1', name: '1限', start: '08:30', end: '10:10', slots: ["08:30", "08:40", "08:50", "09:00", "09:10", "09:20", "09:30", "09:40", "09:50", "10:00"] },
        { id: 'p2', name: '2限', start: '10:20', end: '12:00', slots: ["10:20", "10:30", "10:40", "10:50", "11:00", "11:10", "11:20", "11:30", "11:40", "11:50"] },
        { id: 'l', name: '昼休み', start: '12:00', end: '12:50', slots: ["12:00", "12:10", "12:20", "12:30", "12:40"] },
        { id: 'p3', name: '3限', start: '12:50', end: '14:30', slots: ["12:50", "13:00", "13:10", "13:20", "13:30", "13:40", "13:50", "14:00", "14:10", "14:20"] },
        { id: 'p4', name: '4限', start: '14:40', end: '16:20', slots: ["14:40", "14:50", "15:00", "15:10", "15:20", "15:30", "15:40", "15:50", "16:00", "16:10"] },
        { id: 'p5', name: '5限', start: '16:30', end: '18:10', slots: ["16:30", "16:40", "16:50", "17:00", "17:10", "17:20", "17:30", "17:40", "17:50", "18:00"] },
        { id: 'p6', name: '6限', start: '18:20', end: '20:00', slots: ["18:20", "18:30", "18:40", "18:50", "19:00", "19:10", "19:20", "19:30", "19:40", "19:50"] }
    ];

    const timeSlots = classPeriods.flatMap(p => p.slots);

    // DOM Elements - Main
    const calendarGrid = document.getElementById('calendarGrid');
    const currentMonthDisplay = document.getElementById('currentMonthDisplay');
    const prevMonthBtn = document.getElementById('prevMonth');
    const nextMonthBtn = document.getElementById('nextMonth');
    const toast = document.getElementById('toast');
    const adminToggleBtn = document.getElementById('adminToggleBtn');
    const allReservationsBtn = document.getElementById('allReservationsBtn');
    const changePasswordBtn = document.getElementById('changePasswordBtn');
    const syncDataBtn = document.getElementById('syncDataBtn');

    // DOM Elements - Decoration
    // DOM Elements - Reservation Modal
    const reservationModal = document.getElementById('reservationModal');
    const reservationForm = document.getElementById('reservationForm');
    const modalDateTitle = document.getElementById('modalDateTitle');
    // const timeSlotSelect = document.getElementById('timeSlot'); // No longer used as select
    const bookingScheduleView = document.getElementById('bookingScheduleView');
    const bookingFormContainer = document.getElementById('bookingFormContainer');
    const dailyScheduleList = document.getElementById('dailyScheduleList');
    const backToScheduleBtn = document.getElementById('backToScheduleBtn');
    const selectedTimeDisplay = document.getElementById('selectedTimeDisplay');
    const timeSlotInput = document.getElementById('timeSlot'); // Hidden input

    // DOM Elements - Admin Modal
    const adminDayModal = document.getElementById('adminDayModal');
    const adminDateTitle = document.getElementById('adminDateTitle');
    const adminTimeSlots = document.getElementById('adminTimeSlots');

    // DOM Elements - Form Fields
    const attendeesInput = document.getElementById('attendees');
    const additionalAttendeesContainer = document.getElementById('additionalAttendeesContainer');

    // DOM Elements - Dashboard
    const dashboardTodayList = document.getElementById('dashboardTodayList');
    const dashboardWeekList = document.getElementById('dashboardWeekList');
    const myReservationsSection = document.getElementById('myReservationsSection');
    const myReservationList = document.getElementById('myReservationList');
    const adminReservationsList = document.getElementById('adminReservationsList');
    // Daily Batch Controls
    const dailyBatchStartTime = document.getElementById('dailyBatchStartTime');
    const dailyBatchEndTime = document.getElementById('dailyBatchEndTime');
    const dailyBatchApplyBtn = document.getElementById('dailyBatchApplyBtn');

    // DOM Elements - Password Modals
    const passwordModal = document.getElementById('passwordModal');
    const passwordForm = document.getElementById('passwordForm');
    const adminPasswordInput = document.getElementById('adminPassword');

    const changePasswordModal = document.getElementById('changePasswordModal');
    const changePasswordForm = document.getElementById('changePasswordForm');
    const currentPasswordInput = document.getElementById('currentPasswordInput');
    const newPasswordInput = document.getElementById('newPasswordInput');
    const adminUserSelect = document.getElementById('adminUserSelect');

    // DOM Elements - All Reservations Modal
    const allReservationsModal = document.getElementById('allReservationsModal');
    const allReservationsList = document.getElementById('allReservationsList');
    const copyAllDataBtn = document.getElementById('copyAllDataBtn');

    // DOM Elements - Owner Management Modal
    const ownerManagementBtn = document.getElementById('ownerManagementBtn');
    const ownerManagementModal = document.getElementById('ownerManagementModal');
    const addOwnerForm = document.getElementById('addOwnerForm');
    const ownerList = document.getElementById('ownerList');

    // DOM Elements - My Page (Student)
    const myPageBtn = document.getElementById('myPageBtn');
    const myPageModal = document.getElementById('myPageModal');
    const myPageFutureList = document.getElementById('myPageFutureList');
    const myPagePastList = document.getElementById('myPagePastList');
    const myPageSettingsBtn = document.getElementById('myPageSettingsBtn');


    // DOM Elements - Batch Registration Modal
    const batchRegistrationBtn = document.getElementById('batchRegistrationBtn');
    const batchRegistrationModal = document.getElementById('batchRegistrationModal');
    const batchRegistrationForm = document.getElementById('batchRegistrationForm');
    const batchStartDate = document.getElementById('batchStartDate');
    const batchEndDate = document.getElementById('batchEndDate');
    const batchStartTime = document.getElementById('batchStartTime');
    const batchEndTime = document.getElementById('batchEndTime');

    // DOM Elements - User Management Modal (Admin)
    const userManagementBtn = document.getElementById('userManagementBtn');
    const userManagementModal = document.getElementById('userManagementModal');
    const userManagementList = document.getElementById('userManagementList');

    // DOM Elements - Admin Menu
    const adminMenuBtn = document.getElementById('adminMenuBtn');
    const adminMenuModal = document.getElementById('adminMenuModal');
    // const menuAllReservationsBtn = document.getElementById('menuAllReservationsBtn'); // Removed
    // const menuBatchRegistrationBtn = document.getElementById('menuBatchRegistrationBtn'); // Removed
    const menuOwnerManagementBtn = document.getElementById('menuOwnerManagementBtn');
    const menuUserManagementBtn = document.getElementById('menuUserManagementBtn');
    const menuChangePasswordBtn = document.getElementById('menuChangePasswordBtn');
    const adminQuickActions = document.getElementById('adminQuickActions');
    const sidebarStudentHistoryBtn = document.getElementById('sidebarStudentHistoryBtn');
    const sidebarAllReservationsBtn = document.getElementById('sidebarAllReservationsBtn');

    // Details Modal
    const reservationDetailsModal = document.getElementById('reservationDetailsModal');
    const closeReservationDetailsModal = document.getElementById('closeReservationDetailsModal');
    const closeReservationDetailsBtn = document.getElementById('closeReservationDetailsBtn');
    const reservationDetailsBody = document.getElementById('reservationDetailsBody');

    // Close buttons
    document.querySelectorAll('.closeModal').forEach(btn => {
        btn.addEventListener('click', () => {
            if (reservationModal) reservationModal.classList.remove('show');
            if (adminDayModal) adminDayModal.classList.remove('show');
            if (passwordModal) passwordModal.classList.remove('show');
            if (changePasswordModal) changePasswordModal.classList.remove('show');
            if (allReservationsModal) allReservationsModal.classList.remove('show');
            if (ownerManagementModal) ownerManagementModal.classList.remove('show');
            if (batchRegistrationModal) batchRegistrationModal.classList.remove('show');
            // Check existence for potentially removed/dynamic modals
            if (typeof userManagementModal !== 'undefined' && userManagementModal) userManagementModal.classList.remove('show');
            if (typeof adminMenuModal !== 'undefined' && adminMenuModal) adminMenuModal.classList.remove('show');
            if (reservationDetailsModal) reservationDetailsModal.classList.remove('show');
            // Added Student History Modal
            const shModal = document.getElementById('studentHistoryModal');
            if (shModal) shModal.classList.remove('show');

            if (myPageModal) myPageModal.classList.remove('show');

            const accModal = document.getElementById('accountModal');
            if (accModal) accModal.classList.remove('show');

            const settingsModal = document.getElementById('userSettingsModal');
            if (settingsModal) settingsModal.classList.remove('show');

            // Notification Settings Modal
            const notifModal = document.getElementById('notificationSettingsModal');
            if (notifModal) notifModal.classList.remove('show');

            // Usage Summary Modal
            const summaryModal = document.getElementById('usageSummaryModal');
            if (summaryModal) summaryModal.classList.remove('show');
        });
    });

    // Close Details Modal (Specific buttons)
    if (closeReservationDetailsModal) {
        closeReservationDetailsModal.addEventListener('click', () => {
            if (reservationDetailsModal) reservationDetailsModal.classList.remove('show');
        });
    }
    if (closeReservationDetailsBtn) {
        closeReservationDetailsBtn.addEventListener('click', () => {
            if (reservationDetailsModal) reservationDetailsModal.classList.remove('show');
        });
    }

    // Windows Click Close Logic
    window.addEventListener('click', (e) => {
        if (e.target === reservationDetailsModal) reservationDetailsModal.classList.remove('show');
        if (e.target === myPageModal) myPageModal.classList.remove('show');
        const notifModal = document.getElementById('notificationSettingsModal');
        if (e.target === notifModal) notifModal.classList.remove('show');
        const summaryModal = document.getElementById('usageSummaryModal');
        if (e.target === summaryModal) summaryModal.classList.remove('show');
    });

    // Local Storage Helpers
    const getStoredPassword = () => {
        return localStorage.getItem('miyamoto_admin_password') || DEFAULT_PASSWORD;
    };

    // --- Synchronization & Storage Helpers ---

    // 環境設定（本番反映時は MODE を 'production' に変更するだけで切り替え可能）
    const ENV_CONFIG = {
        MODE: 'production', // 'test' | 'production'
        URLS: {
            test: 'https://script.google.com/macros/s/AKfycbxqKLR4wzO4RHEct7GOJkX0EpY-r3ow71HPpPdLcqVDDHQ9l2d-PyEsOSszYztcyZvn/exec',
            production: 'https://script.google.com/macros/s/AKfycbwRGv_X62H4NIMDvW_GLW9Efi7RGFbRm-DRqwrIcoZojmkxoChSaghR5Ma4D9CrC47aJQ/exec'
        }
    };
    const GAS_API_URL = ENV_CONFIG.URLS[ENV_CONFIG.MODE];
    window.MIYAMOTO_GAS_API_URL = GAS_API_URL;

    // テスト環境接続中は画面上部にバナーを自動表示（本番との取り違え防止）
    if (ENV_CONFIG.MODE === 'test') {
        const testBanner = document.createElement('div');
        testBanner.id = 'testEnvBanner';
        testBanner.style.cssText = 'background:#ecc94b; color:#744210; text-align:center; padding:6px 12px; font-size:0.85rem; font-weight:bold; position:sticky; top:0; z-index:9999; box-shadow:0 2px 4px rgba(0,0,0,0.1);';
        testBanner.innerHTML = '🧪 テスト環境モード（テスト用スプレッドシート接続中 — 本番データには影響しません）';
        document.body.insertBefore(testBanner, document.body.firstChild);
    }

    // XSS対策ヘルパー
    const escapeHtml = (str) => {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    };

    // Display Connection Info
    const serverIdDisplay = document.getElementById('connectedServerId');
    if (serverIdDisplay) {
        const idMatch = GAS_API_URL.match(/\/s\/([^\/]+)\/exec/);
        const shortId = idMatch ? idMatch[1].substring(0, 8) + '...' : 'Unknown';
        serverIdDisplay.textContent = shortId;
        serverIdDisplay.title = GAS_API_URL;
    }

    // Show sync status
    const showSyncing = (msg = '同期中...') => {
        toast.textContent = msg;
        toast.className = 'toast show';
    };
    const hideSyncing = () => {
        toast.className = 'toast';
    };

    // 汎用 GAS POST アクションヘルパー
    const postActionToGas = async (payload, timeoutMs = 30000) => {
        const controller = new AbortController();
        const timerId = setTimeout(() => controller.abort(), timeoutMs);
        try {
            const url = `${GAS_API_URL}${GAS_API_URL.includes('?') ? '&' : '?'}cb=${Date.now()}`;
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

    // Save to GAS (legacy full key overwrite - used for archive/force-push)
    const pushDataToGas = async (key, data) => {
        try {
            const payload = (typeof data === 'object') ? JSON.stringify(data) : data;
            console.log(`Syncing ${key}...`);
            const result = await postActionToGas({ action: 'saveData', key: key, data: payload });
            return result;
        } catch (err) {
            console.error('GAS Save failed:', err);
            return { success: false, error: err.message };
        }
    };

    // Helper: Fetch specific data key from GAS (二重JSON文字列化にも対応)
    const fetchFromGas = async (key) => {
        try {
            const url = `${GAS_API_URL}?key=${encodeURIComponent(key)}&cb=${Date.now()}`;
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

    // Fetch all data from GAS on load (タイムアウト30秒 ＋ 1回自動リトライ ＋ 成否boolean返却)
    const syncDataWithGas = async (isSilent = false, retryCount = 0) => {
        if (!isSilent) showSyncing(retryCount > 0 ? '再接続中...' : '最新データを同期中...');
        if (syncDataBtn) {
            syncDataBtn.classList.remove('sync-error');
            syncDataBtn.classList.add('syncing');
        }

        try {
            const controller = new AbortController();
            const id = setTimeout(() => controller.abort(), 30000);

            const urlWithCacheBuster = `${GAS_API_URL}${GAS_API_URL.includes('?') ? '&' : '?'}key=&cb=${Date.now()}`;

            const response = await fetch(urlWithCacheBuster, {
                signal: controller.signal,
                cache: 'no-store'
            });
            clearTimeout(id);

            if (!response.ok) throw new Error(`HTTP ${response.status}`);

            let remoteRaw = await response.json();
            let remoteData = remoteRaw;

            if (typeof remoteRaw === 'string') {
                try { remoteData = JSON.parse(remoteRaw); } catch (e) { }
            }

            if (remoteData && typeof remoteData === 'object' && !remoteData.error) {
                console.log('✅ GAS Sync Success. Received:', Object.keys(remoteData));

                const processAndStore = (localKey, remoteKey) => {
                    let val = remoteData[remoteKey];
                    if (val === undefined || val === null) return;

                    let parsed = val;
                    for (let i = 0; i < 3; i++) {
                        if (typeof parsed === 'string' && parsed !== "") {
                            try {
                                const tried = JSON.parse(parsed);
                                if (tried && (typeof tried === 'object' || Array.isArray(tried))) {
                                    parsed = tried;
                                } else {
                                    break;
                                }
                            } catch (e) { break; }
                        } else { break; }
                    }

                    // 日付キー正規化（タイムゾーンズレしないよう YYYY-MM-DD はそのまま採用）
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

                const resCount = Object.keys(JSON.parse(localStorage.getItem('miyamoto_reservations') || '{}')).length;
                const slotCount = Object.keys(JSON.parse(localStorage.getItem('miyamoto_open_slots') || '{}')).length;
                const userCount = JSON.parse(localStorage.getItem('miyamoto_users') || '[]').length;
                console.log(`Sync Summary: ResDays=${resCount}, SlotDays=${slotCount}, Users=${userCount}`);

                renderCalendar(currentDate);
                renderDashboard();
                if (ownerManagementModal && ownerManagementModal.classList.contains('show')) {
                    renderOwnerList();
                }

                if (syncDataBtn) syncDataBtn.classList.remove('syncing');
                if (!isSilent) {
                    showToast(`同期完了: 予約${resCount}日分, 枠設定${slotCount}日分`);
                }
                return true;
            } else {
                throw new Error(remoteData?.error || 'Invalid GAS response');
            }
        } catch (err) {
            console.error('GAS sync failed:', err);
            if (retryCount < 1) {
                console.log('Retrying GAS sync once...');
                return await syncDataWithGas(isSilent, retryCount + 1);
            }
            if (syncDataBtn) {
                syncDataBtn.classList.remove('syncing');
                syncDataBtn.classList.add('sync-error');
            }
            if (!isSilent) {
                showToast('サーバーとの同期に失敗しました。時間をおいて「最新に更新」を押してください。');
            }
            return false;
        }
    };

    const getOwners = () => {
        const data = localStorage.getItem('miyamoto_owners');
        try {
            return (data && data !== "undefined") ? JSON.parse(data) : [];
        } catch (e) { return []; }
    };

    const getReservations = () => {
        const data = localStorage.getItem('miyamoto_reservations');
        try {
            return (data && data !== "undefined") ? JSON.parse(data) : {};
        } catch (e) { return {}; }
    };

    const getUsers = () => {
        const data = localStorage.getItem('miyamoto_users');
        try {
            return (data && data !== "undefined") ? JSON.parse(data) : [];
        } catch (e) { return []; }
    };

    const saveUsers = (users) => {
        localStorage.setItem('miyamoto_users', JSON.stringify(users));
        pushDataToGas('users', users);
    };

    const setStoredPassword = (pwd) => {
        localStorage.setItem('miyamoto_admin_password', pwd);
        pushDataToGas('admin_password', pwd);
    };

    const saveOwners = (owners) => {
        localStorage.setItem('miyamoto_owners', JSON.stringify(owners));
        pushDataToGas('owners', owners); // Ensure this is sending the latest owner objects with passwords
    };

    // Updated saveReservation to accept an optional full map to avoid re-fetching stale data during Edit
    const saveReservation = (dateStr, data, updatedReservations = null) => {
        const reservations = updatedReservations || getReservations();
        if (!reservations[dateStr]) {
            reservations[dateStr] = [];
        }
        reservations[dateStr].push(data);
        localStorage.setItem('miyamoto_reservations', JSON.stringify(reservations));
        pushDataToGas('reservations', reservations);
        renderDashboard();
        renderCalendar(currentDate);
    };

    // --- Dashboard Logic ---
    const renderDashboard = () => {
        if (!dashboardTodayList || !dashboardWeekList) return;

        const reservations = getReservations();
        const today = new Date();
        // Zero out time for accurate date comparison
        today.setHours(0, 0, 0, 0);
        const todayStr = toLocalYMD(today);

        // --- 0. My Reservations Logic ---
        if (myReservationsSection && myReservationList) {
            if (!currentUserAccount) {
                myReservationsSection.style.display = 'none';
            } else {
                myReservationsSection.style.display = 'block';
                myReservationList.innerHTML = '';

                // Collect all future reservations for this user
                let myResEvents = [];
                const sortedDates = Object.keys(reservations).sort();

                sortedDates.forEach(dStr => {
                    const rDate = new Date(dStr);
                    if (rDate >= today) { // Future or Today
                        const dayRes = reservations[dStr] || [];
                        dayRes.forEach(r => {
                            const isOwner = r.studentId === currentUserAccount.studentId;
                            const isAttendee = r.additionalAttendees && Array.isArray(r.additionalAttendees) && r.additionalAttendees.some(a => a.id === currentUserAccount.studentId);

                            if (isOwner || isAttendee) {
                                myResEvents.push({ ...r, dateStr: dStr, dateObj: rDate });
                            }
                        });
                    }
                });

                // Deduplicate multi-slot bookings (group by timestamp or timeslot+name)
                // We reuse the grouping logic idea but just for display
                // Simple approach: Render them as items.
                // Better: Reuse the groupReservations logic if possible, or just accept raw list. 
                // Since this is across multiple days, grouping by day first is cleaner.

                if (myResEvents.length === 0) {
                    myReservationList.innerHTML = '<div style="color:#718096; font-size:0.85rem;">現在、予約はありません</div>';
                } else {
                    // Sort by Date then Time
                    myResEvents.sort((a, b) => {
                        if (a.dateStr !== b.dateStr) return a.dateObj - b.dateObj;
                        return a.timeSlot.localeCompare(b.timeSlot);
                    });

                    // Limit? Maybe show all or top 5. User asked for "dashboard ... displayed". Start with all or reasonable limit.
                    // Let's show all for "My" reservations as they are critical.

                    const MAX_MY_SHOW = 3;
                    let hasHiddenMyRes = false;

                    myResEvents.forEach((r, index) => {
                        // Simplify display: [Date] [Time] [Tag]
                        const d = r.dateObj;
                        const dayName = ["日", "月", "火", "水", "木", "金", "土"][d.getDay()];
                        const dateDisplay = `${d.getMonth() + 1}/${d.getDate()}(${dayName})`;

                        let tag = '';
                        if (r.privacyType === 'open') tag = '<span style="font-size:0.65rem; background:#ecc94b; color:white; padding:1px 3px; border-radius:2px; margin-left:4px;">同席可</span>';

                        const item = document.createElement('div');
                        item.style.marginBottom = '6px';
                        item.style.padding = '8px';
                        item.style.background = '#ebf8ff'; // Light blue for MY res
                        item.style.borderLeft = '3px solid #3182ce';
                        item.style.borderRadius = '4px';
                        item.style.cursor = 'pointer';

                        const isHidden = index >= MAX_MY_SHOW;
                        if (isHidden) {
                            item.style.display = 'none';
                            item.classList.add('my-res-hidden');
                            hasHiddenMyRes = true;
                        }

                        let groupBadge = '';
                        if (r.attendees > 1) {
                            groupBadge = `<span style="font-size:0.7rem; background:#38a169; color:white; padding:1px 5px; border-radius:4px; margin-left:8px;">グループ (${r.attendees}名)</span>`;
                        } else {
                            groupBadge = `<span style="font-size:0.7rem; background:#718096; color:white; padding:1px 5px; border-radius:4px; margin-left:8px;">個人</span>`;
                        }

                        item.innerHTML = `
                            <div style="font-weight:700; color:#2c5282; display:flex; justify-content:space-between;">
                                <span>${dateDisplay} ${r.timeSlot.split(' - ')[0]}~</span>
                                ${tag}
                            </div>
                            <div style="font-size:0.8rem; margin-top:2px; display:flex; align-items:center;">
                                <span>${r.type === 'research' ? '研究相談' : (r.type === 'report' ? '進捗報告' : 'その他')}</span>
                                ${groupBadge}
                            </div>
                         `;

                        item.addEventListener('click', () => showReservationDetails(r, r.dateStr));
                        myReservationList.appendChild(item);
                    });

                    if (hasHiddenMyRes) {
                        const showAllBtn = document.createElement('button');
                        showAllBtn.textContent = 'すべて表示する';
                        showAllBtn.style.width = '100%';
                        showAllBtn.style.padding = '8px';
                        showAllBtn.style.marginTop = '4px';
                        showAllBtn.style.background = '#bee3f8';
                        showAllBtn.style.border = 'none';
                        showAllBtn.style.borderRadius = '4px';
                        showAllBtn.style.color = '#2c5282';
                        showAllBtn.style.fontSize = '0.8rem';
                        showAllBtn.style.cursor = 'pointer';
                        showAllBtn.style.fontWeight = 'bold';

                        let isExpanded = false;
                        showAllBtn.addEventListener('click', () => {
                            const hiddenItems = document.querySelectorAll('.my-res-hidden');
                            if (!isExpanded) {
                                hiddenItems.forEach(el => el.style.display = 'block');
                                showAllBtn.textContent = '折りたたむ';
                                isExpanded = true;
                            } else {
                                hiddenItems.forEach(el => el.style.display = 'none');
                                showAllBtn.textContent = 'すべて表示する';
                                isExpanded = false;
                            }
                        });
                        myReservationList.appendChild(showAllBtn);
                    }
                }
            }
        }

        // Helper to group reservations by timestamp (for multi-slot bookings)
        const groupReservations = (resList) => {
            const groups = {};
            resList.forEach(r => {
                // Use timestamp as unique ID for a booking action
                // Fallback to timeSlot+name if no timestamp (legacy data)
                const key = r.timestamp || (r.timeSlot + r.name);
                if (!groups[key]) {
                    groups[key] = { ...r, _rawSlots: [r.timeSlot] };
                } else {
                    groups[key]._rawSlots.push(r.timeSlot);
                }
            });

            return Object.values(groups).map(g => {
                // If we have a stored fullRange, prefer it.
                // Otherwise calculate min-max from slots
                if (!g.fullRange) {
                    g._rawSlots.sort();
                    const startSlot = g._rawSlots[0];
                    const endSlot = g._rawSlots[g._rawSlots.length - 1];
                    const start = startSlot.split(' - ')[0];

                    let end = '';
                    if (endSlot.includes(' - ')) {
                        end = endSlot.split(' - ')[1];
                    } else {
                        const [h, m] = endSlot.split(':').map(Number);
                        if (!isNaN(h) && !isNaN(m)) {
                            let endM = m + 10;
                            let endH = h;
                            if (endM >= 60) { endM -= 60; endH++; }
                            end = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
                        }
                    }
                    g.timeSlot = end ? `${start} - ${end}` : start; // Update display time securely
                } else {
                    g.timeSlot = g.fullRange;
                }
                return g;
            });
        };

        // Render Today
        const rawTodayRes = reservations[todayStr] || [];
        const todayGroups = groupReservations(rawTodayRes);
        todayGroups.sort((a, b) => a.timeSlot.localeCompare(b.timeSlot));

        if (todayGroups.length === 0) {
            dashboardTodayList.innerHTML = '<div style="color:#a0aec0; font-size:0.8rem;">予約はありません</div>';
        } else {
            dashboardTodayList.innerHTML = '';
            todayGroups.forEach(r => {
                const item = document.createElement('div');
                item.style.marginBottom = '6px';
                item.style.padding = '6px';
                item.style.background = '#f7fafc';
                item.style.borderRadius = '6px';
                item.style.borderLeft = '3px solid var(--color-primary)';

                // Show "Open" tag if applicable
                let tag = '';
                if (r.privacyType === 'open') tag = '<span style="font-size:0.7rem; background:#ecc94b; color:white; padding:1px 4px; border-radius:3px; margin-left:4px;">同席可</span>';

                // Group Badge Logic
                let groupBadge = '';
                if (r.attendees > 1) {
                    groupBadge = `<span style="font-size:0.7rem; background:#38a169; color:white; padding:1px 5px; border-radius:4px; margin-left:8px;">グループ (${r.attendees}名)</span>`;
                } else {
                    groupBadge = `<span style="font-size:0.7rem; background:#718096; color:white; padding:1px 5px; border-radius:4px; margin-left:8px;">個人</span>`;
                }

                item.innerHTML = `
                    <div style="font-weight:700; color:#2d3748; display:flex; justify-content:space-between; align-items:center;">
                        <span>
                            ${r.timeSlot.split(' - ')[0]} - ${r.timeSlot.split(' - ')[1]}
                            ${tag}
                        </span>
                    </div>
                    <div style="font-size:0.8rem; display:flex; align-items:center; margin-top:2px;">
                        <span>${r.name} 様</span>
                        ${groupBadge}
                    </div>
                `;

                // Add Click Event for Details
                item.style.cursor = 'pointer';
                item.addEventListener('click', () => showReservationDetails(r, todayStr));

                dashboardTodayList.appendChild(item);
            });
        }

        // Render Week (Tomorrow to +7 days)
        dashboardWeekList.innerHTML = '';
        let hasWeekRes = false;
        let weekResCount = 0;
        const MAX_WEEK_SHOW = 3;
        let hasHiddenItems = false;

        for (let i = 1; i <= 7; i++) {
            const nextDay = new Date(today);
            nextDay.setDate(today.getDate() + i);
            const nextDayStr = toLocalYMD(nextDay);
            const dayName = ["日", "月", "火", "水", "木", "金", "土"][nextDay.getDay()];

            const rawDayRes = reservations[nextDayStr] || [];
            if (rawDayRes.length > 0) {
                const dayGroups = groupReservations(rawDayRes);
                dayGroups.sort((a, b) => a.timeSlot.localeCompare(b.timeSlot));

                hasWeekRes = true;

                // Header Visibility Logic
                // If we have already reached the limit before starting this day, hide the header too.
                const isHeaderHidden = weekResCount >= MAX_WEEK_SHOW;

                const dayHeader = document.createElement('div');
                dayHeader.style.fontSize = '0.85rem';
                dayHeader.style.fontWeight = '700';
                dayHeader.style.color = '#718096';
                dayHeader.style.marginTop = '10px';
                dayHeader.style.marginBottom = '4px';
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

                    let tag = '';
                    if (r.privacyType === 'open') tag = '<span style="font-size:0.65rem; background:#ecc94b; color:white; padding:1px 3px; border-radius:2px; margin-left:4px;">同席可</span>';

                    const item = document.createElement('div');
                    item.style.marginBottom = '4px';
                    item.style.padding = '4px 8px';
                    item.style.borderLeft = '2px solid #cbd5e0';
                    // Hidden styling
                    if (isItemHidden) {
                        item.style.display = 'none';
                        item.classList.add('week-hidden-item');
                    }

                    // Check if deletable (Week view)
                    let deleteAction = '';
                    if (currentUserAccount || isAdminMode) {
                        const isOwner = currentUserAccount && r.studentId === currentUserAccount.studentId;
                        const isAttendee = currentUserAccount && r.additionalAttendees && Array.isArray(r.additionalAttendees) && r.additionalAttendees.some(a => a.id === currentUserAccount.studentId);
                        const isAdmin = isAdminMode;

                        if (isOwner || isAttendee || isAdmin) {
                            deleteAction = `<button class="cancel-my-res-btn" data-date="${nextDayStr}" data-timestamp="${r.timestamp}" style="margin-left:auto; padding:2px 6px; font-size:0.65rem; color:white; background:#e53e3e; border:none; border-radius:4px; cursor:pointer;">取消</button>`;
                        }
                    }

                    // Group Badge Logic
                    let groupBadge = '';
                    if (r.attendees > 1) {
                        groupBadge = `<span style="font-size:0.65rem; background:#38a169; color:white; padding:1px 4px; border-radius:4px; margin-left:6px;">グループ (${r.attendees}名)</span>`;
                    } else {
                        groupBadge = `<span style="font-size:0.65rem; background:#718096; color:white; padding:1px 4px; border-radius:4px; margin-left:6px;">個人</span>`;
                    }

                    item.innerHTML = `
                        <div style="display:flex; justify-content:space-between; align-items:start;">
                            <div>
                                <span style="font-weight:600; margin-right:6px;">${r.timeSlot}</span>${tag}<br>
                                <div style="font-size:0.8rem; display:flex; align-items:center; margin-top:2px;">
                                    <span>${r.name} 様</span>
                                    ${groupBadge}
                                </div>
                            </div>
                        </div>
                    `;

                    // Add Click for Details
                    item.style.cursor = 'pointer';
                    item.addEventListener('click', () => showReservationDetails(r, nextDayStr));

                    dashboardWeekList.appendChild(item);
                });
            }
        }

        if (!hasWeekRes) {
            dashboardWeekList.innerHTML = '<div style="color:#a0aec0; font-size:0.8rem;">今週の予約はありません</div>';
        } else if (hasHiddenItems) {
            // Add "Show All" button
            const showAllBtn = document.createElement('button');
            showAllBtn.textContent = 'すべて表示する';
            showAllBtn.style.width = '100%';
            showAllBtn.style.padding = '8px';
            showAllBtn.style.marginTop = '8px';
            showAllBtn.style.background = '#e2e8f0';
            showAllBtn.style.border = 'none';
            showAllBtn.style.borderRadius = '4px';
            showAllBtn.style.color = '#4a5568';
            showAllBtn.style.fontSize = '0.8rem';
            showAllBtn.style.cursor = 'pointer';

            let isExpanded = false;
            showAllBtn.addEventListener('click', () => {
                const hiddenItems = document.querySelectorAll('.week-hidden-item');
                if (!isExpanded) {
                    // Expand
                    hiddenItems.forEach(el => el.style.display = 'block');
                    showAllBtn.textContent = '折りたたむ';
                    isExpanded = true;
                } else {
                    // Collapse
                    hiddenItems.forEach(el => el.style.display = 'none');
                    showAllBtn.textContent = 'すべて表示する';
                    isExpanded = false;
                }
            });
            dashboardWeekList.appendChild(showAllBtn);
        }
    };

    // Cancel Reservation (サーバー側トランザクションで安全に削除・メール送信・2重POST解消)
    const cancelReservation = async (dateStr, timestamp) => {
        const reservations = getReservations();
        const dayRes = reservations[dateStr] || [];
        const resToDelete = dayRes.find(r => {
            const key = r.timestamp || (r.timeSlot + r.name);
            return key === timestamp;
        });

        let notification = null;
        if (resToDelete && resToDelete.email) {
            const owners = getOwners();
            const ownerEmails = owners.filter(o => o.notify && o.email).map(o => o.email).join(',');
            notification = {
                to: resToDelete.email,
                cc: ownerEmails,
                subject: `【宮本研】予約キャンセルの完了 (${dateStr})`,
                body: `${resToDelete.name} 様\n\n以下の予約が取り消されました。\n\n日時: ${dateStr} ${resToDelete.timeSlot}\n内容: ${resToDelete.type === 'research' ? '研究相談' : (resToDelete.type === 'report' ? '進捗報告' : 'その他')}\n\nまたのご利用をお待ちしております。`
            };
        }

        showSyncing('予約を取り消し中...');
        try {
            const result = await postActionToGas({
                action: 'cancelReservation',
                date: dateStr,
                timestamp: timestamp,
                timeSlot: resToDelete ? resToDelete.timeSlot : '',
                name: resToDelete ? resToDelete.name : '',
                notification: notification
            });

            if (result && result.success) {
                if (result.updatedReservations) {
                    localStorage.setItem('miyamoto_reservations', JSON.stringify(result.updatedReservations));
                }
                renderDashboard();
                renderCalendar(currentDate);
                showToast('予約を取り消しました');
            } else {
                alert('予約の取り消しに失敗しました: ' + (result?.error || '不明なエラー'));
                await syncDataWithGas(true);
            }
        } catch (err) {
            alert('サーバー通信エラーのため予約を取り消せませんでした。');
        }
    };

    // Show Reservation Details
    const showReservationDetails = (r, dateStr) => {
        if (!reservationDetailsBody) return;

        const transFormat = (f) => {
            const map = {
                'presential': '対面',
                'remote': 'リモート (Zoom/Teams)',
                'online': 'リモート (Zoom/Teams)',
                'offline': '対面',
                'Online': 'リモート (Zoom/Teams)',
                'Offline': '対面'
            };
            return map[f] || (f === 'presential' ? '対面' : (f === 'remote' ? 'リモート (Zoom/Teams)' : '未設定'));
        };
        const transType = (t) => {
            const map = {
                'research': '研究相談',
                'report': '進捗報告',
                'other': 'その他',
                'interview': '研究相談',
                'consultation': '進捗報告'
            };
            return map[t] || t;
        };
        const transPrivacy = (p) => {
            if (p === 'open') return '同席を許可';
            if (p === 'private') return '個別面談 (非公開)';
            return '個別面談 (非公開)'; // Default safe fallback
        };

        let attendeesHtml = '';
        if (r.attendees > 1 && r.additionalAttendees && r.additionalAttendees.length > 0) {
            attendeesHtml += '<div style="margin-top:0.5rem; padding-top:0.5rem; border-top:1px dashed #e2e8f0;">';
            r.additionalAttendees.forEach((a, index) => {
                attendeesHtml += `<div style="margin-bottom:0.2rem;"><strong>参加者 ${index + 2}:</strong> ${escapeHtml(a.name)} (${escapeHtml(a.id)})</div>`;
            });
            attendeesHtml += '</div>';
        }

        const dateObj = new Date(dateStr);
        const dateDisplay = `${dateObj.getMonth() + 1}/${dateObj.getDate()}`;

        reservationDetailsBody.innerHTML = `
            <div style="margin-bottom:0.5rem;"><strong>日時:</strong> ${escapeHtml(dateDisplay)} ${escapeHtml(r.timeSlot)}</div>
            <div style="margin-bottom:0.5rem;"><strong>氏名:</strong> ${escapeHtml(r.name)}</div>
            <div style="margin-bottom:0.5rem;"><strong>学籍番号:</strong> ${escapeHtml(r.studentId)}</div>
            <div style="margin-bottom:0.5rem;"><strong>開催形式:</strong> ${escapeHtml(transFormat(r.format))}</div>
            <div style="margin-bottom:0.5rem;"><strong>面談内容:</strong> ${escapeHtml(transType(r.type))}</div>
            <div style="margin-bottom:0.5rem;"><strong>公開設定:</strong> ${escapeHtml(transPrivacy(r.privacyType))}</div>
            ${attendeesHtml}
            <div style="margin-top:1rem; padding:0.5rem; background:#f7fafc; border-radius:4px;">
                <strong>備考/相談内容:</strong><br>
                <div style="white-space:pre-wrap;">${escapeHtml(r.remarks) || 'なし'}</div>
            </div>
        `;

        // Only show contact info to Admins or Owner
        let showContact = false;
        if (currentUserAccount) {
            if (currentUserAccount.status === 'faculty' || currentUserAccount.status === 'admin') showContact = true;
            if (currentUserAccount.studentId === r.studentId) showContact = true;
        }
        if (typeof isAdminMode !== 'undefined' && isAdminMode) showContact = true;

        if (showContact && r.email) {
            reservationDetailsBody.innerHTML += `<div style="margin-top:0.5rem; color:#718096; font-size:0.9rem;"><strong>連絡先:</strong> ${escapeHtml(r.email)}</div>`;
        }

        // --- Memo Functionality ---
        let isOwnerForMemo = currentUserAccount && r.studentId === currentUserAccount.studentId;
        let isAdminForMemo = (typeof isAdminMode !== 'undefined' && isAdminMode) || (currentUserAccount && (currentUserAccount.status === 'faculty' || currentUserAccount.status === 'admin'));

        if (isOwnerForMemo || isAdminForMemo) {
            const memoSection = document.createElement('div');
            memoSection.style.marginTop = '1rem';
            memoSection.style.paddingTop = '1rem';
            memoSection.style.borderTop = '1px dashed #cbd5e0';

            let memoHtml = '';

            // Student Memo (Editable: Owner, Viewable: Owner & Admin)
            if (isOwnerForMemo || isAdminForMemo) {
                memoHtml += `<div style="margin-bottom:1rem;">
                    <label style="font-weight:bold; font-size:0.9rem; display:block; margin-bottom:4px;">学生用メモ <span style="font-weight:normal; font-size:0.8rem; color:#718096;">(備忘録)</span></label>
                    <textarea id="memoStudent" style="width:100%; border:1px solid #cbd5e0; border-radius:4px; padding:6px; font-size:0.9rem; resize:vertical; font-family:inherit;" rows="3" ${!isOwnerForMemo ? 'disabled' : ''} placeholder="学習の振り返りや、次回への課題などを記録しましょう。">${r.noteStudent || ''}</textarea>
                 </div>`;
            }

            // Shared Feedback / Minutes (Editable: Admin, Viewable: Owner & Admin) - NEW
            if (isOwnerForMemo || isAdminForMemo) {
                memoHtml += `<div style="margin-bottom:1rem;">
                    <label style="font-weight:bold; font-size:0.9rem; display:block; margin-bottom:4px; color:#2b6cb0;">共有議事録・フィードバック <span style="font-weight:normal; font-size:0.8rem; color:#718096;">(学生も閲覧可)</span></label>
                    <textarea id="memoShared" style="width:100%; border:1px solid #4299e1; border-radius:4px; padding:6px; font-size:0.9rem; resize:vertical; background:#ebf8ff; font-family:inherit;" rows="3" ${!isAdminForMemo ? 'disabled' : ''} placeholder="面談の議事録や教員からのフィードバック（学生に公開されます）。">${r.noteShared || ''}</textarea>
                 </div>`;
            }

            // Faculty Memo (Editable: Admin, Viewable: Admin only)
            if (isAdminForMemo) {
                memoHtml += `<div style="margin-bottom:1rem;">
                    <label style="font-weight:bold; font-size:0.9rem; display:block; margin-bottom:4px; color:#e53e3e;">教員用メモ <span style="font-weight:normal; font-size:0.8rem; color:#e53e3e;">(非公開)</span></label>
                    <textarea id="memoFaculty" style="width:100%; border:1px solid #fc8181; border-radius:4px; padding:6px; font-size:0.9rem; resize:vertical; background:#fff5f5; font-family:inherit;" rows="3" placeholder="指導記録、評価など（学生には見えません）。">${r.noteFaculty || ''}</textarea>
                 </div>`;
            }

            memoHtml += `<div style="text-align:right;">
                <button id="saveMemoBtn" style="background:#2b6cb0; color:white; border:none; padding:6px 16px; border-radius:4px; cursor:pointer; font-size:0.85rem; box-shadow:0 2px 4px rgba(0,0,0,0.1); font-weight:bold;">内容を保存</button>
            </div>`;

            memoSection.innerHTML = memoHtml;
            reservationDetailsBody.appendChild(memoSection);

            // Memo Logic (サーバー側 updateMemo アクションで全スロット一括更新)
            setTimeout(() => {
                const saveBtn = document.getElementById('saveMemoBtn');
                if (saveBtn) {
                    saveBtn.addEventListener('click', async () => {
                        const studentNoteEl = document.getElementById('memoStudent');
                        const sharedNoteEl = document.getElementById('memoShared');
                        const facultyNoteEl = document.getElementById('memoFaculty');

                        const studentNote = isOwnerForMemo && studentNoteEl ? studentNoteEl.value : undefined;
                        const sharedNote = isAdminForMemo && sharedNoteEl ? sharedNoteEl.value : undefined;
                        const facultyNote = isAdminForMemo && facultyNoteEl ? facultyNoteEl.value : undefined;

                        const payload = {
                            action: 'updateMemo',
                            date: dateStr,
                            timestamp: r.timestamp || (r.timeSlot + r.name)
                        };
                        if (studentNote !== undefined) payload.noteStudent = studentNote;
                        if (sharedNote !== undefined) payload.noteShared = sharedNote;
                        if (facultyNote !== undefined) payload.noteFaculty = facultyNote;

                        saveBtn.disabled = true;
                        saveBtn.textContent = '保存中...';
                        try {
                            const result = await postActionToGas(payload);
                            if (result && result.success) {
                                if (result.updatedReservations) {
                                    localStorage.setItem('miyamoto_reservations', JSON.stringify(result.updatedReservations));
                                }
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
            }, 0);
        }

        // Add Edit Button if owner or admin
        // Add Edit & Cancel Buttons if owner or admin
        let canEdit = false;
        if (currentUserAccount || typeof isAdminMode !== 'undefined' && isAdminMode) {
            const isOwner = currentUserAccount && r.studentId === currentUserAccount.studentId;
            const isAttendee = currentUserAccount && r.additionalAttendees && Array.isArray(r.additionalAttendees) && r.additionalAttendees.some(a => a.id === currentUserAccount.studentId);
            const isAdmin = (typeof isAdminMode !== 'undefined' && isAdminMode) || (currentUserAccount && (currentUserAccount.status === 'faculty' || currentUserAccount.status === 'admin'));
            if (isOwner || isAdmin || isAttendee) canEdit = true;
        }

        if (canEdit) {
            const btnContainer = document.createElement('div');
            btnContainer.style.marginTop = '1.5rem';
            btnContainer.style.display = 'flex';
            btnContainer.style.justifyContent = 'center';
            btnContainer.style.gap = '1rem';

            btnContainer.innerHTML = `
                <button id="editReservationBtn" class="submit-btn" style="background:#3182ce; flex:1; max-width:200px;">修正する</button>
                <button id="cancelDetailsReservationBtn" class="submit-btn" style="background:#e53e3e; flex:1; max-width:200px;">取り消す</button>
            `;
            reservationDetailsBody.appendChild(btnContainer);

            // --- Google Calendar Button Removed ---

            document.getElementById('editReservationBtn').addEventListener('click', () => {
                reservationDetailsModal.classList.remove('show');
                editReservation(dateStr, r);
            });

            document.getElementById('cancelDetailsReservationBtn').addEventListener('click', () => {
                if (confirm('本当にこの予約を取り消しますか？\n(取り消すと復元できません)')) {
                    cancelReservation(dateStr, r.timestamp);
                    reservationDetailsModal.classList.remove('show');
                }
            });
        }

        reservationDetailsModal.classList.add('show');
    };

    // Edit Reservation Logic (範囲文字列のパース＆所要枠数復元を修復)
    const editReservation = (dateStr, r) => {
        // Switch to form view
        if (reservationModal) {
            reservationModal.classList.add('show');
            if (bookingScheduleView) bookingScheduleView.style.display = 'none';
            if (bookingFormContainer) bookingFormContainer.style.display = 'block';
        }

        // Set Headers
        const dateObj = new Date(dateStr);
        if (modalDateTitle) {
            modalDateTitle.textContent = `${dateObj.getMonth() + 1}月${dateObj.getDate()}日の予約修正`;
            modalDateTitle.dataset.date = dateStr;
        }

        // 新規予約時に生成された startTimeSelect があれば隠し、読み取り専用表示を出す
        const existingSelect = document.getElementById('startTimeSelect');
        if (existingSelect) existingSelect.style.display = 'none';
        const displayEl = document.getElementById('selectedTimeDisplay');
        if (displayEl) displayEl.style.display = 'block';

        // 開始時刻単体("HH:MM")と元の枠数を復元
        const reservations = getReservations();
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

        // Fill Form
        const safeVal = (id, val) => { const el = document.getElementById(id); if (el) el.value = val || ''; };

        safeVal('name', r.name);
        safeVal('studentId', r.studentId);
        safeVal('email', r.email);
        safeVal('attendees', r.attendees || 1);
        safeVal('selectedTimeDisplay', `${dateStr}  ${r.timeSlot}`);
        safeVal('timeSlot', startSlotOnly);

        // Selects
        const formatSelect = document.getElementById('format');
        if (formatSelect && r.format) formatSelect.value = r.format;
        const typeSelect = document.getElementById('type');
        if (typeSelect && r.type) typeSelect.value = r.type;

        // Remarks
        const remarksArea = document.getElementById('remarks') || document.querySelector('#reservationForm textarea');
        if (remarksArea) remarksArea.value = r.remarks || '';

        // Privacy
        const privacyRadios = document.getElementsByName('privacyType');
        privacyRadios.forEach(radio => {
            if (radio.value === r.privacyType) radio.checked = true;
        });

        // Additional Attendees
        if (additionalAttendeesContainer) {
            additionalAttendeesContainer.innerHTML = '';
            if (r.additionalAttendees && r.additionalAttendees.length > 0) {
                r.additionalAttendees.forEach((a, index) => {
                    const div = document.createElement('div');
                    div.style.marginBottom = '1.5rem';
                    div.style.padding = '1rem';
                    div.style.backgroundColor = '#f8fafc';
                    div.style.borderRadius = '8px';
                    div.style.border = '1px solid #e2e8f0';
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

        // Restore & Lock Duration (元の枠数に一致させる)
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

        // Set Edit Mode
        const modeEl = document.getElementById('editMode');
        if (modeEl) modeEl.value = 'true';
        const tsEl = document.getElementById('originalTimestamp');
        if (tsEl) tsEl.value = targetKey;

        // Change Button Text
        if (reservationForm) {
            const submitBtn = reservationForm.querySelector('.submit-btn');
            if (submitBtn) {
                submitBtn.textContent = '変更を保存する';
                submitBtn.style.background = '#3182ce';
            }
        }
    };

    // Safe Delete (Admin/Manual: サーバー側 cancelReservation トランザクション使用)
    const deleteReservation = async (dateStr, targetKeyOrIndex, callback = null) => {
        const reservations = getReservations();
        const dayRes = reservations[dateStr] || [];
        let targetRes = null;
        if (typeof targetKeyOrIndex === 'number') {
            targetRes = dayRes[targetKeyOrIndex];
        } else {
            targetRes = dayRes.find(r => (r.timestamp || (r.timeSlot + r.name)) === targetKeyOrIndex);
        }

        if (!targetRes) {
            alert('予約が見つかりませんでした。最新データを再同期します。');
            await syncDataWithGas(true);
            if (callback) callback();
            return;
        }

        const targetKey = targetRes.timestamp || (targetRes.timeSlot + targetRes.name);
        showSyncing('予約を削除中...');
        try {
            const result = await postActionToGas({
                action: 'cancelReservation',
                date: dateStr,
                timestamp: targetKey,
                timeSlot: targetRes.timeSlot,
                name: targetRes.name
            });

            if (result && result.success) {
                if (result.updatedReservations) {
                    localStorage.setItem('miyamoto_reservations', JSON.stringify(result.updatedReservations));
                }
                renderDashboard();
                renderCalendar(currentDate);
                if (adminDayModal && adminDayModal.classList.contains('show')) {
                    renderAdminReservationsList(dateStr);
                }
                if (callback) callback();
                showToast('予約を削除しました');
            } else {
                alert('予約の削除に失敗しました: ' + (result?.error || '不明なエラー'));
                await syncDataWithGas(true);
                if (callback) callback();
            }
        } catch (err) {
            alert('通信エラーのため予約を削除できませんでした。');
        }
    };

    const getOpenSlots = () => {
        const data = localStorage.getItem('miyamoto_open_slots');
        return data ? JSON.parse(data) : {};
    };

    // 指定日付のみをサーバー側で安全にマージ更新（他日付の上書き競合を防止）
    const saveOpenSlotsForDates = async (updatesMap) => {
        const open = getOpenSlots();
        Object.keys(updatesMap).forEach(dateStr => {
            const slots = updatesMap[dateStr];
            if (!Array.isArray(slots) || slots.length === 0) {
                delete open[dateStr];
            } else {
                open[dateStr] = slots;
            }
        });
        localStorage.setItem('miyamoto_open_slots', JSON.stringify(open));

        try {
            const result = await postActionToGas({ action: 'updateOpenSlots', updates: updatesMap });
            if (result && result.success && result.updatedOpenSlots) {
                localStorage.setItem('miyamoto_open_slots', JSON.stringify(result.updatedOpenSlots));
            }
            return result;
        } catch (err) {
            console.error('updateOpenSlots failed:', err);
            showToast('枠設定の保存に失敗しました。通信状況をご確認ください。');
            return { success: false, error: err.message };
        }
    };

    const saveOpenSlots = (open) => {
        localStorage.setItem('miyamoto_open_slots', JSON.stringify(open));
        pushDataToGas('open_slots', open);
    };

    const toggleOpenSlot = (dateStr, slot) => {
        const open = getOpenSlots();
        const daySlots = open[dateStr] ? [...open[dateStr]] : [];

        const index = daySlots.indexOf(slot);
        if (index === -1) {
            daySlots.push(slot);
        } else {
            daySlots.splice(index, 1);
        }
        daySlots.sort();

        saveOpenSlotsForDates({ [dateStr]: daySlots });
        renderCalendar(currentDate);
        renderDashboard();
    };

    const getAvailableSlots = (dateStr) => {
        const reservations = getReservations();
        const openSlotsMap = getOpenSlots();

        const daysReservations = reservations[dateStr] || [];
        const daysOpen = openSlotsMap[dateStr] || []; // Default is empty (No slots available)

        const bookedTimes = daysReservations.map(r => r.timeSlot);

        // Available = In Open List AND Not Booked
        return daysOpen.filter(slot => !bookedTimes.includes(slot));
    };

    const getDateConfig = () => JSON.parse(localStorage.getItem('miyamoto_date_config')) || {};
    const saveDateConfig = (c, targetDateStr = null) => {
        localStorage.setItem('miyamoto_date_config', JSON.stringify(c));
        if (targetDateStr) {
            postActionToGas({ action: 'updateDateConfig', date: targetDateStr, config: c[targetDateStr] || {} })
                .then(res => {
                    if (res && res.success && res.updatedDateConfig) {
                        localStorage.setItem('miyamoto_date_config', JSON.stringify(res.updatedDateConfig));
                    }
                })
                .catch(() => {});
        } else {
            pushDataToGas('date_config', c);
        }
        renderCalendar(currentDate);
    };

    // --- Helper Functions ---
    const toLocalYMD = (date) => {
        const offset = date.getTimezoneOffset() * 60000;
        const localDate = new Date(date.getTime() - offset);
        return localDate.toISOString().split('T')[0];
    };
    // Calendar Render Logic
    const renderCalendar = (date) => {
        calendarGrid.innerHTML = '';
        const year = date.getFullYear();
        const month = date.getMonth();

        // Update Header
        const monthNames = ["1月", "2月", "3月", "4月", "5月", "6月", "7月", "8月", "9月", "10月", "11月", "12月"];
        currentMonthDisplay.textContent = `${year}年 ${monthNames[month]}`;

        // Day Headers
        const days = ["日", "月", "火", "水", "木", "金", "土"];
        days.forEach(day => {
            const el = document.createElement('div');
            el.className = 'calendar-cell header-cell';
            el.textContent = day;
            calendarGrid.appendChild(el);
        });

        // Date Logic
        const firstDayOfMonth = new Date(year, month, 1).getDay();
        const daysInMonth = new Date(year, month + 1, 0).getDate();

        // Empty cells for previous month
        for (let i = 0; i < firstDayOfMonth; i++) {
            const el = document.createElement('div');
            el.className = 'calendar-cell empty-cell';
            calendarGrid.appendChild(el);
        }

        // Days
        const todayMidnight = new Date();
        todayMidnight.setHours(0, 0, 0, 0);
        const todayYMD = toLocalYMD(new Date());

        const reservations = getReservations();
        const openSlotsMap = getOpenSlots();

        // ツールチップ生成ヘルパー（未来日・管理者過去日で共通利用）
        const buildSlotTooltip = (daysOpen, daysReservations, titleText) => {
            const tooltip = document.createElement('div');
            tooltip.className = 'cell-tooltip';
            let tooltipHtml = `<div class="tooltip-title">${titleText}</div><div class="tooltip-grid">`;
            timeSlots.forEach(slot => {
                let className = 'tooltip-slot';
                const isOpen = daysOpen.some(s => s === slot || s.startsWith(slot + ' '));
                const isBooked = daysReservations.some(r => (r.timeSlot === slot || r.timeSlot.startsWith(slot + ' ')) && r.privacyType !== 'open');
                const hasOpenBooking = daysReservations.some(r => (r.timeSlot === slot || r.timeSlot.startsWith(slot + ' ')) && r.privacyType === 'open');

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

        // 予約を timestamp 単位でユニーク集計するヘルパー
        const getUniqueBookings = (daysReservations) => {
            const uniqueBookings = {};
            daysReservations.forEach(r => {
                const key = r.timestamp || (r.timeSlot + r.name);
                if (!uniqueBookings[key]) uniqueBookings[key] = r;
            });
            const list = Object.values(uniqueBookings);
            list.sort((a, b) => a.timeSlot.localeCompare(b.timeSlot));
            return list;
        };

        for (let i = 1; i <= daysInMonth; i++) {
            const d = new Date(year, month, i);
            const dateStr = toLocalYMD(d);
            const el = document.createElement('div');
            el.className = 'calendar-cell';

            if (todayYMD === dateStr) {
                el.classList.add('is-today');
            }

            // Render Date Number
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

                // 管理者モード時のみ、過去日の予約件数をすっきり1行で表示＆クリック閲覧可
                if (isAdminMode) {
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
                        openAdminModal(d, dateStr);
                    });
                }
            } else {
                // Availability Logic (当日〜未来日)
                let availableCount = 0;
                daysOpen.forEach(slot => {
                    const resInSlot = daysReservations.filter(r => r.timeSlot === slot);
                    if (resInSlot.length === 0) {
                        availableCount++;
                    } else {
                        const allOpen = resInSlot.every(r => r.privacyType === 'open');
                        if (allOpen) availableCount++;
                    }
                });

                // Status Dots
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

                // Booking Count Badge
                if (uniqueResList.length > 0) {
                    const earliestTime = uniqueResList[0].timeSlot.split(' - ')[0];
                    const countBadge = document.createElement('div');
                    countBadge.className = 'booking-count-badge';
                    countBadge.textContent = `${earliestTime} (${uniqueResList.length}件)`;
                    el.appendChild(countBadge);
                }

                // Remaining Slots Badge
                if (availableCount > 0) {
                    const remainingBadge = document.createElement('div');
                    remainingBadge.className = 'remaining-count-badge';
                    remainingBadge.textContent = `残${availableCount}枠`;
                    el.appendChild(remainingBadge);
                }

                // Tooltip
                el.appendChild(buildSlotTooltip(daysOpen, daysReservations, '予約状況'));

                // Add Click Event
                el.addEventListener('click', () => {
                    if (!isAdminMode) {
                        const dateConfig = getDateConfig();
                        const todayStr = toLocalYMD(new Date());

                        if (dateStr === todayStr) {
                            const config = dateConfig[dateStr] || {};
                            if (config.allowSameDay === false) {
                                alert('本日の当日予約は受け付けていません。');
                                return;
                            }
                        }
                        openBookingModal(d, dateStr);
                    } else {
                        openAdminModal(d, dateStr);
                    }
                });
            }

            calendarGrid.appendChild(el);
        }
    };

    const openBookingModal = (dateObj, dateStr) => {
        resetEditMode(); // Ensure clean state
        reservationForm.reset();
        modalDateTitle.textContent = `${dateObj.getMonth() + 1}月${dateObj.getDate()}日の予約`;
        modalDateTitle.dataset.date = dateStr;

        // Reset View
        bookingScheduleView.style.display = 'block';
        bookingFormContainer.style.display = 'none';

        // Render Schedule
        renderScheduleList(dateStr);

        reservationModal.classList.add('show');
    };

    // Helper: Calculate End Time (10 min after start)
    const getSlotEndTime = (timeStr) => {
        const [h, m] = timeStr.split(':').map(Number);
        let endM = m + 10;
        let endH = h;
        if (endM >= 60) { endM -= 60; endH++; }
        return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
    };

    const renderScheduleList = (dateStr) => {
        dailyScheduleList.innerHTML = '';
        const reservations = getReservations();
        const openSlotsMap = getOpenSlots();

        const daysReservations = reservations[dateStr] || [];
        const daysOpen = openSlotsMap[dateStr] || [];

        let hasAnySlots = false;

        classPeriods.forEach(period => {
            // 1. Analyze Status for Each Slot in this Period
            const slotStatuses = period.slots.map(slot => {
                const isOpen = daysOpen.some(s => s === slot || s.startsWith(slot + ' '));
                const resInSlot = daysReservations.filter(r => r.timeSlot === slot || r.timeSlot.startsWith(slot + ' '));
                const isBooked = resInSlot.length > 0;

                let type = 'blocked';
                let label = '予約受付停止中';
                let resData = null;

                if (!isOpen) {
                    type = 'blocked';
                } else if (isBooked) {
                    // Check if Fully Blocked (Private) or Shared
                    const hasPrivate = resInSlot.some(r => r.privacyType !== 'open');
                    if (hasPrivate) {
                        type = 'booked';
                        resData = resInSlot.find(r => r.privacyType !== 'open') || resInSlot[0];
                        label = resData.name;
                    } else {
                        type = 'shared';
                        // Collect names
                        const names = resInSlot.map(r => r.name).join(', ');
                        label = names;
                        resData = resInSlot[0];
                    }
                } else {
                    type = 'available';
                    label = '予約可能';
                }
                return { slot, type, label, resData, rawRes: resInSlot };
            });

            // 2. Group Consecutive Statuses
            const groups = [];
            let currentGroup = null;

            slotStatuses.forEach(s => {
                // Check equality with previous
                if (currentGroup && s.type === currentGroup.type && s.label === currentGroup.label) {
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
                        rawRes: s.rawRes
                    };
                }
            });
            if (currentGroup) groups.push(currentGroup);

            // Create Accordion Container
            const details = document.createElement('details');
            details.style.marginBottom = '12px';
            details.style.background = 'white';
            details.style.borderRadius = '12px';
            details.style.boxShadow = 'var(--shadow-sm)';
            details.style.overflow = 'hidden';
            details.open = true; // Open by default

            const summary = document.createElement('summary');
            summary.style.padding = '12px 16px';
            summary.style.fontWeight = 'bold';
            summary.style.background = '#edf2f7';
            summary.style.cursor = 'pointer';
            summary.style.color = 'var(--color-primary)';
            summary.style.borderBottom = '1px solid #e2e8f0';
            summary.style.outline = 'none';
            summary.style.userSelect = 'none';
            summary.textContent = `${period.name} (${period.start} ~ ${period.end})`;
            details.appendChild(summary);

            const contentDiv = document.createElement('div');
            contentDiv.style.padding = '8px';

            if (groups.length > 0) hasAnySlots = true;

            // 3. Render Groups
            groups.forEach(g => {
                const groupDiv = document.createElement('div');
                groupDiv.className = `schedule-item ${g.type}`;

                // Time Range String
                const endTimeStr = getSlotEndTime(g.endSlot);
                const timeRangeStr = `${g.startSlot} - ${endTimeStr}`;

                // Content based on Type
                if (g.type === 'blocked') {
                    groupDiv.innerHTML = `
                        <div style="font-weight:600; color:#a0aec0; width:120px;">${timeRangeStr}</div>
                        <div class="status" style="display:flex; align-items:center; gap:8px;">
                            <span class="badge" style="background:#edf2f7; color:#a0aec0; border:1px solid #cbd5e0;">✕</span>
                            <span style="font-size:0.9rem; color:#a0aec0;">受付停止</span>
                        </div>
                     `;
                } else if (g.type === 'available') {
                    groupDiv.innerHTML = `
                        <div class="time" style="width:120px;">${timeRangeStr}</div>
                        <div style="flex:1; display:flex; justify-content:space-between; align-items:center;">
                            <span style="font-size:0.9rem; color:#2f855a; font-weight:600;"><i class="far fa-circle"></i> 空きあり</span>
                            <button class="select-slot-btn" style="background:var(--color-primary);">予約する</button>
                        </div>
                     `;
                    groupDiv.addEventListener('click', () => {
                        moveToBookingForm(g.slots);
                        // Set privacy default
                        const privacyRadios = document.getElementsByName('privacyType');
                        privacyRadios.forEach(r => { if (r.value === 'private') r.checked = true; });
                    });
                } else if (g.type === 'booked') {
                    // Booked (Private)
                    let actionHtml = '';
                    // Check Permission
                    let canEdit = false;
                    if (currentUserAccount && g.resData) {
                        const r = g.resData;
                        const isOwner = r.studentId === currentUserAccount.studentId;
                        const isAttendee = r.additionalAttendees && Array.isArray(r.additionalAttendees) && r.additionalAttendees.some(a => a.id === currentUserAccount.studentId);
                        const isAdmin = currentUserAccount.status === 'faculty' || currentUserAccount.status === 'admin';
                        if (isOwner || isAttendee || isAdmin) canEdit = true;
                    }

                    groupDiv.innerHTML = `
                        <div class="time" style="width:120px;">${timeRangeStr}</div>
                        <div class="status" style="flex:1; display:flex; justify-content:space-between; align-items:center;">
                            <div style="display:flex; align-items:center; gap:8px;">
                                <span class="badge booked">予約済</span>
                                <span class="booker-name">${g.label} 様</span>
                            </div>
                            ${canEdit ? `<button class="slot-edit-btn" style="font-size:0.8rem; padding:4px 8px; background:#3182ce; color:white; border:none; border-radius:4px; cursor:pointer;">詳細</button>` : ''}
                        </div>
                     `;
                    if (canEdit) {
                        groupDiv.style.cursor = 'pointer';
                        groupDiv.addEventListener('click', () => showReservationDetails(g.resData, dateStr));
                    }
                } else if (g.type === 'shared') {
                    // Shared
                    groupDiv.style.borderLeft = '4px solid #ecc94b';
                    const names = g.resData ? g.label : '';

                    groupDiv.innerHTML = `
                        <div class="time" style="width:120px;">${timeRangeStr}</div>
                         <div style="flex:1; display:flex; flex-direction:column; align-items:flex-end; gap:4px;">
                            <div style="width:100%; display:flex; justify-content:space-between; align-items:center;">
                                 <span style="font-size:0.9rem; color:#d97706; font-weight:600;"><i class="fas fa-users"></i> 同席可</span>
                                 <button class="select-slot-btn" style="background:#d97706; font-size:0.8rem;">予約(同席)</button>
                            </div>
                            <span style="font-size:0.75rem; color:#744210;">先約: ${names}</span>
                        </div>
                     `;

                    groupDiv.addEventListener('click', () => {
                        moveToBookingForm(g.slots);
                        // Set privacy default
                        const privacyRadios = document.getElementsByName('privacyType');
                        privacyRadios.forEach(r => { if (r.value === 'open') r.checked = true; });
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

    // 選択された開始時刻から連続して予約可能な最大枠数を計算し、所要時間選択肢を自動調整
    const updateDurationOptions = (dateStr, startSlot) => {
        const durSelect = document.getElementById('duration');
        const hintEl = document.getElementById('durationHint');
        if (!durSelect || !dateStr || !startSlot) return;

        // 編集用の一時optionがあれば削除
        Array.from(durSelect.options).forEach(opt => {
            if (opt.dataset.tempEdit === 'true') opt.remove();
        });

        const startIdx = timeSlots.indexOf(startSlot);
        if (startIdx === -1) return;

        const openSlotsMap = getOpenSlots();
        const reservations = getReservations();
        const dayOpen = openSlotsMap[dateStr] || [];
        const dayRes = reservations[dateStr] || [];
        const checkedPrivacy = document.querySelector('input[name="privacyType"]:checked');
        const myPrivacy = checkedPrivacy ? checkedPrivacy.value : 'private';

        let maxConsecutive = 0;
        for (let i = startIdx; i < timeSlots.length; i++) {
            const slot = timeSlots[i];
            const isOpen = dayOpen.some(s => s === slot || s.startsWith(slot + ' '));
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

        // 現在の選択値が無効なら、予約可能な最大時間（最大30分を上限目安）へ自動切り替え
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

    // 公開設定ラジオ変更時も連続可能枠を再計算（編集モード以外）
    document.getElementsByName('privacyType').forEach(radio => {
        radio.addEventListener('change', () => {
            const isEdit = document.getElementById('editMode')?.value === 'true';
            if (!isEdit) {
                const dStr = modalDateTitle?.dataset.date;
                const sSlot = document.getElementById('timeSlot')?.value;
                if (dStr && sSlot) updateDurationOptions(dStr, sSlot);
            }
        });
    });

    const moveToBookingForm = (slots) => {
        // slots is array of valid start times for this block
        if (!Array.isArray(slots)) slots = [slots];
        const dateStr = modalDateTitle ? modalDateTitle.dataset.date : '';

        // 1. Setup Time Selector in Form
        const displayContainer = document.getElementById('selectedTimeDisplay').parentElement;
        // Check if we already replaced it or need to
        let timeSelect = document.getElementById('startTimeSelect');
        const timeInput = document.getElementById('selectedTimeDisplay');

        if (!timeSelect) {
            // Create Select
            timeSelect = document.createElement('select');
            timeSelect.id = 'startTimeSelect';
            timeSelect.style.cssText = 'width:100%; padding:0.6rem; border:1px solid #e2e8f0; border-radius:6px; background:#f7fafc; font-weight:bold; color:var(--color-primary);';
            timeSelect.addEventListener('change', (e) => {
                document.getElementById('timeSlot').value = e.target.value;
                const currentDateStr = modalDateTitle ? modalDateTitle.dataset.date : '';
                updateDurationOptions(currentDateStr, e.target.value);
            });
            // Hide Input, Show Select
            timeInput.style.display = 'none';
            displayContainer.insertBefore(timeSelect, timeInput);
        } else {
            timeInput.style.display = 'none';
            timeSelect.style.display = 'block';
        }

        // 2. Populate Select
        timeSelect.innerHTML = '';
        slots.forEach(s => {
            const opt = document.createElement('option');
            opt.value = s;
            opt.textContent = `${s} ～`;
            timeSelect.appendChild(opt);
        });

        // Default to first
        timeSelect.value = slots[0];
        document.getElementById('timeSlot').value = slots[0];

        // 3. Transition & Auto-adjust Duration (10分インターバル対応)
        bookingScheduleView.style.display = 'none';
        bookingFormContainer.style.display = 'block';
        autoFillPersonalInfo(); // Pre-fill on move
        setTimeout(() => updateDurationOptions(dateStr, slots[0]), 0);
    };

    backToScheduleBtn.addEventListener('click', () => {
        bookingFormContainer.style.display = 'none';
        bookingScheduleView.style.display = 'block';
    });

    // Admin Slot Draft State
    let adminDraftState = {
        dateStr: null,
        originalSet: new Set(),
        draftSet: new Set(),
        bookedBySlot: {},
        lastSelectedByPeriod: {},
        canEdit: false
    };

    const isDraftDirty = () => {
        if (adminDraftState.originalSet.size !== adminDraftState.draftSet.size) return true;
        for (const s of adminDraftState.draftSet) {
            if (!adminDraftState.originalSet.has(s)) return true;
        }
        return false;
    };

    const syncAdminDraftUI = () => {
        // 1. チップの選択状態更新
        adminTimeSlots.querySelectorAll('.slot-chip').forEach(btn => {
            const slot = btn.dataset.slot;
            if (adminDraftState.draftSet.has(slot)) btn.classList.add('active');
            else btn.classList.remove('active');
        });

        // 2. 各時限の選択数バッジ更新
        adminTimeSlots.querySelectorAll('.period-slot-card').forEach(card => {
            const periodId = card.dataset.periodId;
            const period = classPeriods.find(p => p.id === periodId);
            const pill = card.querySelector('.period-count-pill');
            if (period && pill) {
                const count = period.slots.filter(s => adminDraftState.draftSet.has(s)).length;
                pill.textContent = `${count}/${period.slots.length}`;
                if (count > 0) pill.classList.add('has-open');
                else pill.classList.remove('has-open');
            }
        });

        // 3. ヘッダー合計表示
        const summaryEl = document.getElementById('adminSelectedSlotsSummary');
        if (summaryEl) {
            summaryEl.textContent = `選択中: ${adminDraftState.draftSet.size}枠`;
        }

        // 4. スティッキー保存バーの表示制御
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

    // 保存・戻すボタンのイベント（1回だけ登録）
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
                const res = await saveOpenSlotsForDates({ [adminDraftState.dateStr]: sortedSlots });
                if (res && res.success !== false) {
                    adminDraftState.originalSet = new Set(sortedSlots);
                    syncAdminDraftUI();
                    renderCalendar(currentDate);
                    renderDashboard();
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

    // Admin Management Modal (時限チップ・テンプレート・先週コピー・まとめ保存版)
    const openAdminModal = (dateObj, dateStr) => {
        adminDateTitle.textContent = `${dateObj.getMonth() + 1}月${dateObj.getDate()} 日の設定`;
        adminDateTitle.dataset.date = dateStr;

        adminTimeSlots.innerHTML = '';
        const openSlotsMap = getOpenSlots();
        const daysOpenRaw = openSlotsMap[dateStr] || [];
        const reservations = getReservations();
        const daysReservations = reservations[dateStr] || [];

        // 既存予約をスロットごとに集計（誤閉鎖防止用）
        const bookedBySlot = {};
        daysReservations.forEach(r => {
            const s = String(r.timeSlot).split(' - ')[0].trim();
            if (!bookedBySlot[s]) bookedBySlot[s] = [];
            if (!bookedBySlot[s].includes(r.name)) bookedBySlot[s].push(r.name);
        });

        // 現在の開放枠を timeSlots 準拠の Set に正規化
        const initialSet = new Set();
        timeSlots.forEach(slot => {
            if (daysOpenRaw.some(openSlot => openSlot === slot || String(openSlot).startsWith(slot + ' '))) {
                initialSet.add(slot);
            }
        });

        // Permission Check
        const isFaculty = currentAdminUser && currentAdminUser.status === 'faculty';
        const isAdmin = currentAdminUser && currentAdminUser.status === 'admin';
        const isSystemAdmin = !currentAdminUser;
        const canEdit = isFaculty || isAdmin || isSystemAdmin;

        adminDraftState = {
            dateStr,
            originalSet: new Set(initialSet),
            draftSet: new Set(initialSet),
            bookedBySlot,
            lastSelectedByPeriod: {},
            canEdit
        };

        // --- Daily Batch Controls Setup ---
        const dailyBatchBox = document.getElementById('dailyBatchControlsBox');
        if (canEdit && dailyBatchStartTime && dailyBatchEndTime) {
            dailyBatchStartTime.innerHTML = '';
            dailyBatchEndTime.innerHTML = '';
            dailyBatchApplyBtn.disabled = false;
            dailyBatchApplyBtn.style.opacity = '1';

            const getEndTime = (startTime) => {
                const [h, m] = startTime.split(':').map(Number);
                let endM = m + 10;
                let endH = h;
                if (endM >= 60) { endM -= 60; endH++; }
                return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
            };

            timeSlots.forEach((slot, index) => {
                const optStart = document.createElement('option');
                optStart.value = index;
                optStart.textContent = slot;
                if (slot === '12:50') optStart.selected = true;
                dailyBatchStartTime.appendChild(optStart);

                const optEnd = document.createElement('option');
                optEnd.value = index;
                optEnd.textContent = getEndTime(slot);
                if (slot === '16:10') optEnd.selected = true;
                dailyBatchEndTime.appendChild(optEnd);
            });
            if (dailyBatchBox) dailyBatchBox.style.display = 'block';
        } else {
            if (dailyBatchBox) dailyBatchBox.style.display = 'none';
        }

        // --- クイック操作バー（先週コピー / テンプレート / 当日予約 / 全解除） ---
        const toolsBar = document.createElement('div');
        toolsBar.className = 'slot-tools-bar';

        if (!canEdit) {
            toolsBar.innerHTML = '<div style="color:#4a5568; font-size:0.84rem;"><i class="fas fa-lock"></i> 教員・管理者のみ予約枠を変更できます</div>';
        } else {
            // 1行目: 先週コピー / 全解除 / 当日予約トグル
            const row1 = document.createElement('div');
            row1.className = 'slot-tools-row';
            row1.style.justifyContent = 'space-between';

            const leftBtns = document.createElement('div');
            leftBtns.className = 'slot-tools-row';

            // 先週の同曜日をコピー
            const copyLastWeekBtn = document.createElement('button');
            copyLastWeekBtn.type = 'button';
            copyLastWeekBtn.className = 'slot-tool-btn accent';
            copyLastWeekBtn.innerHTML = '<i class="fas fa-copy"></i> 先週の同曜日をコピー';
            copyLastWeekBtn.addEventListener('click', () => {
                const parts = dateStr.split('-').map(Number);
                const prevWeekDate = new Date(parts[0], parts[1] - 1, parts[2] - 7);
                const prevStr = toLocalYMD(prevWeekDate);
                const prevSlots = getOpenSlots()[prevStr] || [];
                if (prevSlots.length === 0) {
                    showToast(`先週（${prevStr}）には設定された枠がありませんでした`);
                    return;
                }
                const nextSet = new Set();
                timeSlots.forEach(s => {
                    if (prevSlots.some(p => p === s || String(p).startsWith(s + ' '))) nextSet.add(s);
                });
                adminDraftState.draftSet = nextSet;
                syncAdminDraftUI();
                showToast(`先週（${prevStr}）の ${nextSet.size}枠 を読み込みました。「この日の枠を保存」で確定してください`);
            });
            leftBtns.appendChild(copyLastWeekBtn);

            // 全解除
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

            // 当日予約を許可チェック
            const dateConfig = getDateConfig();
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
                saveDateConfig(dateConfig, dateStr);
                showToast(sameDayCheckbox.checked ? '当日予約を許可しました' : '当日予約を不可にしました');
            });
            row1.appendChild(sameDayLabel);
            toolsBar.appendChild(row1);
        }

        adminTimeSlots.appendChild(toolsBar);

        // --- 時限ごと（1限〜6限・昼休み）のコンパクトチップカード ---
        classPeriods.forEach(period => {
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
                    // 起点の決定：直前にONにした枠 ＞ 時限内で最初にONになっている枠 ＞ 先頭(0)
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
                        } else if (!bookedBySlot[s]) {
                            adminDraftState.draftSet.delete(s);
                        }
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

        // 2. Render Existing Reservations
        renderAdminReservationsList(dateStr);

        adminDayModal.classList.add('show');
    };

    const renderAdminReservationsList = (dateStr) => {
        adminReservationsList.innerHTML = '';
        const reservations = getReservations();
        let dayReservations = reservations[dateStr] || [];

        // Sort by time
        dayReservations.sort((a, b) => a.timeSlot.localeCompare(b.timeSlot));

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

            // Hide items beyond limit
            if (index >= MAX_SHOW) {
                li.style.display = 'none';
                li.classList.add('admin-res-hidden');
            }

            adminReservationsList.appendChild(li);
        });

        if (hasMore) {
            const btnLi = document.createElement('li');
            btnLi.style.cssText = 'list-style:none; padding:0; border:none; background:none; text-align: center; margin-top: 8px;';

            const showMoreBtn = document.createElement('button');
            showMoreBtn.textContent = `すべて表示 (${dayReservations.length}件)`;
            showMoreBtn.style.cssText = 'width:100%; padding:8px; background:#edf2f7; color:#4a5568; border:none; border-radius:4px; font-size:0.85rem; cursor:pointer; font-weight:bold; transition: background 0.2s;';

            showMoreBtn.addEventListener('mouseenter', () => showMoreBtn.style.background = '#e2e8f0');
            showMoreBtn.addEventListener('mouseleave', () => showMoreBtn.style.background = '#edf2f7');

            let expanded = false;
            showMoreBtn.addEventListener('click', () => {
                const hiddenItems = adminReservationsList.querySelectorAll('.admin-res-hidden');
                if (!expanded) {
                    hiddenItems.forEach(item => item.style.display = 'flex'); // Use flex as createReservationListItem sets layout
                    showMoreBtn.textContent = '折りたたむ';
                    expanded = true;
                } else {
                    hiddenItems.forEach(item => item.style.display = 'none');
                    showMoreBtn.textContent = `すべて表示 (${dayReservations.length}件)`;
                    expanded = false;
                }
            });

            btnLi.appendChild(showMoreBtn);
            adminReservationsList.appendChild(btnLi);
        }
    };

    const createReservationListItem = (res, dateStr, index, callback) => {
        const li = document.createElement('li');
        li.className = 'reservation-item';
        // Use Flexbox to separate content and delete button
        li.style.cssText = 'display: flex; justify-content: space-between; align-items: flex-start; padding: 10px; border-bottom: 1px solid #edf2f7; cursor: pointer; transition: background 0.2s;';
        li.title = 'クリックして詳細を確認';

        li.addEventListener('mouseenter', () => li.style.background = '#f7fafc');
        li.addEventListener('mouseleave', () => li.style.background = 'transparent');

        li.innerHTML = `
            <div class="reservation-info" style="flex:1;">
                <span class="reservation-time" style="font-weight:bold; color:#2c5282;">${res.timeSlot}</span>
                <span style="font-weight:500;">${res.name} <span style="font-size:0.9em; color:#718096;">(${res.studentId})</span></span>
                <div style="font-size:0.8rem; color:#718096; margin-top:2px;">${res.email || 'No Email'}</div>
                <div style="font-size:0.8rem; margin-top:4px;">
                    <span style="background:#e6fffa; color:#2c7a7b; padding:1px 6px; border-radius:4px; margin-right:4px;">${translateFormat(res.format)}</span>
                    <span style="background:#fffaf0; color:#9c4221; padding:1px 6px; border-radius:4px;">${translateType(res.type)}</span>
                     ${res.privacyType === 'open' ? '<span style="background:#feebc8; color:#744210; padding:1px 6px; border-radius:4px; margin-left:4px;">同席可</span>' : ''}
                </div>
            </div>
            <button class="delete-btn" style="margin-left: 10px; color: #e53e3e; background: none; border: 1px solid #fed7d7; padding: 4px 8px; border-radius: 4px; font-size: 0.8rem; cursor: pointer; white-space: nowrap;">削除</button>
        `;

        // Click to View Details
        li.addEventListener('click', () => {
            showReservationDetails(res, dateStr);
        });

        // Delete Button Logic
        const delBtn = li.querySelector('.delete-btn');
        delBtn.addEventListener('mouseenter', () => {
            delBtn.style.background = '#fed7d7';
        });
        delBtn.addEventListener('mouseleave', () => {
            delBtn.style.background = 'none';
        });
        delBtn.addEventListener('click', (e) => {
            e.stopPropagation(); // Stop bubbling to standard click
            if (confirm(`【確認】\n${res.name} さんの予約を削除してもよろしいですか？\nこの操作は取り消せません。`)) {
                const targetKey = res.timestamp || (res.timeSlot + res.name);
                deleteReservation(dateStr, targetKey, callback);
            }
        });
        return li;
    };

    // All Reservations Logic
    if (allReservationsBtn) {
        allReservationsBtn.addEventListener('click', () => {
            // Reset view to Future when opening
            showingPastReservations = false;
            renderAllReservations();
            allReservationsModal.classList.add('show');
        });
    }

    let showingPastReservations = false;
    const togglePastReservationsBtn = document.getElementById('togglePastReservationsBtn');

    if (togglePastReservationsBtn) {
        togglePastReservationsBtn.addEventListener('click', () => {
            showingPastReservations = !showingPastReservations;
            renderAllReservations();

            // Update button text
            if (showingPastReservations) {
                togglePastReservationsBtn.innerHTML = '<i class="fas fa-calendar-alt"></i> 現在の予約を表示';
            } else {
                togglePastReservationsBtn.innerHTML = '<i class="fas fa-history"></i> 過去の予約を表示';
            }
        });
    }

    const renderAllReservations = () => {
        allReservationsList.innerHTML = '';
        const reservations = getReservations();
        let allRes = [];

        // Flatten
        Object.keys(reservations).forEach(dateStr => {
            reservations[dateStr].forEach((res, index) => {
                allRes.push({ ...res, dateStr, originalIndex: index });
            });
        });

        // Filter based on toggle
        const todayStr = toLocalYMD(new Date());
        if (showingPastReservations) {
            allRes = allRes.filter(r => r.dateStr < todayStr);
        } else {
            allRes = allRes.filter(r => r.dateStr >= todayStr);
        }

        // Sort by Date
        // DESC for past, ASC for future
        if (showingPastReservations) {
            allRes.sort((a, b) => new Date(b.dateStr + ' ' + b.timeSlot.split(' - ')[0]) - new Date(a.dateStr + ' ' + a.timeSlot.split(' - ')[0]));
        } else {
            allRes.sort((a, b) => new Date(a.dateStr + ' ' + a.timeSlot.split(' - ')[0]) - new Date(b.dateStr + ' ' + b.timeSlot.split(' - ')[0]));
        }

        if (allRes.length === 0) {
            allReservationsList.innerHTML = '<li style="color:#aaa; font-style:italic;">予約はありません</li>';
            return;
        }

        // Group by Date for cleaner view
        let lastDate = '';
        allRes.forEach(res => {
            // Check if date changed
            if (res.dateStr !== lastDate) {
                lastDate = res.dateStr;
                const d = new Date(res.dateStr);
                const dayName = ["日", "月", "火", "水", "木", "金", "土"][d.getDay()];

                const dateHeader = document.createElement('div');
                dateHeader.style.cssText = 'background: #edf2f7; padding: 6px 10px; margin-top: 12px; margin-bottom: 6px; border-radius: 4px; font-weight: 700; color: #2d3748; font-size: 0.95rem; border-left: 4px solid var(--color-primary);';
                dateHeader.textContent = `${res.dateStr} (${dayName})`;
                allReservationsList.appendChild(dateHeader);
            }

            // Re-find index (naive but safe given structure)
            const currentReservations = getReservations();
            const idx = currentReservations[res.dateStr].findIndex(r => r.timestamp === res.timestamp);

            if (idx !== -1) {
                const li = createReservationListItem(res, res.dateStr, idx, () => {
                    renderAllReservations(); // Refresh self
                });
                // Slightly indent list items
                li.style.marginLeft = '0.5rem';
                allReservationsList.appendChild(li);
            }
        });
    };

    if (copyAllDataBtn) {
        copyAllDataBtn.addEventListener('click', () => {
            const reservations = getReservations();
            const text = JSON.stringify(reservations, null, 2);
            navigator.clipboard.writeText(text).then(() => {
                alert('予約データをクリップボードにコピーしました（JSON形式）');
            });
        });
    }

    const translateType = (type) => {
        const types = { 'research': '研究相談', 'report': '進捗報告', 'other': 'その他' };
        return types[type] || type;
    };

    const translateFormat = (fmt) => {
        const formats = { 'presential': '対面', 'remote': 'リモート' };
        return formats[fmt] || fmt || '対面'; // Default to presential for old data
    };

    const translateStatus = (status) => {
        const statuses = { 'admin': 'システム管理者', 'faculty': '教員', 'student_undergrad': '学部生', 'student_master': '院生' };
        return statuses[status] || status;
    };

    // Owner Management Logic
    if (ownerManagementBtn) {
        ownerManagementBtn.addEventListener('click', () => {
            renderOwnerList();
            ownerManagementModal.classList.add('show');
        });
    }

    let editingOwnerIndex = -1; // State to track editing

    const renderOwnerList = () => {
        if (!ownerList) return;
        ownerList.innerHTML = '';
        const owners = getOwners();

        if (owners.length === 0) {
            ownerList.innerHTML = '<li style="color:#aaa; font-style:italic;">登録されたオーナーはいません</li>';
            return;
        }

        // Permission Logic
        // System Admin (null currentAdminUser) or Faculty/Admin Role -> Full Access
        const isSystemAdmin = !currentAdminUser;
        const isFaculty = currentAdminUser && currentAdminUser.status === 'faculty';
        const isAdmin = currentAdminUser && currentAdminUser.status === 'admin';
        const hasFullAccess = isSystemAdmin || isFaculty || isAdmin;

        owners.forEach((owner, index) => {
            const li = document.createElement('li');
            li.className = 'reservation-item';

            // Check if this owner is the current user (Self)
            // Use precise matching if possible, falling back to name+email
            let isSelf = false;
            if (currentAdminUser) {
                isSelf = (owner.email === currentAdminUser.email && owner.name === currentAdminUser.name);
            }

            // Determine Button Visibility
            const canEdit = hasFullAccess || isSelf;
            const canDelete = hasFullAccess; // Students cannot delete anyone (even themselves, to be safe/simple)

            let buttonsHtml = '';
            if (canEdit) {
                buttonsHtml += `<button class="owner-action-btn edit"><i class="fas fa-edit"></i> 編集</button>`;
            }
            if (canDelete) {
                buttonsHtml += `<button class="owner-action-btn delete"><i class="fas fa-trash-alt"></i> 削除</button>`;
            }

            li.innerHTML = `
                <div class="reservation-info">
                    <span style="font-weight:600; color:var(--color-primary);">${owner.name}</span>
                    <span style="font-size:0.85em; background:#edf2f7; padding:2px 6px; border-radius:4px; margin-left:6px;">${translateStatus(owner.status)}</span><br>
                    <span style="font-size:0.85em; color:#666;">${owner.email}</span>
                    ${owner.notify ? '<span style="font-size:0.8em; color:var(--color-success); margin-left:4px;"><i class="fas fa-bell"></i> 通知ON</span>' : '<span style="font-size:0.8em; color:#a0aec0; margin-left:4px;"><i class="fas fa-bell-slash"></i> 通知OFF</span>'}
                </div>
                <div class="reservation-actions">
                    ${buttonsHtml}
                </div>
            `;

            // Delete Event (サーバー側 deleteOwner アクションで安全に削除)
            if (canDelete) {
                const delBtn = li.querySelector('.owner-action-btn.delete');
                if (delBtn) {
                    delBtn.addEventListener('click', async () => {
                        if (confirm(`${owner.name} さんを削除してもよろしいですか？`)) {
                            showSyncing('オーナーを削除中...');
                            try {
                                const res = await postActionToGas({ action: 'deleteOwner', deleteIndex: index });
                                if (res && res.success) {
                                    localStorage.setItem('miyamoto_owners', JSON.stringify(res.updatedOwners || []));
                                    renderOwnerList();
                                    showToast(`${owner.name} さんを削除しました`);
                                } else {
                                    alert('削除に失敗しました: ' + (res?.error || '不明なエラー'));
                                }
                            } catch (err) {
                                alert('通信エラーのため削除できませんでした。');
                            }
                        }
                    });
                }
            }

            // Edit Event
            if (canEdit) {
                const editBtn = li.querySelector('.owner-action-btn.edit');
                if (editBtn) {
                    editBtn.addEventListener('click', () => {
                        startEditOwner(index, owner);
                    });
                }
            }

            ownerList.appendChild(li);
        });
    };

    const startEditOwner = (index, owner) => {
        editingOwnerIndex = index;

        // Populate Form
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

        // Change UI to Edit Mode
        const submitBtn = addOwnerForm.querySelector('button[type="submit"]');
        submitBtn.textContent = '更新する';
        submitBtn.style.background = '#3182ce';

        // Add Cancel Button if not exists
        let cancelBtn = document.getElementById('cancelOwnerEditBtn');
        if (!cancelBtn) {
            cancelBtn = document.createElement('button');
            cancelBtn.id = 'cancelOwnerEditBtn';
            cancelBtn.type = 'button';
            cancelBtn.textContent = 'キャンセル';
            cancelBtn.style.cssText = 'padding: 0.5rem; font-size: 0.9rem; background: #718096; color: white; border: none; border-radius: 4px; margin-left: 10px; cursor: pointer;';
            cancelBtn.addEventListener('click', cancelEditOwner);
            addOwnerForm.querySelector('.actions') ?
                addOwnerForm.querySelector('.actions').appendChild(cancelBtn) : // Fallback if structure differs
                submitBtn.parentNode.insertBefore(cancelBtn, submitBtn.nextSibling); // Just append next to submit
        }
        // Ensure Cancel button is visible (if we were already in edit mode)
        cancelBtn.style.display = 'inline-block';

        // Scroll to top of modal to show form
        ownerManagementModal.querySelector('.modal-content').scrollTop = 0;
    };

    const cancelEditOwner = () => {
        editingOwnerIndex = -1;
        addOwnerForm.reset();
        document.getElementById('ownerNotify').checked = true;
        const ownerPwdInput = document.getElementById('ownerPassword');
        if (ownerPwdInput) {
            ownerPwdInput.required = true;
            ownerPwdInput.placeholder = 'パスワード (ログイン用)';
        }

        const submitBtn = addOwnerForm.querySelector('button[type="submit"]');
        submitBtn.textContent = '追加する';
        submitBtn.style.background = ''; // Revert to CSS default

        const cancelBtn = document.getElementById('cancelOwnerEditBtn');
        if (cancelBtn) cancelBtn.style.display = 'none';
    };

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
                const res = await postActionToGas({
                    action: 'upsertOwner',
                    editIndex: isEditing ? editingOwnerIndex : -1,
                    owner: { name, status, email, password, notify }
                });

                if (res && res.success) {
                    const updatedOwners = res.updatedOwners || [];
                    localStorage.setItem('miyamoto_owners', JSON.stringify(updatedOwners));

                    if (isEditing) {
                        if (currentAdminUser && updatedOwners[editingOwnerIndex] && currentAdminUser.email === updatedOwners[editingOwnerIndex].email) {
                            Object.assign(currentAdminUser, updatedOwners[editingOwnerIndex]);
                            updateAdminUI();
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

    // Batch Registration Logic
    if (batchRegistrationBtn) {
        batchRegistrationBtn.addEventListener('click', () => {
            // Populate Time Selects
            batchStartTime.innerHTML = '';
            batchEndTime.innerHTML = '';
            timeSlots.forEach((slot, index) => {
                const start = slot;
                // Calculate end time dynamically for 10-min slots
                const [h, m] = start.split(':').map(Number);
                let endM = m + 10;
                let endH = h;
                if (endM >= 60) {
                    endM -= 60;
                    endH++;
                }
                const end = `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;

                const optStart = document.createElement('option');
                optStart.value = index; // Use index for ease
                optStart.textContent = start;
                batchStartTime.appendChild(optStart);

                const optEnd = document.createElement('option');
                optEnd.value = index;
                optEnd.textContent = end;
                if (index === timeSlots.length - 1) optEnd.selected = true; // Default to last
                batchEndTime.appendChild(optEnd);
            });

            // Set default dates (Today ~ 1 month later)
            const today = new Date();
            batchStartDate.value = toLocalYMD(today);
            const nextMonth = new Date(today);
            nextMonth.setMonth(today.getMonth() + 1);
            batchEndDate.value = toLocalYMD(nextMonth);

            batchRegistrationModal.classList.add('show');
        });
    }

    // Daily Batch Apply Logic (間隔選択 ＋ 追加/上書きモード対応・ドラフトへ反映)
    if (dailyBatchApplyBtn) {
        dailyBatchApplyBtn.addEventListener('click', () => {
            const dateStr = adminDateTitle.dataset.date;
            if (!dateStr || !adminDraftState.canEdit) return;

            const startIndex = parseInt(dailyBatchStartTime.value, 10);
            const endIndex = parseInt(dailyBatchEndTime.value, 10);
            const intervalStep = Math.max(1, parseInt(document.getElementById('dailyBatchInterval')?.value || '1', 10));
            const mode = document.getElementById('dailyBatchMode')?.value || 'add';

            if (startIndex > endIndex) {
                alert('終了時間は開始時間より後に設定してください。');
                return;
            }

            if (mode === 'overwrite') {
                adminDraftState.draftSet = new Set();
            }

            for (let i = startIndex; i <= endIndex; i += intervalStep) {
                adminDraftState.draftSet.add(timeSlots[i]);
            }

            syncAdminDraftUI();
            showToast('範囲を選択しました。「この日の枠を保存」で確定してください');
        });
    }

    // Dynamic Attendee Fields
    if (attendeesInput) {
        attendeesInput.addEventListener('input', () => {
            const count = parseInt(attendeesInput.value) || 1;
            additionalAttendeesContainer.innerHTML = '';

            if (count > 1) {
                const users = getUsers();
                // Filter out current user if logged in
                const otherUsers = currentUserAccount ? users.filter(u => u.studentId !== currentUserAccount.studentId) : users;

                for (let i = 1; i < count; i++) {
                    const div = document.createElement('div');
                    div.style.marginBottom = '1.5rem';
                    div.style.padding = '1rem';
                    div.style.backgroundColor = '#f8fafc';
                    div.style.borderRadius = '8px';
                    div.style.border = '1px solid #e2e8f0';
                    div.style.position = 'relative';

                    let userOptions = '<option value="">登録ユーザーから選択 (任意)</option>';
                    otherUsers.forEach(u => {
                        userOptions += `<option value="${u.studentId}">${u.name} (${u.studentId})</option>`;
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
                            const user = users.find(u => u.studentId === selectedId);
                            if (user) {
                                nameInp.value = user.name;
                                idInp.value = user.studentId;
                                // Only fill email if they want notifications
                                emailInp.value = user.notify !== false ? user.email : '';

                                // Visual feedback
                                [nameInp, idInp, emailInp].forEach(inp => {
                                    if (inp.value) inp.style.backgroundColor = '#f0fff4';
                                    else inp.style.backgroundColor = '';
                                });
                            }
                        } else {
                            nameInp.value = '';
                            idInp.value = '';
                            emailInp.value = '';
                            [nameInp, idInp, emailInp].forEach(inp => inp.style.backgroundColor = '');
                        }
                    });

                    additionalAttendeesContainer.appendChild(div);
                }
            }
        });
    }

    if (batchRegistrationForm) {
        batchRegistrationForm.addEventListener('submit', (e) => {
            e.preventDefault();

            const startDate = new Date(batchStartDate.value);
            const endDate = new Date(batchEndDate.value);
            const startIndex = parseInt(batchStartTime.value);
            const endIndex = parseInt(batchEndTime.value);

            if (startDate > endDate) {
                alert('終了日は開始日より後に設定してください。');
                return;
            }

            if (startIndex > endIndex) {
                alert('終了時間は開始時間より後に設定してください。');
                return;
            }

            const selectedDays = Array.from(document.querySelectorAll('input[name="batchDay"]:checked')).map(cb => parseInt(cb.value));

            if (selectedDays.length === 0) {
                alert('曜日を少なくとも1つ選択してください。');
                return;
            }

            const updatesMap = {};
            const intervalStep = Math.max(1, parseInt(document.getElementById('batchInterval')?.value || '1', 10));
            const mode = document.getElementById('batchMode')?.value || 'add';
            const currentOpenSlots = getOpenSlots();

            // Iterate Dates
            for (let d = new Date(startDate); d <= endDate; d.setDate(d.getDate() + 1)) {
                if (selectedDays.includes(d.getDay())) {
                    const dateStr = toLocalYMD(d);

                    const slotSet = (mode === 'add')
                        ? new Set((currentOpenSlots[dateStr] || []).map(s => String(s).split(' - ')[0].trim()))
                        : new Set();

                    for (let i = startIndex; i <= endIndex; i += intervalStep) {
                        slotSet.add(timeSlots[i]);
                    }
                    updatesMap[dateStr] = Array.from(slotSet).sort();
                }
            }

            // 1. Update local & sync target dates safely in the background
            saveOpenSlotsForDates(updatesMap);
            renderCalendar(currentDate);
            renderDashboard();
            batchRegistrationModal.classList.remove('show');
            showToast('一括更新を完了しました');
        });
    }

    // Form Submit
    // Form Submit
    reservationForm.addEventListener('submit', (e) => {
        e.preventDefault();
        const datesStr = modalDateTitle.dataset.date;
        const durationSlots = parseInt(document.getElementById('duration').value); // 1=15m, 2=30m, 3=45m, 4=60m...
        const startTimeSlot = document.getElementById('timeSlot').value; // e.g., "10:00 - 10:15" (Wait, timeSlots are just Start Times like "10:00")

        // Find start index
        const startIndex = timeSlots.indexOf(startTimeSlot);
        if (startIndex === -1) {
            alert('不正な時間枠です。');
            return;
        }

        // Calculate needed slots
        const neededSlots = [];
        for (let i = 0; i < durationSlots; i++) {
            if (startIndex + i >= timeSlots.length) {
                alert('営業時間外の枠が含まれるため予約できません。');
                return;
            }
            neededSlots.push(timeSlots[startIndex + i]);
        }

        // Calculate End Time Display (e.g. "10:00 - 11:30")
        const firstSlotTime = neededSlots[0];
        const lastSlotTime = neededSlots[neededSlots.length - 1];

        // Helper to get 10 min later
        const getEndTimeForCalc = (t) => {
            const [h, m] = t.split(':').map(Number);
            let endM = m + 10;
            let endH = h;
            if (endM >= 60) { endM -= 60; endH++; }
            return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
        };
        const endTime = getEndTimeForCalc(lastSlotTime);
        const displayTimeRange = `${firstSlotTime} - ${endTime}`;

        // Collect Additional Attendees
        const additionalAttendees = [];
        const additionalElements = additionalAttendeesContainer.querySelectorAll('div[style*="margin-bottom: 1.5rem"]');
        additionalElements.forEach(el => {
            const name = el.querySelector('.add-name').value;
            const id = el.querySelector('.add-id').value;
            const email = el.querySelector('.add-email').value;
            if (name) { // Name is required, email is optional
                additionalAttendees.push({ name, id, email });
            }
        });

        const remarksEl = document.getElementById('remarks');
        const formData = {
            name: document.getElementById('name').value,
            studentId: document.getElementById('studentId').value,
            email: document.getElementById('email').value,
            format: document.getElementById('format').value,
            timeSlot: displayTimeRange,
            type: document.getElementById('type').value,
            attendees: document.getElementById('attendees').value,
            additionalAttendees: additionalAttendees,
            privacyType: document.querySelector('input[name="privacyType"]:checked').value, // 'private' or 'open'
            remarks: remarksEl ? remarksEl.value.trim() : '',
            timestamp: new Date().toISOString(),
            rawSlots: neededSlots
        };

        const reservations = getReservations();
        const openSlotsMap = getOpenSlots();
        const dayOpenSlots = openSlotsMap[datesStr] || [];
        const dayReservations = reservations[datesStr] || [];

        // Check availability for ALL slots
        const isEditMode = document.getElementById('editMode') ? document.getElementById('editMode').value === 'true' : false;
        const originalTs = document.getElementById('originalTimestamp') ? document.getElementById('originalTimestamp').value : '';

        // Initialize Checks
        let collision = false;
        let notOpen = false;
        let privacyError = false;

        for (const slot of neededSlots) {
            // Check availability (Exact match OR Legacy "HH:MM - HH:MM")
            const isOpen = dayOpenSlots.some(s => s === slot || s.startsWith(slot + ' '));

            if (!isOpen) {
                notOpen = true;
                break;
            }

            const existingRes = dayReservations.filter(r => r.timeSlot === slot);

            if (existingRes.length > 0) {
                // Filter out SELF if editing
                const others = isEditMode ? existingRes.filter(r => {
                    const key = r.timestamp || (r.timeSlot + r.name);
                    return key !== originalTs;
                }) : existingRes;

                if (others.length > 0) {
                    if (others.some(r => r.privacyType !== 'open')) {
                        collision = true;
                        break;
                    }
                    if (formData.privacyType === 'private') {
                        privacyError = true;
                        break;
                    }
                }
            }
        }

        if (notOpen) {
            alert('申し訳ありません、選択された時間帯の一部が予約受付していない枠です。');
            return;
        }
        if (collision) {
            // Generic message
            alert('申し訳ありません、選択された時間帯の一部が既に「予約済み（個別）」で埋まっています。');
            return;
        }
        if (privacyError) {
            alert('この時間帯は「同席可（オープン枠）」として予約されています。\n個別面談を入れることはできません。「同席を許可」を選択するか、別の時間帯を選んでください。');
            return;
        }

        // If Edit Mode: Delete old first
        if (isEditMode && originalTs) {
            if (reservations[datesStr]) {
                reservations[datesStr] = reservations[datesStr].filter(r => {
                    const key = r.timestamp || (r.timeSlot + r.name);
                    return key !== originalTs;
                });
            }
        }

        // Disable button to prevent double-submit
        const submitBtn = reservationForm.querySelector('.submit-btn');
        const originalBtnText = submitBtn.textContent;
        submitBtn.disabled = true;
        submitBtn.textContent = '保存中...';

        // SAFE SAVE: Fetch latest data first
        // SAFE SAVE: Use Server-Side Transaction

        // Prepare Notification Data
        const owners = getOwners();
        const ownerEmails = owners.filter(o => o.notify && o.email).map(o => o.email).join(',');

        let studentEmails = [];
        if (formData.email && formData.email.trim() !== '') studentEmails.push(formData.email);
        additionalAttendees.forEach(a => { if (a.email) studentEmails.push(a.email); });
        const allStudentEmails = studentEmails.join(',');

        let attendeesStr = `${formData.name} (${formData.studentId})`;
        if (additionalAttendees.length > 0) {
            attendeesStr += '\n';
            additionalAttendees.forEach((a, idx) => { attendeesStr += `参加者${idx + 1}: ${a.name} (${a.id})\n`; });
        }

        const formatDate = (dStr) => { const d = new Date(dStr); return `${d.getMonth() + 1}月${d.getDate()}日`; };
        const mailSubject = `【面談予約完了】宮本研面談予約 (${formatDate(datesStr)})`;
        const mailContent = `以下の内容で面談予約を受け付けました。

日時: ${formatDate(datesStr)} ${formData.timeSlot}
氏名: ${formData.name}
形式: ${formData.format === 'presential' ? '対面' : 'リモート'}
内容: ${formData.type === 'research' ? '研究相談' : (formData.type === 'report' ? '進捗報告' : 'その他')}
備考: ${formData.remarks || 'なし'}

参加者:
${attendeesStr}

--------------------------------------------------
本メールは送信専用です。
`;

        const notificationData = {
            to: allStudentEmails,
            cc: ownerEmails,
            subject: mailSubject,
            body: mailContent
        };

        const payload = {
            action: 'makeReservation',
            date: datesStr,
            newSlots: neededSlots,
            formData: formData,
            originalTimestamp: (isEditMode && originalTs) ? originalTs : null,
            notification: notificationData
        };

        const transactionUrl = `${GAS_API_URL}${GAS_API_URL.includes('?') ? '&' : '?'}cb=${Date.now()}`;

        fetch(transactionUrl, {
            method: 'POST',
            redirect: 'follow', // Important for GAS Web App
            headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify(payload)
        })
            .then(response => response.json())
            .then(result => {
                if (result.success) {
                    // Success! Update local data
                    // Result.updatedReservations contains the FULL reservations map (or at least the updated structure logic from GAS)
                    // GAS returns the full map.
                    const newReservationsAll = result.updatedReservations;

                    localStorage.setItem('miyamoto_reservations', JSON.stringify(newReservationsAll));

                    renderCalendar(currentDate);
                    renderDashboard();

                    reservationForm.reset();
                    additionalAttendeesContainer.innerHTML = '';
                    reservationModal.classList.remove('show');
                    resetEditMode();

                    showResultModal(formData, datesStr);
                } else {
                    alert('予約に失敗しました: ' + (result.error || '不明なエラー'));
                    syncDataWithGas();
                }
            })
            .catch(err => {
                console.error('Booking Transaction Failed:', err);
                alert('サーバー通信でエラーが発生しました。\nネットワーク接続を確認してください。');
            })
            .finally(() => {
                submitBtn.disabled = false;
                submitBtn.textContent = originalBtnText;
            });
    });

    const resetEditMode = () => {
        const modeEl = document.getElementById('editMode');
        if (modeEl) modeEl.value = 'false';
        const tsEl = document.getElementById('originalTimestamp');
        if (tsEl) tsEl.value = '';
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

        if (reservationForm) {
            const submitBtn = reservationForm.querySelector('.submit-btn');
            if (submitBtn) {
                submitBtn.textContent = '予約を確定する';
                submitBtn.style.background = 'var(--color-primary)';
            }
        }
    };

    // Notification Logic
    // Notification Function
    const sendBookingNotification = (formData, datesStr, additionalAttendees) => {
        const owners = getOwners();
        const ownerEmails = owners.filter(o => o.notify && o.email).map(o => o.email).join(',');

        let studentEmails = [];
        if (formData.email && formData.email.trim() !== '') {
            studentEmails.push(formData.email);
        }
        additionalAttendees.forEach(a => {
            if (a.email && a.email.trim() !== '') {
                studentEmails.push(a.email);
            }
        });
        const allStudentEmails = studentEmails.join(',');

        const formatDate = (dateStr) => {
            const d = new Date(dateStr);
            return `${d.getMonth() + 1}月${d.getDate()}日`;
        };

        let attendeesStr = `${formData.name} (${formData.studentId})`;
        if (additionalAttendees.length > 0) {
            attendeesStr += '\n';
            additionalAttendees.forEach((a, idx) => {
                attendeesStr += `参加者${idx + 1}: ${a.name} (${a.id})\n`;
            });
        }

        const mailSubject = `【面談予約完了】宮本研面談予約 (${formatDate(datesStr)})`;
        const mailContent = `以下の内容で面談予約を受け付けました。

日時: ${formatDate(datesStr)} ${formData.timeSlot}
氏名: ${formData.name}
形式: ${formData.format === 'presential' ? '対面' : 'リモート'}
内容: ${formData.type === 'research' ? '研究相談' : (formData.type === 'report' ? '進捗報告' : 'その他')}
備考: ${formData.remarks || 'なし'}

参加者:
${attendeesStr}

--------------------------------------------------
本メールは送信専用です。
`;

        // Send to GAS for emailing
        // Send to GAS for emailing
        const payload = {
            action: 'send_email',
            to: allStudentEmails,
            cc: ownerEmails,
            subject: mailSubject,
            body: mailContent
        };

        // Use no-cors or standard fetch. Assuming GAS endpoint handles 'send_email'
        fetch(GAS_API_URL, {
            method: 'POST',
            mode: 'no-cors',
            headers: { 'Content-Type': 'text/plain' },
            body: JSON.stringify(payload)
        }).catch(e => console.error('Email send failed', e));
    };


    const showToast = (msg) => {
        toast.textContent = msg;
        toast.className = 'toast show';
        setTimeout(() => { toast.className = toast.className.replace('show', ''); }, 3000);
    };

    // Toggle Admin Mode
    adminToggleBtn.addEventListener('click', () => {
        if (isAdminMode) {
            // Turn OFF
            isAdminMode = false;
            currentAdminUser = null;
            updateAdminUI();
            renderCalendar(currentDate);
            renderDashboard();
            showToast('管理者モードを終了しました。');
        } else {
            // Turn ON -> Prompt Password
            passwordForm.reset();

            // Populate User Select
            adminUserSelect.innerHTML = '';
            const owners = getOwners();

            if (owners.length === 0) {
                const opt = document.createElement('option');
                opt.value = 'system';
                opt.textContent = 'システム管理者 (初期設定)';
                adminUserSelect.appendChild(opt);
            } else {
                owners.forEach((owner, idx) => {
                    const opt = document.createElement('option');
                    opt.value = idx;
                    opt.textContent = `${owner.name} (${translateStatus(owner.status)})`;
                    adminUserSelect.appendChild(opt);
                });
            }

            passwordModal.classList.add('show');
            setTimeout(() => adminPasswordInput.focus(), 100);
        }
    });

    // Password Login Submit (サーバー側 loginAdmin で安全に照合)
    passwordForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const input = adminPasswordInput.value;
        const val = adminUserSelect.value;
        const loginBtn = document.getElementById('loginSubmitBtn') || passwordForm.querySelector('button[type="submit"]');
        const origText = loginBtn ? loginBtn.textContent : 'ログイン';
        if (loginBtn) {
            loginBtn.disabled = true;
            loginBtn.textContent = '認証中...';
        }

        try {
            const result = await postActionToGas({
                action: 'loginAdmin',
                ownerKey: val,
                password: input
            });

            if (result && result.success) {
                currentAdminUser = result.owner || null;
                isAdminMode = true;
                passwordModal.classList.remove('show');
                updateAdminUI();
                renderCalendar(currentDate);
                renderDashboard();
                const userName = currentAdminUser ? currentAdminUser.name : 'システム管理者';
                showToast(`${userName} としてログインしました。`);
            } else {
                alert(result?.error || 'パスワードが違います。');
                adminPasswordInput.value = '';
                adminPasswordInput.focus();
            }
        } catch (err) {
            alert('サーバー通信エラーのため認証できませんでした。時間をおいて再度お試しください。');
        } finally {
            if (loginBtn) {
                loginBtn.disabled = false;
                loginBtn.textContent = origText;
            }
        }
    });

    // Change Password UI
    changePasswordBtn.addEventListener('click', () => {
        changePasswordForm.reset();
        changePasswordModal.classList.add('show');
    });

    // Change Password Submit (サーバー側 changeAdminPassword で安全に変更)
    changePasswordForm.addEventListener('submit', async (e) => {
        e.preventDefault();
        const current = currentPasswordInput.value;
        const newPwd = newPasswordInput.value;

        if (newPwd.length < 4) {
            alert('新しいパスワードは4文字以上にしてください。');
            return;
        }

        const submitBtn = changePasswordForm.querySelector('button[type="submit"]');
        const origText = submitBtn ? submitBtn.textContent : '変更する';
        if (submitBtn) {
            submitBtn.disabled = true;
            submitBtn.textContent = '変更中...';
        }

        try {
            const result = await postActionToGas({
                action: 'changeAdminPassword',
                ownerName: currentAdminUser ? currentAdminUser.name : '',
                ownerEmail: currentAdminUser ? currentAdminUser.email : '',
                currentPassword: current,
                newPassword: newPwd
            });

            if (result && result.success) {
                changePasswordModal.classList.remove('show');
                showToast('パスワードを変更しました。');
            } else {
                alert(result?.error || '現在のパスワードが間違っています。');
            }
        } catch (err) {
            alert('通信エラーのためパスワードを変更できませんでした。');
        } finally {
            if (submitBtn) {
                submitBtn.disabled = false;
                submitBtn.textContent = origText;
            }
        }
    });

    const updateAdminUI = () => {
        if (isAdminMode) {
            adminToggleBtn.textContent = '管理者モード: ON';
            adminToggleBtn.classList.add('active');

            if (allReservationsBtn) allReservationsBtn.style.display = 'inline-block';
            if (typeof batchRegistrationBtn !== 'undefined' && batchRegistrationBtn) batchRegistrationBtn.style.display = 'inline-block';
            if (ownerManagementBtn) ownerManagementBtn.style.display = 'none'; // Kept in menu
            if (typeof userManagementBtn !== 'undefined' && userManagementBtn) userManagementBtn.style.display = 'none'; // Kept in menu

            if (adminMenuBtn) adminMenuBtn.style.display = 'inline-block';
            if (adminQuickActions) adminQuickActions.style.display = 'block';
            document.body.classList.add('admin-mode');
        } else {
            if (adminToggleBtn) {
                adminToggleBtn.textContent = '管理者モード: OFF';
                adminToggleBtn.classList.remove('active');
            }
            if (allReservationsBtn) allReservationsBtn.style.display = 'none';
            if (typeof batchRegistrationBtn !== 'undefined' && batchRegistrationBtn) batchRegistrationBtn.style.display = 'none';
            if (adminMenuBtn) adminMenuBtn.style.display = 'none';
            if (adminQuickActions) adminQuickActions.style.display = 'none';
            document.body.classList.remove('admin-mode');
        }
    };

    // Navigation Events
    prevMonthBtn.addEventListener('click', () => {
        currentDate.setMonth(currentDate.getMonth() - 1);
        renderCalendar(currentDate);
    });

    nextMonthBtn.addEventListener('click', () => {
        currentDate.setMonth(currentDate.getMonth() + 1);
        renderCalendar(currentDate);
    });

    window.addEventListener('click', (e) => {
        if (e.target === reservationModal) reservationModal.classList.remove('show');
        if (e.target === adminDayModal) adminDayModal.classList.remove('show');
        if (e.target === passwordModal) passwordModal.classList.remove('show');
        if (e.target === changePasswordModal) changePasswordModal.classList.remove('show');
        if (e.target === allReservationsModal) allReservationsModal.classList.remove('show');
        if (e.target === ownerManagementModal) ownerManagementModal.classList.remove('show');
    });

    // --- User Account Logic ---
    const loginOpenBtn = document.getElementById('loginOpenBtn');
    const logoutBtn = document.getElementById('logoutBtn');
    const accountModal = document.getElementById('accountModal');
    const tabLogin = document.getElementById('tabLogin');
    const tabRegister = document.getElementById('tabRegister');
    const loginView = document.getElementById('loginView');
    const registerView = document.getElementById('registerView');
    const loginForm = document.getElementById('loginForm');
    const registerForm = document.getElementById('registerForm');
    const userInfoDisplay = document.getElementById('userInfoDisplay');
    const loggedInUserName = document.getElementById('loggedInUserName');

    const updateAccountUI = () => {
        if (currentUserAccount) {
            loginOpenBtn.style.display = 'none';
            userInfoDisplay.style.display = 'block';
            loggedInUserName.textContent = `${currentUserAccount.name} さん`;
        } else {
            loginOpenBtn.style.display = 'block';
            userInfoDisplay.style.display = 'none';
        }
    };

    const autoFillPersonalInfo = () => {
        if (currentUserAccount) {
            const nameInput = document.getElementById('name');
            const studentIdInput = document.getElementById('studentId');
            const emailInput = document.getElementById('email');

            if (nameInput) {
                nameInput.value = currentUserAccount.name;
                nameInput.style.backgroundColor = '#f0fff4';
            }
            if (studentIdInput) {
                studentIdInput.value = currentUserAccount.studentId;
                studentIdInput.style.backgroundColor = '#f0fff4';
            }
            if (emailInput) {
                if (currentUserAccount.notify !== false) {
                    emailInput.value = currentUserAccount.email;
                    emailInput.style.backgroundColor = '#f0fff4';
                } else {
                    emailInput.value = '';
                    emailInput.style.backgroundColor = '';
                }
            }
        }
    };

    const resetAutoFillBackground = () => {
        ['name', 'studentId', 'email'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.backgroundColor = '';
        });
    };

    if (loginOpenBtn) {
        loginOpenBtn.addEventListener('click', () => accountModal.classList.add('show'));
    }

    if (logoutBtn) {
        logoutBtn.addEventListener('click', () => {
            currentUserAccount = null;
            localStorage.removeItem('miyamoto_current_user');
            updateAccountUI();
            resetAutoFillBackground();
            renderCalendar(currentDate);
            renderDashboard();
            showToast('ログアウトしました');
        });
    }

    if (tabLogin && tabRegister) {
        tabLogin.addEventListener('click', () => {
            tabLogin.classList.add('active');
            tabRegister.classList.remove('active');
            loginView.style.display = 'block';
            registerView.style.display = 'none';
        });
        tabRegister.addEventListener('click', () => {
            tabRegister.classList.add('active');
            tabLogin.classList.remove('active');
            registerView.style.display = 'block';
            loginView.style.display = 'none';
        });
    }

    if (registerForm) {
        registerForm.addEventListener('submit', (e) => {
            e.preventDefault();
            const users = getUsers();
            const sid = document.getElementById('regStudentId').value;

            if (users.some(u => u.studentId === sid)) {
                alert('この学籍番号は既に登録されています。');
                return;
            }

            const newUser = {
                name: document.getElementById('regName').value,
                studentId: sid,
                email: document.getElementById('regEmail').value,
                password: document.getElementById('regPassword').value,
                grade: document.getElementById('regGrade').value, // Capture Grade
                notify: document.getElementById('regNotify').checked,
                joinedAt: new Date().toISOString()
            };

            // New Asynchronous Server-Side Registration
            const submitBtn = registerForm.querySelector('button[type="submit"]') || registerForm.querySelector('.submit-btn') || registerForm.querySelector('button');
            const originalText = submitBtn.textContent;
            submitBtn.textContent = '登録処理中...';
            submitBtn.disabled = true;

            const payload = {
                action: 'registerUser',
                data: newUser
            };

            const url = `${GAS_API_URL}${GAS_API_URL.includes('?') ? '&' : '?'}cb=${Date.now()}`;

            fetch(url, {
                method: 'POST',
                redirect: 'follow', // Make sure fetch follows redirects transparently (GAS req)
                headers: { 'Content-Type': 'text/plain' },
                body: JSON.stringify(payload)
            })
                .then(res => res.json())
                .then(result => {
                    submitBtn.disabled = false;
                    submitBtn.textContent = originalText;

                    if (result.success) {
                        // Registration successful on server, override local with the latest list from server
                        if (result.updatedUsers) {
                            localStorage.setItem('miyamoto_users', JSON.stringify(result.updatedUsers));
                        }

                        const safeUser = result.user || {
                            name: newUser.name,
                            studentId: newUser.studentId,
                            email: newUser.email,
                            grade: newUser.grade,
                            notify: newUser.notify,
                            joinedAt: newUser.joinedAt
                        };
                        currentUserAccount = safeUser;
                        localStorage.setItem('miyamoto_current_user', JSON.stringify(safeUser));

                        if (typeof accountModal !== 'undefined' && accountModal) {
                            accountModal.classList.remove('show');
                        }
                        updateAccountUI();
                        renderCalendar(currentDate);
                        renderDashboard();
                        showToast('ユーザー登録が完了しました');
                    } else {
                        alert('登録に失敗しました: ' + (result.error || '不明なエラー'));
                    }
                })
                .catch(err => {
                    console.error(err);
                    submitBtn.disabled = false;
                    submitBtn.textContent = originalText;
                    alert('通信エラーが発生しました。再度お試しください。');
                });
        });
    }

    if (loginForm) {
        loginForm.addEventListener('submit', async (e) => {
            e.preventDefault();
            const sid = document.getElementById('loginStudentId').value.trim();
            const pwd = document.getElementById('loginPassword').value;
            const submitBtn = loginForm.querySelector('button[type="submit"]') || loginForm.querySelector('.submit-btn');
            const origText = submitBtn ? submitBtn.textContent : 'ログイン';
            if (submitBtn) {
                submitBtn.disabled = true;
                submitBtn.textContent = '認証中...';
            }

            try {
                const result = await postActionToGas({
                    action: 'loginUser',
                    studentId: sid,
                    password: pwd
                });

                if (result && result.success && result.user) {
                    currentUserAccount = result.user;
                    localStorage.setItem('miyamoto_current_user', JSON.stringify(result.user));
                    accountModal.classList.remove('show');
                    updateAccountUI();
                    renderCalendar(currentDate);
                    renderDashboard();
                    showToast(`ようこそ、${result.user.name} さん`);
                } else {
                    alert(result?.error || '学籍番号またはパスワードが正しくありません。');
                }
            } catch (err) {
                alert('サーバー通信エラーのためログインできませんでした。');
            } finally {
                if (submitBtn) {
                    submitBtn.disabled = false;
                    submitBtn.textContent = origText;
                }
            }
        });
    }

    // Load Session
    const savedUser = localStorage.getItem('miyamoto_current_user');
    if (savedUser) {
        try { currentUserAccount = JSON.parse(savedUser); } catch (e) { }
        updateAccountUI();
    }

    // User Settings Modal Logic
    const userSettingsBtn = document.getElementById('userSettingsBtn');
    const userSettingsModal = document.getElementById('userSettingsModal');
    const userSettingsNotify = document.getElementById('userSettingsNotify');
    const saveUserSettingsBtn = document.getElementById('saveUserSettingsBtn');

    // Profile Edit Elements
    const editUserEmail = document.getElementById('editUserEmail');
    const editUserCurrentPwd = document.getElementById('editUserCurrentPwd');
    const editUserNewPwd = document.getElementById('editUserNewPwd');

    if (userSettingsBtn) {
        userSettingsBtn.addEventListener('click', () => {
            if (currentUserAccount) {
                // Auto-fill Settings Form
                if (userSettingsNotify) userSettingsNotify.checked = currentUserAccount.notify !== false;
                if (editUserEmail) editUserEmail.value = currentUserAccount.email || '';
                if (editUserCurrentPwd) editUserCurrentPwd.value = '';
                if (editUserNewPwd) editUserNewPwd.value = '';

                // Fill Grade
                const editUserGrade = document.getElementById('editUserGrade');
                if (editUserGrade) {
                    editUserGrade.value = currentUserAccount.grade || 'B3'; // Default to B3 if old data
                }

                userSettingsModal.classList.add('show');
            }
        });
    }

    if (saveUserSettingsBtn) {
        saveUserSettingsBtn.addEventListener('click', async () => {
            if (!currentUserAccount) return;

            const newEmail = editUserEmail ? editUserEmail.value.trim() : '';
            const currentPwd = editUserCurrentPwd ? editUserCurrentPwd.value : '';
            const newPwd = editUserNewPwd ? editUserNewPwd.value : '';
            const newNotify = userSettingsNotify ? userSettingsNotify.checked : true;
            const editUserGrade = document.getElementById('editUserGrade');
            const newGrade = editUserGrade ? editUserGrade.value : (currentUserAccount.grade || '');

            if (!newEmail) {
                alert('メールアドレスを入力してください。');
                return;
            }

            if (currentPwd || newPwd) {
                if (!currentPwd) {
                    alert('現在のパスワードを入力してください。');
                    return;
                }
                if (!newPwd || newPwd.length < 4) {
                    alert('新しいパスワードは4文字以上で入力してください。');
                    return;
                }
            }

            const origText = saveUserSettingsBtn.textContent;
            saveUserSettingsBtn.disabled = true;
            saveUserSettingsBtn.textContent = '保存中...';

            try {
                const result = await postActionToGas({
                    action: 'updateUserProfile',
                    studentId: currentUserAccount.studentId,
                    email: newEmail,
                    grade: newGrade,
                    notify: newNotify,
                    currentPassword: currentPwd || undefined,
                    newPassword: newPwd || undefined
                });

                if (result && result.success) {
                    if (result.user) {
                        currentUserAccount = result.user;
                        localStorage.setItem('miyamoto_current_user', JSON.stringify(result.user));
                    }
                    if (result.updatedUsers) {
                        localStorage.setItem('miyamoto_users', JSON.stringify(result.updatedUsers));
                    }
                    userSettingsModal.classList.remove('show');
                    showToast('設定を保存しました');
                } else {
                    alert(result?.error || '設定の保存に失敗しました。');
                }
            } catch (err) {
                alert('サーバー通信エラーのため設定を保存できませんでした。');
            } finally {
                saveUserSettingsBtn.disabled = false;
                saveUserSettingsBtn.textContent = origText;
            }
        });
    }

    // Account Deletion (Self)
    const deleteAccountBtn = document.getElementById('deleteAccountBtn');
    if (deleteAccountBtn) {
        deleteAccountBtn.addEventListener('click', () => {
            if (confirm('本当にアカウントを削除しますか？\nこの操作は取り消せません。')) {
                if (currentUserAccount) {
                    const sidToDelete = currentUserAccount.studentId;

                    // Sync to GAS
                    const payload = { action: 'deleteUser', studentId: sidToDelete };
                    fetch(GAS_API_URL, {
                        method: 'POST',
                        redirect: 'follow',
                        headers: { 'Content-Type': 'text/plain' },
                        body: JSON.stringify(payload)
                    }).then(res => res.json()).then(result => {
                        if (result.success && result.updatedUsers) {
                            localStorage.setItem('miyamoto_users', JSON.stringify(result.updatedUsers));
                        }
                    });

                    // Local logout process
                    const currentUsers = getUsers();
                    const newUsers = currentUsers.filter(u => u.studentId !== sidToDelete);
                    localStorage.setItem('miyamoto_users', JSON.stringify(newUsers));

                    currentUserAccount = null;
                    localStorage.removeItem('miyamoto_current_user');

                    userSettingsModal.classList.remove('show');
                    updateAccountUI();
                    resetAutoFillBackground();
                    showToast('アカウントを削除しました');
                }
            }
        });
    }

    // Admin User Management Logic
    let currentUserSortKey = 'count'; // Default sort
    let currentUserSortOrder = 'desc';

    const renderUserList = () => {
        if (!userManagementList) return;
        userManagementList.innerHTML = '';
        const users = getUsers();

        if (users.length === 0) {
            userManagementList.innerHTML = '<li style="text-align:center; color:#718096; padding:1rem;">登録ユーザーはいません</li>';
            return;
        }

        // Calculate stats
        const reservations = getReservations();
        const userStats = {}; // { studentId: count }

        Object.values(reservations).forEach(dayList => {
            dayList.forEach(res => {
                const sid = res.studentId;
                if (!userStats[sid]) userStats[sid] = 0;
                userStats[sid]++;
            });
        });

        // Add count to user objects for sorting
        const usersWithCount = users.map(u => ({
            ...u,
            reservationCount: userStats[u.studentId] || 0
        }));

        // Grade Weights for Sorting
        const gradeWeight = { 'B3': 1, 'B4': 2, 'M1': 3, 'M2': 4, 'D': 5, 'Other': 99 };

        // Sort Logic
        usersWithCount.sort((a, b) => {
            let valA = a[currentUserSortKey === 'count' ? 'reservationCount' : currentUserSortKey];
            let valB = b[currentUserSortKey === 'count' ? 'reservationCount' : currentUserSortKey];

            // Handle Nulls
            if (valA === undefined || valA === null) valA = '';
            if (valB === undefined || valB === null) valB = '';

            let comparison = 0;

            if (currentUserSortKey === 'grade') {
                const wA = gradeWeight[valA] || 99;
                const wB = gradeWeight[valB] || 99;
                comparison = wA - wB;
            } else if (typeof valA === 'number' && typeof valB === 'number') {
                comparison = valA - valB;
            } else {
                comparison = String(valA).localeCompare(String(valB));
            }

            return currentUserSortOrder === 'asc' ? comparison : -comparison;
        });

        usersWithCount.forEach(user => {
            const li = document.createElement('li');
            li.className = 'user-list-grid user-list-item'; // Use CSS classes for grid layout

            // Layout typically: Name | ID | Grade | Email | Count | Action
            // We need to update CSS Grid columns in next step or rely on flex if it breaks.
            // Current CSS defines specific columns? Let's check style.css later or adjust inline.
            // Actually, we should update the header in HTML as well (done in previous step).
            // We need to make sure the item structure matches the header.

            // Helper for Grade Display
            const gradeMap = { 'B3': 'B3', 'B4': 'B4', 'M1': 'M1', 'M2': 'M2', 'D': 'D', 'Other': '他' };
            const gradeDisplay = gradeMap[user.grade] || '-';

            // Name
            const nameDiv = document.createElement('div');
            nameDiv.textContent = user.name;
            nameDiv.style.fontWeight = '500';

            // Student ID
            const idDiv = document.createElement('div');
            idDiv.textContent = user.studentId;

            // Grade (New Column)
            const gradeDiv = document.createElement('div');
            gradeDiv.textContent = gradeDisplay;
            gradeDiv.style.textAlign = 'center';

            // Email (with special styling)
            const emailDiv = document.createElement('div');
            emailDiv.textContent = user.email;
            emailDiv.className = 'user-email-col';

            // Count
            const countDiv = document.createElement('div');
            countDiv.innerHTML = `<span style="background:#ebf8ff; color:#2b6cb0; padding:2px 8px; border-radius:12px; font-weight:bold;">${user.reservationCount}件</span>`;
            countDiv.style.textAlign = 'center';

            // Action
            const actionDiv = document.createElement('div');
            actionDiv.style.textAlign = 'center';
            const deleteBtn = document.createElement('button');
            deleteBtn.innerHTML = '<i class="fas fa-trash-alt"></i>';
            deleteBtn.className = 'delete-btn';
            deleteBtn.style.color = '#e53e3e';
            deleteBtn.style.padding = '4px 8px';
            deleteBtn.onclick = () => {
                if (confirm(`${user.name} (${user.studentId}) を削除してもよろしいですか？`)) {
                    // Sync to GAS
                    const payload = { action: 'deleteUser', studentId: user.studentId };
                    fetch(GAS_API_URL, {
                        method: 'POST',
                        redirect: 'follow',
                        headers: { 'Content-Type': 'text/plain' },
                        body: JSON.stringify(payload)
                    }).then(res => res.json()).then(result => {
                        if (result.success && result.updatedUsers) {
                            localStorage.setItem('miyamoto_users', JSON.stringify(result.updatedUsers));
                        }
                    });

                    // Local update
                    const currentUsers = getUsers();
                    const updatedUsers = currentUsers.filter(u => u.studentId !== user.studentId);
                    localStorage.setItem('miyamoto_users', JSON.stringify(updatedUsers));

                    li.remove();
                    showToast(`${user.name} を削除しました`);
                }
            };
            actionDiv.appendChild(deleteBtn);

            li.appendChild(nameDiv);
            li.appendChild(idDiv);
            li.appendChild(gradeDiv); // Add Grade
            li.appendChild(emailDiv);
            li.appendChild(countDiv);
            li.appendChild(actionDiv);
            userManagementList.appendChild(li);
        });

        // Update Sort Headers UI
        document.querySelectorAll('.sortable-header').forEach(header => {
            const key = header.dataset.sort;
            const icon = header.querySelector('i');
            if (key === currentUserSortKey) {
                header.style.color = 'var(--color-primary)';
                icon.className = currentUserSortOrder === 'asc' ? 'fas fa-sort-up' : 'fas fa-sort-down';
            } else {
                header.style.color = '';
                icon.className = 'fas fa-sort';
            }
        });
    };

    // Sort Event Listeners
    document.querySelectorAll('.sortable-header').forEach(header => {
        header.addEventListener('click', () => {
            const key = header.dataset.sort;
            if (currentUserSortKey === key) {
                // Toggle order
                currentUserSortOrder = currentUserSortOrder === 'asc' ? 'desc' : 'asc';
            } else {
                // New key, default to asc (except count, maybe default to desc? let's stick to asc for consistency or desc for numbers)
                // For logic simple: Default ASC.
                currentUserSortKey = key;
                currentUserSortOrder = 'asc';
                if (key === 'count') currentUserSortOrder = 'desc'; // Exception: usually want high count first
            }
            renderUserList();
        });
    });

    if (userManagementBtn) {
        userManagementBtn.addEventListener('click', () => {
            renderUserList();
            userManagementModal.classList.add('show');
        });
    }

    // Close User Management Modal (added to shared close handler already? check index.html modal ID placement)
    // Actually need to add userManagementModal to the closing list if not already
    // (Added in HTML structure, checking JS close handler)

    // Admin Menu Logic
    if (adminMenuBtn) {
        adminMenuBtn.addEventListener('click', () => {
            adminMenuModal.classList.add('show');
        });
    }

    // Connect Menu Buttons (User/Owner/System only)
    if (menuOwnerManagementBtn) {
        menuOwnerManagementBtn.addEventListener('click', () => {
            adminMenuModal.classList.remove('show');
            renderOwnerList();
            ownerManagementModal.classList.add('show');
        });
    }
    if (menuUserManagementBtn) {
        menuUserManagementBtn.addEventListener('click', () => {
            adminMenuModal.classList.remove('show');
            renderUserList();
            userManagementModal.classList.add('show');
            // Background update to fetch latest reservation counts
            syncDataWithGas(true).then(renderUserList);
        });
    }

    // Force Push (Initialize Server)
    const menuForcePushBtn = document.getElementById('menuForcePushBtn');
    if (menuForcePushBtn) {
        menuForcePushBtn.addEventListener('click', async () => {
            if (!confirm('【警告】\n現在あなたのブラウザに保存されているデータで、サーバー上の全データを上書きします。\n\n他の人が登録した予約がサーバーにあっても消えてしまいます。\n\n「あなたの手元のデータが一番正しい」という確信がある場合のみ実行してください。\nよろしいですか？')) {
                return;
            }
            if (!confirm('本当に実行しますか？取り消しはできません。')) {
                return;
            }

            adminMenuModal.classList.remove('show');
            showSyncing('サーバーデータを初期化中...');

            try {
                // 1. Owners (Individual Passwords)
                const owners = getOwners();
                if (owners.length > 0) {
                    await pushDataToGas('owners', owners);
                }

                // 2. Global Admin Password
                const globalPwd = localStorage.getItem('miyamoto_admin_password');
                if (globalPwd) {
                    await pushDataToGas('admin_password', globalPwd);
                }

                // 3. Reservations
                const reservations = JSON.parse(localStorage.getItem('miyamoto_reservations') || '{}');
                await pushDataToGas('reservations', reservations);

                // 4. Users
                const users = JSON.parse(localStorage.getItem('miyamoto_users') || '[]');
                await pushDataToGas('users', users);

                // 5. Open Slots
                const openSlots = JSON.parse(localStorage.getItem('miyamoto_open_slots') || '{}');
                await pushDataToGas('open_slots', openSlots);

                // 6. Date Config
                const dateConfig = JSON.parse(localStorage.getItem('miyamoto_date_config') || '{}');
                await pushDataToGas('date_config', dateConfig);

                hideSyncing();
                showToast('サーバーデータを現在の手元のデータで上書きしました');
            } catch (e) {
                console.error(e);
                hideSyncing();
                showToast('エラーが発生しました');
            }
        });
    }
    if (menuChangePasswordBtn) {
        menuChangePasswordBtn.addEventListener('click', () => {
            adminMenuModal.classList.remove('show');
            changePasswordModal.classList.add('show');
        });
    }

    // Initial Render (Immediate from LocalStorage)
    renderCalendar(currentDate);
    renderDashboard();

    // Start Sync (Background - Silent) and Refresh UI
    syncDataWithGas(true).then(() => {
        // Re-render to ensure fresh data from server is displayed
        renderCalendar(currentDate);
        renderDashboard();
    });

    // Manual Sync Button
    if (syncDataBtn) {
        syncDataBtn.addEventListener('click', async () => {
            const ok = await syncDataWithGas(false);
            if (ok) {
                showToast('データを最新の状態に更新しました');
            }
        });
    }

    // Result Notification Logic (Toast)
    // Replaces Result Modal with a simple Toast notification
    const showResultModal = (formData, datesStr) => {
        // Close the reservation modal immediately
        if (reservationModal) reservationModal.classList.remove('show');

        // Show non-blocking toast
        showToast('予約が完了しました');
    };

    // --- Student History / Archive Logic (Robust Version) ---

    // Define elements inside the scope to ensure they are fetched after DOM is ready
    const menuStudentHistoryBtnRef = document.getElementById('menuStudentHistoryBtn');
    const studentHistoryModalRef = document.getElementById('studentHistoryModal');
    const historyStudentSelectRef = document.getElementById('historyStudentSelect');
    const studentHistoryContentRef = document.getElementById('studentHistoryContent');
    let historySortKey = 'studentId';
    let historySortOrder = 'asc';

    console.log('History Feature Init:', {
        btn: !!menuStudentHistoryBtnRef,
        modal: !!studentHistoryModalRef,
        select: !!historyStudentSelectRef
    });

    const openStudentHistoryModal = () => {
        console.log('openStudentHistoryModal called');
        const modal = document.getElementById('studentHistoryModal');
        const content = document.getElementById('studentHistoryContent');

        if (!modal) {
            console.error('History modal elements missing');
            return;
        }

        // Populate Sidebar List
        const sidebarList = document.getElementById('studentListSidebar');
        if (!sidebarList) return;

        sidebarList.innerHTML = '';

        // 1. Join Reservations and User Data
        const reservations = getReservations() || {};
        const users = getUsers() || [];
        const studentMap = new Map(); // id -> {name, grade, lastDate}

        // Initialize with registered users (ensures we have grade info if they are registered)
        users.forEach(u => {
            if (u.studentId) {
                studentMap.set(u.studentId, {
                    name: u.name,
                    grade: u.grade || 'Other',
                    lastDate: ''
                });
            }
        });

        // Scan actual reservations (to pick up students who might not be in the users list yet - guest bookings)
        Object.values(reservations).forEach(dayList => {
            if (!Array.isArray(dayList)) return;
            dayList.forEach(r => {
                if (r.studentId && r.name && !studentMap.has(r.studentId)) {
                    studentMap.set(r.studentId, {
                        name: r.name,
                        grade: 'Other', // Unknown if not registered
                        lastDate: r.timestamp || ''
                    });
                }
            });
        });

        // Build List Items for Sorting
        const studentList = Array.from(studentMap.entries()).map(([id, info]) => ({
            id,
            ...info
        }));

        // Grade Weights for Sorting
        const gradeWeight = { 'B3': 1, 'B4': 2, 'M1': 3, 'M2': 4, 'D': 5, 'Other': 99 };

        studentList.sort((a, b) => {
            let valA = a[historySortKey === 'studentId' ? 'id' : historySortKey];
            let valB = b[historySortKey === 'studentId' ? 'id' : historySortKey];

            if (historySortKey === 'grade') {
                valA = gradeWeight[valA] || 99;
                valB = gradeWeight[valB] || 99;
            }

            let comparison = 0;
            if (typeof valA === 'number' && typeof valB === 'number') {
                comparison = valA - valB;
            } else {
                comparison = String(valA).localeCompare(String(valB));
            }

            return historySortOrder === 'asc' ? comparison : -comparison;
        });

        if (studentList.length === 0) {
            sidebarList.innerHTML = '<div style="padding:10px; color:#aaa; font-size:0.9rem;">学生が見つかりません</div>';
        }

        studentList.forEach(student => {
            const li = document.createElement('li');
            li.style.cssText = 'padding: 10px; cursor: pointer; border-bottom: 1px solid #f7fafc; transition: background 0.2s; font-size: 0.9rem; position: relative;';

            const gradeBadge = student.grade && student.grade !== 'Other' ?
                `<span style="font-size: 0.65rem; background: #edf2f7; padding: 2px 4px; border-radius: 4px; margin-left: 4px; color: #4a5568;">${student.grade}</span>` : '';

            li.innerHTML = `
                <div style="font-weight:bold; color:#2d3748;">${student.name}${gradeBadge}</div>
                <div style="font-size:0.8rem; color:#718096;">${student.id}</div>
            `;

            li.addEventListener('mouseenter', () => {
                if (!li.classList.contains('active')) li.style.background = '#ebf8ff';
            });
            li.addEventListener('mouseleave', () => {
                if (!li.classList.contains('active')) li.style.background = 'transparent';
            });

            li.addEventListener('click', () => {
                // Remove active class from all
                Array.from(sidebarList.children).forEach(child => {
                    child.classList.remove('active');
                    child.style.background = 'transparent';
                    child.style.borderLeft = 'none';
                });

                // Set active to clicked
                li.classList.add('active');
                li.style.background = '#ebf8ff';
                li.style.borderLeft = '3px solid #3182ce';

                renderStudentHistory(student.id);
            });

            sidebarList.appendChild(li);
        });

        // Update Sort Buttons UI
        document.querySelectorAll('.student-sort-btn').forEach(btn => {
            const key = btn.dataset.key;
            const icon = btn.querySelector('i');
            if (key === historySortKey) {
                btn.style.color = '#3182ce';
                btn.style.fontWeight = 'bold';
                icon.className = historySortOrder === 'asc' ? 'fas fa-sort-up' : 'fas fa-sort-down';
            } else {
                btn.style.color = '';
                btn.style.fontWeight = '';
                icon.className = 'fas fa-sort';
            }
        });

        // Search Filter Logic
        const searchInput = document.getElementById('studentSearchInput');
        if (searchInput) {
            searchInput.value = ''; // Reset
            searchInput.oninput = () => {
                const term = searchInput.value.toLowerCase();
                Array.from(sidebarList.children).forEach(li => {
                    const text = li.textContent.toLowerCase();
                    li.style.display = text.includes(term) ? 'block' : 'none';
                });
            };
        }

        if (content) content.innerHTML = '<div style="text-align:center; color:#718096; padding: 20px; margin-top: 2rem;"><i class="fas fa-arrow-left"></i> 左のリストから学生を選択してください</div>';
        if (document.getElementById('studentFutureContent')) document.getElementById('studentFutureContent').innerHTML = '';
        if (document.getElementById('studentFutureSection')) document.getElementById('studentFutureSection').style.display = 'none';

        modal.classList.add('show');

        if (adminMenuModal) adminMenuModal.classList.remove('show');
    };

    // History Sort Event Listeners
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

    // Button Bindings to Open Modal
    if (menuStudentHistoryBtnRef) {
        menuStudentHistoryBtnRef.addEventListener('click', openStudentHistoryModal);
    }
    if (sidebarStudentHistoryBtn) {
        sidebarStudentHistoryBtn.addEventListener('click', openStudentHistoryModal);
    }

    const renderStudentHistory = (studentId) => {
        const historyContent = document.getElementById('studentHistoryContent');
        const futureContent = document.getElementById('studentFutureContent');
        const futureSection = document.getElementById('studentFutureSection');

        if (!historyContent) return;

        // Reset
        historyContent.innerHTML = '';
        if (futureContent) futureContent.innerHTML = '';
        if (futureSection) futureSection.style.display = 'none';

        if (!studentId) {
            historyContent.innerHTML = '<div style="text-align:center; color:#718096; padding: 20px;">学生を選択すると情報が表示されます</div>';
            return;
        }

        const reservations = getReservations() || {};
        let allReservations = [];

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

        // Split Future / Past
        const now = new Date();
        let futureList = [];
        let pastList = [];

        allReservations.forEach(r => {
            // Simple approach: Parsing time slot "10:00 - 10:30"
            const startTimeStr = r.timeSlot.split(' - ')[0];
            // Construct Date object carefully
            const rDateParts = r.date.split('-'); // YYYY-MM-DD
            if (rDateParts.length === 3) {
                const rDateTime = new Date(Number(rDateParts[0]), Number(rDateParts[1]) - 1, Number(rDateParts[2]));
                const timeParts = startTimeStr.split(':');
                if (timeParts.length === 2) {
                    rDateTime.setHours(Number(timeParts[0]), Number(timeParts[1]));
                }

                if (rDateTime >= now) {
                    futureList.push(r);
                } else {
                    pastList.push(r);
                }
            } else {
                // Fallback
                pastList.push(r);
            }
        });

        // Sort
        futureList.sort((a, b) => new Date(a.date) - new Date(b.date)); // ASC (Upcoming first)
        pastList.sort((a, b) => new Date(b.date) - new Date(a.date)); // DESC (Latest past first)

        // Helper to render card
        const createCard = (r, isFuture = false) => {
            const dateObj = new Date(r.date.replace(/-/g, '/')); // Use / for local time parsing
            const weekdays = ['日', '月', '火', '水', '木', '金', '土'];
            const dayName = weekdays[dateObj.getDay()];
            const dateDisplay = `${dateObj.getFullYear()}/${dateObj.getMonth() + 1}/${dateObj.getDate()}(${dayName})`;
            const styleBorder = isFuture ? 'border-left: 5px solid #3182ce;' : '';
            const bg = isFuture ? '#ebf8ff' : 'white';
            const icon = isFuture ? '<i class="fas fa-hourglass-half" style="color:#3182ce; margin-right:4px;"></i>' : '';

            // Prepare data for attribute
            const safeData = encodeURIComponent(JSON.stringify(r));

            return `
                <div style="background:${bg}; border:1px solid #e2e8f0; border-radius:8px; padding:1rem; margin-bottom:1rem; box-shadow:0 1px 2px rgba(0,0,0,0.05); ${styleBorder} position:relative;">
                     <button class="open-detail-trigger" data-res="${safeData}" data-date="${r.date}"
                        style="position:absolute; top:10px; right:10px; background:white; border:1px solid #cbd5e0; color:#4a5568; border-radius:4px; padding:4px 10px; cursor:pointer; font-size:0.8rem; box-shadow:0 1px 2px rgba(0,0,0,0.05); z-index:5;">
                        <i class="fas fa-edit"></i> 詳細・編集
                    </button>
                    <div style="display:flex; flex-direction:column; gap:4px; margin-bottom:0.5rem; border-bottom:1px solid #edf2f7; padding-bottom:0.8rem; padding-right: 110px;">
                        <div style="font-weight:bold; color:#2b6cb0; font-size: 1.05rem;">
                            ${dateDisplay} <span style="margin-left:8px;">${r.timeSlot}</span>
                        </div>
                        <div style="font-size:0.9rem; color:#4a5568;">
                            <span style="font-weight:bold; color:#2d3748; margin-right:6px;">[${translateFormat(r.format)}]</span>
                            <span>${translateType(r.type)}</span>
                        </div>
                    </div>
                    
                    <div style="font-size:0.9rem; margin-bottom:0.5rem;">
                        <strong>備考:</strong> ${r.remarks || 'なし'}
                    </div>
                    
                    <!-- Memos -->
                    <div style="display:grid; gap:10px; margin-top:10px;">
                        ${createNoteHtml('学生メモ', r.noteStudent, '#f7fafc', '#cbd5e0', '#718096')}
                        ${createNoteHtml('共有議事録・フィードバック', r.noteShared, '#fffaf0', '#ed8936', '#dd6b20')}
                        ${createNoteHtml('教員メモ (非公開)', r.noteFaculty, '#fff5f5', '#fc8181', '#e53e3e')}
                    </div>
                </div>
            `;
        };

        const createNoteHtml = (title, content, bg, bo, tc) => {
            if (!content) return '';
            const isLong = content.length > 100;
            // Use <br> for newlines in preview if needed, but textContent handles it safely? No, we use innerHTML with checks usually.
            // But here we want simple truncation.
            const shortContent = isLong ? content.substring(0, 100) + '...' : content;

            return `
            <div style="background:${bg}; padding:8px; border-radius:4px; border-left:3px solid ${bo};">
                <div style="font-size:0.8rem; font-weight:bold; color:${tc}; margin-bottom:2px;">${title}</div>
                ${isLong ? `
                    <div class="note-container">
                        <div class="note-short" style="font-size:0.9rem; white-space:pre-wrap; overflow-wrap: break-word; word-break: break-word;">${shortContent}</div>
                        <div class="note-full" style="display:none; font-size:0.9rem; white-space:pre-wrap; overflow-wrap: break-word; word-break: break-word;">${content}</div>
                        <button class="toggle-note-btn" style="border:none; background:none; color:#3182ce; font-size:0.8rem; cursor:pointer; padding:0; margin-top:4px; text-decoration: underline;">もっと見る</button>
                    </div>
                ` : `
                    <div style="font-size:0.9rem; white-space:pre-wrap; overflow-wrap: break-word; word-break: break-word;">${content}</div>
                `}
            </div>`;
        };

        // Render Future
        if (futureList.length > 0 && futureContent && futureSection) {
            futureSection.style.display = 'block';
            futureContent.innerHTML = futureList.map(r => createCard(r, true)).join('');
        }

        // Render Past
        if (pastList.length > 0) {
            historyContent.innerHTML = '<div class="history-timeline">' + pastList.map(r => createCard(r, false)).join('') + '</div>';
        } else {
            historyContent.innerHTML = '<div style="text-align:center; padding:10px; color:#a0aec0;">過去の履歴はありません。</div>';
        }

        // Attach Event Listeners
        const container = document.getElementById('studentInfoContainer');
        if (container) {
            container.querySelectorAll('.open-detail-trigger').forEach(btn => {
                btn.onclick = (e) => {
                    e.stopPropagation();
                    try {
                        const raw = decodeURIComponent(btn.getAttribute('data-res'));
                        const rData = JSON.parse(raw);
                        const dateStr = btn.getAttribute('data-date');

                        if (typeof showReservationDetails === 'function') {
                            showReservationDetails(rData, dateStr);
                        }

                        // Watch for Modal Close to Refresh List
                        const checkClose = setInterval(() => {
                            const modal = document.getElementById('reservationDetailsModal');
                            if (modal && !modal.classList.contains('show')) {
                                clearInterval(checkClose);
                                // Refresh logic
                                // Sidebar is now the source of truth, but we need to know who was selected.
                                // We can check the active sidebar item.
                                const activeItem = document.querySelector('#studentListSidebar li.active');
                                if (activeItem) {
                                    // The ID is in the second div of the li
                                    const idDiv = activeItem.querySelectorAll('div')[1];
                                    if (idDiv) {
                                        const id = idDiv.textContent;
                                        setTimeout(() => renderStudentHistory(id), 100);
                                    }
                                }
                            }
                        }, 500);

                    } catch (err) {
                        console.error('Error opening details', err);
                    }
                };
            });

            // Toggle Note Listeners
            container.querySelectorAll('.toggle-note-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const parent = btn.parentElement;
                    const short = parent.querySelector('.note-short');
                    const full = parent.querySelector('.note-full');

                    if (full.style.display === 'none') {
                        full.style.display = 'block';
                        short.style.display = 'none';
                        btn.textContent = '閉じる';
                    } else {
                        full.style.display = 'none';
                        short.style.display = 'block';
                        btn.textContent = 'もっと見る';
                    }
                });
            });
        }
    };

    const renderMyPage = () => {
        if (!currentUserAccount) return;
        const studentId = currentUserAccount.studentId;

        const myPageStudentId = document.getElementById('myPageStudentId');
        const myPageStudentName = document.getElementById('myPageStudentName');
        const futureListEl = document.getElementById('myPageFutureList');
        const pastListEl = document.getElementById('myPagePastList');
        const futureSection = document.getElementById('myPageFutureSection');

        if (myPageStudentId) myPageStudentId.textContent = `学籍番号: ${studentId} `;
        if (myPageStudentName) myPageStudentName.textContent = currentUserAccount.name;

        // Fetch and Filter
        const reservations = getReservations() || {};
        let allRes = [];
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

        // Current time for splitting
        const now = new Date();
        let futureList = [];
        let pastList = [];

        allRes.forEach(r => {
            const startTimeStr = r.timeSlot.split(' - ')[0];
            const dateParts = r.date.split('-');
            const rDateTime = new Date(Number(dateParts[0]), Number(dateParts[1]) - 1, Number(dateParts[2]));
            const timeParts = startTimeStr.split(':');
            if (timeParts.length === 2) rDateTime.setHours(Number(timeParts[0]), Number(timeParts[1]));

            if (rDateTime >= now) futureList.push(r);
            else pastList.push(r);
        });

        futureList.sort((a, b) => new Date(a.date) - new Date(b.date));
        pastList.sort((a, b) => new Date(b.date) - new Date(a.date));

        // Card Helper (Internal to renderMyPage to avoid conflicts)
        const createMyCard = (r, isFuture = false) => {
            const dateObj = new Date(r.date.replace(/-/g, '/'));
            const weekdays = ['日', '月', '火', '水', '木', '金', '土'];
            const dayName = weekdays[dateObj.getDay()];
            const dateDisplay = `${dateObj.getFullYear()} /${dateObj.getMonth() + 1}/${dateObj.getDate()} (${dayName})`;
            const styleBorder = isFuture ? 'border-left: 5px solid #3182ce;' : '';
            const bg = isFuture ? '#ebf8ff' : 'white';
            const safeData = encodeURIComponent(JSON.stringify(r));

            return `
                <div style="background:${bg}; border:1px solid #e2e8f0; border-radius:8px; padding:1rem; margin-bottom:1rem; box-shadow:0 1px 2px rgba(0,0,0,0.05); ${styleBorder} position:relative; display: flex; flex-direction: column;">
                    
                    <div style="display:flex; flex-direction:column; gap:4px; margin-bottom:0.5rem; border-bottom:1px solid #edf2f7; padding-bottom:0.8rem;">
                        <div style="font-weight:bold; color:#2b6cb0; font-size: 1.05rem;">
                            ${dateDisplay} <span style="margin-left:8px;">${r.timeSlot}</span>
                        </div>
                        <div style="font-size:0.9rem; color:#4a5568;">
                            <span style="font-weight:bold; color:#2d3748; margin-right:6px;">[${translateFormat(r.format)}]</span>
                            <span>${translateType(r.type)}</span>
                        </div>
                    </div>
                    ${r.remarks ? `<div style="font-size:0.85rem; color:#4a5568; margin-bottom:10px;"><strong>備考:</strong> ${r.remarks}</div>` : ''}

                    <div style="display:grid; gap:8px; margin-bottom: 10px;">
                        ${createNoteHtmlWithToggle('マイメモ (自分用)', r.noteStudent, '#f7fafc', '#cbd5e0', '#718096')}
                        ${createNoteHtmlWithToggle('共有議事録・フィードバック', r.noteShared, '#fffaf0', '#ed8936', '#dd6b20')}
                    </div>

                    <div style="text-align: right; margin-top: auto;">
                         <button class="open-detail-student-trigger" data-res="${safeData}" data-date="${r.date}"
                            style="background:white; border:1px solid #cbd5e0; color:#4a5568; border-radius:4px; padding:6px 14px; cursor:pointer; font-size:0.85rem; box-shadow: 0 1px 2px rgba(0,0,0,0.05);">
                            <i class="fas fa-edit"></i> 詳細・メモ編集
                        </button>
                    </div>
                </div>
            `;
        };

        const createNoteHtmlWithToggle = (title, content, bg, bo, tc) => {
            if (!content) return '';
            const isLong = content.length > 100;
            const shortContent = isLong ? content.substring(0, 100) + '...' : content;

            return `
            <div style="background:${bg}; padding:8px; border-radius:4px; border-left:3px solid ${bo};">
                <div style="font-size:0.8rem; font-weight:bold; color:${tc}; margin-bottom:2px;">${title}</div>
                ${isLong ? `
                    <div class="note-container">
                        <div class="note-short" style="font-size:0.85rem; white-space:pre-wrap; overflow-wrap: break-word; word-break: break-word;">${shortContent}</div>
                        <div class="note-full" style="display:none; font-size:0.85rem; white-space:pre-wrap; overflow-wrap: break-word; word-break: break-word;">${content}</div>
                        <button class="toggle-note-btn" style="border:none; background:none; color:#3182ce; font-size:0.8rem; cursor:pointer; padding:0; margin-top:4px; text-decoration: underline;">もっと見る</button>
                    </div>
                ` : `
                    <div style="font-size:0.85rem; white-space:pre-wrap; overflow-wrap: break-word; word-break: break-word;">${content}</div>
                `}
            </div>`;
        };

        // Render
        if (futureList.length > 0) {
            if (futureSection) futureSection.style.display = 'block';
            if (futureListEl) futureListEl.innerHTML = futureList.map(r => createMyCard(r, true)).join('');
        } else {
            if (futureSection) futureSection.style.display = 'none';
        }

        if (pastListEl) {
            if (pastList.length > 0) {
                pastListEl.innerHTML = pastList.map(r => createMyCard(r, false)).join('');
            } else {
                pastListEl.innerHTML = '<div style="text-align:center; padding:20px; color:#a0aec0;">過去の履歴はありません。</div>';
            }
        }

        // Attach Listeners
        const currentModal = document.getElementById('myPageModal');
        if (currentModal) {
            currentModal.querySelectorAll('.open-detail-student-trigger').forEach(btn => {
                btn.onclick = () => {
                    const rData = JSON.parse(decodeURIComponent(btn.getAttribute('data-res')));
                    const dateStr = btn.getAttribute('data-date');
                    if (typeof showReservationDetails === 'function') {
                        showReservationDetails(rData, dateStr);
                    }

                    // Refresh on Close
                    const checkClose = setInterval(() => {
                        const detModal = document.getElementById('reservationDetailsModal');
                        if (detModal && !detModal.classList.contains('show')) {
                            clearInterval(checkClose);
                            renderMyPage();
                        }
                    }, 500);
                };
            });

            // Toggle Note Listeners for My Page
            currentModal.querySelectorAll('.toggle-note-btn').forEach(btn => {
                btn.addEventListener('click', (e) => {
                    e.stopPropagation();
                    const parent = btn.parentElement;
                    const short = parent.querySelector('.note-short');
                    const full = parent.querySelector('.note-full');

                    if (full.style.display === 'none') {
                        full.style.display = 'block';
                        short.style.display = 'none';
                        btn.textContent = '閉じる';
                    } else {
                        full.style.display = 'none';
                        short.style.display = 'block';
                        btn.textContent = 'もっと見る';
                    }
                });
            });
        }
    };

    const openMyPageModal = () => {
        if (myPageModal) {
            renderMyPage();
            myPageModal.classList.add('show');
        }
    };

    // Events for My Page
    if (myPageBtn) {
        myPageBtn.addEventListener('click', openMyPageModal);
    }
    if (myPageSettingsBtn) {
        myPageSettingsBtn.addEventListener('click', () => {
            if (myPageModal) myPageModal.classList.remove('show');
            // Trigger user settings btn if it exists, otherwise show modal directly
            if (userSettingsBtn) {
                userSettingsBtn.click();
            } else {
                const settModal = document.getElementById('userSettingsModal');
                if (settModal) settModal.classList.add('show');
            }
        });
    }

    if (sidebarAllReservationsBtn) {
        sidebarAllReservationsBtn.addEventListener('click', () => {
            if (allReservationsBtn) allReservationsBtn.click();
        });
    }

    // --- Usage Summary Modal Logic (Admin) ---
    const sidebarUsageSummaryBtn = document.getElementById('sidebarUsageSummaryBtn');
    const usageSummaryModal = document.getElementById('usageSummaryModal');
    const usageSummaryBody = document.getElementById('usageSummaryBody');

    const renderUsageSummary = () => {
        if (!usageSummaryBody) return;
        const reservations = getReservations();
        const openSlotsMap = getOpenSlots();

        const allDateSet = new Set([...Object.keys(openSlotsMap), ...Object.keys(reservations)]);
        const monthlyStats = {}; // "YYYY-MM" -> { openDays, openSlots, bookings, usedSlots }

        let totalOpenDays = 0;
        let totalOpenSlots = 0;
        let totalBookings = 0;
        let totalUsedSlots = 0;

        const formatCounts = { presential: 0, remote: 0 };
        const typeCounts = { research: 0, report: 0, other: 0 };
        const studentCounts = {}; // studentId -> { name, count }

        allDateSet.forEach(dateStr => {
            if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return;
            const ym = dateStr.substring(0, 7);
            if (!monthlyStats[ym]) {
                monthlyStats[ym] = { openDays: 0, openSlots: 0, bookings: 0, usedSlots: 0 };
            }

            const dayOpen = Array.isArray(openSlotsMap[dateStr]) ? openSlotsMap[dateStr] : [];
            const dayRes = Array.isArray(reservations[dateStr]) ? reservations[dateStr] : [];

            if (dayOpen.length > 0) {
                monthlyStats[ym].openDays++;
                monthlyStats[ym].openSlots += dayOpen.length;
                totalOpenDays++;
                totalOpenSlots += dayOpen.length;
            }

            if (dayRes.length > 0) {
                const uniqueMap = {};
                const slotSet = new Set();
                dayRes.forEach(r => {
                    const key = r.timestamp || (r.timeSlot + r.name);
                    if (!uniqueMap[key]) uniqueMap[key] = r;
                    slotSet.add(String(r.timeSlot).split(' - ')[0]);
                });

                const uniqueList = Object.values(uniqueMap);
                monthlyStats[ym].bookings += uniqueList.length;
                monthlyStats[ym].usedSlots += slotSet.size;
                totalBookings += uniqueList.length;
                totalUsedSlots += slotSet.size;

                uniqueList.forEach(r => {
                    if (r.format === 'remote') formatCounts.remote++;
                    else formatCounts.presential++;

                    if (r.type === 'research') typeCounts.research++;
                    else if (r.type === 'report') typeCounts.report++;
                    else typeCounts.other++;

                    const sid = String(r.studentId || r.name || '不明');
                    if (!studentCounts[sid]) studentCounts[sid] = { name: r.name || sid, count: 0 };
                    studentCounts[sid].count++;
                });
            }
        });

        const totalUtilRate = totalOpenSlots > 0 ? Math.min(100, Math.round((totalUsedSlots / totalOpenSlots) * 100)) : 0;
        const sortedMonths = Object.keys(monthlyStats).sort().reverse();
        const topStudents = Object.values(studentCounts).sort((a, b) => b.count - a.count).slice(0, 8);

        let monthRowsHtml = '';
        if (sortedMonths.length === 0) {
            monthRowsHtml = '<tr><td colspan="6" style="text-align:center; color:#a0aec0; padding:1rem;">データがありません</td></tr>';
        } else {
            sortedMonths.forEach(ym => {
                const m = monthlyStats[ym];
                const rate = m.openSlots > 0 ? Math.min(100, Math.round((m.usedSlots / m.openSlots) * 100)) : 0;
                const [y, mo] = ym.split('-');
                monthRowsHtml += `
                    <tr class="clickable-month-row" data-year="${parseInt(y, 10)}" data-month="${parseInt(mo, 10) - 1}" title="クリックしてこの月のカレンダーを表示">
                        <td style="font-weight:700; color:var(--color-primary);">${y}年${parseInt(mo, 10)}月 <i class="fas fa-external-link-alt" style="font-size:0.7rem; color:#a0aec0; margin-left:4px;"></i></td>
                        <td>${m.openDays}日</td>
                        <td>${m.openSlots}枠</td>
                        <td style="font-weight:700;">${m.bookings}件</td>
                        <td>${m.usedSlots}枠</td>
                        <td>
                            <span style="font-weight:700;">${rate}%</span>
                            <span class="utilization-bar"><span class="utilization-bar-fill" style="width:${rate}%;"></span></span>
                        </td>
                    </tr>
                `;
            });
        }

        const topStudentsHtml = topStudents.length > 0
            ? topStudents.map((s, idx) => `
                <div class="breakdown-row">
                    <span>${idx + 1}. ${escapeHtml(s.name)}</span>
                    <strong>${s.count}件</strong>
                </div>
            `).join('')
            : '<div style="color:#a0aec0; font-size:0.8rem;">予約データがありません</div>';

        usageSummaryBody.innerHTML = `
            <div class="summary-kpi-grid">
                <div class="summary-kpi-card">
                    <div class="kpi-label">累計 枠開放日数</div>
                    <div class="kpi-value">${totalOpenDays}<span style="font-size:0.85rem;">日</span></div>
                </div>
                <div class="summary-kpi-card">
                    <div class="kpi-label">累計 開放枠数</div>
                    <div class="kpi-value">${totalOpenSlots}<span style="font-size:0.85rem;">枠</span></div>
                    <div class="kpi-sub">約 ${Math.round((totalOpenSlots * 10) / 60 * 10) / 10} 時間分</div>
                </div>
                <div class="summary-kpi-card">
                    <div class="kpi-label">累計 予約件数</div>
                    <div class="kpi-value">${totalBookings}<span style="font-size:0.85rem;">件</span></div>
                    <div class="kpi-sub">利用枠 ${totalUsedSlots}枠</div>
                </div>
                <div class="summary-kpi-card">
                    <div class="kpi-label">平均 枠利用率</div>
                    <div class="kpi-value">${totalUtilRate}<span style="font-size:0.85rem;">%</span></div>
                    <div class="kpi-sub">${totalUsedSlots} / ${totalOpenSlots}枠</div>
                </div>
            </div>

            <div class="summary-section-title">月別の枠開放・利用実績 <span style="font-weight:normal; font-size:0.78rem; color:#718096;">（行をクリックするとその月のカレンダーへ移動します）</span></div>
            <div class="summary-table-wrap">
                <table class="summary-table">
                    <thead>
                        <tr>
                            <th>対象月</th>
                            <th>開放日数</th>
                            <th>開放枠</th>
                            <th>予約件数</th>
                            <th>利用枠</th>
                            <th>利用率</th>
                        </tr>
                    </thead>
                    <tbody>
                        ${monthRowsHtml}
                    </tbody>
                </table>
            </div>

            <div class="summary-section-title">予約の内訳</div>
            <div class="summary-breakdown-grid">
                <div class="summary-breakdown-card">
                    <h5><i class="fas fa-comments"></i> 面談内容別</h5>
                    <div class="breakdown-row"><span>研究相談</span><strong>${typeCounts.research}件</strong></div>
                    <div class="breakdown-row"><span>進捗報告</span><strong>${typeCounts.report}件</strong></div>
                    <div class="breakdown-row"><span>その他</span><strong>${typeCounts.other}件</strong></div>
                </div>
                <div class="summary-breakdown-card">
                    <h5><i class="fas fa-video"></i> 形式別</h5>
                    <div class="breakdown-row"><span>対面</span><strong>${formatCounts.presential}件</strong></div>
                    <div class="breakdown-row"><span>リモート</span><strong>${formatCounts.remote}件</strong></div>
                </div>
                <div class="summary-breakdown-card">
                    <h5><i class="fas fa-user-graduate"></i> 利用回数 上位学生</h5>
                    ${topStudentsHtml}
                </div>
            </div>
        `;

        // 月クリックでその月のカレンダーへジャンプ
        usageSummaryBody.querySelectorAll('.clickable-month-row').forEach(row => {
            row.addEventListener('click', () => {
                const y = parseInt(row.dataset.year, 10);
                const m = parseInt(row.dataset.month, 10);
                if (!isNaN(y) && !isNaN(m)) {
                    currentDate = new Date(y, m, 1);
                    renderCalendar(currentDate);
                    if (usageSummaryModal) usageSummaryModal.classList.remove('show');
                }
            });
        });
    };

    if (sidebarUsageSummaryBtn) {
        sidebarUsageSummaryBtn.addEventListener('click', () => {
            renderUsageSummary();
            if (usageSummaryModal) usageSummaryModal.classList.add('show');
        });
    }

    // --- Past Data Cleanup Functionality ---










    // --- Past Data Cleanup Functionality ---
    const cleanupDataBtn = document.getElementById('cleanupDataBtn');
    if (cleanupDataBtn) {
        cleanupDataBtn.addEventListener('click', () => {
            if (!confirm('【警告】1年以上前の予約データをシステムから削除してもよろしいですか？\n' +
                '削除されたデータは復元できません。\n' +
                '※この操作は、システムの動作を軽くするために行います。')) {
                return;
            }

            cleanupDataBtn.disabled = true;
            cleanupDataBtn.textContent = '現在データを整理中...';

            fetchFromGas('reservations').then(fetchedData => {
                const currentReservations = fetchedData || {};
                const now = new Date();
                const oneYearAgo = new Date();
                oneYearAgo.setFullYear(now.getFullYear() - 1);

                let deletedCount = 0;
                let keptCount = 0;

                // CSV Content Buffer
                let csvContent = "\ufeff日付,時間帯,氏名,学籍番号,形式,内容,備考\n";

                Object.keys(currentReservations).forEach(dateStr => {
                    const dateObj = new Date(dateStr);

                    if (dateObj < oneYearAgo) {
                        // Archive (Add to CSV)
                        const list = currentReservations[dateStr];
                        if (list && list.length > 0) {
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
                                csvContent += row.join(",") + "\n";
                                deletedCount++;
                            });
                        }
                        // Delete from object
                        delete currentReservations[dateStr];
                    } else {
                        keptCount += (currentReservations[dateStr] || []).length;
                    }
                });

                if (deletedCount === 0) {
                    alert('削除対象となる1年以上前のデータはありませんでした。');
                    cleanupDataBtn.disabled = false;
                    cleanupDataBtn.innerHTML = '<i class="fas fa-archive"></i> 過去データの整理';
                    return;
                }

                // Generate CSV Download
                const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
                const link = document.createElement("a");
                const url = URL.createObjectURL(blob);
                link.setAttribute("href", url);
                link.setAttribute("download", `reservations_archive_${now.toISOString().split('T')[0]}.csv`);
                link.style.visibility = 'hidden';
                document.body.appendChild(link);
                link.click();
                document.body.removeChild(link);

                // Save cleaned data
                pushDataToGas('reservations', currentReservations).then(() => {
                    localStorage.setItem('miyamoto_reservations', JSON.stringify(currentReservations));
                    alert(`整理が完了しました。\n削除件数: ${deletedCount}件\n(CSVファイルとしてダウンロードされました)`);

                    cleanupDataBtn.disabled = false;
                    cleanupDataBtn.innerHTML = '<i class="fas fa-archive"></i> 過去データの整理';
                });

            }).catch(err => {
                console.error('Cleanup Failed:', err);
                alert('データ整理中にエラーが発生しました。');
                cleanupDataBtn.disabled = false;
                cleanupDataBtn.innerHTML = '<i class="fas fa-archive"></i> 過去データの整理';
            });
        });
    }

    // --- Notification Settings UI ---
    const notificationSettingsBtn = document.getElementById('notificationSettingsBtn');
    const notificationSettingsModal = document.getElementById('notificationSettingsModal');
    const enableNotificationsBtn = document.getElementById('enableNotificationsBtn');
    const disableNotificationsBtn = document.getElementById('disableNotificationsBtn');
    const notificationStatusText = document.getElementById('notificationStatusText');

    // Update notification status display
    const updateNotificationStatus = () => {
        if (!notificationManager) {
            notificationStatusText.textContent = '通知機能は利用できません';
            notificationStatusText.style.color = '#718096';
            return;
        }

        // Check Safari installation status
        const safariStatus = notificationManager.getSafariInstallStatus();
        const safariGuide = document.getElementById('safariInstallGuide');
        const safariMessage = document.getElementById('safariInstallMessage');
        const safariInstructions = document.getElementById('safariInstallInstructions');

        if (safariStatus.needsInstall) {
            // Show Safari installation guide
            safariGuide.style.display = 'block';
            safariMessage.textContent = safariStatus.message;
            safariInstructions.innerHTML = safariStatus.instructions
                .map(instruction => `<li>${instruction}</li>`)
                .join('');

            notificationStatusText.innerHTML = '<i class="fas fa-exclamation-triangle" style="color: #4299e1;"></i> Safari/iOSでは追加の設定が必要です';
            notificationStatusText.style.color = '#2c5282';
            enableNotificationsBtn.style.display = 'none';
            disableNotificationsBtn.style.display = 'none';
            return;
        } else {
            safariGuide.style.display = 'none';
        }

        const status = notificationManager.getPermissionStatus();
        const hasToken = localStorage.getItem('miyamoto_fcm_token');

        if (status === 'granted' && hasToken) {
            notificationStatusText.innerHTML = '<i class="fas fa-check-circle" style="color: #48bb78;"></i> 通知が有効です';
            notificationStatusText.style.color = '#22543d';
            enableNotificationsBtn.style.display = 'none';
            disableNotificationsBtn.style.display = 'block';
        } else if (status === 'denied') {
            notificationStatusText.innerHTML = '<i class="fas fa-times-circle" style="color: #f56565;"></i> 通知が拒否されています<br><small>ブラウザの設定から許可してください</small>';
            notificationStatusText.style.color = '#742a2a';
            enableNotificationsBtn.style.display = 'none';
            disableNotificationsBtn.style.display = 'none';
        } else if (status === 'granted' && !hasToken) {
            // Permission granted but token removed (user disabled)
            notificationStatusText.innerHTML = '<i class="fas fa-bell-slash" style="color: #a0aec0;"></i> 通知は無効です';
            notificationStatusText.style.color = '#4a5568';
            enableNotificationsBtn.style.display = 'block';
            disableNotificationsBtn.style.display = 'none';
        } else {
            notificationStatusText.innerHTML = '<i class="fas fa-bell-slash" style="color: #a0aec0;"></i> 通知は無効です';
            notificationStatusText.style.color = '#4a5568';
            enableNotificationsBtn.style.display = 'block';
            disableNotificationsBtn.style.display = 'none';
        }
    };

    // Open notification settings modal
    if (notificationSettingsBtn) {
        notificationSettingsBtn.addEventListener('click', () => {
            if (notificationSettingsModal) {
                notificationSettingsModal.classList.add('show');
                updateNotificationStatus();
            }
        });
    }

    // Enable notifications
    if (enableNotificationsBtn) {
        enableNotificationsBtn.addEventListener('click', async () => {
            if (!notificationManager) {
                alert('通知機能が利用できません。');
                return;
            }

            if (!notificationManager.isSupported()) {
                alert('お使いのブラウザは通知機能に対応していません。');
                return;
            }

            // Check if user is logged in
            if (!currentUserAccount || !currentUserAccount.studentId) {
                alert('通知を有効にするには、ログインが必要です。');
                return;
            }

            enableNotificationsBtn.disabled = true;
            enableNotificationsBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 設定中...';

            try {
                const success = await notificationManager.requestPermission();

                if (success) {
                    alert('通知が有効になりました！\n予約の前日と1時間前に通知が届きます。');
                    updateNotificationStatus();
                } else {
                    alert('通知の許可が得られませんでした。\nブラウザの設定を確認してください。');
                }
            } catch (error) {
                console.error('Error enabling notifications:', error);
                alert('通知の設定中にエラーが発生しました。');
            } finally {
                enableNotificationsBtn.disabled = false;
                enableNotificationsBtn.innerHTML = '<i class="fas fa-bell"></i> 通知を有効にする';
            }
        });
    }

    // Disable notifications
    if (disableNotificationsBtn) {
        disableNotificationsBtn.addEventListener('click', async () => {
            if (!notificationManager) {
                return;
            }

            if (confirm('通知を無効にしますか？')) {
                disableNotificationsBtn.disabled = true;
                disableNotificationsBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 処理中...';

                try {
                    await notificationManager.unsubscribe();
                    alert('通知が無効になりました。');
                    updateNotificationStatus();
                } catch (error) {
                    console.error('Error disabling notifications:', error);
                    alert('通知の無効化中にエラーが発生しました。');
                } finally {
                    disableNotificationsBtn.disabled = false;
                    disableNotificationsBtn.innerHTML = '<i class="fas fa-bell-slash"></i> 通知を無効にする';
                }
            }
        });
    }

});
