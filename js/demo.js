/**
 * 確認用デモ専用のスクリプト（本番のPHP版では使わない）
 * 本番の PHP と同じ動きを、ブラウザの中だけで再現する。
 * - 入力チェック（本番と同じルール）とエラー表示
 * - 入力内容をこのブラウザの中だけに一時保存し（sessionStorage）、確認画面に表示する
 *   「修正する」・ブラウザの戻るで来たときだけ入力内容を戻す（ほかの経路では空にする）
 * - 完了画面は送信直後（30分以内）だけ表示する
 * サーバーには何も送らない。タブを閉じると消える。
 */
(function () {
  'use strict';

  var page = document.body.dataset.demoPage;      // input / confirm / thanks
  var formKey = document.body.dataset.demoForm;   // request / contact
  if (!page || !formKey) {
    return;
  }

  var STORAGE_KEY = 'uh_demo_' + formKey;
  var THANKS_TTL = 30 * 60 * 1000;
  var ERROR_TITLE = '【入力エラー】';
  var FIELDS = [
    { key: 'company', label: '会社名', required: true, max: 100, type: 'text' },
    { key: 'department', label: '部署名・役職', required: false, max: 100, type: 'text' },
    { key: 'name', label: 'ご担当者名', required: true, max: 50, type: 'text' },
    { key: 'email', label: 'メールアドレス', required: true, max: 254, type: 'email' },
    { key: 'tel', label: '電話番号', required: true, max: 20, type: 'tel' },
    { key: 'pref', label: '所在地（都道府県）', required: false, type: 'select' },
    { key: 'city', label: '市区町村', required: false, max: 50, type: 'text' }
  ];
  if (formKey === 'contact') {
    FIELDS.push({ key: 'topics', label: 'ご相談内容', required: false, type: 'checkbox' });
    FIELDS.push({ key: 'message', label: 'お問い合わせ内容', required: true, max: 2000, type: 'textarea' });
  }

  function load() {
    try { return JSON.parse(sessionStorage.getItem(STORAGE_KEY) || 'null'); } catch (e) { return null; }
  }
  function save(data) {
    try { sessionStorage.setItem(STORAGE_KEY, JSON.stringify(data)); } catch (e) { /* 何もしない */ }
  }
  function clear() {
    try { sessionStorage.removeItem(STORAGE_KEY); } catch (e) { /* 何もしない */ }
  }
  function isBackForward() {
    var nav = performance.getEntriesByType && performance.getEntriesByType('navigation')[0];
    return !!nav && nav.type === 'back_forward';
  }
  function pushStep(step) {
    (window.dataLayer = window.dataLayer || []).push({ event: 'form_step', form_type: formKey, form_step: step });
  }

  /* ========== 入力画面 ========== */
  if (page === 'input') {
    var form = document.querySelector('.js-form');
    var saved = load();
    var expired = location.search.indexOf('expired') !== -1;

    // 本番と同じく、必須項目に required を付ける（チェックは JS で行う）
    FIELDS.forEach(function (f) {
      var el = document.getElementById('field-' + f.key);
      if (f.required && el) { el.required = true; }
    });
    document.getElementById('field-agree').required = true;

    if (expired) {
      // 完了後にブラウザの戻るで確認画面へ戻ったとき（本番は「画面の有効期限が切れました」）
      clear();
      showFormError('画面の有効期限が切れました。お手数ですが、内容をご確認のうえ、もう一度お進みください。');
      history.replaceState(null, '', location.pathname);
    } else if (saved && !saved.doneAt && (saved.restore || isBackForward())) {
      // 「修正する」かブラウザの戻るで来たときだけ、入力内容を戻す
      restoreValues(saved);
      saved.restore = false;
      save(saved);
      pushStep('input');
    } else {
      // それ以外（LPから開き直した・新しいタブ）は本番と同じく空にする
      if (saved && !saved.doneAt) { clear(); }
      pushStep('input');
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var values = collectValues();
      var agreed = document.getElementById('field-agree').checked;
      var errors = validate(values, agreed);

      if (Object.keys(errors).length) {
        // 本番と同じく、整えた値（半角化・前後の空白を除いたもの）を入力欄に戻してから表示
        FIELDS.forEach(function (f) {
          if (f.type !== 'checkbox') { document.getElementById('field-' + f.key).value = values[f.key]; }
        });
        showErrors(errors);
        return;
      }
      save({ values: values, agreed: agreed });
      location.href = 'confirm.html';
    });
  }

  /* ========== 確認画面 ========== */
  if (page === 'confirm') {
    var data = load();
    if (!data) {
      location.replace('./');
      return;
    }
    if (data.doneAt) {
      // 送信後に戻ってきた（本番では有効期限切れのエラーになる）
      location.replace('./?expired');
      return;
    }

    FIELDS.forEach(function (f) {
      var dd = document.querySelector('[data-demo-key="' + f.key + '"]');
      if (!dd) { return; }
      var v = data.values[f.key];
      v = Array.isArray(v) ? v.join('、') : v;
      if (v === '') { v = '（未入力）'; }
      // 本番（nl2br）と同じ見え方：改行は改行、連続した空白は1つ
      dd.textContent = '';
      v.split('\n').forEach(function (line, i) {
        if (i > 0) { dd.appendChild(document.createElement('br')); }
        dd.appendChild(document.createTextNode(line));
      });
    });
    pushStep('confirm');

    var confirmForm = document.querySelector('.js-form');
    confirmForm.addEventListener('submit', function (event) {
      event.preventDefault();
      var action = event.submitter ? event.submitter.value : '';
      if (action === 'back') {
        data.restore = true;
        save(data);
        location.href = './';
      } else {
        // 送信：値は消し、送信した時刻だけ残す（完了画面の表示条件）
        save({ doneAt: Date.now() });
        setTimeout(function () { location.href = 'thanks.html'; }, 300);   // 「送信中…」を一瞬見せる
      }
    });
  }

  /* ========== 完了画面 ========== */
  if (page === 'thanks') {
    var done = load();
    if (!done || !done.doneAt || Date.now() - done.doneAt > THANKS_TTL) {
      clear();
      location.replace('./');
      return;
    }
    if (!done.tracked) {
      // 本番と同じく、最初の1回だけ送信完了イベントを送る
      (window.dataLayer = window.dataLayer || []).push({ event: 'form_complete', form_type: formKey, conversion_id: 'DEMO' });
      done.tracked = true;
      save(done);
    }
  }

  /* ========== 入力値の取り出し・整形（本番の collect_input / normalize_text と同じ） ========== */
  function collectValues() {
    var values = {};
    FIELDS.forEach(function (f) {
      if (f.type === 'checkbox') {
        values[f.key] = Array.prototype.map.call(
          document.querySelectorAll('#field-' + f.key + ' input:checked'),
          function (box) { return box.value; }
        );
        return;
      }
      var v = document.getElementById('field-' + f.key).value;
      v = normalize(v, f.type === 'textarea');
      if (f.type === 'email' || f.type === 'tel') {
        v = toHalfWidth(v).replace(/[ー－―‐]/g, '-').replace(/\s+/g, '');
      }
      values[f.key] = v;
    });
    return values;
  }

  function normalize(v, multiline) {
    v = v.replace(/\r\n?/g, '\n');
    v = multiline ? v.replace(/[\x00-\x09\x0B-\x1F\x7F]/g, '') : v.replace(/[\x00-\x1F\x7F]/g, '');
    v = v.replace(/[\u0080-\u009F\u200B-\u200F\u2028-\u202E\u2060-\u2069\uFEFF]/g, '');
    return v.replace(/^[\s\u3000]+|[\s\u3000]+$/g, '');
  }

  function restoreValues(saved) {
    FIELDS.forEach(function (f) {
      if (f.type === 'checkbox') {
        document.querySelectorAll('#field-' + f.key + ' input').forEach(function (box) {
          box.checked = (saved.values[f.key] || []).indexOf(box.value) !== -1;
        });
      } else {
        var el = document.getElementById('field-' + f.key);
        if (el) { el.value = saved.values[f.key] || ''; }
      }
    });
    document.getElementById('field-agree').checked = !!saved.agreed;
  }

  /* ========== 入力チェック（本番の validate と同じルール） ========== */
  function validate(values, agreed) {
    var errors = {};
    FIELDS.forEach(function (f) {
      var v = values[f.key];
      var empty = Array.isArray(v) ? v.length === 0 : v === '';
      if (empty) {
        if (f.required) { errors[f.key] = f.label + (f.type === 'select' ? 'を選択してください。' : 'を入力してください。'); }
        return;
      }
      if (f.max && Array.from(v).length > f.max) {
        errors[f.key] = f.label + 'は' + f.max + '文字以内で入力してください。';
      } else if (f.type === 'text' && /(https?:|:\/\/|www\.)/i.test(v)) {
        errors[f.key] = f.label + 'にURLは入力できません。';
      } else if (f.type === 'email' && !isValidEmail(v)) {
        errors[f.key] = 'メールアドレスの形式が正しくありません。';
      } else if (f.type === 'tel' && (!/^[0-9-]+$/.test(v) || !/^0\d{9,10}$/.test(v.replace(/-/g, '')))) {
        errors[f.key] = '電話番号は半角数字とハイフンで、市外局番から入力してください。';
      }
    });
    if (!agreed) {
      errors.agree = 'プライバシーポリシーへの同意が必要です。';
    }
    return errors;
  }

  /** 本番（PHP の FILTER_VALIDATE_EMAIL ＋ 正規表現）と同じ判定 */
  function isValidEmail(v) {
    var at = v.lastIndexOf('@');
    var local = v.slice(0, at);
    var domain = v.slice(at + 1);
    return /^[A-Za-z0-9._%+\-]+@[A-Za-z0-9\-]+(\.[A-Za-z0-9\-]+)*\.[A-Za-z]{2,}$/.test(v)
      && local.length <= 64
      && !/^\.|\.$|\.\./.test(local)
      && domain.split('.').every(function (label) { return label.length <= 63 && !/^-|-$/.test(label); });
  }

  /* ========== エラー表示（本番と同じ見た目・属性） ========== */
  function clearErrors() {
    document.querySelectorAll('.js-demo-error').forEach(function (el) { el.remove(); });
    document.querySelectorAll('[aria-invalid]').forEach(function (el) {
      el.classList.remove('is-error');
      el.removeAttribute('aria-invalid');
      el.removeAttribute('aria-describedby');
    });
  }

  function showErrors(errors) {
    clearErrors();
    var list = '';
    Object.keys(errors).forEach(function (key) {
      list += '<li><a href="#field-' + key + '">' + errors[key] + '</a></li>';
      var target = document.getElementById('field-' + key);
      if (!target) { return; }
      var errorId = 'field-' + key + '-error';
      if (target.classList.contains('form-input')) { target.classList.add('is-error'); }
      target.setAttribute('aria-invalid', 'true');
      target.setAttribute('aria-describedby', errorId);

      var msg = document.createElement('p');
      msg.className = 'form-error js-demo-error';
      msg.id = errorId;
      msg.textContent = errors[key];
      var holder = key === 'agree' ? target.closest('.form-agree') : target.closest('.form-row__field');
      (holder || target.parentNode).appendChild(msg);
    });
    showFormError('入力内容をご確認ください。', list);
    pushStep('error');
  }

  function showFormError(title, listHtml) {
    var alertBox = document.createElement('div');
    alertBox.className = 'form-alert js-demo-error';
    alertBox.id = 'form-alert';
    alertBox.tabIndex = -1;
    alertBox.innerHTML = '<p class="form-alert__title">' + title + '</p>'
      + (listHtml ? '<ul class="form-alert__list">' + listHtml + '</ul>' : '');
    var steps = document.querySelector('.form-steps');
    steps.parentNode.insertBefore(alertBox, steps.nextSibling);

    if (document.title.indexOf(ERROR_TITLE) !== 0) {
      document.title = ERROR_TITLE + document.title;
    }
    // 本番はページを読み込み直すので、画面は一番上・フォーカスはエラーのまとめ
    window.scrollTo(0, 0);
    alertBox.focus({ preventScroll: true });
  }

  function toHalfWidth(s) {
    return s.replace(/[！-～]/g, function (c) { return String.fromCharCode(c.charCodeAt(0) - 0xFEE0); });
  }
})();
