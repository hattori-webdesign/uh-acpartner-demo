/**
 * LP用スクリプト
 * 1. 広告パラメータ（utm_〇〇・gclid・fbclid など）を保存する
 *    フォームへ移動するとURLのパラメータが消えるため、ブラウザに90日保存し、
 *    js/form.js がフォームの hidden 項目に入れる（通知メールに「流入元」として載る）。
 * 2. スクロール演出
 *    .u-reveal が画面に入ったら is-visible を付けて表示する（CSSでふわっと出す）。
 *    .js-count の数字は、画面に入ったら 0 から数え上げる。
 *    「視差効果を減らす」設定の人には、動かさずにそのまま表示する。
 * 3. 画面下の追従ボタンの表示・非表示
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

  /* ---------- 2. スクロール演出 ---------- */
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
  var revealTargets = document.querySelectorAll('.u-reveal');
  var countTargets = document.querySelectorAll('.js-count');

  document.documentElement.classList.add('reveal-ready');

  if (reduceMotion || !('IntersectionObserver' in window)) {
    revealTargets.forEach(function (el) { el.classList.add('is-visible'); });
  } else {
    var revealObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          entry.target.classList.add('is-visible');
          revealObserver.unobserve(entry.target); // 1回だけ
        }
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    revealTargets.forEach(function (el) { revealObserver.observe(el); });

    var countObserver = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) {
          countUp(entry.target);
          countObserver.unobserve(entry.target);
        }
      });
    }, { rootMargin: '0px 0px -10% 0px' });
    countTargets.forEach(function (el) {
      el.textContent = '0';
      countObserver.observe(el);
    });
  }

  /** 数字を 0 から data-count の値まで数え上げる（1.4秒、最後はゆっくり） */
  function countUp(el) {
    var target = parseInt(el.dataset.count, 10);
    var duration = 1400;
    var start = null;
    function step(time) {
      if (start === null) { start = time; }
      var progress = Math.min((time - start) / duration, 1);
      var eased = 1 - Math.pow(1 - progress, 3);
      el.textContent = Math.round(target * eased).toLocaleString('ja-JP');
      if (progress < 1) { requestAnimationFrame(step); }
    }
    requestAnimationFrame(step);
  }

  /* ---------- 3. 追従ボタン ---------- */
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
