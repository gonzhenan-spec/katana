/* ============================================================
   Anon 主题交互层
   1) 站内链接离场动画（配合 View Transitions 降级）
   2) 卡片进入视口的渐显
   3) 不改动任何主题原有逻辑
   ============================================================ */
(function () {
  "use strict";

  var reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- 1. 离场过渡 ---------- */
  function isInternal(a) {
    if (!a || !a.href) return false;
    if (a.target && a.target !== "_self") return false;
    if (a.hasAttribute("download")) return false;
    if (a.getAttribute("href") === "#" || a.getAttribute("href").startsWith("#")) return false;
    try {
      var u = new URL(a.href, location.href);
      if (u.origin !== location.origin) return false;
      // 排除同页锚点跳转
      if (u.pathname === location.pathname && u.hash) return false;
      return true;
    } catch (e) {
      return false;
    }
  }

  if (!reduceMotion) {
    document.addEventListener("click", function (e) {
      if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      var a = e.target.closest ? e.target.closest("a") : null;
      if (!a || !isInternal(a)) return;

      // 交给 View Transitions 处理的浏览器不重复做
      if (document.startViewTransition && "onpagereveal" in window) return;

      e.preventDefault();
      var href = a.href;
      document.body.classList.add("anon-leaving");
      setTimeout(function () { location.href = href; }, 240);
    }, false);
  }

  /* 从历史返回时清除离场状态（bfcache） */
  window.addEventListener("pageshow", function (ev) {
    if (ev.persisted) document.body.classList.remove("anon-leaving");
  });

  /* ---------- 2. 卡片渐显 ---------- */
  if (!reduceMotion && "IntersectionObserver" in window) {
    var targets = document.querySelectorAll(".recent-post-item, .card-widget, #post, #page");
    if (targets.length) {
      var io = new IntersectionObserver(function (entries) {
        entries.forEach(function (en) {
          if (en.isIntersecting) {
            en.target.style.opacity = "1";
            en.target.style.transform = "none";
            io.unobserve(en.target);
          }
        });
      }, { threshold: 0.06 });

      Array.prototype.forEach.call(targets, function (el, i) {
        // 首屏元素不压暗，避免闪烁
        if (i > 2) {
          el.style.opacity = "0";
          el.style.transform = "translateY(12px)";
          el.style.transition = "opacity .45s ease, transform .45s cubic-bezier(.22,.61,.36,1)";
        }
        io.observe(el);
      });
    }
  }
})();
