// ==========================================================
// utils.js - 汎用ヘルパー・日時変換・XSS対策・トースト通知
// ==========================================================
(function (global) {
    const App = (global.MiyamotoApp = global.MiyamotoApp || {});

    let toastTimer = null;

    const escapeHtml = (str) => {
        if (str === null || str === undefined) return '';
        return String(str)
            .replace(/&/g, '&amp;')
            .replace(/</g, '&lt;')
            .replace(/>/g, '&gt;')
            .replace(/"/g, '&quot;')
            .replace(/'/g, '&#39;');
    };

    const toLocalYMD = (date) => {
        const offset = date.getTimezoneOffset() * 60000;
        const localDate = new Date(date.getTime() - offset);
        return localDate.toISOString().split('T')[0];
    };

    // 10分後の時刻文字列 ("HH:MM") を返す
    const getSlotEndTime = (timeStr) => {
        const [h, m] = String(timeStr).split(':').map(Number);
        if (isNaN(h) || isNaN(m)) return '';
        let endM = m + 10;
        let endH = h;
        if (endM >= 60) {
            endM -= 60;
            endH++;
        }
        return `${String(endH).padStart(2, '0')}:${String(endM).padStart(2, '0')}`;
    };

    const translateType = (type) => {
        const types = {
            research: '研究相談',
            report: '進捗報告',
            other: 'その他',
            interview: '研究相談',
            consultation: '進捗報告'
        };
        return types[type] || type;
    };

    const translateFormat = (fmt, detailed = false) => {
        if (detailed) {
            const map = {
                presential: '対面',
                remote: 'リモート (Zoom/Teams)',
                online: 'リモート (Zoom/Teams)',
                offline: '対面',
                Online: 'リモート (Zoom/Teams)',
                Offline: '対面'
            };
            return map[fmt] || (fmt === 'presential' ? '対面' : (fmt === 'remote' ? 'リモート (Zoom/Teams)' : '未設定'));
        }
        const formats = { presential: '対面', remote: 'リモート' };
        return formats[fmt] || fmt || '対面';
    };

    const translateStatus = (status) => {
        const statuses = {
            admin: 'システム管理者',
            faculty: '教員',
            student_undergrad: '学部生',
            student_master: '院生'
        };
        return statuses[status] || status;
    };

    const translatePrivacy = (p) => {
        if (p === 'open') return '同席を許可';
        return '個別面談 (非公開)';
    };

    // 同一予約(timestamp)の複数スロットを1件に集約し、範囲文字列 ("HH:MM - HH:MM") を計算
    const groupReservations = (resList) => {
        const groups = {};
        (resList || []).forEach(r => {
            const key = r.timestamp || (r.timeSlot + r.name);
            if (!groups[key]) {
                groups[key] = { ...r, _rawSlots: [r.timeSlot] };
            } else {
                groups[key]._rawSlots.push(r.timeSlot);
            }
        });

        return Object.values(groups).map(g => {
            if (!g.fullRange) {
                g._rawSlots.sort();
                const startSlot = g._rawSlots[0];
                const endSlot = g._rawSlots[g._rawSlots.length - 1];
                const start = String(startSlot).split(' - ')[0];
                const end = String(endSlot).includes(' - ')
                    ? String(endSlot).split(' - ')[1]
                    : getSlotEndTime(endSlot);
                g.timeSlot = end ? `${start} - ${end}` : start;
            } else {
                g.timeSlot = g.fullRange;
            }
            return g;
        });
    };

    // 1日分の予約を timestamp 単位でユニーク集計して時刻順に返す
    const getUniqueBookings = (daysReservations) => {
        const uniqueBookings = {};
        (daysReservations || []).forEach(r => {
            const key = r.timestamp || (r.timeSlot + r.name);
            if (!uniqueBookings[key]) uniqueBookings[key] = r;
        });
        const list = Object.values(uniqueBookings);
        list.sort((a, b) => String(a.timeSlot).localeCompare(String(b.timeSlot)));
        return list;
    };

    // 折りたたみ可能なメモカード HTML（XSSエスケープ済み）
    const createNoteHtml = (title, content, bg, borderColor, titleColor, fontSize = '0.9rem') => {
        if (!content) return '';
        const text = String(content);
        const isLong = text.length > 100;
        const safeFull = escapeHtml(text);
        const safeShort = escapeHtml(isLong ? text.substring(0, 100) + '...' : text);

        return `
        <div style="background:${bg}; padding:8px; border-radius:4px; border-left:3px solid ${borderColor};">
            <div style="font-size:0.8rem; font-weight:bold; color:${titleColor}; margin-bottom:2px;">${escapeHtml(title)}</div>
            ${isLong ? `
                <div class="note-container">
                    <div class="note-short" style="font-size:${fontSize}; white-space:pre-wrap; overflow-wrap:break-word; word-break:break-word;">${safeShort}</div>
                    <div class="note-full" style="display:none; font-size:${fontSize}; white-space:pre-wrap; overflow-wrap:break-word; word-break:break-word;">${safeFull}</div>
                    <button type="button" class="toggle-note-btn" style="border:none; background:none; color:#3182ce; font-size:0.8rem; cursor:pointer; padding:0; margin-top:4px; text-decoration:underline;">もっと見る</button>
                </div>
            ` : `
                <div style="font-size:${fontSize}; white-space:pre-wrap; overflow-wrap:break-word; word-break:break-word;">${safeFull}</div>
            `}
        </div>`;
    };

    const showSyncing = (msg = '同期中...') => {
        const toast = document.getElementById('toast');
        if (!toast) return;
        if (toastTimer) {
            clearTimeout(toastTimer);
            toastTimer = null;
        }
        toast.textContent = msg;
        toast.className = 'toast show';
    };

    const hideSyncing = () => {
        const toast = document.getElementById('toast');
        if (!toast) return;
        toast.className = 'toast';
    };

    const showToast = (msg) => {
        const toast = document.getElementById('toast');
        if (!toast) return;
        if (toastTimer) clearTimeout(toastTimer);
        toast.textContent = msg;
        toast.className = 'toast show';
        toastTimer = setTimeout(() => {
            toast.className = toast.className.replace('show', '').trim() || 'toast';
            toastTimer = null;
        }, 3000);
    };

    App.utils = {
        escapeHtml,
        toLocalYMD,
        getSlotEndTime,
        translateType,
        translateFormat,
        translateStatus,
        translatePrivacy,
        groupReservations,
        getUniqueBookings,
        createNoteHtml,
        showSyncing,
        hideSyncing,
        showToast
    };
})(window);
