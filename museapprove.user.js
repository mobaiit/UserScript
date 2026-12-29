// ==UserScript==
// @name         Muse自动确认
// @namespace    https://muse.ai/
// @version      1.3.0
// @description  自动点击 Muse 权限审核卡片的「允许一次」或「总是允许此站点」，支持关键词过滤、队列连续处理与暂停开关，侧边悬浮可拖动，松手自动吸附左右边缘，闲置收进边缘、悬停滑出
// @author       zuoliang
// @match        *://muse.ai/*
// @match        *://*.muse.ai/*
// @run-at       document-idle
// @grant        none
// @updateURL    https://raw.githubusercontent.com/mobaiit/UserScript/master/museapprove.user.js
// @downloadURL  https://raw.githubusercontent.com/mobaiit/UserScript/master/museapprove.user.js
// @supportURL   https://github.com/mobaiit/UserScript/issues
// @license      MIT
// ==/UserScript==

(function () {
  'use strict';

  const CONFIG = {
    // 'once' = 优先点「允许一次」(主按钮)；'always' = 优先点「总是允许此站点」，没有则退回「允许一次」
    mode: 'once',

    // 关键词过滤（匹配卡片内文本，含域名/端口）：
    // - 留空数组 [] 表示全部自动同意
    // - ONLY_KEYWORDS 非空时，只自动同意包含任一关键词的申请
    // - BLOCK_KEYWORDS 命中任一关键词时跳过，交给你手动处理
    ONLY_KEYWORDS: [],
    BLOCK_KEYWORDS: [],

    appearDelayMs: 800,   // 卡片出现后等待多久再点（避开动画与误触）
    cooldownMs: 1200,     // 两次点击之间的最小间隔（连续多条审核排队处理）
    scanIntervalMs: 1000, // 兜底轮询间隔（防止 SPA 局部更新漏掉 MutationObserver）
    autoCollapseMs: 3000, // 侧边小窗口闲置多久后自动收进边缘（悬停滑出）
  };

  const CLICKED_ATTR = 'data-tm-muse-approved';
  const firstSeenAt = new WeakMap();
  let lastClickAt = 0;
  let approvedCount = 0;
  let enabled = true;
  let badgeEl = null;
  let badgeCollapsed = false;
  let collapseTimer = null;
  let badgeSide = 'right';
  let badgeY = null;
  try {
    const saved = JSON.parse(localStorage.getItem('museApproveBadgePos') || 'null');
    if (saved && (saved.side === 'left' || saved.side === 'right')) { badgeSide = saved.side; badgeY = saved.y; }
  } catch (e) { /* ignore */ }

  function log(...args) {
    console.info('[Muse自动确认]', ...args);
  }

  function createBadge() {
    if (badgeEl || !document.body) return;
    badgeEl = document.createElement('button');
    badgeEl.type = 'button';
    badgeEl.title = '点击切换 自动确认 开/关（Muse 权限申请）';
    Object.assign(badgeEl.style, {
      position: 'fixed',
      right: '0',
      top: '50%',
      transform: 'translateY(-50%)',
      transition: 'transform .15s ease, opacity .15s ease, left .2s ease, right .2s ease, top .2s ease',
      zIndex: '2147483647',
      padding: '8px 12px',
      borderRadius: '10px 0 0 10px',
      touchAction: 'none',
      cursor: 'grab',
      border: '1px solid rgba(0,0,0,0.15)',
      fontSize: '12px',
      lineHeight: '1.4',
      boxShadow: '0 2px 8px rgba(0,0,0,0.12)',
      userSelect: 'none',
    });
    badgeEl.addEventListener('click', () => {
      if (badgeEl.dataset.justDragged) { delete badgeEl.dataset.justDragged; return; }
      if (badgeCollapsed) { expandBadge(); return; } // 收起状态点一下只展开，不切换开关
      enabled = !enabled;
      renderBadge();
      log(enabled ? '已开启自动确认' : '已暂停自动确认');
      if (enabled) scan();
      scheduleCollapse();
    });
    badgeEl.addEventListener('mouseenter', expandBadge);
    badgeEl.addEventListener('mouseleave', () => { clearTimeout(collapseTimer); collapseTimer = setTimeout(() => { badgeCollapsed = true; renderBadge(); }, 150); }); // 移走立刻收起
    // 拖动：按住拖，松手自动吸附到最近的左右边缘，位置记住
    let drag = null;
    badgeEl.addEventListener('pointerdown', (e) => {
      drag = { x: e.clientX, y: e.clientY, moved: false };
      badgeEl.setPointerCapture(e.pointerId);
    });
    badgeEl.addEventListener('pointermove', (e) => {
      if (!drag) return;
      if (Math.abs(e.clientX - drag.x) + Math.abs(e.clientY - drag.y) > 4) drag.moved = true;
      if (!drag.moved) return;
      clearTimeout(collapseTimer);
      badgeCollapsed = false;
      badgeEl.style.transition = 'none';
      badgeEl.style.left = `${e.clientX - badgeEl.offsetWidth / 2}px`;
      badgeEl.style.right = 'auto';
      badgeEl.style.top = `${e.clientY}px`;
      badgeEl.style.transform = 'translateY(-50%)';
      badgeEl.style.borderRadius = '10px';
      renderBadgeText();
    });
    badgeEl.addEventListener('pointerup', (e) => {
      if (!drag) return;
      const wasDrag = drag.moved;
      drag = null;
      if (!wasDrag) return;
      badgeSide = e.clientX < window.innerWidth / 2 ? 'left' : 'right';
      badgeY = Math.max(40, Math.min(window.innerHeight - 40, e.clientY));
      try { localStorage.setItem('museApproveBadgePos', JSON.stringify({ side: badgeSide, y: badgeY })); } catch (err) { /* ignore */ }
      badgeEl.style.transition = '';
      badgeEl.dataset.justDragged = '1';
      renderBadge();
      scheduleCollapse();
    });
    document.body.appendChild(badgeEl);
    renderBadge();
    scheduleCollapse();
  }

  function expandBadge() {
    clearTimeout(collapseTimer);
    if (!badgeCollapsed) return;
    badgeCollapsed = false;
    renderBadge();
  }

  function scheduleCollapse() {
    clearTimeout(collapseTimer);
    collapseTimer = setTimeout(() => {
      badgeCollapsed = true;
      renderBadge();
    }, CONFIG.autoCollapseMs);
  }

  function renderBadgeText() {
    badgeEl.textContent = badgeCollapsed
      ? (enabled ? '✓ 自动确认' : '⏸ 已暂停')
      : (enabled ? `Muse 自动确认：开（已批 ${approvedCount}）` : 'Muse 自动确认：已暂停');
  }

  function renderBadge() {
    if (!badgeEl) return;
    renderBadgeText();
    badgeEl.style.top = badgeY ? `${badgeY}px` : '50%';
    if (badgeSide === 'left') {
      badgeEl.style.left = '0';
      badgeEl.style.right = 'auto';
      badgeEl.style.borderRadius = '0 10px 10px 0';
      badgeEl.style.transform = badgeCollapsed
        ? 'translateY(-50%) translateX(calc(-100% + 22px))'
        : 'translateY(-50%)';
    } else {
      badgeEl.style.right = '0';
      badgeEl.style.left = 'auto';
      badgeEl.style.borderRadius = '10px 0 0 10px';
      badgeEl.style.transform = badgeCollapsed
        ? 'translateY(-50%) translateX(calc(100% - 22px))'
        : 'translateY(-50%)';
    }
    badgeEl.style.opacity = badgeCollapsed ? '0.8' : '1';
    badgeEl.style.background = enabled ? '#e8f5e9' : '#f5f5f5';
    badgeEl.style.color = enabled ? '#1b5e20' : '#616161';
  }

  function findCards() {
    // 优先用官方预留的 data 属性定位；同时兼容按按钮文本查找
    const candidates = Array.from(
      document.querySelectorAll('button[data-hatch-approval-primary-action="true"]')
    );

    if (candidates.length === 0) {
      for (const btn of document.querySelectorAll('button')) {
        const text = (btn.textContent || '').trim();
        if (text === '允许一次') candidates.push(btn);
      }
    }
    return candidates;
  }

  function getCardRoot(btn) {
    return (
      btn.closest('div[style*="--hatch-approval-fade"]') ||
      btn.parentElement?.parentElement?.parentElement ||
      btn
    );
  }

  function pickButton(btn) {
    const cardRoot = getCardRoot(btn);
    const buttons = Array.from(cardRoot.querySelectorAll('button')).filter(
      (b) => !b.disabled && (b.textContent || '').trim() !== ''
    );

    if (CONFIG.mode === 'always') {
      const alwaysBtn = buttons.find((b) =>
        /总是允许|始终允许/.test((b.textContent || '').trim())
      );
      if (alwaysBtn) return { button: alwaysBtn, cardRoot };
    }

    const primary =
      cardRoot.querySelector('button[data-hatch-approval-primary-action="true"]') || btn;
    return { button: primary, cardRoot };
  }

  function isReady(btn) {
    if (btn.disabled || btn.hasAttribute(CLICKED_ATTR)) return false;
    if (btn.getAttribute('aria-disabled') === 'true') return false;

    const cardRoot = getCardRoot(btn);
    const style = getComputedStyle(cardRoot);
    const fade = parseFloat(style.getPropertyValue('--hatch-approval-actions-fade'));
    if (!Number.isNaN(fade) && fade < 0.99) return false;

    if (btn.getClientRects().length === 0) return false;
    return true;
  }

  function scan() {
    if (!enabled) return;
    const now = Date.now();
    if (now - lastClickAt < CONFIG.cooldownMs) return;

    for (const btn of findCards()) {
      if (!isReady(btn)) continue;

      const cardRoot = getCardRoot(btn);
      if (!firstSeenAt.has(btn)) firstSeenAt.set(btn, now);
      if (now - firstSeenAt.get(btn) < CONFIG.appearDelayMs) continue;

      const text = cardRoot.innerText || cardRoot.textContent || '';
      if (CONFIG.BLOCK_KEYWORDS.some((kw) => text.includes(kw))) {
        log('命中黑名单关键词，跳过：', text.slice(0, 120));
        btn.setAttribute(CLICKED_ATTR, 'skipped');
        continue;
      }
      if (
        CONFIG.ONLY_KEYWORDS.length > 0 &&
        !CONFIG.ONLY_KEYWORDS.some((kw) => text.includes(kw))
      ) {
        continue;
      }

      const target = pickButton(btn);
      if (!isReady(target.button)) continue;

      target.button.setAttribute(CLICKED_ATTR, '1');
      lastClickAt = now;
      target.button.click();
      approvedCount += 1;
      badgeCollapsed = false;
      renderBadge();
      scheduleCollapse();
      log(`已自动点击「${(target.button.textContent || '').trim()}」（第 ${approvedCount} 次）`);
      break; // 本轮只点一次，下一轮交给冷却与队列推进
    }
  }

  const observer = new MutationObserver(() => {
    scan();
  });

  createBadge();
  if (document.body) {
    observer.observe(document.body, { childList: true, subtree: true, attributes: true });
  }
  setInterval(scan, CONFIG.scanIntervalMs);
  log('脚本已启动，模式：', CONFIG.mode);
})();
