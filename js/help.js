// ==========================================================
// help.js - アプリ内「使い方・FAQ」ガイドモーダル
// ==========================================================
(function (global) {
    const App = (global.MiyamotoApp = global.MiyamotoApp || {});
    const LATEST_UPDATE_VERSION = '2026-12-07';
    const SEEN_UPDATE_KEY = 'miyamoto_seen_update_version';

    const openHelpModal = (tabName = 'overview') => {
        const modal = document.getElementById('helpGuideModal');
        if (!modal) return;
        switchHelpTab(tabName);
        modal.classList.add('show');
    };

    const switchHelpTab = (tabName) => {
        document.querySelectorAll('.help-tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.helpTab === tabName);
        });
        document.querySelectorAll('.help-tab-panel').forEach(panel => {
            panel.style.display = panel.dataset.helpPanel === tabName ? 'block' : 'none';
        });
    };

    const switchUpdateNoticeTab = (tabName) => {
        const target = (tabName === 'admin' && App.state.isAdminMode) ? 'admin' : 'student';
        document.querySelectorAll('.update-tab-btn').forEach(btn => {
            btn.classList.toggle('active', btn.dataset.updateTab === target);
        });
        document.querySelectorAll('.update-tab-panel').forEach(panel => {
            panel.style.display = panel.dataset.updatePanel === target ? 'block' : 'none';
        });
    };

    const openUpdateNoticeModal = (tabName = null) => {
        const modal = document.getElementById('updateNoticeModal');
        if (!modal) return;
        const initialTab = tabName || (App.state.isAdminMode ? 'admin' : 'student');
        switchUpdateNoticeTab(initialTab);
        modal.classList.add('show');
        try {
            localStorage.setItem(SEEN_UPDATE_KEY, LATEST_UPDATE_VERSION);
        } catch (e) { }
        const dot = document.getElementById('updateNoticeDot');
        if (dot) dot.style.display = 'none';
    };

    const init = () => {
        const helpBtn = document.getElementById('helpGuideBtn');
        if (helpBtn) {
            helpBtn.addEventListener('click', () => openHelpModal('overview'));
        }

        const updateBtn = document.getElementById('updateNoticeBtn');
        if (updateBtn) {
            updateBtn.addEventListener('click', () => openUpdateNoticeModal());
            try {
                const seen = localStorage.getItem(SEEN_UPDATE_KEY);
                const dot = document.getElementById('updateNoticeDot');
                if (dot) dot.style.display = (seen === LATEST_UPDATE_VERSION) ? 'none' : 'inline-block';
            } catch (e) { }
        }

        document.querySelectorAll('.help-tab-btn').forEach(btn => {
            btn.addEventListener('click', () => switchHelpTab(btn.dataset.helpTab));
        });

        document.querySelectorAll('.update-tab-btn').forEach(btn => {
            btn.addEventListener('click', () => switchUpdateNoticeTab(btn.dataset.updateTab));
        });

        // ガイド内「パスワード再設定画面を開く」ショートカットボタン
        const jumpResetBtn = document.getElementById('helpJumpPasswordResetBtn');
        if (jumpResetBtn) {
            jumpResetBtn.addEventListener('click', () => {
                const helpModal = document.getElementById('helpGuideModal');
                if (helpModal) helpModal.classList.remove('show');
                const loginOpenBtn = document.getElementById('loginOpenBtn');
                const openResetBtn = document.getElementById('openPasswordResetBtn');
                const accountModal = document.getElementById('accountModal');
                if (App.state.currentUserAccount) {
                    const settingsBtn = document.getElementById('userSettingsBtn');
                    if (settingsBtn) settingsBtn.click();
                } else {
                    if (loginOpenBtn) loginOpenBtn.click();
                    else if (accountModal) accountModal.classList.add('show');
                    setTimeout(() => { if (openResetBtn) openResetBtn.click(); }, 50);
                }
            });
        }
    };

    App.help = {
        openHelpModal,
        switchHelpTab,
        openUpdateNoticeModal,
        switchUpdateNoticeTab,
        init
    };
})(window);
