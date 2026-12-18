/**
 * フォーム画面用スクリプト
 * - 送信ボタンの二重押しを防ぎ、「送信中…」を表示する
 * - 押したボタン（送信する／修正する）の値を hidden 項目に入れる
 * - reCAPTCHA v3 のトークンを取得してから送信する（確認画面で、キー設定時のみ）
 * - 広告パラメータ（main.js が保存したもの）を hidden 項目に入れる
 * - エラーがあるときは、エラーのまとめへフォーカスを移す
 */
(function () {
  'use strict';

  var TRAFFIC_STORAGE_KEY = 'uh_traffic';

  // エラーのまとめへ移動（読み上げソフトにも伝わる）
  var alertBox = document.getElementById('form-alert');
  if (alertBox) {
    alertBox.focus();
  }

  // 広告パラメータを hidden 項目へ
  var traffic = readTraffic();
  document.querySelectorAll('.js-traffic').forEach(function (input) {
    input.value = traffic;
  });

  document.querySelectorAll('.js-form').forEach(function (form) {
    var submitting = false;
    var actionInput = form.querySelector('.js-action');
    var tokenInput = form.querySelector('.js-recaptcha-token');
    var statusBox = form.querySelector('.js-status');

    form.addEventListener('submit', function (event) {
      if (submitting) {
        event.preventDefault();
        return;
      }

      var submitter = event.submitter;
      var action = submitter && submitter.name === 'action' ? submitter.value : '';
      if (actionInput) {
        actionInput.value = action;
      }

      var siteKey = form.dataset.recaptchaKey;
      submitting = true;
      setBusy(form, submitter, true);

      // reCAPTCHA：「送信する」のときだけトークンを取ってから送る
      if (siteKey && action === 'send') {
        event.preventDefault();
        if (!window.grecaptcha) {
          fail('送信の確認に必要な機能を読み込めませんでした。広告ブロックなどの機能をオフにして、ページを再読み込みしてください。');
          return;
        }
        window.grecaptcha.ready(function () {
          window.grecaptcha
            .execute(siteKey, { action: form.dataset.recaptchaAction })
            .then(function (token) {
              tokenInput.value = token;
              form.submit(); // 押したボタンの値は actionInput で送る
            })
            .catch(function () {
              fail('送信を確認できませんでした。お手数ですが、もう一度「送信する」を押してください。');
            });
        });
      }

      function fail(message) {
        submitting = false;
        setBusy(form, submitter, false);
        if (statusBox) {
          statusBox.textContent = message;
          statusBox.classList.remove('u-visually-hidden');
          statusBox.classList.add('form-status');
        }
      }
    });

    // 「戻る」で戻ってきたとき（キャッシュから表示）に状態を元に戻す
    window.addEventListener('pageshow', function () {
      submitting = false;
      if (actionInput) {
        actionInput.value = '';
      }
      setBusy(form, null, false);
    });
  });

  /**
   * ボタンを押せない見た目にし、押したボタンの文字を「送信中…」にする。
   * disabled にすると押したボタンの値が送られないため、aria-disabled とクラスで表現する。
   */
  function setBusy(form, submitter, busy) {
    form.querySelectorAll('button[type="submit"]').forEach(function (button) {
      button.setAttribute('aria-disabled', busy ? 'true' : 'false');
      button.classList.toggle('is-busy', busy);
      if (!button.dataset.label) {
        button.dataset.label = button.textContent;
      }
      button.textContent = busy && button === submitter && submitter.value === 'send'
        ? '送信中…'
        : button.dataset.label;
    });
  }

  /** main.js が保存した広告パラメータ（90日で期限切れ）を取り出す */
  function readTraffic() {
    try {
      var saved = JSON.parse(localStorage.getItem(TRAFFIC_STORAGE_KEY) || 'null');
      if (saved && saved.expires > Date.now()) {
        return saved.query;
      }
    } catch (e) {
      // 保存できない環境では何もしない
    }
    return '';
  }
})();
