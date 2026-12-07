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

    // テスト環境と本番環境でローカルキャッシュを完全分離
    const scopedKey = (name) => {
        const prefix = (App.ENV_CONFIG && App.ENV_CONFIG.MODE === 'test') ? 'test_' : '';
        return prefix + name;
    };

    const safeParse = (key, fallback) => {
        const raw = localStorage.getItem(scopedKey(key));
        if (!raw || raw === 'undefined') return fallback;
        try {
            return JSON.parse(raw);
        } catch (e) {
            return fallback;
        }
    };

    const saveJson = (key, val) => {
        localStorage.setItem(scopedKey(key), JSON.stringify(val));
    };

    App.store = {
        getReservations: () => safeParse('miyamoto_reservations', {}),
        setReservations: (map) => saveJson('miyamoto_reservations', map || {}),

        getOpenSlots: () => safeParse('miyamoto_open_slots', {}),
        setOpenSlots: (map) => saveJson('miyamoto_open_slots', map || {}),

        getUsers: () => safeParse('miyamoto_users', []),
        setUsers: (list) => saveJson('miyamoto_users', list || []),

        getOwners: () => safeParse('miyamoto_owners', []),
        setOwners: (list) => saveJson('miyamoto_owners', list || []),

        getDateConfig: () => safeParse('miyamoto_date_config', {}),
        setDateConfig: (map) => saveJson('miyamoto_date_config', map || {}),

        getEventColorPresets: () => {
            const cfg = App.store.getDateConfig();
            const saved = cfg && cfg._eventColorPresets && Array.isArray(cfg._eventColorPresets.items)
                ? cfg._eventColorPresets.items
                : null;
            if (saved && saved.length > 0) {
                return saved.map(p => ({
                    id: p.id || `p_${Math.random().toString(36).slice(2, 8)}`,
                    color: p.color || 'terracotta',
                    label: String(p.label || '').trim() || 'イベント',
                    category: p.category || 'other'
                }));
            }
            return (App.DEFAULT_EVENT_COLOR_PRESETS || []).map(p => ({ ...p }));
        },

        getSlotTagPresets: () => {
            const cfg = App.store.getDateConfig();
            const saved = cfg && cfg._slotTagPresets && Array.isArray(cfg._slotTagPresets.items)
                ? cfg._slotTagPresets.items
                : null;
            if (saved && saved.length > 0) {
                return saved.map(p => ({
                    id: p.id || `st_${Math.random().toString(36).slice(2, 8)}`,
                    label: String(p.label || '').trim() || 'タグ',
                    color: p.color || 'indigo'
                }));
            }
            return (App.DEFAULT_SLOT_TAG_PRESETS || []).map(p => ({ ...p }));
        },

        // イベントの現在カラーを最新プリセットから解決（用途の色変更を既存イベントへ即時連動）
        resolveEventColor: (ev) => {
            if (!ev) return 'terracotta';
            const presets = App.store.getEventColorPresets();
            const byId = ev.presetId ? presets.find(p => p.id === ev.presetId) : null;
            if (byId && byId.color) return byId.color;
            const bText = String(ev.badgeText || '').trim();
            if (bText) {
                const byLabel = presets.find(p => p.label === bText);
                if (byLabel && byLabel.color) return byLabel.color;
            }
            return ev.badgeColor || 'terracotta';
        },

        // 時間枠タグの現在カラーを最新プリセットから解決（タグの色変更を既存枠へ即時連動）
        resolveSlotTagColor: (tag) => {
            if (!tag) return 'indigo';
            const presets = App.store.getSlotTagPresets();
            const label = String(tag.label || '').trim();
            if (label) {
                const byLabel = presets.find(p => p.label === label);
                if (byLabel && byLabel.color) return byLabel.color;
            }
            return tag.color || 'indigo';
        },

        getEvents: () => safeParse('miyamoto_events', []),
        setEvents: (list) => saveJson('miyamoto_events', Array.isArray(list) ? list : []),

        getEventsForDate: (dateStr) => {
            return App.store.getEvents()
                .filter(ev => ev.date === dateStr)
                .sort((a, b) => String(a.startTime || '').localeCompare(String(b.startTime || '')));
        },

        isBlockingEvent: (ev) => !!(ev && ev.blockSlots !== false && !ev.displayUntil),

        getBlockingEventsForDate: (dateStr) => {
            return App.store.getEventsForDate(dateStr).filter(ev => App.store.isBlockingEvent(ev));
        },

        getEventRegistrations: () => safeParse('miyamoto_event_registrations', []),
        setEventRegistrations: (list) => saveJson('miyamoto_event_registrations', Array.isArray(list) ? list : []),

        getRegistrationsForEvent: (eventId) => {
            return App.store.getEventRegistrations()
                .filter(reg => reg.eventId === eventId)
                .sort((a, b) => String(a.joinedAt || '').localeCompare(String(b.joinedAt || '')));
        },

        getDayTags: (dateStr) => {
            const cfg = App.store.getDateConfig()[dateStr] || {};
            return Array.isArray(cfg.dayTags) ? cfg.dayTags : [];
        },

        getSlotTags: (dateStr) => {
            const cfg = App.store.getDateConfig()[dateStr] || {};
            return (cfg.slotTags && typeof cfg.slotTags === 'object') ? cfg.slotTags : {};
        },

        // 時間枠タグ（開放枠のみ）を日付単位で集約し、旧・日マークが残っている場合も重複なく補完
        getEffectiveTagsForDate: (dateStr) => {
            const daysOpen = App.store.getOpenSlots()[dateStr] || [];
            const slotTags = App.store.getSlotTags(dateStr);
            const dayTags = App.store.getDayTags(dateStr);
            const openSet = new Set(daysOpen.map(s => String(s).split(' - ')[0].trim()));

            const byLabel = new Map();
            const orderedSlots = App.TIME_SLOTS || Object.keys(slotTags).sort();
            orderedSlots.forEach(slot => {
                if (!openSet.has(slot)) return;
                const tag = slotTags[slot];
                if (!tag || !tag.label) return;
                if (!byLabel.has(tag.label)) {
                    byLabel.set(tag.label, {
                        label: tag.label,
                        color: App.store.resolveSlotTagColor(tag),
                        slots: [slot],
                        note: '',
                        isLegacyDayTag: false
                    });
                } else {
                    byLabel.get(tag.label).slots.push(slot);
                }
            });

            // 既存の旧・日マークがある日付への後方互換表示
            dayTags.forEach(dt => {
                if (!dt || !dt.label) return;
                if (!byLabel.has(dt.label)) {
                    byLabel.set(dt.label, {
                        label: dt.label,
                        color: App.store.resolveSlotTagColor(dt),
                        slots: [],
                        note: dt.note || '',
                        isLegacyDayTag: true
                    });
                } else if (dt.note && !byLabel.get(dt.label).note) {
                    byLabel.get(dt.label).note = dt.note;
                }
            });

            return Array.from(byLabel.values());
        },

        getCurrentUser: () => safeParse('miyamoto_current_user', null),
        setCurrentUser: (user) => {
            if (user) saveJson('miyamoto_current_user', user);
            else localStorage.removeItem(scopedKey('miyamoto_current_user'));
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
