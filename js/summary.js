// ==========================================================
// summary.js - 管理者向け「利用サマリー・統計」モーダル
// ==========================================================
(function (global) {
    const App = (global.MiyamotoApp = global.MiyamotoApp || {});

    const renderUsageSummary = () => {
        const usageSummaryBody = document.getElementById('usageSummaryBody');
        const usageSummaryModal = document.getElementById('usageSummaryModal');
        if (!usageSummaryBody) return;

        const { escapeHtml } = App.utils;
        const reservations = App.store.getReservations();
        const openSlotsMap = App.store.getOpenSlots();

        const allDateSet = new Set([...Object.keys(openSlotsMap), ...Object.keys(reservations)]);
        const monthlyStats = {};

        let totalOpenDays = 0;
        let totalOpenSlots = 0;
        let totalBookings = 0;
        let totalUsedSlots = 0;

        const formatCounts = { presential: 0, remote: 0 };
        const typeCounts = { research: 0, report: 0, other: 0 };
        const studentCounts = {};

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

        usageSummaryBody.querySelectorAll('.clickable-month-row').forEach(row => {
            row.addEventListener('click', () => {
                const y = parseInt(row.dataset.year, 10);
                const m = parseInt(row.dataset.month, 10);
                if (!isNaN(y) && !isNaN(m)) {
                    App.state.currentDate = new Date(y, m, 1);
                    App.calendar.renderCalendar(App.state.currentDate);
                    if (usageSummaryModal) usageSummaryModal.classList.remove('show');
                }
            });
        });
    };

    const init = () => {
        const sidebarUsageSummaryBtn = document.getElementById('sidebarUsageSummaryBtn');
        const usageSummaryModal = document.getElementById('usageSummaryModal');
        if (sidebarUsageSummaryBtn) {
            sidebarUsageSummaryBtn.addEventListener('click', () => {
                renderUsageSummary();
                if (usageSummaryModal) usageSummaryModal.classList.add('show');
            });
        }
    };

    App.summary = {
        renderUsageSummary,
        init
    };
})(window);
