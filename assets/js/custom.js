(function() {
  'use strict';

  // === 스크롤 프로그레스 바 ===
  function initProgressBar() {
    const body = document.querySelector('.lab-body');
    const bar = document.getElementById('readingProgress');
    if (!body || !bar) return;
    let frame = 0;
    function update() {
      frame = 0;
      if (document.hidden) return;
      const bounds = body.getBoundingClientRect();
      if (!bounds.height || bounds.top >= innerHeight) return;
      const percent = Math.min(100, Math.max(0, (innerHeight - bounds.top) / bounds.height * 100));
      bar.style.width = percent + '%';
    }
    function schedule() {
      if (!frame) frame = requestAnimationFrame(update);
    }
    window.addEventListener('scroll', schedule, {passive: true});
    window.addEventListener('resize', schedule);
    document.addEventListener('visibilitychange', schedule);
    new ResizeObserver(schedule).observe(body);
    schedule();
  }

  function initEditorialLinks() {
    document.querySelectorAll('.page__meta-readtime').forEach(element => {
      const label = element.lastChild;
      if (label && label.nodeType === Node.TEXT_NODE) {
        label.textContent = label.textContent.replace(/(\d+) minutes? read/, '$1분 읽기');
      }
    });
    const topic = document.querySelector('.greedy-nav a[href="' + location.pathname + '"]');
    if (topic) topic.setAttribute('aria-current', 'page');
    const toggle = document.querySelector('.lab-toc-toggle');
    if (toggle) {
      toggle.addEventListener('click', () => {
        toggle.setAttribute('aria-expanded', String(toggle.getAttribute('aria-expanded') !== 'true'));
      });
      document.querySelector('#lab-toc').addEventListener('click', event => {
        if (event.target.closest('a')) toggle.setAttribute('aria-expanded', 'false');
      });
    }
  }

  // === Back-to-top 버튼 ===
  function initBackToTop() {
    var btn = document.getElementById('backToTop');
    if (!btn) return;

    var sentinel = document.createElement('div');
    sentinel.style.height = '1px';
    document.body.prepend(sentinel);

    var observer = new IntersectionObserver(function(entries) {
      entries.forEach(function(entry) {
        btn.classList.toggle('is-visible', !entry.isIntersecting);
      });
    }, {
      rootMargin: '300px 0px 0px 0px'
    });

    observer.observe(sentinel);

    btn.addEventListener('click', function() {
      window.scrollTo({ top: 0, behavior: 'smooth' });
    });
  }

  // === 코드 블록 복사 버튼 ===
  function initCodeCopyButtons() {
    document.querySelectorAll('div.highlighter-rouge, figure.highlight').forEach(function(block) {
      var btn = document.createElement('button');
      btn.className = 'code-copy-btn';
      btn.textContent = '복사';
      btn.setAttribute('aria-label', '코드 복사');
      block.appendChild(btn);

      btn.addEventListener('click', function() {
        var code = block.querySelector('code');
        if (!code) return;

        var text = code.innerText;

        if (navigator.clipboard && window.isSecureContext) {
          navigator.clipboard.writeText(text).then(function() {
            btn.textContent = '완료!';
            setTimeout(function() { btn.textContent = '복사'; }, 2000);
          }).catch(function() {
            fallbackCopy(text, btn);
          });
        } else {
          fallbackCopy(text, btn);
        }
      });
    });
  }

  function fallbackCopy(text, btn) {
    var textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    try {
      document.execCommand('copy');
      btn.textContent = '완료!';
      setTimeout(function() { btn.textContent = '복사'; }, 2000);
    } catch (e) {
      btn.textContent = '실패';
    }
    document.body.removeChild(textarea);
  }

  // === 이미지 라이트박스 ===
  function initLightbox() {
    var overlay = document.getElementById('lightbox');
    var lightboxImg = document.getElementById('lightboxImg');
    if (!overlay || !lightboxImg) return;

    document.querySelectorAll('.page__content img:not(.author__avatar)').forEach(function(img) {
      img.addEventListener('click', function() {
        lightboxImg.src = this.src;
        lightboxImg.alt = this.alt;
        overlay.classList.add('is-open');
        document.body.style.overflow = 'hidden';
      });
    });

    overlay.addEventListener('click', closeLightbox);
  }

  function closeLightbox() {
    var overlay = document.getElementById('lightbox');
    if (!overlay) return;
    overlay.classList.remove('is-open');
    document.body.style.overflow = '';
  }

  // === `/` 키 검색 포커스 ===
  function initSearchShortcut() {
    const input = document.querySelector('.search-input');
    const panel = document.querySelector('.search-content');
    const toggle = document.querySelector('.search__toggle');
    const results = document.querySelector('#results');
    const index = document.querySelector('#lab-search-index');
    if (!input || !panel || !toggle || !results || !index) return;
    input.placeholder = '검색어를 입력하세요';
    let posts = null;
    let loading = null;
    let restoreFocus = toggle;
    input.setAttribute('aria-label', '블로그 검색');
    toggle.setAttribute('aria-label', '검색');
    const visible = () => panel.classList.contains('is--visible');
    const render = () => {
      const terms = input.value.toLowerCase().trim().split(/\s+/).filter(Boolean);
      results.replaceChildren();
      if (!terms.length) return;
      if (!posts) {
        results.textContent = '검색 중…';
        if (!loading) {
          loading = fetch(JSON.parse(index.textContent)).then(response => {
            if (!response.ok) throw new Error('search index');
            return response.json();
          }).then(data => { posts = data; render(); }).catch(() => {
            loading = null;
            results.textContent = '검색 목록을 불러오지 못했습니다. 다시 입력해 주세요.';
          });
        }
        return;
      }
      for (const post of posts) {
        const text = [post.title, post.topic, post.summary, post.body].join(' ').toLowerCase();
        if (!terms.every(term => text.includes(term))) continue;
        const entry = document.createElement('article');
        entry.className = 'archive__item';
        const topic = document.createElement('span');
        topic.className = 'search-topic';
        topic.textContent = post.topic;
        const heading = document.createElement('h2');
        heading.className = 'archive__item-title';
        const link = document.createElement('a');
        link.href = post.url;
        link.textContent = post.title;
        heading.append(link);
        const summary = document.createElement('p');
        summary.className = 'archive__item-excerpt';
        summary.textContent = post.summary;
        entry.append(topic, heading, summary);
        results.append(entry);
      }
      if (!results.childElementCount) {
        const message = document.createElement('p');
        message.className = 'search-empty';
        message.textContent = '검색 결과가 없습니다. 다른 검색어로 다시 시도해 보세요. ';
        const clear = document.createElement('button');
        clear.type = 'button';
        clear.textContent = '검색어 지우기';
        clear.onclick = () => { input.value = ''; render(); input.focus(); };
        message.append(clear);
        results.append(message);
      }
    };
    input.addEventListener('input', render);
    toggle.addEventListener('click', () => {
      if (visible()) input.focus();
      else {
        restoreFocus.focus();
        setTimeout(() => { if (!visible()) restoreFocus.focus(); }, 450);
      }
    });
    document.addEventListener('keydown', event => {
      if (event.key === 'Escape' && visible()) {
        event.preventDefault();
        toggle.click();
        restoreFocus.focus();
        return;
      }
      if (event.key !== '/' || event.ctrlKey || event.metaKey || event.altKey ||
          event.target.closest('input,textarea,select,[contenteditable="true"]')) return;
      event.preventDefault();
      if (!visible()) {
        restoreFocus = document.activeElement === document.body ? toggle : document.activeElement;
        toggle.click();
      }
      input.focus();
    });
  }

  // === Esc 닫기 통합 ===
  function initEscClose() {
    document.addEventListener('keydown', function(e) {
      if (e.key !== 'Escape') return;

      var lightbox = document.getElementById('lightbox');
      if (lightbox && lightbox.classList.contains('is-open')) {
        closeLightbox();
        return;
      }

      var searchInput = document.querySelector('input[type="search"]:focus');
      if (searchInput) searchInput.blur();
    });
  }

  // === 초기화 ===
  document.addEventListener('DOMContentLoaded', function() {
    initProgressBar();
    initEditorialLinks();
    initBackToTop();
    initCodeCopyButtons();
    initLightbox();
    initSearchShortcut();
    initEscClose();
  });
})();
