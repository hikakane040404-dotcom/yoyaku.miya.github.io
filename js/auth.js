// ==========================================================
// auth.js - 学生認証（学籍番号/メール選択式・パスワードリセット）
//           管理者ログイン・ユーザー設定・プッシュ通知UI
// ==========================================================
(function (global) {
    const App = (global.MiyamotoApp = global.MiyamotoApp || {});

    let currentLoginMethod = 'studentId'; // 'studentId' | 'email'

    const updateAccountUI = () => {
        const loginOpenBtn = document.getElementById('loginOpenBtn');
        const userInfoDisplay = document.getElementById('userInfoDisplay');
        const loggedInUserName = document.getElementById('loggedInUserName');
        const user = App.state.currentUserAccount;

        if (!loginOpenBtn || !userInfoDisplay) return;
        if (user) {
            loginOpenBtn.style.display = 'none';
            userInfoDisplay.style.display = 'block';
            if (loggedInUserName) loggedInUserName.textContent = `${user.name} さん`;
        } else {
            loginOpenBtn.style.display = 'block';
            userInfoDisplay.style.display = 'none';
        }
    };

    const autoFillPersonalInfo = () => {
        const user = App.state.currentUserAccount;
        const guestHint = document.getElementById('guestStudentIdHint');
        if (guestHint) guestHint.style.display = user ? 'none' : 'block';
        if (!user) return;
        const nameInput = document.getElementById('name');
        const studentIdInput = document.getElementById('studentId');
        const emailInput = document.getElementById('email');

        if (nameInput) {
            nameInput.value = user.name || '';
            nameInput.style.backgroundColor = user.name ? '#f0fff4' : '';
        }
        if (studentIdInput) {
            studentIdInput.value = user.studentId || '';
            studentIdInput.style.backgroundColor = user.studentId ? '#f0fff4' : '';
        }
        if (emailInput) {
            if (user.notify !== false && user.email) {
                emailInput.value = user.email;
                emailInput.style.backgroundColor = '#f0fff4';
            } else {
                emailInput.value = '';
                emailInput.style.backgroundColor = '';
            }
        }
    };

    const resetAutoFillBackground = () => {
        ['name', 'studentId', 'email'].forEach(id => {
            const el = document.getElementById(id);
            if (el) el.style.backgroundColor = '';
        });
    };

    const updateAdminUI = () => {
        const adminToggleBtn = document.getElementById('adminToggleBtn');
        const allReservationsBtn = document.getElementById('allReservationsBtn');
        const batchRegistrationBtn = document.getElementById('batchRegistrationBtn');
        const createEventToolbarBtn = document.getElementById('createEventToolbarBtn');
        const ownerManagementBtn = document.getElementById('ownerManagementBtn');
        const userManagementBtn = document.getElementById('userManagementBtn');
        const adminMenuBtn = document.getElementById('adminMenuBtn');
        const adminQuickActions = document.getElementById('adminQuickActions');
        const menuForcePushBtn = document.getElementById('menuForcePushBtn');
        const helpAdminGuideLinks = document.getElementById('helpAdminGuideLinks');
        const updateNoticeTabs = document.getElementById('updateNoticeTabs');
        const updateNoticeAdminGuideLink = document.getElementById('updateNoticeAdminGuideLink');

        if (App.state.isAdminMode) {
            if (adminToggleBtn) {
                adminToggleBtn.textContent = '管理者モード: ON';
                adminToggleBtn.classList.add('active');
            }
            if (allReservationsBtn) allReservationsBtn.style.display = 'inline-block';
            if (batchRegistrationBtn) batchRegistrationBtn.style.display = 'inline-block';
            if (createEventToolbarBtn) createEventToolbarBtn.style.display = 'inline-block';
            if (ownerManagementBtn) ownerManagementBtn.style.display = 'none';
            if (userManagementBtn) userManagementBtn.style.display = 'none';
            if (adminMenuBtn) adminMenuBtn.style.display = 'inline-block';
            if (adminQuickActions) adminQuickActions.style.display = 'block';
            if (helpAdminGuideLinks) helpAdminGuideLinks.style.display = 'inline-flex';
            if (updateNoticeTabs) updateNoticeTabs.style.display = 'flex';
            if (updateNoticeAdminGuideLink) updateNoticeAdminGuideLink.style.display = 'inline-flex';
            if (menuForcePushBtn) menuForcePushBtn.style.display = App.isFirestoreBackend() ? 'none' : '';
            document.body.classList.add('admin-mode');
        } else {
            if (adminToggleBtn) {
                adminToggleBtn.textContent = '管理者モード: OFF';
                adminToggleBtn.classList.remove('active');
            }
            if (allReservationsBtn) allReservationsBtn.style.display = 'none';
            if (batchRegistrationBtn) batchRegistrationBtn.style.display = 'none';
            if (createEventToolbarBtn) createEventToolbarBtn.style.display = 'none';
            if (adminMenuBtn) adminMenuBtn.style.display = 'none';
            if (adminQuickActions) adminQuickActions.style.display = 'none';
            if (helpAdminGuideLinks) helpAdminGuideLinks.style.display = 'none';
            if (updateNoticeTabs) updateNoticeTabs.style.display = 'none';
            if (updateNoticeAdminGuideLink) updateNoticeAdminGuideLink.style.display = 'none';
            if (App.help && App.help.switchUpdateNoticeTab) App.help.switchUpdateNoticeTab('student');
            document.body.classList.remove('admin-mode');
        }
    };

    const updateNotificationStatus = () => {
        const notificationStatusText = document.getElementById('notificationStatusText');
        const enableNotificationsBtn = document.getElementById('enableNotificationsBtn');
        const disableNotificationsBtn = document.getElementById('disableNotificationsBtn');
        const notificationManager = App.state.notificationManager;

        if (!notificationStatusText) return;
        if (!notificationManager) {
            notificationStatusText.textContent = '通知機能は利用できません';
            notificationStatusText.style.color = '#718096';
            return;
        }

        const safariStatus = notificationManager.getSafariInstallStatus();
        const safariGuide = document.getElementById('safariInstallGuide');
        const safariMessage = document.getElementById('safariInstallMessage');
        const safariInstructions = document.getElementById('safariInstallInstructions');

        if (safariStatus.needsInstall) {
            if (safariGuide) safariGuide.style.display = 'block';
            if (safariMessage) safariMessage.textContent = safariStatus.message;
            if (safariInstructions) {
                safariInstructions.innerHTML = safariStatus.instructions
                    .map(instruction => `<li>${App.utils.escapeHtml(instruction)}</li>`)
                    .join('');
            }
            notificationStatusText.innerHTML = '<i class="fas fa-exclamation-triangle" style="color: #4299e1;"></i> Safari/iOSでは追加の設定が必要です';
            notificationStatusText.style.color = '#2c5282';
            if (enableNotificationsBtn) enableNotificationsBtn.style.display = 'none';
            if (disableNotificationsBtn) disableNotificationsBtn.style.display = 'none';
            return;
        } else if (safariGuide) {
            safariGuide.style.display = 'none';
        }

        const status = notificationManager.getPermissionStatus();
        const hasToken = localStorage.getItem('miyamoto_fcm_token');

        if (status === 'granted' && hasToken) {
            notificationStatusText.innerHTML = '<i class="fas fa-check-circle" style="color: #48bb78;"></i> 通知が有効です';
            notificationStatusText.style.color = '#22543d';
            if (enableNotificationsBtn) enableNotificationsBtn.style.display = 'none';
            if (disableNotificationsBtn) disableNotificationsBtn.style.display = 'block';
        } else if (status === 'denied') {
            notificationStatusText.innerHTML = '<i class="fas fa-times-circle" style="color: #f56565;"></i> 通知が拒否されています<br><small>ブラウザの設定から許可してください</small>';
            notificationStatusText.style.color = '#742a2a';
            if (enableNotificationsBtn) enableNotificationsBtn.style.display = 'none';
            if (disableNotificationsBtn) disableNotificationsBtn.style.display = 'none';
        } else {
            notificationStatusText.innerHTML = '<i class="fas fa-bell-slash" style="color: #a0aec0;"></i> 通知は無効です';
            notificationStatusText.style.color = '#4a5568';
            if (enableNotificationsBtn) enableNotificationsBtn.style.display = 'block';
            if (disableNotificationsBtn) disableNotificationsBtn.style.display = 'none';
        }
    };

    const setLoginMethod = (method) => {
        currentLoginMethod = method;
        const btnSid = document.getElementById('loginMethodStudentId');
        const btnEmail = document.getElementById('loginMethodEmail');
        const label = document.getElementById('loginStudentIdLabel');
        const input = document.getElementById('loginStudentId');

        const activeStyle = 'flex:1; padding:0.45rem; border:none; border-radius:6px; font-size:0.85rem; font-weight:600; cursor:pointer; background:#fff; color:var(--color-primary); box-shadow:0 1px 2px rgba(0,0,0,0.08);';
        const inactiveStyle = 'flex:1; padding:0.45rem; border:none; border-radius:6px; font-size:0.85rem; font-weight:600; cursor:pointer; background:transparent; color:#4a5568;';

        if (btnSid) {
            btnSid.style.cssText = method === 'studentId' ? activeStyle : inactiveStyle;
            btnSid.classList.toggle('active', method === 'studentId');
        }
        if (btnEmail) {
            btnEmail.style.cssText = method === 'email' ? activeStyle : inactiveStyle;
            btnEmail.classList.toggle('active', method === 'email');
        }
        if (label) {
            label.textContent = method === 'email' ? 'メールアドレス' : '学籍番号';
        }
        if (input) {
            input.type = method === 'email' ? 'email' : 'text';
            input.placeholder = method === 'email' ? 'student@university.ac.jp' : '00X0000';
            input.value = '';
            input.focus();
        }
    };

    const init = () => {
        const { showToast, translateStatus } = App.utils;
        const isFs = App.isFirestoreBackend();
        const minPwdLen = isFs ? 6 : 4;

        // --- 学生アカウント関連 ---
        const loginOpenBtn = document.getElementById('loginOpenBtn');
        const logoutBtn = document.getElementById('logoutBtn');
        const accountModal = document.getElementById('accountModal');
        const tabLogin = document.getElementById('tabLogin');
        const tabRegister = document.getElementById('tabRegister');
        const loginView = document.getElementById('loginView');
        const registerView = document.getElementById('registerView');
        const passwordResetView = document.getElementById('passwordResetView');
        const loginForm = document.getElementById('loginForm');
        const registerForm = document.getElementById('registerForm');
        const loginMethodStudentId = document.getElementById('loginMethodStudentId');
        const loginMethodEmail = document.getElementById('loginMethodEmail');
        const loginMethodSwitch = document.getElementById('loginMethodSwitch');
        const openPasswordResetBtn = document.getElementById('openPasswordResetBtn');
        const backToLoginBtn = document.getElementById('backToLoginBtn');
        const passwordResetForm = document.getElementById('passwordResetForm');

        if (!isFs) {
            if (loginMethodSwitch) loginMethodSwitch.style.display = 'none';
            if (openPasswordResetBtn) openPasswordResetBtn.style.display = 'none';
        }

        if (loginMethodStudentId) loginMethodStudentId.addEventListener('click', () => setLoginMethod('studentId'));
        if (loginMethodEmail) loginMethodEmail.addEventListener('click', () => setLoginMethod('email'));

        const showAccountView = (viewName) => {
            if (loginView) loginView.style.display = viewName === 'login' ? 'block' : 'none';
            if (registerView) registerView.style.display = viewName === 'register' ? 'block' : 'none';
            if (passwordResetView) passwordResetView.style.display = viewName === 'reset' ? 'block' : 'none';
            if (tabLogin) tabLogin.classList.toggle('active', viewName !== 'register');
            if (tabRegister) tabRegister.classList.toggle('active', viewName === 'register');
        };

        if (loginOpenBtn && accountModal) {
            loginOpenBtn.addEventListener('click', () => {
                showAccountView('login');
                accountModal.classList.add('show');
            });
        }

        if (logoutBtn) {
            logoutBtn.addEventListener('click', async () => {
                if (isFs && App.firebaseDb) {
                    try { await App.firebaseDb.signOutAll(); } catch (e) { console.error(e); }
                }
                App.state.currentUserAccount = null;
                App.state.isAdminMode = false;
                App.state.currentAdminUser = null;
                App.store.setCurrentUser(null);
                updateAccountUI();
                updateAdminUI();
                resetAutoFillBackground();
                App.calendar.renderCalendar(App.state.currentDate);
                App.calendar.renderDashboard();
                showToast('ログアウトしました');
            });
        }

        if (tabLogin && tabRegister) {
            tabLogin.addEventListener('click', () => showAccountView('login'));
            tabRegister.addEventListener('click', () => showAccountView('register'));
        }

        if (openPasswordResetBtn) {
            openPasswordResetBtn.addEventListener('click', () => {
                const resetInput = document.getElementById('resetIdentifierInput');
                const loginInput = document.getElementById('loginStudentId');
                if (resetInput && loginInput && loginInput.value) resetInput.value = loginInput.value;
                showAccountView('reset');
            });
        }

        if (backToLoginBtn) {
            backToLoginBtn.addEventListener('click', () => showAccountView('login'));
        }

        if (passwordResetForm) {
            passwordResetForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const identifier = document.getElementById('resetIdentifierInput')?.value.trim();
                const submitBtn = passwordResetForm.querySelector('button[type="submit"]');
                const origText = submitBtn.textContent;
                submitBtn.disabled = true;
                submitBtn.textContent = '送信中...';

                try {
                    const res = await App.api.sendPasswordReset(identifier);
                    if (res && res.success) {
                        alert(`パスワード再設定メールを送信しました。\n送信先: ${res.email}\n\nメール内のリンクから新しいパスワードを設定してください（迷惑メールフォルダもご確認ください）。`);
                        showAccountView('login');
                    } else {
                        alert(res?.error || 'メールの送信に失敗しました。');
                    }
                } catch (err) {
                    alert('通信エラーのため再設定メールを送信できませんでした。');
                } finally {
                    submitBtn.disabled = false;
                    submitBtn.textContent = origText;
                }
            });
        }

        if (registerForm) {
            registerForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const sid = document.getElementById('regStudentId').value.trim();
                const pwd = document.getElementById('regPassword').value;

                if (pwd.length < minPwdLen) {
                    alert(`パスワードは${minPwdLen}文字以上で入力してください。`);
                    return;
                }

                if (!isFs) {
                    const users = App.store.getUsers();
                    if (users.some(u => String(u.studentId) === sid)) {
                        alert('この学籍番号は既に登録されています。');
                        return;
                    }
                }

                const newUser = {
                    name: document.getElementById('regName').value.trim(),
                    studentId: sid,
                    email: document.getElementById('regEmail').value.trim(),
                    password: pwd,
                    grade: document.getElementById('regGrade').value,
                    notify: document.getElementById('regNotify').checked,
                    joinedAt: new Date().toISOString()
                };

                const submitBtn = registerForm.querySelector('button[type="submit"]') || registerForm.querySelector('.submit-btn');
                const originalText = submitBtn.textContent;
                submitBtn.textContent = '登録処理中...';
                submitBtn.disabled = true;

                try {
                    const result = await App.api.registerUser(newUser);
                    if (result && result.success) {
                        if (result.updatedUsers) App.store.setUsers(result.updatedUsers);
                        const safeUser = result.user || {
                            name: newUser.name,
                            studentId: newUser.studentId,
                            email: newUser.email,
                            grade: newUser.grade,
                            notify: newUser.notify,
                            joinedAt: newUser.joinedAt
                        };
                        App.state.currentUserAccount = safeUser;
                        App.store.setCurrentUser(safeUser);
                        if (accountModal) accountModal.classList.remove('show');
                        registerForm.reset();
                        updateAccountUI();
                        App.calendar.renderCalendar(App.state.currentDate);
                        App.calendar.renderDashboard();
                        showToast('ユーザー登録が完了しました');
                    } else {
                        alert('登録に失敗しました: ' + (result?.error || '不明なエラー'));
                    }
                } catch (err) {
                    console.error(err);
                    alert('通信エラーが発生しました。再度お試しください。');
                } finally {
                    submitBtn.disabled = false;
                    submitBtn.textContent = originalText;
                }
            });
        }

        if (loginForm) {
            loginForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const identifier = document.getElementById('loginStudentId').value.trim();
                const pwd = document.getElementById('loginPassword').value;
                const submitBtn = loginForm.querySelector('button[type="submit"]') || loginForm.querySelector('.submit-btn');
                const origText = submitBtn ? submitBtn.textContent : 'ログイン';
                if (submitBtn) {
                    submitBtn.disabled = true;
                    submitBtn.textContent = '認証中...';
                }

                try {
                    const result = await App.api.loginUser({
                        loginType: currentLoginMethod,
                        identifier,
                        password: pwd
                    });
                    if (result && result.success && result.user) {
                        App.state.currentUserAccount = result.user;
                        App.store.setCurrentUser(result.user);
                        if (accountModal) accountModal.classList.remove('show');
                        loginForm.reset();
                        updateAccountUI();
                        App.calendar.renderCalendar(App.state.currentDate);
                        App.calendar.renderDashboard();
                        showToast(`ようこそ、${result.user.name} さん`);
                    } else {
                        alert(result?.error || '学籍番号・メールアドレスまたはパスワードが正しくありません。');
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

        // セッション復元（GASモード時はlocalStorageから、Firestoreモード時はonAuthStateChangedが同期）
        if (!isFs) {
            const savedUser = App.store.getCurrentUser();
            if (savedUser) {
                App.state.currentUserAccount = savedUser;
                updateAccountUI();
            }
        }

        // --- ユーザー設定モーダル ---
        const userSettingsBtn = document.getElementById('userSettingsBtn');
        const userSettingsModal = document.getElementById('userSettingsModal');
        const userSettingsNotify = document.getElementById('userSettingsNotify');
        const saveUserSettingsBtn = document.getElementById('saveUserSettingsBtn');
        const editUserEmail = document.getElementById('editUserEmail');
        const editUserCurrentPwd = document.getElementById('editUserCurrentPwd');
        const editUserNewPwd = document.getElementById('editUserNewPwd');
        const deleteAccountBtn = document.getElementById('deleteAccountBtn');

        if (userSettingsBtn && userSettingsModal) {
            userSettingsBtn.addEventListener('click', () => {
                const user = App.state.currentUserAccount;
                if (!user) return;
                if (userSettingsNotify) userSettingsNotify.checked = user.notify !== false;
                if (editUserEmail) {
                    editUserEmail.value = user.email || '';
                    editUserEmail.readOnly = isFs;
                    editUserEmail.style.backgroundColor = isFs ? '#f7fafc' : '';
                }
                if (editUserCurrentPwd) editUserCurrentPwd.value = '';
                if (editUserNewPwd) editUserNewPwd.value = '';
                const editUserGrade = document.getElementById('editUserGrade');
                if (editUserGrade) editUserGrade.value = user.grade || 'B3';
                userSettingsModal.classList.add('show');
            });
        }

        if (saveUserSettingsBtn) {
            saveUserSettingsBtn.addEventListener('click', async () => {
                const user = App.state.currentUserAccount;
                if (!user) return;

                const newEmail = editUserEmail ? editUserEmail.value.trim() : '';
                const currentPwd = editUserCurrentPwd ? editUserCurrentPwd.value : '';
                const newPwd = editUserNewPwd ? editUserNewPwd.value : '';
                const newNotify = userSettingsNotify ? userSettingsNotify.checked : true;
                const editUserGrade = document.getElementById('editUserGrade');
                const newGrade = editUserGrade ? editUserGrade.value : (user.grade || '');

                if (!newEmail) {
                    alert('メールアドレスを入力してください。');
                    return;
                }
                if (currentPwd || newPwd) {
                    if (!currentPwd) {
                        alert('現在のパスワードを入力してください。');
                        return;
                    }
                    if (!newPwd || newPwd.length < minPwdLen) {
                        alert(`新しいパスワードは${minPwdLen}文字以上で入力してください。`);
                        return;
                    }
                }

                const origText = saveUserSettingsBtn.textContent;
                saveUserSettingsBtn.disabled = true;
                saveUserSettingsBtn.textContent = '保存中...';

                try {
                    const result = await App.api.updateUserProfile({
                        studentId: user.studentId,
                        email: newEmail,
                        grade: newGrade,
                        notify: newNotify,
                        currentPassword: currentPwd || undefined,
                        newPassword: newPwd || undefined
                    });
                    if (result && result.success) {
                        if (result.user) {
                            App.state.currentUserAccount = result.user;
                            App.store.setCurrentUser(result.user);
                        }
                        if (result.updatedUsers) App.store.setUsers(result.updatedUsers);
                        if (App.calendar) App.calendar.renderCalendar(App.state.currentDate);
                        if (userSettingsModal) userSettingsModal.classList.remove('show');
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

        if (deleteAccountBtn) {
            deleteAccountBtn.addEventListener('click', async () => {
                if (!confirm('本当にアカウントを削除しますか？\nこの操作は取り消せません。')) return;
                const user = App.state.currentUserAccount;
                if (!user) return;
                const sidToDelete = user.studentId;

                try {
                    const result = await App.api.deleteSelfAccount(sidToDelete);
                    if (result && result.success === false) {
                        alert('アカウント削除に失敗しました: ' + (result.error || '不明なエラー'));
                        return;
                    }
                    if (result && result.updatedUsers) App.store.setUsers(result.updatedUsers);
                } catch (err) {
                    alert('通信エラーのためアカウントを削除できませんでした。');
                    return;
                }

                App.state.currentUserAccount = null;
                App.store.setCurrentUser(null);
                if (userSettingsModal) userSettingsModal.classList.remove('show');
                updateAccountUI();
                resetAutoFillBackground();
                App.calendar.renderCalendar(App.state.currentDate);
                App.calendar.renderDashboard();
                showToast('アカウントを削除しました');
            });
        }

        // --- 管理者ログイン＆パスワード変更 ---
        const adminToggleBtn = document.getElementById('adminToggleBtn');
        const passwordModal = document.getElementById('passwordModal');
        const passwordForm = document.getElementById('passwordForm');
        const adminPasswordInput = document.getElementById('adminPassword');
        const adminUserSelect = document.getElementById('adminUserSelect');
        const adminUserSelectGroup = document.getElementById('adminUserSelectGroup');
        const adminEmailGroup = document.getElementById('adminEmailGroup');
        const adminEmailInput = document.getElementById('adminEmailInput');
        const adminResetLinkWrap = document.getElementById('adminResetLinkWrap');
        const adminPasswordResetBtn = document.getElementById('adminPasswordResetBtn');
        const changePasswordBtn = document.getElementById('changePasswordBtn');
        const changePasswordModal = document.getElementById('changePasswordModal');
        const changePasswordForm = document.getElementById('changePasswordForm');
        const currentPasswordInput = document.getElementById('currentPasswordInput');
        const newPasswordInput = document.getElementById('newPasswordInput');

        if (adminToggleBtn) {
            adminToggleBtn.addEventListener('click', async () => {
                if (App.state.isAdminMode) {
                    if (isFs && App.firebaseDb) {
                        await App.firebaseDb.disableAdminMode();
                    } else {
                        App.state.isAdminMode = false;
                        App.state.currentAdminUser = null;
                    }
                    updateAdminUI();
                    updateAccountUI();
                    App.calendar.renderCalendar(App.state.currentDate);
                    App.calendar.renderDashboard();
                    showToast('管理者モードを終了しました。');
                    return;
                }

                if (passwordForm) passwordForm.reset();

                const owners = App.store.getOwners();
                const hasOwnerList = owners.length > 0;
                const getAdminDisplayPriority = (owner) => {
                    const norm = (v) => String(v || '').replace(/[\s\u3000]+/g, '').toLowerCase();
                    const name = norm(owner && owner.name);
                    const email = norm(owner && owner.email);
                    const emailLocal = email.split('@')[0] || '';
                    if (
                        name.includes('junkom') || emailLocal.includes('junkom') || email.includes('junkom') ||
                        name.includes('juncom') || emailLocal.includes('juncom') || email.includes('juncom')
                    ) return 0;
                    if (name.includes('長濱洸') || name.includes('長浜洸') || name.includes('長濱')) return 1;
                    return 2;
                };
                const sortedOwners = owners
                    .map((owner, origIdx) => ({ owner, origIdx }))
                    .sort((a, b) => (getAdminDisplayPriority(a.owner) - getAdminDisplayPriority(b.owner)) || (a.origIdx - b.origIdx));

                if (isFs) {
                    if (adminResetLinkWrap) adminResetLinkWrap.style.display = 'block';
                    if (hasOwnerList && adminUserSelect) {
                        // これまで通りの「管理者アカウント選択プルダウン ＋ パスワード」形式
                        if (adminUserSelectGroup) adminUserSelectGroup.style.display = 'block';
                        if (adminEmailGroup) adminEmailGroup.style.display = 'none';
                        if (adminEmailInput) adminEmailInput.required = false;

                        adminUserSelect.innerHTML = '';
                        sortedOwners.forEach(({ owner }) => {
                            if (!owner.email) return;
                            const opt = document.createElement('option');
                            opt.value = owner.email;
                            opt.textContent = `${owner.name} (${translateStatus(owner.status)})`;
                            adminUserSelect.appendChild(opt);
                        });
                    } else {
                        // オーナー一覧未取得時のフォールバック（直接メール入力）
                        if (adminUserSelectGroup) adminUserSelectGroup.style.display = 'none';
                        if (adminEmailGroup) adminEmailGroup.style.display = 'block';
                        if (adminEmailInput) adminEmailInput.required = true;
                    }
                } else {
                    if (adminUserSelectGroup) adminUserSelectGroup.style.display = 'block';
                    if (adminEmailGroup) adminEmailGroup.style.display = 'none';
                    if (adminEmailInput) adminEmailInput.required = false;
                    if (adminResetLinkWrap) adminResetLinkWrap.style.display = 'none';

                    if (adminUserSelect) {
                        adminUserSelect.innerHTML = '';
                        if (!hasOwnerList) {
                            const opt = document.createElement('option');
                            opt.value = 'system';
                            opt.textContent = 'システム管理者 (初期設定)';
                            adminUserSelect.appendChild(opt);
                        } else {
                            sortedOwners.forEach(({ owner, origIdx }) => {
                                const opt = document.createElement('option');
                                opt.value = origIdx;
                                opt.textContent = `${owner.name} (${translateStatus(owner.status)})`;
                                adminUserSelect.appendChild(opt);
                            });
                        }
                    }
                }

                if (passwordModal) passwordModal.classList.add('show');
                setTimeout(() => {
                    if (isFs && !hasOwnerList && adminEmailInput) adminEmailInput.focus();
                    else if (adminPasswordInput) adminPasswordInput.focus();
                }, 100);
            });
        }

        if (adminPasswordResetBtn) {
            adminPasswordResetBtn.addEventListener('click', async () => {
                const useDropdown = adminUserSelectGroup && adminUserSelectGroup.style.display !== 'none';
                const email = useDropdown
                    ? (adminUserSelect ? adminUserSelect.value.trim() : '')
                    : (adminEmailInput ? adminEmailInput.value.trim() : '');
                if (!email) {
                    alert('まず管理者アカウントを選択（またはメールアドレスを入力）してください。');
                    return;
                }
                const origText = adminPasswordResetBtn.textContent;
                adminPasswordResetBtn.disabled = true;
                adminPasswordResetBtn.textContent = '送信中...';
                try {
                    const res = await App.api.sendPasswordReset(email);
                    if (res && res.success) {
                        alert(`パスワード再設定メールを送信しました。\n送信先: ${res.email}\n\n※複数回送信した場合は、一番新しく届いたメールのリンクを開いてください。`);
                    } else {
                        alert(res?.error || '送信に失敗しました。');
                    }
                } finally {
                    adminPasswordResetBtn.disabled = false;
                    adminPasswordResetBtn.textContent = origText;
                }
            });
        }

        if (passwordForm) {
            passwordForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const input = adminPasswordInput.value;
                const loginBtn = document.getElementById('loginSubmitBtn') || passwordForm.querySelector('button[type="submit"]');
                const origText = loginBtn ? loginBtn.textContent : 'ログイン';
                if (loginBtn) {
                    loginBtn.disabled = true;
                    loginBtn.textContent = '認証中...';
                }

                try {
                    let params;
                    if (isFs) {
                        const useDropdown = adminUserSelectGroup && adminUserSelectGroup.style.display !== 'none';
                        const selectedEmail = useDropdown
                            ? (adminUserSelect ? adminUserSelect.value.trim() : '')
                            : (adminEmailInput ? adminEmailInput.value.trim() : '');
                        params = { email: selectedEmail, password: input };
                    } else {
                        params = { ownerKey: adminUserSelect.value, password: input };
                    }

                    const result = await App.api.loginAdmin(params);
                    if (result && result.success) {
                        App.state.currentAdminUser = result.owner || null;
                        App.state.isAdminMode = true;
                        if (passwordModal) passwordModal.classList.remove('show');
                        updateAdminUI();
                        updateAccountUI();
                        App.calendar.renderCalendar(App.state.currentDate);
                        App.calendar.renderDashboard();
                        const userName = App.state.currentAdminUser ? App.state.currentAdminUser.name : 'システム管理者';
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
        }

        if (changePasswordBtn && changePasswordModal) {
            changePasswordBtn.addEventListener('click', () => {
                if (changePasswordForm) changePasswordForm.reset();
                changePasswordModal.classList.add('show');
            });
        }

        if (changePasswordForm) {
            changePasswordForm.addEventListener('submit', async (e) => {
                e.preventDefault();
                const current = currentPasswordInput.value;
                const newPwd = newPasswordInput.value;

                if (newPwd.length < minPwdLen) {
                    alert(`新しいパスワードは${minPwdLen}文字以上にしてください。`);
                    return;
                }

                const submitBtn = changePasswordForm.querySelector('button[type="submit"]');
                const origText = submitBtn ? submitBtn.textContent : '変更する';
                if (submitBtn) {
                    submitBtn.disabled = true;
                    submitBtn.textContent = '変更中...';
                }

                try {
                    const admin = App.state.currentAdminUser;
                    const result = await App.api.changeAdminPassword({
                        ownerName: admin ? admin.name : '',
                        ownerEmail: admin ? admin.email : '',
                        currentPassword: current,
                        newPassword: newPwd
                    });
                    if (result && result.success) {
                        if (changePasswordModal) changePasswordModal.classList.remove('show');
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
        }

        // --- プッシュ通知設定モーダル ---
        const notificationSettingsBtn = document.getElementById('notificationSettingsBtn');
        const notificationSettingsModal = document.getElementById('notificationSettingsModal');
        const enableNotificationsBtn = document.getElementById('enableNotificationsBtn');
        const disableNotificationsBtn = document.getElementById('disableNotificationsBtn');

        if (notificationSettingsBtn && notificationSettingsModal) {
            notificationSettingsBtn.addEventListener('click', () => {
                notificationSettingsModal.classList.add('show');
                updateNotificationStatus();
            });
        }

        if (enableNotificationsBtn) {
            enableNotificationsBtn.addEventListener('click', async () => {
                const nm = App.state.notificationManager;
                if (!nm) { alert('通知機能が利用できません。'); return; }
                if (!nm.isSupported()) { alert('お使いのブラウザは通知機能に対応していません。'); return; }
                if (!App.state.currentUserAccount || !App.state.currentUserAccount.studentId) {
                    alert('通知を有効にするには、ログインが必要です。');
                    return;
                }

                enableNotificationsBtn.disabled = true;
                enableNotificationsBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 設定中...';
                try {
                    const success = await nm.requestPermission();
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

        if (disableNotificationsBtn) {
            disableNotificationsBtn.addEventListener('click', async () => {
                const nm = App.state.notificationManager;
                if (!nm) return;
                if (!confirm('通知を無効にしますか？')) return;

                disableNotificationsBtn.disabled = true;
                disableNotificationsBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> 処理中...';
                try {
                    await nm.unsubscribe();
                    alert('通知が無効になりました。');
                    updateNotificationStatus();
                } catch (error) {
                    console.error('Error disabling notifications:', error);
                    alert('通知の無効化中にエラーが発生しました。');
                } finally {
                    disableNotificationsBtn.disabled = false;
                    disableNotificationsBtn.innerHTML = '<i class="fas fa-bell-slash"></i> 通知を無効にする';
                }
            });
        }
    };

    App.auth = {
        updateAccountUI,
        autoFillPersonalInfo,
        resetAutoFillBackground,
        updateAdminUI,
        updateNotificationStatus,
        init
    };
})(window);
