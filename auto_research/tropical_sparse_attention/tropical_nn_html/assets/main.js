/* ===========================================================
 *  Tropical Neural Network Site — Shared Runtime
 *  - KaTeX auto-render for $...$ and $$...$$
 *  - SVG <foreignObject> LaTeX rendering
 *  - TOC active highlight via IntersectionObserver
 *  - Mobile menu toggle, smooth-scroll, copy-code
 * =========================================================== */
(function () {
  "use strict";

  // ---------- KaTeX auto-render ----------
  function renderKatex(root) {
    if (typeof window.renderMathInElement !== "function") return;
    try {
      window.renderMathInElement(root || document.body, {
        delimiters: [
          { left: "$$", right: "$$", display: true },
          { left: "\\[", right: "\\]", display: true },
          { left: "$", right: "$", display: false },
          { left: "\\(", right: "\\)", display: false },
        ],
        throwOnError: false,
        strict: false,
        trust: true,
        macros: {
          "\\T": "\\mathbb{T}",
          "\\R": "\\mathbb{R}",
          "\\N": "\\mathbb{N}",
          "\\E": "\\mathbb{E}",
          "\\maxplus": "\\oplus",
          "\\minplus": "\\oplus^{\\min}",
          "\\softmax": "\\operatorname{softmax}",
          "\\argmax": "\\operatorname*{arg\\,max}",
          "\\argmin": "\\operatorname*{arg\\,min}",
          "\\trop": "\\mathrm{Trop}",
        },
      });
    } catch (e) {
      console.warn("KaTeX render error:", e);
    }
  }

  // Render math inside any <foreignObject> children of inline SVGs
  function renderSvgMath() {
    document.querySelectorAll("svg foreignObject").forEach((fo) => {
      renderKatex(fo);
    });
  }

  // ---------- SVG <text> with $...$ → <foreignObject> auto-conversion ----------
  // CRITICAL: must run BEFORE renderKatex(document.body), otherwise KaTeX
  // auto-render will eat the `$` markers inside <text> nodes (where it cannot
  // actually render), leaving labels empty/broken.
  function convertSvgTextLatex() {
    var NS_SVG = "http://www.w3.org/2000/svg";
    var NS_XHTML = "http://www.w3.org/1999/xhtml";
    var DOLLAR_RE = /\$[^$\n]+\$/;
    var CJK_RE = /[\u3000-\u303f\u3400-\u4dbf\u4e00-\u9fff\uff00-\uffef]/;

    var nodes = Array.prototype.slice.call(
      document.querySelectorAll("svg text"),
    );
    nodes.forEach(function (textEl) {
      // already inside a foreignObject? skip (defensive)
      if (textEl.closest && textEl.closest("foreignObject")) return;
      var content = (textEl.textContent || "").replace(/\s+/g, " ").trim();
      if (!content || !DOLLAR_RE.test(content)) return;

      var x = parseFloat(textEl.getAttribute("x") || "0") || 0;
      var y = parseFloat(textEl.getAttribute("y") || "0") || 0;
      var anchor = textEl.getAttribute("text-anchor") || "start";
      var fontSize =
        parseFloat(textEl.getAttribute("font-size") || "") ||
        parseFloat(window.getComputedStyle(textEl).fontSize || "12") ||
        12;
      var fill =
        textEl.getAttribute("fill") ||
        window.getComputedStyle(textEl).fill ||
        "currentColor";
      var fontWeight =
        textEl.getAttribute("font-weight") ||
        window.getComputedStyle(textEl).fontWeight ||
        "normal";
      var fontFamily =
        textEl.getAttribute("font-family") ||
        window.getComputedStyle(textEl).fontFamily ||
        "inherit";
      var fontStyle = textEl.getAttribute("font-style") || "normal";
      var transform = textEl.getAttribute("transform");

      // width estimate (CJK ≈ 1·fs, ASCII ≈ 0.62·fs) + padding
      var w = 0;
      for (var i = 0; i < content.length; i++) {
        w += CJK_RE.test(content.charAt(i)) ? fontSize : fontSize * 0.62;
      }
      w = Math.max(w + fontSize * 1.5, fontSize * 4);
      var h = fontSize * 1.9;

      var foX = x;
      if (anchor === "middle") foX = x - w / 2;
      else if (anchor === "end") foX = x - w;
      var foY = y - fontSize * 0.95;

      var fo = document.createElementNS(NS_SVG, "foreignObject");
      fo.setAttribute("x", foX.toFixed(2));
      fo.setAttribute("y", foY.toFixed(2));
      fo.setAttribute("width", w.toFixed(2));
      fo.setAttribute("height", h.toFixed(2));
      fo.setAttribute("overflow", "visible");
      if (transform) fo.setAttribute("transform", transform);

      var justify =
        anchor === "middle"
          ? "center"
          : anchor === "end"
            ? "flex-end"
            : "flex-start";

      var div = document.createElementNS(NS_XHTML, "div");
      div.setAttribute("xmlns", NS_XHTML);
      div.setAttribute(
        "style",
        "display:flex;align-items:center;justify-content:" +
          justify +
          ";width:100%;height:100%;" +
          "font-size:" +
          fontSize +
          "px;color:" +
          fill +
          ";font-family:" +
          fontFamily.replace(/[\"']/g, "") +
          ";font-weight:" +
          fontWeight +
          ";font-style:" +
          fontStyle +
          ";line-height:1;white-space:nowrap;",
      );
      div.textContent = content;
      fo.appendChild(div);
      textEl.parentNode.replaceChild(fo, textEl);
    });
  }

  // ---------- TOC active highlight ----------
  function initTocObserver() {
    var headings = Array.prototype.slice.call(
      document.querySelectorAll("main h2[id], main h3[id]"),
    );
    if (!headings.length) return;

    var tocLinks = Array.prototype.slice.call(
      document.querySelectorAll('.toc a[href^="#"]'),
    );
    var linkMap = {};
    tocLinks.forEach(function (a) {
      var id = a.getAttribute("href").slice(1);
      linkMap[id] = a;
    });

    var visible = new Set();
    var io = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          var id = entry.target.id;
          if (entry.isIntersecting) visible.add(id);
          else visible.delete(id);
        });
        tocLinks.forEach(function (a) {
          a.classList.remove("active");
        });
        // pick the topmost visible heading
        var top = headings.find(function (h) {
          return visible.has(h.id);
        });
        if (top && linkMap[top.id]) linkMap[top.id].classList.add("active");
      },
      { rootMargin: "-80px 0px -70% 0px", threshold: [0, 1] },
    );

    headings.forEach(function (h) {
      io.observe(h);
    });
  }

  // ---------- Mobile menu toggle ----------
  function initMenuToggle() {
    var btn = document.querySelector(".menu-toggle");
    var sidebar = document.querySelector(".sidebar");
    if (!btn || !sidebar) return;
    btn.addEventListener("click", function () {
      sidebar.classList.toggle("open");
      btn.classList.toggle("active");
      document.body.classList.toggle("sidebar-open");
    });
    // close when clicking a TOC link (mobile)
    sidebar.addEventListener("click", function (e) {
      if (e.target.tagName === "A" && window.innerWidth <= 1024) {
        sidebar.classList.remove("open");
        btn.classList.remove("active");
        document.body.classList.remove("sidebar-open");
      }
    });
  }

  // ---------- Smooth scroll for in-page anchors ----------
  function initSmoothScroll() {
    document.querySelectorAll('a[href^="#"]').forEach(function (a) {
      a.addEventListener("click", function (e) {
        var id = a.getAttribute("href").slice(1);
        if (!id) return;
        var t = document.getElementById(id);
        if (!t) return;
        e.preventDefault();
        t.scrollIntoView({ behavior: "smooth", block: "start" });
        history.replaceState(null, "", "#" + id);
      });
    });
  }

  // ---------- Copy code button ----------
  function initCopyButtons() {
    document.querySelectorAll("pre > code").forEach(function (code) {
      var pre = code.parentElement;
      if (pre.querySelector(".copy-btn")) return;
      var btn = document.createElement("button");
      btn.className = "copy-btn";
      btn.type = "button";
      btn.textContent = "Copy";
      btn.addEventListener("click", function () {
        navigator.clipboard
          .writeText(code.innerText)
          .then(function () {
            btn.textContent = "Copied";
            setTimeout(function () {
              btn.textContent = "Copy";
            }, 1500);
          })
          .catch(function () {
            btn.textContent = "Failed";
          });
      });
      pre.appendChild(btn);
    });
  }

  // ---------- Init ----------
  // CRITICAL ORDER:
  //   1. convertSvgTextLatex()  — turn <text>$..$</text> into <foreignObject>+<div>
  //   2. renderKatex(body)      — KaTeX auto-render then sees real HTML nodes
  //   3. renderSvgMath()        — fallback for any hand-written foreignObject
  function init() {
    convertSvgTextLatex();
    renderKatex(document.body);
    renderSvgMath();
    initTocObserver();
    initMenuToggle();
    initSmoothScroll();
    initCopyButtons();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", init);
  } else {
    init();
  }

  // Expose for dynamic content
  window.TropicalSite = {
    renderKatex: renderKatex,
    renderSvgMath: renderSvgMath,
    convertSvgTextLatex: convertSvgTextLatex,
  };
})();
