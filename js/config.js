// ==========================================================
// config.js - 環境設定・バックエンド切替・時限定義・共通定数
// ==========================================================
(function (global) {
    const App = (global.MiyamotoApp = global.MiyamotoApp || {});

    // 環境設定
    // - BACKEND: 'firestore' (Phase 2 リアルタイム版) | 'gas' (Phase 1 互換フォールバック)
    // - MODE:    'test' (test_env/default & テストGAS) | 'production' (本番コレクション & 本番GAS)
    App.ENV_CONFIG = {
        BACKEND: 'firestore', // 'firestore' | 'gas'
        MODE: 'production',   // 'test' | 'production'
        URLS: {
            test: 'https://script.google.com/macros/s/AKfycbxqKLR4wzO4RHEct7GOJkX0EpY-r3ow71HPpPdLcqVDDHQ9l2d-PyEsOSszYztcyZvn/exec',
            production: 'https://script.google.com/macros/s/AKfycbwRGv_X62H4NIMDvW_GLW9Efi7RGFbRm-DRqwrIcoZojmkxoChSaghR5Ma4D9CrC47aJQ/exec'
        }
    };

    App.GAS_API_URL = App.ENV_CONFIG.URLS[App.ENV_CONFIG.MODE];
    global.MIYAMOTO_GAS_API_URL = App.GAS_API_URL;
    App.isFirestoreBackend = () => App.ENV_CONFIG.BACKEND === 'firestore';

    App.DEFAULT_PASSWORD = 'admin';

    App.CLASS_PERIODS = [
        { id: 'p1', name: '1限', start: '08:30', end: '10:10', slots: ['08:30', '08:40', '08:50', '09:00', '09:10', '09:20', '09:30', '09:40', '09:50', '10:00'] },
        { id: 'p2', name: '2限', start: '10:20', end: '12:00', slots: ['10:20', '10:30', '10:40', '10:50', '11:00', '11:10', '11:20', '11:30', '11:40', '11:50'] },
        { id: 'l',  name: '昼休み', start: '12:00', end: '12:50', slots: ['12:00', '12:10', '12:20', '12:30', '12:40'] },
        { id: 'p3', name: '3限', start: '12:50', end: '14:30', slots: ['12:50', '13:00', '13:10', '13:20', '13:30', '13:40', '13:50', '14:00', '14:10', '14:20'] },
        { id: 'p4', name: '4限', start: '14:40', end: '16:20', slots: ['14:40', '14:50', '15:00', '15:10', '15:20', '15:30', '15:40', '15:50', '16:00', '16:10'] },
        { id: 'p5', name: '5限', start: '16:30', end: '18:10', slots: ['16:30', '16:40', '16:50', '17:00', '17:10', '17:20', '17:30', '17:40', '17:50', '18:00'] },
        { id: 'p6', name: '6限', start: '18:20', end: '20:00', slots: ['18:20', '18:30', '18:40', '18:50', '19:00', '19:10', '19:20', '19:30', '19:40', '19:50'] }
    ];

    App.TIME_SLOTS = App.CLASS_PERIODS.flatMap(p => p.slots);

    App.GRADE_WEIGHT = { B3: 1, B4: 2, M1: 3, M2: 4, D: 5, Other: 99 };
    App.GRADE_DISPLAY = { B3: 'B3', B4: 'B4', M1: 'M1', M2: 'M2', D: 'D', Other: '他' };
    App.WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];
})(window);
