// ==========================================================
// store.js - アプリ状態管理 & ローカルキャッシュ読み書き
// ==========================================================
(function (global) {
    const App = (global.MiyamotoApp = global.MiyamotoApp || {});

    const initialDate = new Date();
    initialDate.setDate(1); // 月移動時のオーバーフロー防止

    App.state = {
        currentDate: initialDate,
        isAdminMode: false,
        currentAdminUser: null,
        currentUserAccount: null,
        notificationManager: null
    };

    const safeParse = (key, fallback) => {
        const raw = localStorage.getItem(key);
        if (!raw || raw === 'undefined') return fallback;
        try {
            return JSON.parse(raw);
        } catch (e) {
            return fallback;
        }
    };

    App.store = {
        getReservations: () => safeParse('miyamoto_reservations', {}),
        setReservations: (map) => localStorage.setItem('miyamoto_reservations', JSON.stringify(map || {})),

        getOpenSlots: () => safeParse('miyamoto_open_slots', {}),
        setOpenSlots: (map) => localStorage.setItem('miyamoto_open_slots', JSON.stringify(map || {})),

        getUsers: () => safeParse('miyamoto_users', []),
        setUsers: (list) => localStorage.setItem('miyamoto_users', JSON.stringify(list || [])),

        getOwners: () => safeParse('miyamoto_owners', []),
        setOwners: (list) => localStorage.setItem('miyamoto_owners', JSON.stringify(list || [])),

        getDateConfig: () => safeParse('miyamoto_date_config', {}),
        setDateConfig: (map) => localStorage.setItem('miyamoto_date_config', JSON.stringify(map || {})),

        getCurrentUser: () => safeParse('miyamoto_current_user', null),
        setCurrentUser: (user) => {
            if (user) localStorage.setItem('miyamoto_current_user', JSON.stringify(user));
            else localStorage.removeItem('miyamoto_current_user');
        },

        getStoredPassword: () => localStorage.getItem('miyamoto_admin_password') || App.DEFAULT_PASSWORD,

        getAvailableSlots: (dateStr) => {
            const reservations = App.store.getReservations();
            const openSlotsMap = App.store.getOpenSlots();
            const daysReservations = reservations[dateStr] || [];
            const daysOpen = openSlotsMap[dateStr] || [];
            const bookedTimes = daysReservations.map(r => r.timeSlot);
            return daysOpen.filter(slot => !bookedTimes.includes(slot));
        }
    };
})(window);
