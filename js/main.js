/**
 * LP用スクリプト
 * 1. 広告パラメータ（utm_〇〇・gclid・fbclid など）を保存する
 *    フォームへ移動するとURLのパラメータが消えるため、ブラウザに90日保存し、
 *    js/form.js がフォームの hidden 項目に入れる（通知メールに「流入元」として載る）。
 * 2. 画面下の追従ボタンの表示・非表示
 *    data-hide-fixed-cta が付いた要素（FVのボタン・下部の申込欄・フッター）が
 *    見えている間は、同じボタンが重ならないように隠す。
 */
(function () {
  'use strict';

  /* ---------- 1. 広告パラメータの保存 ---------- */
  var TRAFFIC_KEYS = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_term', 'utm_content', 'gclid', 'gbraid', 'wbraid', 'fbclid'];
  var TRAFFIC_STORAGE_KEY = 'uh_traffic';
  var TRAFFIC_DAYS = 90;

  var params = new URLSearchParams(location.search);
  var found = new URLSearchParams();
  TRAFFIC_KEYS.forEach(function (key) {
    if (params.has(key)) {
      found.set(key, params.get(key).slice(0, 200));
    }
  });
  if (found.toString() !== '') {
    try {
      localStorage.setItem(TRAFFIC_STORAGE_KEY, JSON.stringify({
        query: found.toString(),
        expires: Date.now() + TRAFFIC_DAYS * 24 * 60 * 60 * 1000
      }));
    } catch (e) {
      // 保存できない環境（プライベートブラウズなど）では何もしない
    }
  }

  /* ---------- 2. 追従ボタン ---------- */
  var fixedCta = document.querySelector('.fixed-cta');
  var targets = document.querySelectorAll('[data-hide-fixed-cta]');

  if (!fixedCta || !targets.length || !('IntersectionObserver' in window)) {
    return; // 非対応ブラウザでは常に表示
  }

  var visible = new Set();
  var observer = new IntersectionObserver(function (entries) {
    entries.forEach(function (entry) {
      if (entry.isIntersecting) {
        visible.add(entry.target);
      } else {
        visible.delete(entry.target);
      }
    });
    fixedCta.classList.toggle('is-hidden', visible.size > 0);
  });

  targets.forEach(function (el) {
    observer.observe(el);
  });
})();
