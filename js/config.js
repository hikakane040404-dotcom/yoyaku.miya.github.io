// ==========================================================
// config.js - 環境設定・バックエンド切替・時限定義・共通定数
// ==========================================================
(function (global) {
    const App = (global.MiyamotoApp = global.MiyamotoApp || {});

    // URL に ?env=test が付いている場合は自動でテスト環境モードへ切替（config.js を書き換えずに安全検証可能）
    const detectModeFromUrl = (defaultMode) => {
        try {
            if (global.location && global.location.search) {
                const env = new URLSearchParams(global.location.search).get('env');
                if (env === 'test') return 'test';
                if (env === 'production' || env === 'prod') return 'production';
            }
        } catch (e) { }
        return defaultMode;
    };

    // 環境設定
    // - BACKEND: 'firestore' (Phase 2 リアルタイム版) | 'gas' (Phase 1 互換フォールバック)
    // - MODE:    通常は 'production'（URL に ?env=test を付けると自動で 'test' になる）
    App.ENV_CONFIG = {
        BACKEND: 'firestore', // 'firestore' | 'gas'
        MODE: detectModeFromUrl('production'), // 'test' | 'production'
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

    // 属性マーク・イベント用カラーパレット（今後の拡張にも対応）
    App.TAG_COLORS = {
        terracotta: { bg: '#ffefe8', text: '#9a3412', border: '#ea8c55', solid: '#d45a28' },
        orange:     { bg: '#ffedd5', text: '#9a3412', border: '#fb923c', solid: '#ea580c' },
        amber:      { bg: '#fef3c7', text: '#92400e', border: '#f59e0b', solid: '#d97706' },
        coral:      { bg: '#ffe4e6', text: '#9f1239', border: '#fb7185', solid: '#e15b64' },
        rose:       { bg: '#fce7f3', text: '#881337', border: '#f472b6', solid: '#be185d' },
        pink:       { bg: '#fce7f3', text: '#9d174d', border: '#f472b6', solid: '#db2777' },
        purple:     { bg: '#f3e8ff', text: '#6b21a8', border: '#c084fc', solid: '#7c3aed' },
        indigo:     { bg: '#e0e7ff', text: '#3730a3', border: '#818cf8', solid: '#4f46e5' },
        blue:       { bg: '#dbeafe', text: '#1e40af', border: '#60a5fa', solid: '#2563eb' },
        teal:       { bg: '#ccfbf1', text: '#115e59', border: '#2dd4bf', solid: '#0d9488' },
        green:      { bg: '#dcfce7', text: '#166534', border: '#4ade80', solid: '#16a34a' }
    };

    // 日別・時間帯マークのプリセット（1クリック追加＋自由入力も可能）
    App.DAY_TAG_PRESETS = [
        { label: '院生用枠', color: 'indigo', defaultNote: '修士・博士課程の学生を優先する面談枠です。' },
        { label: 'B4卒論優先', color: 'blue', defaultNote: '学部4年生の卒業論文相談を優先する枠です。' },
        { label: 'B3相談・配属', color: 'green', defaultNote: '学部3年生向けの相談・面談枠です。' },
        { label: '対面のみ', color: 'orange', defaultNote: 'この日は対面での面談のみ受け付けています。' },
        { label: 'リモートのみ', color: 'teal', defaultNote: 'この日はオンライン（Zoom/Teams）のみ受け付けています。' }
    ];

    // イベント・ワークショップ種別（初期は暖色テラコッタ、他種別はひと目で見分けやすい別色相）
    App.EVENT_CATEGORIES = {
        workshop: { name: 'ワークショップ', shortLabel: 'WS', icon: 'fa-chalkboard-teacher', defaultColor: 'terracotta' },
        seminar:  { name: 'ゼミ・勉強会', shortLabel: 'ゼミ', icon: 'fa-book-open', defaultColor: 'blue' },
        grad:     { name: '院生向けイベント', shortLabel: '院生', icon: 'fa-user-graduate', defaultColor: 'purple' },
        meeting:  { name: '全体会・連絡会', shortLabel: '全体会', icon: 'fa-users', defaultColor: 'green' },
        other:    { name: 'その他イベント', shortLabel: 'イベント', icon: 'fa-star', defaultColor: 'rose' }
    };

    // イベント用途×カラーの初期プリセット（管理者がFirestore上で自由に追加・編集可能）
    App.EVENT_COLOR_ORDER = [
        'terracotta', 'blue', 'green', 'purple', 'rose',
        'amber', 'teal', 'indigo', 'coral', 'orange', 'pink'
    ];
    App.DEFAULT_EVENT_COLOR_PRESETS = [
        { id: 'ws',      color: 'terracotta', label: 'ワークショップ',   category: 'workshop' },
        { id: 'seminar', color: 'blue',       label: 'ゼミ・勉強会',     category: 'seminar' },
        { id: 'grad',    color: 'purple',     label: '院生向けイベント', category: 'grad' },
        { id: 'meeting', color: 'green',      label: '全体会・連絡会',   category: 'meeting' },
        { id: 'other',   color: 'rose',       label: 'その他イベント',   category: 'other' }
    ];

    // 時間枠タグの初期プリセット（管理者がFirestore上で自由に追加・編集可能）
    App.DEFAULT_SLOT_TAG_PRESETS = [
        { id: 'grad',     label: '院生用',   color: 'indigo' },
        { id: 'b4',       label: 'B4卒論',   color: 'blue' },
        { id: 'b3',       label: 'B3相談',   color: 'green' },
        { id: 'inperson', label: '対面のみ', color: 'orange' },
        { id: 'remote',   label: 'リモート', color: 'teal' }
    ];
})(window);
