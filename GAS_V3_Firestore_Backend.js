/**
 * ============================================================================
 * GAS_V3_Firestore_Backend.js
 * 宮本研面談予約システム 裏方専用 GAS バックエンド (Phase 2 / Firestore連携版)
 * ----------------------------------------------------------------------------
 * 【役割（完全無料・0円固定）】
 * 1. doPost: 予約完了・キャンセル時の即時メール送信（send_email）
 * 2. sendReminders: Firestoreを直接参照して「前日リマインドメール」送信（毎日18時トリガー推奨）
 * 3. checkAndSendNotifications: Firestoreを直接参照して「前日18時 & 1時間前FCMプッシュ通知」（10〜15分おきトリガー推奨）
 * 4. backupFirestoreToSpreadsheet: Firestoreの全データ（教員非公開メモ含む）を
 *    スプレッドシートへ日次自動バックアップ（毎日深夜トリガー推奨・パスワード平文なし）
 * 5. uploadEventFile: 管理者認証付きでワークショップチラシPDF・画像をGoogleドライブへ保存（0円・無期限）
 * 6. adminForceResetPassword: 非常時用の管理者パスワード強制変更ユーティリティ
 *
 * 【必須スクリプトプロパティ】
 * - FIREBASE_SERVICE_ACCOUNT : Firebase サービスアカウントJSON（設定済み）
 * ============================================================================
 */

var SPREADSHEET_ID = '18u6_EHGxfeFiCkhHhRplVpj2D24qlJRDgkukhwJ_i5c';
var EVENT_FLYER_FOLDER_NAME = '宮本研予約_イベント資料';
var _cachedSpreadsheet = null;

function getSpreadsheet() {
  if (_cachedSpreadsheet) return _cachedSpreadsheet;
  try {
    var active = SpreadsheetApp.getActiveSpreadsheet();
    if (active) {
      _cachedSpreadsheet = active;
      return _cachedSpreadsheet;
    }
  } catch (e) {}
  _cachedSpreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  return _cachedSpreadsheet;
}

function getFirebaseServiceAccount() {
  var raw = PropertiesService.getScriptProperties().getProperty('FIREBASE_SERVICE_ACCOUNT');
  if (!raw) throw new Error('スクリプトプロパティ FIREBASE_SERVICE_ACCOUNT が未設定です。');
  return JSON.parse(raw);
}

function createJsonResponse(data) {
  return ContentService.createTextOutput(JSON.stringify(data)).setMimeType(ContentService.MimeType.JSON);
}

// ============================================================================
// 1. Webエンドポイント (doPost / doGet)
// ============================================================================
function doGet() {
  return createJsonResponse({
    status: 'ok',
    serverVersion: 'v3.2-firestore-backend',
    timestamp: new Date().toISOString()
  });
}

function doPost(e) {
  var lock = LockService.getScriptLock();
  try {
    lock.waitLock(15000);
  } catch (err) {
    return createJsonResponse({ success: false, error: 'サーバーが混雑しています。' });
  }

  try {
    var params = JSON.parse(e.postData.contents || '{}');
    var action = params.action;

    if (action === 'send_email' || action === 'sendEmail') {
      sendEmailInternal(params.data || params);
      return createJsonResponse({ success: true, message: 'Email sent' });
    }
    if (action === 'saveFCMToken') {
      return createJsonResponse(saveFCMTokenToSheet(params.studentId, params.token, params.timestamp));
    }
    if (action === 'deleteFCMToken') {
      return createJsonResponse(deleteFCMTokenFromSheet(params.studentId, params.token));
    }
    if (action === 'uploadEventFile') {
      return createJsonResponse(handleUploadEventFile(params));
    }

    return createJsonResponse({ success: false, error: 'Unsupported action in V3 backend: ' + action });
  } catch (err) {
    console.error('doPost Error:', err);
    return createJsonResponse({ success: false, error: err.toString() });
  } finally {
    lock.releaseLock();
  }
}

// ============================================================================
// 1.5 イベントチラシPDF・画像アップロード（管理者IDトークン検証＋Googleドライブ保存）
// ============================================================================
function verifyFirebaseAdminIdToken(idToken) {
  if (!idToken || typeof idToken !== 'string') {
    return { ok: false, error: '認証トークンがありません。' };
  }
  try {
    var sa = getFirebaseServiceAccount();
    var accessToken = getFirebaseAccessToken(sa);
    var pid = sa.project_id;

    // 1. Firebase Auth IDトークンを検証して UID を取得
    var lookupUrl = 'https://identitytoolkit.googleapis.com/v1/projects/' + pid + '/accounts:lookup';
    var lookupRes = UrlFetchApp.fetch(lookupUrl, {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + accessToken },
      payload: JSON.stringify({ idToken: idToken }),
      muteHttpExceptions: true
    });
    if (lookupRes.getResponseCode() < 200 || lookupRes.getResponseCode() >= 300) {
      return { ok: false, error: 'Firebase認証トークンの検証に失敗しました。' };
    }
    var lookupJson = JSON.parse(lookupRes.getContentText() || '{}');
    var users = lookupJson.users || [];
    if (!users.length || !users[0].localId) {
      return { ok: false, error: 'ユーザー情報を特定できませんでした。' };
    }
    var uid = String(users[0].localId);

    // 2. Firestore の admins/{uid} 存在確認で管理者権限を検証
    var adminDocUrl = 'https://firestore.googleapis.com/v1/projects/' + pid + '/databases/(default)/documents/admins/' + encodeURIComponent(uid);
    var adminRes = UrlFetchApp.fetch(adminDocUrl, {
      method: 'get',
      headers: { Authorization: 'Bearer ' + accessToken },
      muteHttpExceptions: true
    });
    if (adminRes.getResponseCode() !== 200) {
      return { ok: false, error: '管理者権限が確認できませんでした。' };
    }
    return { ok: true, uid: uid, email: users[0].email || '' };
  } catch (err) {
    console.error('verifyFirebaseAdminIdToken Error:', err);
    return { ok: false, error: '認証処理中にエラーが発生しました: ' + err.toString() };
  }
}

function handleUploadEventFile(params) {
  var auth = verifyFirebaseAdminIdToken(params.idToken);
  if (!auth.ok) {
    return { success: false, error: auth.error || '管理者認証に失敗しました。' };
  }

  var allowedTypes = {
    'application/pdf': '.pdf',
    'image/png': '.png',
    'image/jpeg': '.jpg',
    'image/webp': '.webp'
  };
  var mimeType = String(params.mimeType || '').trim().toLowerCase();
  if (!allowedTypes[mimeType]) {
    return { success: false, error: '対応していないファイル形式です（PDF / PNG / JPEG / WebP のみ対応）。' };
  }

  var base64Data = String(params.base64Data || '').trim();
  if (!base64Data) {
    return { success: false, error: 'ファイルデータが空です。' };
  }
  // Base64文字列長の上限（約10MBファイル相当）
  if (base64Data.length > 14 * 1024 * 1024) {
    return { success: false, error: 'ファイルサイズが大きすぎます（8MB以下にしてください）。' };
  }

  var rawName = String(params.fileName || ('event_flyer' + allowedTypes[mimeType])).trim();
  var safeOriginalName = rawName.replace(/[\\/:*?"<>|\r\n]/g, '_').slice(0, 120) || ('event_flyer' + allowedTypes[mimeType]);
  var stamp = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyyMMdd_HHmmss');
  var storedName = stamp + '_' + safeOriginalName;

  var bytes = Utilities.base64Decode(base64Data);
  var blob = Utilities.newBlob(bytes, mimeType, storedName);

  var folders = DriveApp.getFoldersByName(EVENT_FLYER_FOLDER_NAME);
  var folder = folders.hasNext() ? folders.next() : DriveApp.createFolder(EVENT_FLYER_FOLDER_NAME);
  var file = folder.createFile(blob);
  file.setSharing(DriveApp.Access.ANYONE_WITH_LINK, DriveApp.Permission.VIEW);

  var fileId = file.getId();
  return {
    success: true,
    fileId: fileId,
    fileName: safeOriginalName,
    mimeType: mimeType,
    viewUrl: 'https://drive.google.com/file/d/' + fileId + '/view',
    previewUrl: 'https://drive.google.com/file/d/' + fileId + '/preview'
  };
}

function sendEmailInternal(data) {
  if (!data) return;
  var to = String(data.to || '').trim();
  var cc = String(data.cc || '').trim();
  if (!to && !cc) return;
  try {
    var mailOpts = {
      to: to || cc,
      subject: data.subject || '【宮本研予約システム】通知',
      body: data.body || ''
    };
    if (to && cc) mailOpts.cc = cc;
    MailApp.sendEmail(mailOpts);
  } catch (e) {
    console.error('sendEmailInternal Error:', e);
  }
}

// ============================================================================
// 2. Firebase OAuth2 & Firestore REST API クライアント
// ============================================================================
function getFirebaseAccessToken(serviceAccount) {
  var headers = { alg: 'RS256', typ: 'JWT' };
  var now = Math.floor(Date.now() / 1000);
  var claim = {
    iss: serviceAccount.client_email,
    scope: [
      'https://www.googleapis.com/auth/datastore',
      'https://www.googleapis.com/auth/identitytoolkit',
      'https://www.googleapis.com/auth/firebase.messaging'
    ].join(' '),
    aud: 'https://oauth2.googleapis.com/token',
    exp: now + 3600,
    iat: now
  };
  var msg = Utilities.base64EncodeWebSafe(JSON.stringify(headers)) + '.' + Utilities.base64EncodeWebSafe(JSON.stringify(claim));
  var sig = Utilities.computeRsaSha256Signature(msg, serviceAccount.private_key);
  var jwt = msg + '.' + Utilities.base64EncodeWebSafe(sig);

  var res = UrlFetchApp.fetch('https://oauth2.googleapis.com/token', {
    method: 'post',
    payload: { grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer', assertion: jwt },
    muteHttpExceptions: true
  });
  var json = JSON.parse(res.getContentText() || '{}');
  if (!json.access_token) {
    throw new Error('Google OAuth2 トークン取得失敗: ' + res.getContentText());
  }
  return json.access_token;
}

function fromFirestoreValue(v) {
  if (!v || typeof v !== 'object') return null;
  if ('nullValue' in v) return null;
  if ('booleanValue' in v) return !!v.booleanValue;
  if ('integerValue' in v) return Number(v.integerValue);
  if ('doubleValue' in v) return Number(v.doubleValue);
  if ('stringValue' in v) return String(v.stringValue);
  if ('timestampValue' in v) return String(v.timestampValue);
  if ('arrayValue' in v) {
    return (v.arrayValue && Array.isArray(v.arrayValue.values))
      ? v.arrayValue.values.map(fromFirestoreValue)
      : [];
  }
  if ('mapValue' in v) {
    var out = {};
    var fields = (v.mapValue && v.mapValue.fields) ? v.mapValue.fields : {};
    Object.keys(fields).forEach(function (k) {
      out[k] = fromFirestoreValue(fields[k]);
    });
    return out;
  }
  return null;
}

function fromFirestoreDoc(doc) {
  var id = doc.name ? doc.name.split('/').pop() : '';
  var obj = { _id: id };
  var fields = doc.fields || {};
  Object.keys(fields).forEach(function (k) {
    obj[k] = fromFirestoreValue(fields[k]);
  });
  return obj;
}

function firestoreListCollection(projectId, token, collectionPath) {
  var results = [];
  var pageToken = '';
  var baseUrl = 'https://firestore.googleapis.com/v1/projects/' + projectId + '/databases/(default)/documents/' + collectionPath;

  do {
    var url = baseUrl + '?pageSize=300' + (pageToken ? '&pageToken=' + encodeURIComponent(pageToken) : '');
    var res = UrlFetchApp.fetch(url, {
      method: 'get',
      headers: { Authorization: 'Bearer ' + token },
      muteHttpExceptions: true
    });
    var code = res.getResponseCode();
    if (code === 404) break;
    if (code < 200 || code >= 300) {
      throw new Error('Firestore読取失敗 [' + collectionPath + '] HTTP ' + code + ': ' + res.getContentText());
    }
    var json = JSON.parse(res.getContentText() || '{}');
    if (Array.isArray(json.documents)) {
      json.documents.forEach(function (d) {
        results.push(fromFirestoreDoc(d));
      });
    }
    pageToken = json.nextPageToken || '';
  } while (pageToken);

  return results;
}

// 省エネ取得：date フィールドで対象日だけを絞り込み取得（無料枠の読み取り回数を大幅削減）
function firestoreQueryReservationsByDates(projectId, token, dateList) {
  var cleanDates = (dateList || []).filter(function (d) { return !!d; });
  if (cleanDates.length === 0) return [];

  var url = 'https://firestore.googleapis.com/v1/projects/' + projectId + '/databases/(default)/documents:runQuery';
  var filter = (cleanDates.length === 1)
    ? {
        fieldFilter: {
          field: { fieldPath: 'date' },
          op: 'EQUAL',
          value: { stringValue: cleanDates[0] }
        }
      }
    : {
        fieldFilter: {
          field: { fieldPath: 'date' },
          op: 'IN',
          value: {
            arrayValue: {
              values: cleanDates.map(function (d) { return { stringValue: d }; })
            }
          }
        }
      };

  var body = {
    structuredQuery: {
      from: [{ collectionId: 'reservations' }],
      where: filter
    }
  };

  var res = UrlFetchApp.fetch(url, {
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: 'Bearer ' + token },
    payload: JSON.stringify(body),
    muteHttpExceptions: true
  });
  var code = res.getResponseCode();
  if (code < 200 || code >= 300) {
    throw new Error('Firestoreクエリ失敗 HTTP ' + code + ': ' + res.getContentText());
  }
  var rows = JSON.parse(res.getContentText() || '[]');
  var results = [];
  if (Array.isArray(rows)) {
    rows.forEach(function (row) {
      if (row && row.document) results.push(fromFirestoreDoc(row.document));
    });
  }
  return results;
}

// 接続確認用テスト関数（Apps Scriptから▶実行して確認）
function testFirestoreBackendConnection() {
  var sa = getFirebaseServiceAccount();
  var token = getFirebaseAccessToken(sa);
  var pid = sa.project_id;
  var counts = {
    reservations: firestoreListCollection(pid, token, 'reservations').length,
    openSlots: firestoreListCollection(pid, token, 'openSlots').length,
    users: firestoreListCollection(pid, token, 'users').length,
    admins: firestoreListCollection(pid, token, 'admins').length,
    facultyNotes: firestoreListCollection(pid, token, 'facultyNotes').length
  };
  Logger.log('✅ Firestore 接続OK: ' + JSON.stringify(counts));
  return counts;
}

// ============================================================================
// 3. 定期リマインドメール送信（Firestore 直接参照・前日18時トリガー推奨）
// ============================================================================
function sendReminders() {
  var sa = getFirebaseServiceAccount();
  var token = getFirebaseAccessToken(sa);
  var pid = sa.project_id;

  var now = new Date();
  var tomorrow = new Date(now.getTime() + 24 * 60 * 60 * 1000);
  var targetDate = Utilities.formatDate(tomorrow, 'Asia/Tokyo', 'yyyy-MM-dd');

  var tomorrowBookings = firestoreQueryReservationsByDates(pid, token, [targetDate]);
  if (tomorrowBookings.length === 0) {
    Logger.log('明日(' + targetDate + ')の予約はありません。');
    return { sent: 0 };
  }

  // users からメールアドレスを解決（予約公開ドキュメントにはメールを含めない設計のため）
  var users = firestoreListCollection(pid, token, 'users');
  var emailByUid = {};
  var emailBySid = {};
  users.forEach(function (u) {
    if (u._id && u.email) emailByUid[u._id] = String(u.email).trim();
    if (u.studentId && u.email) emailBySid[String(u.studentId).trim().toLowerCase()] = String(u.email).trim();
  });

  var sent = 0;
  tomorrowBookings.forEach(function (b) {
    var email = (b.uid && emailByUid[b.uid])
      || (b.studentId && emailBySid[String(b.studentId).trim().toLowerCase()])
      || String(b.email || '').trim();

    if (!email || email.indexOf('@') === -1) return;

    var rangeText = formatBookingRange(b);
    var subject = '【宮本研予約】明日の予約リマインダー';
    var body = (b.name || '') + ' さん\n\n明日、以下の予定で予約が入っています。\n'
      + '■ 日時: ' + targetDate + ' ' + rangeText + '\n'
      + '■ 形式: ' + (b.format === 'remote' ? 'リモート' : '対面') + '\n'
      + '■ 内容: ' + translateType(b.type) + '\n\n'
      + '宮本研究室 予約システム';
    try {
      MailApp.sendEmail({ to: email, subject: subject, body: body });
      sent++;
    } catch (e) {
      console.error('Reminder email failed:', e);
    }
  });

  Logger.log('✅ 前日リマインドメール送信完了: ' + sent + '通');
  return { sent: sent };
}

// ============================================================================
// 4. FCM プッシュ通知（Firestore 直接参照・前日18時 & 1時間前）
// ============================================================================
function checkAndSendNotifications() {
  try {
    var now = new Date();
    var nowHourJst = parseInt(Utilities.formatDate(now, 'Asia/Tokyo', 'HH'), 10);
    // 省エネ最適化：面談枠(8:30〜20:00)と前日18時通知に該当しない深夜帯(21:00〜翌6:59)はFirestoreを読まず即終了
    if (nowHourJst < 7 || nowHourJst >= 21) {
      return { success: true, sent: 0, skippedQuietHours: true };
    }

    var sa = getFirebaseServiceAccount();
    var token = getFirebaseAccessToken(sa);
    var pid = sa.project_id;

    var todayYmd = Utilities.formatDate(now, 'Asia/Tokyo', 'yyyy-MM-dd');
    var tomorrowYmd = Utilities.formatDate(new Date(now.getTime() + 24 * 60 * 60 * 1000), 'Asia/Tokyo', 'yyyy-MM-dd');

    // 今日と明日の予約だけを絞り込み取得（過去の全予約スキャンを廃止して読取回数を95%以上削減）
    var targetDates = (nowHourJst === 18) ? [todayYmd, tomorrowYmd] : [todayYmd];
    var targetBookings = firestoreQueryReservationsByDates(pid, token, targetDates);
    if (targetBookings.length === 0) return { success: true, sent: 0 };

    // FCMトークン取得（Firestore fcmTokens + 旧シート FCM_Tokens の両方を参照）
    var fcmDocs = firestoreListCollection(pid, token, 'fcmTokens');
    var tokensByUid = {};
    var tokensBySid = {};
    fcmDocs.forEach(function (doc) {
      var list = Array.isArray(doc.tokens) ? doc.tokens : [];
      if (doc._id) tokensByUid[doc._id] = list;
      if (doc.studentId) {
        var norm = String(doc.studentId).trim().toLowerCase();
        tokensBySid[norm] = (tokensBySid[norm] || []).concat(list);
      }
    });

    var oneHourLater = new Date(now.getTime() + 60 * 60 * 1000);
    var sentCount = 0;

    targetBookings.forEach(function (b) {
      var startTime = getBookingStartTime(b);
      var reservationDate = parseTokyoDateTime(b.date, startTime);
      if (!reservationDate) return;

      var resId = String(b._id || b.resId || b.timestamp);
      var sid = String(b.studentId || '').trim();
      var shouldOneHour = (reservationDate > now && reservationDate <= oneHourLater && !hasRecentNotification(sid, resId, '1hour'));
      var shouldDayBefore = (b.date === tomorrowYmd && nowHourJst === 18 && !hasRecentNotification(sid, resId, 'daybefore'));

      if (!shouldOneHour && !shouldDayBefore) return;

      var tokenSet = {};
      if (b.uid && tokensByUid[b.uid]) tokensByUid[b.uid].forEach(function (t) { tokenSet[t] = true; });
      if (sid && tokensBySid[sid.toLowerCase()]) tokensBySid[sid.toLowerCase()].forEach(function (t) { tokenSet[t] = true; });
      getFCMTokensFromSheet(sid).forEach(function (t) { tokenSet[t] = true; });
      var tokens = Object.keys(tokenSet);
      if (tokens.length === 0) return;

      var flagType = shouldOneHour ? '1hour' : 'daybefore';
      var typeLabel = shouldOneHour ? '1時間前' : '前日';
      var title = '予約リマインダー（' + typeLabel + '）';
      var body = formatDateJP(reservationDate) + ' ' + formatBookingRange(b)
        + '\n形式: ' + (b.format === 'remote' ? 'リモート' : '対面')
        + '\n内容: ' + translateType(b.type);

      var anySuccess = false;
      tokens.forEach(function (tok) {
        var r = sendPushNotification(tok, title, body, { resId: resId, type: flagType }, token, sa);
        if (r.success) anySuccess = true;
      });

      if (anySuccess) {
        recordNotificationSent(sid, resId, flagType);
        sentCount++;
      }
    });

    Logger.log('✅ プッシュ通知チェック完了: 送信 ' + sentCount + '件');
    return { success: true, sent: sentCount };
  } catch (error) {
    console.error('checkAndSendNotifications Error:', error);
    return { success: false, error: error.toString() };
  }
}

function sendPushNotification(fcmToken, title, body, data, cachedAccessToken, serviceAccount) {
  try {
    var sa = serviceAccount || getFirebaseServiceAccount();
    var accessToken = cachedAccessToken || getFirebaseAccessToken(sa);
    var url = 'https://fcm.googleapis.com/v1/projects/' + sa.project_id + '/messages:send';
    var payload = {
      message: {
        token: fcmToken,
        notification: { title: title, body: body },
        webpush: {
          notification: {
            tag: (data && data.resId) ? String(data.resId) : 'reservation-reminder',
            icon: './icon-512.png',
            badge: './icon-512.png',
            requireInteraction: true,
            renotify: false
          }
        },
        data: data || {}
      }
    };
    var response = UrlFetchApp.fetch(url, {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + accessToken },
      payload: JSON.stringify(payload),
      muteHttpExceptions: true
    });
    var resJson = JSON.parse(response.getContentText() || '{}');
    return { success: !!resJson.name, response: resJson };
  } catch (e) {
    return { success: false, error: e.toString() };
  }
}

// ============================================================================
// 5. 日次自動バックアップ（Firestore → スプレッドシート・毎日深夜トリガー推奨）
// ============================================================================
function backupFirestoreToSpreadsheet() {
  var sa = getFirebaseServiceAccount();
  var token = getFirebaseAccessToken(sa);
  var pid = sa.project_id;
  var ss = getSpreadsheet();

  var reservations = firestoreListCollection(pid, token, 'reservations');
  var facultyNotes = firestoreListCollection(pid, token, 'facultyNotes');
  var openSlots = firestoreListCollection(pid, token, 'openSlots');
  var users = firestoreListCollection(pid, token, 'users');
  var admins = firestoreListCollection(pid, token, 'admins');

  var facultyNoteMap = {};
  facultyNotes.forEach(function (n) { facultyNoteMap[n._id] = n.noteFaculty || ''; });

  var userEmailByUid = {};
  users.forEach(function (u) { if (u._id) userEmailByUid[u._id] = u.email || ''; });

  // 1. 予約一覧（1予約＝1行でスッキリ保全・教員メモも結合して安全にバックアップ）
  reservations.sort(function (a, b) {
    var da = String(a.date || '') + ' ' + getBookingStartTime(a);
    var db = String(b.date || '') + ' ' + getBookingStartTime(b);
    return da.localeCompare(db);
  });
  var resRows = [['日付', '時間帯', '氏名', '学籍番号', 'メール', '形式', '内容', '参加人数', '登録日時', '公開設定', '学生メモ', '共有議事録', '教員メモ', '備考', '追加参加者(JSON)', '予約ID']];
  reservations.forEach(function (b) {
    var extra = (Array.isArray(b.additionalAttendees) && b.additionalAttendees.length > 0)
      ? JSON.stringify(b.additionalAttendees) : '';
    var mail = (b.uid && userEmailByUid[b.uid]) ? userEmailByUid[b.uid] : (b.email || '');
    resRows.push([
      b.date || '',
      formatBookingRange(b),
      b.name || '',
      String(b.studentId || ''),
      mail,
      b.format === 'remote' ? 'リモート' : '対面',
      translateType(b.type),
      b.attendees || 1,
      b.timestamp || '',
      b.privacyType === 'open' ? '同席可' : '非公開',
      b.noteStudent || '',
      b.noteShared || '',
      facultyNoteMap[b._id] || '',
      b.remarks || '',
      extra,
      b._id || ''
    ]);
  });
  writeSheetTable(ss, '予約一覧', resRows);

  // 2. 予約枠設定
  openSlots.sort(function (a, b) { return String(a._id).localeCompare(String(b._id)); });
  var openRows = [['日付', '枠情報(JSON)']];
  openSlots.forEach(function (d) {
    openRows.push([d._id, JSON.stringify(d.slots || [])]);
  });
  writeSheetTable(ss, '予約枠設定', openRows);

  // 3. 登録ユーザー（※パスワード平文は保存しない）
  var userRows = [['氏名', '学籍番号', 'メール', 'パスワード', '学年', '通知設定', '登録日時', 'UID']];
  users.forEach(function (u) {
    userRows.push([
      u.name || '',
      String(u.studentId || ''),
      u.email || '',
      '(Firebase Auth管理)',
      u.grade || '',
      u.notify ? 'ON' : 'OFF',
      u.joinedAt || '',
      u._id || ''
    ]);
  });
  writeSheetTable(ss, '登録ユーザー', userRows);

  // 4. 管理者・オーナー（※パスワード平文は保存しない）
  var adminRows = [['氏名', '権限', 'メール', '通知', 'パスワード', 'UID']];
  admins.forEach(function (a) {
    adminRows.push([
      a.name || '',
      a.status || '',
      a.email || '',
      a.notify ? 'ON' : 'OFF',
      '(Firebase Auth管理)',
      a._id || ''
    ]);
  });
  writeSheetTable(ss, '管理者・オーナー', adminRows);

  // 5. Backup_Log に実行記録を追記
  var logSheet = getOrCreateSheet('Backup_Log');
  logSheet.appendRow([
    Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd HH:mm:ss'),
    reservations.length,
    openSlots.length,
    users.length,
    admins.length,
    facultyNotes.length
  ]);

  Logger.log('✅ Firestore 日次バックアップ完了: 予約=' + reservations.length + ', 枠日=' + openSlots.length + ', 学生=' + users.length + ', 管理者=' + admins.length);
  return { success: true, reservations: reservations.length, openSlots: openSlots.length, users: users.length, admins: admins.length };
}

function writeSheetTable(ss, sheetName, rows) {
  var sheet = ss.getSheetByName(sheetName) || ss.insertSheet(sheetName);
  sheet.clear();
  if (rows.length > 0) {
    var cols = rows[0].length;
    sheet.getRange(1, 1, rows.length, cols).setValues(rows);
    sheet.getRange(1, 1, 1, cols).setBackground('#f3f3f3').setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
}

// ============================================================================
// 6. 非常用：管理者によるパスワード強制変更（Apps Script からのみ実行）
// ============================================================================
function adminForceResetPassword(targetEmail, newPassword) {
  var email = String(targetEmail || '').trim();
  var pwd = String(newPassword || '');
  if (!email || email.indexOf('@') === -1) throw new Error('メールアドレスが不正です。');
  if (pwd.length < 6) throw new Error('新しいパスワードは6文字以上にしてください。');

  var sa = getFirebaseServiceAccount();
  var pid = sa.project_id;
  var token = getFirebaseAccessToken(sa);

  var lookupRes = UrlFetchApp.fetch(
    'https://identitytoolkit.googleapis.com/v1/projects/' + pid + '/accounts:lookup',
    {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + token },
      payload: JSON.stringify({ email: [email] }),
      muteHttpExceptions: true
    }
  );
  var lookupJson = JSON.parse(lookupRes.getContentText() || '{}');
  if (!lookupJson.users || lookupJson.users.length === 0) {
    throw new Error('Firebase Auth に該当メールのアカウントが見つかりません: ' + email);
  }
  var uid = lookupJson.users[0].localId;

  var updateRes = UrlFetchApp.fetch(
    'https://identitytoolkit.googleapis.com/v1/projects/' + pid + '/accounts:update',
    {
      method: 'post',
      contentType: 'application/json',
      headers: { Authorization: 'Bearer ' + token },
      payload: JSON.stringify({ localId: uid, password: pwd }),
      muteHttpExceptions: true
    }
  );
  if (updateRes.getResponseCode() < 200 || updateRes.getResponseCode() >= 300) {
    throw new Error('パスワード更新失敗: ' + updateRes.getContentText());
  }
  Logger.log('✅ パスワードを強制変更しました: ' + email + ' (uid=' + uid + ')');
  return { success: true, email: email, uid: uid };
}

// ============================================================================
// 7. 補助関数・ログシート管理
// ============================================================================
function translateType(t) {
  return { research: '研究相談', report: '進捗報告', other: 'その他' }[t] || t || '';
}

function addMinutesToHHMM(hhmm, addMins) {
  var parts = String(hhmm || '').split(':');
  if (parts.length < 2) return hhmm || '';
  var total = parseInt(parts[0], 10) * 60 + parseInt(parts[1], 10) + addMins;
  return ('0' + Math.floor(total / 60)).slice(-2) + ':' + ('0' + (total % 60)).slice(-2);
}

function getBookingStartTime(b) {
  if (Array.isArray(b.slots) && b.slots.length > 0) {
    return String(b.slots.slice().sort()[0]).split(' - ')[0].trim();
  }
  return String(b.fullRange || b.timeSlot || '').split(' - ')[0].trim();
}

function formatBookingRange(b) {
  if (b.fullRange) return String(b.fullRange);
  if (Array.isArray(b.slots) && b.slots.length > 0) {
    var sorted = b.slots.slice().sort();
    return sorted[0] + ' - ' + addMinutesToHHMM(sorted[sorted.length - 1], 10);
  }
  return String(b.timeSlot || '');
}

function parseTokyoDateTime(dateStr, hhmm) {
  var dParts = String(dateStr || '').split('-');
  var tParts = String(hhmm || '').split(':');
  if (dParts.length < 3 || tParts.length < 2) return null;
  var iso = dParts[0] + '-' + dParts[1] + '-' + dParts[2] + 'T' + ('0' + tParts[0]).slice(-2) + ':' + ('0' + tParts[1]).slice(-2) + ':00+09:00';
  var d = new Date(iso);
  return isNaN(d.getTime()) ? null : d;
}

function formatDateJP(date) {
  var wd = ['日', '月', '火', '水', '木', '金', '土'];
  var ymd = Utilities.formatDate(date, 'Asia/Tokyo', 'yyyy/M/d');
  var dayIdx = parseInt(Utilities.formatDate(date, 'Asia/Tokyo', 'u'), 10) % 7;
  var parts = ymd.split('/');
  return parts[0] + '年' + parts[1] + '月' + parts[2] + '日(' + wd[dayIdx] + ')';
}

function getOrCreateSheet(sheetName) {
  var ss = getSpreadsheet();
  var sheet = ss.getSheetByName(sheetName);
  if (!sheet) {
    sheet = ss.insertSheet(sheetName);
    if (sheetName === 'FCM_Tokens') sheet.appendRow(['StudentID', 'Token', 'Timestamp']);
    else if (sheetName === 'Notification_Log') sheet.appendRow(['StudentID', 'ReservationDate_or_ResID', 'Type', 'SentAt']);
    else if (sheetName === 'Backup_Log') sheet.appendRow(['実行日時(JST)', '予約件数', '開放枠日数', '学生数', '管理者数', '教員メモ数']);
    sheet.getRange(1, 1, 1, sheet.getLastColumn()).setBackground('#f3f3f3').setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function saveFCMTokenToSheet(studentId, fcmToken, timestamp) {
  try {
    var sid = String(studentId || '').trim();
    var tok = String(fcmToken || '').trim();
    if (!sid || !tok) return { success: false, error: 'Missing studentId or token' };
    var sheet = getOrCreateSheet('FCM_Tokens');
    var data = sheet.getDataRange().getValues();
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]) === sid && String(data[i][1]) === tok) {
        sheet.getRange(i + 1, 3).setValue(timestamp || new Date().toISOString());
        return { success: true };
      }
    }
    sheet.appendRow([sid, tok, timestamp || new Date().toISOString()]);
    return { success: true };
  } catch (e) {
    return { success: false, error: e.toString() };
  }
}

function deleteFCMTokenFromSheet(studentId, fcmToken) {
  try {
    var sid = String(studentId || '').trim();
    var tok = String(fcmToken || '').trim();
    var sheet = getOrCreateSheet('FCM_Tokens');
    var data = sheet.getDataRange().getValues();
    for (var i = data.length - 1; i >= 1; i--) {
      if (String(data[i][0]) === sid && String(data[i][1]) === tok) sheet.deleteRow(i + 1);
    }
    return { success: true };
  } catch (e) {
    return { success: false, error: e.toString() };
  }
}

function getFCMTokensFromSheet(studentId) {
  try {
    var sid = String(studentId || '').trim();
    if (!sid) return [];
    var sheet = getOrCreateSheet('FCM_Tokens');
    var data = sheet.getDataRange().getValues();
    var tokens = [];
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]).trim().toLowerCase() === sid.toLowerCase() && data[i][1]) {
        tokens.push(String(data[i][1]));
      }
    }
    return tokens;
  } catch (e) {
    return [];
  }
}

function hasRecentNotification(studentId, resId, type) {
  try {
    var sheet = getOrCreateSheet('Notification_Log');
    var data = sheet.getDataRange().getValues();
    var todayYmd = Utilities.formatDate(new Date(), 'Asia/Tokyo', 'yyyy-MM-dd');
    for (var i = 1; i < data.length; i++) {
      if (String(data[i][0]) === String(studentId) && String(data[i][1]) === String(resId) && String(data[i][2]) === String(type)) {
        var sentYmd = Utilities.formatDate(new Date(data[i][3]), 'Asia/Tokyo', 'yyyy-MM-dd');
        if (sentYmd === todayYmd) return true;
      }
    }
    return false;
  } catch (e) {
    return false;
  }
}

function recordNotificationSent(studentId, resId, type) {
  try {
    getOrCreateSheet('Notification_Log').appendRow([String(studentId), String(resId), String(type), new Date().toISOString()]);
    SpreadsheetApp.flush();
  } catch (e) {}
}
