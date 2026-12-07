// guides/guide.js - 全ガイド共通：スマホ表示時の表を横スクロールなしのカード形式へ自動変換
(function () {
    const enhanceResponsiveTables = () => {
        document.querySelectorAll('.table-wrap table').forEach((table) => {
            const headers = Array.from(table.querySelectorAll('thead th')).map((th) =>
                th.textContent.trim()
            );
            if (headers.length === 0) return;

            table.classList.add('responsive-card-table');
            table.querySelectorAll('tbody tr').forEach((tr) => {
                Array.from(tr.children).forEach((td, idx) => {
                    if (headers[idx] && !td.dataset.label) {
                        td.dataset.label = headers[idx];
                    }
                });
            });
        });
    };

    if (document.readyState === 'loading') {
        document.addEventListener('DOMContentLoaded', enhanceResponsiveTables);
    } else {
        enhanceResponsiveTables();
    }
})();
