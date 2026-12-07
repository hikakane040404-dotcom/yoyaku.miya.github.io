// ==========================================================
// main.js - アプリ起動・共通モーダル開閉・リアルタイム同期初期化
// ==========================================================
document.addEventListener('DOMContentLoaded', () => {
    const App = window.MiyamotoApp;
    if (!App) {
        console.error('MiyamotoApp namespace failed to initialize.');
        return;
    }

    const isFs = App.isFirestoreBackend && App.isFirestoreBackend();

    // 1. テスト環境バナー表示（本番との取り違え防止）
    if (App.ENV_CONFIG && App.ENV_CONFIG.MODE === 'test') {
        const testBanner = document.createElement('div');
        testBanner.id = 'testEnvBanner';
        testBanner.style.cssText = 'background:#ecc94b; color:#744210; text-align:center; padding:6px 12px; font-size:0.85rem; font-weight:bold; position:sticky; top:0; z-index:9999; box-shadow:0 2px 4px rgba(0,0,0,0.1);';
        const backendLabel = isFs ? 'Firestore テスト環境 (test_env)' : 'テスト用スプレッドシート';
        const fileHint = (isFs && window.location.protocol === 'file:')
            ? '　※ログイン確認は「テスト環境で起動.bat」から開いてください'
            : '';
        const prodLink = (window.location.protocol !== 'file:' && new URLSearchParams(window.location.search).get('env') === 'test')
            ? ` <a href="${window.location.pathname}" style="margin-left:10px; color:#744210; text-decoration:underline;">本番へ戻る</a>`
            : '';
        testBanner.innerHTML = `🧪 テスト環境モード（${backendLabel} 接続中 — 本番データ・メール送信には影響しません）${fileHint}${prodLink}`;
        document.body.insertBefore(testBanner, document.body.firstChild);
    }

    // 2. フッター接続先ID表示
    const serverIdDisplay = document.getElementById('connectedServerId');
    if (serverIdDisplay) {
        if (isFs) {
            serverIdDisplay.textContent = App.ENV_CONFIG.MODE === 'test'
                ? 'Firestore Realtime (test)'
                : 'Firestore Realtime';
            serverIdDisplay.title = 'Firebase Firestore (miyamoto-lab-notification)';
        } else if (App.GAS_API_URL) {
            const idMatch = App.GAS_API_URL.match(/\/s\/([^\/]+)\/exec/);
            const shortId = idMatch ? idMatch[1].substring(0, 8) + '...' : 'Unknown';
            serverIdDisplay.textContent = shortId;
            serverIdDisplay.title = App.GAS_API_URL;
        }
    }

    // 3. プッシュ通知マネージャー初期化
    if (window.NotificationManager) {
        App.state.notificationManager = new window.NotificationManager();
        setTimeout(() => {
            if (window.firebaseApp) {
                App.state.notificationManager.init(window.firebaseApp);
            }
        }, 1000);
    }

    // 4. 全モーダル共通クローズ処理
    const ALL_MODAL_IDS = [
        'reservationModal',
        'adminDayModal',
        'passwordModal',
        'changePasswordModal',
        'allReservationsModal',
        'ownerManagementModal',
        'batchRegistrationModal',
        'userManagementModal',
        'adminMenuModal',
        'reservationDetailsModal',
        'studentHistoryModal',
        'myPageModal',
        'accountModal',
        'userSettingsModal',
        'notificationSettingsModal',
        'usageSummaryModal',
        'eventEditorModal',
        'eventDetailModal',
        'helpGuideModal',
        'updateNoticeModal'
    ];

    document.querySelectorAll('.closeModal').forEach(btn => {
        btn.addEventListener('click', () => {
            ALL_MODAL_IDS.forEach(id => {
                const el = document.getElementById(id);
                if (el) el.classList.remove('show');
            });
        });
    });

    const reservationDetailsModal = document.getElementById('reservationDetailsModal');
    const closeReservationDetailsModal = document.getElementById('closeReservationDetailsModal');
    const closeReservationDetailsBtn = document.getElementById('closeReservationDetailsBtn');
    if (closeReservationDetailsModal && reservationDetailsModal) {
        closeReservationDetailsModal.addEventListener('click', () => reservationDetailsModal.classList.remove('show'));
    }
    if (closeReservationDetailsBtn && reservationDetailsModal) {
        closeReservationDetailsBtn.addEventListener('click', () => reservationDetailsModal.classList.remove('show'));
    }

    const BACKDROP_CLOSE_IDS = [
        'reservationModal',
        'adminDayModal',
        'passwordModal',
        'changePasswordModal',
        'allReservationsModal',
        'ownerManagementModal',
        'reservationDetailsModal',
        'myPageModal',
        'notificationSettingsModal',
        'usageSummaryModal',
        'eventEditorModal',
        'eventDetailModal',
        'helpGuideModal',
        'updateNoticeModal'
    ];
    window.addEventListener('click', (e) => {
        if (e.target && e.target.id && BACKDROP_CLOSE_IDS.includes(e.target.id)) {
            e.target.classList.remove('show');
        }
    });

    // Esc キーでも開いているモーダルをいつでも閉じられるようにする
    window.addEventListener('keydown', (e) => {
        if (e.key === 'Escape') {
            ALL_MODAL_IDS.forEach(id => {
                const el = document.getElementById(id);
                if (el && el.classList.contains('show')) el.classList.remove('show');
            });
        }
    });

    // 5. 各機能モジュールを初期化
    App.calendar.init();
    App.booking.init();
    App.events.init();
    App.help.init();
    App.auth.init();
    App.admin.init();
    App.summary.init();

    // 6. 手動同期ボタン（Firestoreリアルタイム時は通常非表示・通信エラー時のみ「再接続」として表示）
    const syncDataBtn = document.getElementById('syncDataBtn');
    if (syncDataBtn) {
        syncDataBtn.style.display = isFs ? 'none' : 'inline-block';
        syncDataBtn.addEventListener('click', async () => {
            const ok = await App.api.syncAll(false);
            if (ok && !isFs) App.utils.showToast('データを最新の状態に更新しました');
        });
    }

    // 7. 初回描画（ローカルキャッシュ即時表示 → Firestore リアルタイム購読 / GAS バックグラウンド同期）
    App.calendar.renderCalendar(App.state.currentDate);
    App.calendar.renderDashboard();

    if (isFs && App.firebaseDb) {
        App.firebaseDb.init().catch(err => {
            console.error('Firestore initialization failed:', err);
            App.utils.showToast('リアルタイムDBへの接続に失敗しました。ルール設定と通信環境をご確認ください。');
        });
    } else {
        App.api.syncAll(true).then(() => {
            App.calendar.renderCalendar(App.state.currentDate);
            App.calendar.renderDashboard();
        });
    }
});
