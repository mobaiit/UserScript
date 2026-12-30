// ==UserScript==
// @name         museapproveplus
// @namespace    https://muse.ai/
// @version      2.0.0
// @description  1.3.1版本的增强版：自动确认 Muse 审批卡，按请求去重；优先选择长期允许选项，菜单不可用时按规则回退，结账类审批不处理；带暂停开关与关键词过滤。
// @author       mobaiit
// @match        https://muse.ai/*
// @match        https://*.muse.ai/*
// @noframes
// @grant        none
// @run-at       document-idle
// @updateURL    https://raw.githubusercontent.com/mobaiit/UserScript/master/museapprove.user.js
// @downloadURL  https://raw.githubusercontent.com/mobaiit/UserScript/master/museapprove.user.js
// @supportURL   https://github.com/mobaiit/UserScript/issues
// @license      MIT
// ==/UserScript==

(() => {
  'use strict';

  const version = '2.0.0';

  const CONFIG = {
    // 关键词过滤（匹配卡片内文本，含域名/端口）：
    // - 两个都留空 [] 表示全部自动同意
    // - ONLY_KEYWORDS 非空时，只自动同意包含任一关键词的申请
    // - BLOCK_KEYWORDS 命中任一关键词时跳过，交给你手动处理
    ONLY_KEYWORDS: [],
    BLOCK_KEYWORDS: [],
    autoCollapseMs: 3000, // 侧边开关闲置多久后自动收进边缘（悬停滑出）
  };
  const instance = Symbol.for('muse-approval-helper:v3:running');
  if (document[instance]) return;
  document[instance] = true;
  const cardSelector = '[data-testid="hatch-inline-approval-card"][data-hatch-single-approval="true"]';
  const bannerSelector = '[data-hatch-background-approval-surface="true"]';
  const primarySelector = 'button[data-hatch-approval-primary-action="true"]';
  const triggerSelector = 'button[aria-haspopup="menu"]';
  const menuSelector = '[role="menu"],[role="listbox"]';
  const optionSelector = '[role="menuitem"],[role="option"],button';
  const storeKey = 'muse-approval-helper:v3:decisions';
  const holdKey = 'muse-approval-helper:v3:manual';
  const enabledKey = 'muse-approval-helper:v3:enabled';
  const badgePosKey = 'muse-approval-helper:v3:badge-pos';
  const decisionTTL = 7 * 24 * 60 * 60_000;
  const menuWait = 1800;
  const positionWait = 350;
  const closeWait = 1200;
  const closeDeadline = 4500;
  const retryWait = 15_000;
  const maxPositionAttempts = 3;
  const confirmationWait = 15_000;
  const reviewLabels = /^(review|审核|审阅|審核)$/i;
  const sendLabels = /^(?:send(?: this email)?|发送(?:此邮件|邮件)?)$/i;
  const recipientOnly = /^(?:always allow for this recipient|(?:总是|始终|永远)允许此(?:接收者|收件人))$/i;
  const permanent = /^(?:(?:always (?:allow|permit)|forever allow)(?: (?:this (?:site|website)|for this (?:recipient|site|website|account|conversation|task)))?|(?:总是|始终|永远)(?:允许|授权)(?:此?(?:站点|网站|接收者|收件人|账户|账号|会话|任务))?)$/i;
  const allow = /^(?:allow|approve|allow access(?: to this (?:site|website))?|approve access|允许|允许访问(?:此(?:站点|网站))?|批准)$/i;
  const allowOnce = /^(?:allow once|allow just once|just this once|允许一次|仅允许一次|仅此次允许)$/i;
  const once = /^(?:allow once|allow just once|just this once|allow for this (?:scheduled task|task|session|conversation|recipient|account)|允许一次|仅允许一次|仅此次允许|(?:此|为此|仅此|本次)项?(?:任务|定时任务|会话|对话)(?:内)?允许|允许此项?(?:任务|定时任务|会话|对话))$/i;
  const inProgress = new Set(['opening_menu', 'awaiting_menu_option', 'awaiting_menu_position',
    'awaiting_menu_close', 'awaiting_position']);
  const requests = new Map();
  const storedAt = new Map();
  let review = null;
  let activeRequest = null;
  let timer = null;
  let running = false;
  let helperEnabled = true;
  try { helperEnabled = localStorage.getItem(enabledKey) !== '0'; } catch { /* default on */ }
  let approvedCount = 0;
  let badgeEl = null;
  let badgeCollapsed = false;
  let collapseTimer = null;
  let badgeSide = 'right';
  let badgeY = null;
  try {
    const saved = JSON.parse(localStorage.getItem(badgePosKey) || 'null');
    if (saved && (saved.side === 'left' || saved.side === 'right')) { badgeSide = saved.side; badgeY = saved.y; }
  } catch { /* ignore */ }

  // Card trace owns its state and only consumes observations. No return value is used by the helper.
  const cardTrace = (() => {
    try {
      const prefix = '[Muse approval card trace] ';
      const validId = /^[A-Za-z0-9][A-Za-z0-9_-]{0,159}$/;
      const maxCards = 512;
      const maxEvents = 256;
      const cards = new Map();
      const seen = new Set();
      let visiblePending = new Set();
      let events = [];
      let flushPending = false;
      const localResults = new Map([
        ['submitted', 'waiting'],
        ['waiting_for_result', 'waiting'],
        ['submission_unconfirmed', 'unconfirmed'],
        ['manual_hold', 'manual_hold'],
        ['awaiting_manual', 'awaiting_manual'],
        ['ambiguous_menu_trigger', 'ambiguous_menu_trigger'],
        ['ambiguous_menu', 'ambiguous_menu'],
        ['menu_not_found', 'menu_not_found'],
        ['menu_open_failed', 'menu_open_failed'],
        ['menu_close_blocked', 'menu_close_blocked'],
      ]);

      function record(id, stage, result, repeat = false) {
        const entry = cards.get(id);
        if (!entry || (!repeat && entry.stages[stage] === result)) return;
        if (events.length === maxEvents) return;
        events.push({approvalId: id, stage, pageMs: Date.now(), monoMs: performance.now(), result});
        entry.stages[stage] = result;
      }

      function first(card, approval) {
        const id = approval?.approvalId ??
          (card.getAttribute('data-approval-id') || card.getAttribute('data-hatch-approval-id'));
        if (typeof id !== 'string' || !validId.test(id)) return;
        if (approval && approval.status !== 'pending') {
          record(id, 'result', 'inactive');
          visiblePending.delete(id);
          return;
        }
        if (!cards.has(id)) {
          if (cards.size === maxCards) {
            const oldest = cards.keys().next().value;
            cards.delete(oldest);
            seen.delete(oldest);
            visiblePending.delete(oldest);
          }
          cards.set(id, {stages: Object.create(null), position: Object.create(null)});
        }
        seen.add(id);
        record(id, 'first_seen', 'visible');
        if (!approval) record(id, 'match', 'unmatched');
      }

      function positioned(id, role, result, state) {
        const entry = cards.get(id);
        if (!entry) return;
        if (result === 'ready' || result === 'blocked') {
          delete entry.position[role];
          record(id, 'position', role + '_' + result);
          return;
        }
        const current = state.position;
        const previous = entry.position[role];
        if (!current?.attempts || (previous?.current === current && previous.attempts === current.attempts)) return;
        entry.position[role] = {current, attempts: current.attempts};
        record(id, 'position', role + '_attempt', true);
      }

      function optionObserved(id, option) {
        record(id, 'menu_option', option ? 'selected' : option === undefined ? 'ambiguous' : 'missing');
      }

      function outcome(id, status) {
        const result = localResults.get(status);
        if (result) record(id, 'result', result);
      }

      function flushLater() {
        if (flushPending || !events.length) return;
        try {
          setTimeout(() => {
            flushPending = false;
            const batch = events;
            events = [];
            try {
              for (const event of batch) console.debug(prefix + JSON.stringify(event));
            } catch {
              // A failed batch is dropped without retry or diagnostic output.
            }
          }, 0);
          flushPending = true;
        } catch {
          events = [];
        }
      }

      function finish() {
        for (const id of visiblePending) {
          if (!seen.has(id)) record(id, 'result', 'not_visible');
        }
        visiblePending = new Set(seen);
        flushLater();
      }

      return {start: () => seen.clear(), first, record, positioned, optionObserved, outcome, finish, flushLater};
    } catch {
      return null;
    }
  })();

  function observeCardTrace(method, ...args) {
    try {
      cardTrace?.[method](...args);
    } catch {
      // A broken sampler must never influence approval or status reporting.
    }
  }

  function label(el) {
    return (el.innerText || el.getAttribute('aria-label') || '').replace(/\s+/g, ' ').trim();
  }

  function visible(el) {
    if (!el?.isConnected || el.closest('[hidden],[inert],[aria-hidden="true"]')) return false;
    const rect = el.getBoundingClientRect();
    return rect.width > 0 && rect.height > 0 && getComputedStyle(el).visibility === 'visible';
  }

  function enabled(el) {
    return visible(el) && !el.closest(':disabled,[aria-disabled="true"],[data-disabled]');
  }

  function hit(el) {
    if (!enabled(el)) return false;
    const {left, top, width, height} = el.getBoundingClientRect();
    const x1 = Math.max(0, left);
    const x2 = Math.min(document.documentElement.clientWidth, left + width);
    const y1 = Math.max(0, top);
    const y2 = Math.min(document.documentElement.clientHeight, top + height);
    if (x2 <= x1 || y2 <= y1) return false;
    for (const fraction of [.5, .25, .75]) {
      const x = x1 + (x2 - x1) * fraction;
      const y = y1 + (y2 - y1) * fraction;
      if (el.contains(document.elementFromPoint(x, y))) return true;
    }
    return false;
  }

  function stateFor(id) {
    if (!requests.has(id)) requests.set(id, {
      menuAttempts: 0, menuSeenAt: null, closing: null, fallback: false,
      next: 0, position: null, lastSeen: Date.now(), manualReason: null,
    });
    const state = requests.get(id);
    state.lastSeen = Date.now();
    return state;
  }

  function approvalFor(card, includeInactive = false) {
    const fiberKey = Object.keys(card).find(key => key.startsWith('__reactFiber$'));
    const ids = ['data-approval-id', 'data-hatch-approval-id']
      .map(key => card.getAttribute(key)).filter(id => id !== null);
    if (ids.some(id => !id.trim() || id !== ids[0])) return null;
    const ownId = ids[0];
    const host = fiberKey && card[fiberKey];
    if (!host) return null;
    let root = host;
    while (root.return) root = root.return;
    const current = root.stateNode?.current === root ? host : host.alternate || host;
    const pending = item => item?.status === 'pending' && item.isActionable !== false && !item.isMalformed
      && !item.browserCheckoutApproval && !item.shopifyCheckoutApproval && !item.stripeLinkCheckoutApproval
      && (item.requestExpiresAtMs == null ||
          (Number.isSafeInteger(item.requestExpiresAtMs) && item.requestExpiresAtMs > Date.now()));
    for (let fiber = current, depth = 0; fiber && depth < 24; depth++, fiber = fiber.return) {
      const props = fiber.memoizedProps;
      const items = Array.isArray(props?.approvals) ? props.approvals : props?.approval ? [props.approval] : [];
      const matches = ownId ? items.filter(item => item?.approvalId === ownId) : items;
      if (matches.length > 1) return null;
      const [candidate] = matches;
      if (typeof candidate?.approvalId === 'string' && candidate.approvalId.trim()) {
        return includeInactive || pending(candidate) ? candidate : null;
      }
    }
    return null;
  }

  function ledger(now, key = storeKey) {
    const records = JSON.parse(localStorage.getItem(key) ?? '[]');
    if (!Array.isArray(records)) throw new Error('Invalid approval ledger');
    const ids = new Set();
    const current = new Map();
    for (const row of records) {
      if (!Array.isArray(row) || row.length !== 2 || typeof row[0] !== 'string' ||
          !row[0].trim() || ids.has(row[0]) || !Number.isSafeInteger(row[1]) || row[1] < 0) {
        throw new Error('Invalid approval ledger');
      }
      ids.add(row[0]);
      if (row[1] > now) current.set(row[0], row[1]);
    }
    return current;
  }

  function markDecision(approval, now) {
    const id = approval.approvalId;
    const records = ledger(now);
    if (records.has(id) || ledger(now, holdKey).has(id)) return false;
    records.set(id, Math.max(now + decisionTTL, Number(approval.requestExpiresAtMs) || 0));
    localStorage.setItem(storeKey, JSON.stringify([...records]));
    storedAt.set(id, now);
    observeCardTrace('record', id, 'ledger', 'recorded', true);
    return true;
  }

  function position(el, state, now) {
    if (hit(el)) {
      state.position = null;
      return 'ready';
    }
    if (!state.position) state.position = {attempts: 0, next: 0};
    const current = state.position;
    if (now < current.next) return 'waiting';
    if (current.attempts >= maxPositionAttempts) {
      current.attempts = 0;
      current.next = now + retryWait;
      return 'blocked';
    }
    current.attempts += 1;
    current.next = now + positionWait;
    el.scrollIntoView({block: 'center', inline: 'center', behavior: 'instant'});
    return 'waiting';
  }

  function triggerFor(card, primary) {
    for (let row = primary.parentElement; row; row = row.parentElement) {
      const triggers = [...row.querySelectorAll(triggerSelector)].filter(el => el.closest(cardSelector) === card && visible(el));
      if (triggers.length) return triggers.length === 1 ? triggers[0] : undefined;
      if (row === card) break;
    }
    return null;
  }

  function menuIsOpen(menu) {
    return visible(menu) && !menu.closest('[data-state="closed"]:is([role="menu"],[role="listbox"])');
  }

  function linkedMenus(card, trigger) {
    if (!trigger) return [];
    const controlled = document.getElementById(trigger.getAttribute('aria-controls') || '');
    const menus = [...document.querySelectorAll(menuSelector)].filter(menu => menu === controlled ||
      (trigger.id && (menu.getAttribute('aria-labelledby') || '').split(/\s+/).includes(trigger.id)) ||
      menu.closest(cardSelector) === card);
    return menus.filter(menu => !menus.some(parent => parent !== menu && parent.contains(menu)));
  }

  function menuClosed(card, trigger, previous = null) {
    return trigger !== undefined && trigger?.getAttribute('aria-expanded') !== 'true' &&
      !menuIsOpen(previous) && !linkedMenus(card, trigger).some(menuIsOpen);
  }

  function otherMenuIsOpen(card, trigger) {
    const owned = linkedMenus(card, trigger);
    return [...document.querySelectorAll(menuSelector)].some(menu =>
      menuIsOpen(menu) && !owned.some(parent => parent.contains(menu)));
  }

  function hasOpenMenu() {
    return [...document.querySelectorAll(menuSelector)].some(menuIsOpen);
  }

  function decisionOption(menu, primary) {
    const options = [...menu.querySelectorAll(optionSelector)].filter(el =>
      el.closest(menuSelector) === menu && enabled(el) &&
      !el.parentElement?.closest('[role="menuitem"],[role="option"]'));
    const rules = sendLabels.test(label(primary)) ? [recipientOnly] : [permanent, allow, once];
    for (const rule of rules) {
      const matches = options.filter(el => rule.test(label(el)));
      if (matches.length) return matches.length === 1 ? matches[0] : undefined;
    }
    return null;
  }

  function hasEnabledOptions(menu) {
    return [...menu.querySelectorAll(optionSelector)].some(el => el.closest(menuSelector) === menu && enabled(el));
  }

  function openMenu(trigger, attempt) {
    if (attempt === 2) {
      trigger.dispatchEvent(new KeyboardEvent('keydown', {key: 'ArrowDown', bubbles: true, cancelable: true}));
      return;
    }
    if (attempt === 3) {
      trigger.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true}));
      return;
    }
    const rect = trigger.getBoundingClientRect();
    const point = {clientX: rect.left + rect.width / 2, clientY: rect.top + rect.height / 2};
    trigger.dispatchEvent(new PointerEvent('pointerdown', {
      ...point, bubbles: true, cancelable: true, button: 0, buttons: 1, pointerType: 'mouse', isPrimary: true,
    }));
  }

  function eligibleForOneTimeFallback(approval, primary) {
    return allowOnce.test(label(primary)) && Array.isArray(approval.decisionOptions) &&
      approval.decisionOptions.includes('allow_once');
  }

  function submit(card, id, target, mode, menu = null) {
    const approval = approvalFor(card);
    if (approval?.approvalId !== id || !hit(target)) return 'pending';
    const primary = primaryFor(card);
    if (!primary) return 'pending';
    const trigger = triggerFor(card, primary);
    if (mode === 'menu') {
      const menus = linkedMenus(card, trigger).filter(menuIsOpen);
      if (trigger?.getAttribute('aria-expanded') !== 'true' || menus.length !== 1 ||
          menus[0] !== menu || decisionOption(menu, primary) !== target) return 'pending';
    } else {
      if (target !== primary || !menuClosed(card, trigger, menu) || otherMenuIsOpen(card, trigger)) return 'pending';
      if (mode === 'fallback' ? !eligibleForOneTimeFallback(approval, primary)
        : !allow.test(label(primary)) && !once.test(label(primary))) return 'pending';
    }
    if (!markDecision(approval, Date.now())) return 'waiting_for_result';
    target.click();
    approvedCount += 1;
    renderBadgeText();
    observeCardTrace('record', id, 'dispatch', 'clicked', true);
    console.info('[Muse approval] decision submitted once');
    return 'submitted';
  }

  function positionAndSubmit(card, id, target, mode, menu, state, now) {
    const result = position(target, state, now);
    observeCardTrace('positioned', id, 'target', result, state);
    if (result === 'blocked') return 'position_blocked';
    return result === 'ready' ? submit(card, id, target, mode, menu) : 'awaiting_position';
  }

  function dismiss(menu, useFocus = true) {
    const focused = document.activeElement;
    const target = useFocus && focused && menu.contains(focused) ? focused : menu;
    target.dispatchEvent(new KeyboardEvent('keydown', {
      key: 'Escape', code: 'Escape', bubbles: true, cancelable: true,
    }));
  }

  function primaryFor(card) {
    const primaries = [...card.querySelectorAll(primarySelector)].filter(el =>
      el.closest(cardSelector) === card && enabled(el));
    return primaries.length === 1 ? primaries[0] : null;
  }

  function processCard(card, approval, decisions, holds, now) {
    const id = approval.approvalId;
    if (holds.has(id)) return 'manual_hold';
    if (decisions.has(id)) {
      return now - (storedAt.get(id) || 0) < confirmationWait ? 'waiting_for_result' : 'submission_unconfirmed';
    }
    const state = stateFor(id);
    if (state.manualReason) return state.manualReason;
    const primary = primaryFor(card);
    if (!primary) return 'awaiting_primary';
    const trigger = triggerFor(card, primary);
    if (trigger === undefined) return 'ambiguous_menu_trigger';
    const expanded = trigger?.getAttribute('aria-expanded') === 'true';
    const menus = linkedMenus(card, trigger).filter(menuIsOpen);

    if (state.closing) {
      const closing = state.closing;
      if (menuClosed(card, trigger, closing.menu)) {
        state.closing = null;
        if (closing.manualReason) {
          state.manualReason = closing.manualReason;
          return state.manualReason;
        }
        state.fallback = true;
        state.position = null;
      } else {
        if (now >= closing.deadline) return 'menu_close_blocked';
        if (menus.length === 1 && now >= closing.retryAt && !closing.retried) {
          closing.retried = true;
          if (approvalFor(card)?.approvalId === id) dismiss(menus[0], false);
        }
        return 'awaiting_menu_close';
      }
    }

    if (state.fallback) {
      if (expanded) {
        state.fallback = false;
        state.menuSeenAt = null;
      } else {
        if (!menuClosed(card, trigger)) return 'awaiting_menu_close';
        if (!eligibleForOneTimeFallback(approval, primary)) return 'awaiting_manual';
        if (otherMenuIsOpen(card, trigger)) return 'awaiting_other_menu';
        return positionAndSubmit(card, id, primary, 'fallback', null, state, now);
      }
    }

    if (expanded) {
      state.menuSeenAt ??= now;
      if (menus.length !== 1) {
        if (now - state.menuSeenAt < closeDeadline) return 'awaiting_menu_option';
        return menus.length ? 'ambiguous_menu' : 'menu_not_found';
      }
      const menu = menus[0];
      observeCardTrace('record', id, 'menu_open', 'opened');
      const option = decisionOption(menu, primary);
      observeCardTrace('optionObserved', id, option);
      if (option) return positionAndSubmit(card, id, option, 'menu', menu, state, now);
      if (now - state.menuSeenAt < menuWait) return 'awaiting_menu_option';
      if (!hasEnabledOptions(menu) && now - state.menuSeenAt < closeDeadline) return 'awaiting_menu_option';
      if (approvalFor(card)?.approvalId !== id || !menuIsOpen(menu)) return 'pending';
      const manualReason = option === undefined || !eligibleForOneTimeFallback(approval, primary) ? 'awaiting_manual' : null;
      state.closing = {menu, manualReason, retryAt: now + closeWait, deadline: now + closeDeadline, retried: false};
      dismiss(menu);
      return 'awaiting_menu_close';
    }

    state.menuSeenAt = null;
    if (menus.length || otherMenuIsOpen(card, trigger)) return 'awaiting_other_menu';
    if (trigger && state.menuAttempts < 3) {
      if (state.next > now) return 'opening_menu';
      if (!enabled(trigger)) return 'awaiting_menu_ready';
      const positioned = position(trigger, state, now);
      observeCardTrace('positioned', id, 'menu', positioned, state);
      if (positioned !== 'ready') return positioned === 'blocked' ? 'position_blocked' : 'awaiting_menu_position';
      if (approvalFor(card)?.approvalId !== id || triggerFor(card, primary) !== trigger) return 'pending';
      state.menuAttempts += 1;
      state.next = now + menuWait;
      openMenu(trigger, state.menuAttempts);
      observeCardTrace('record', id, 'menu_open', 'attempt', true);
      return 'opening_menu';
    }
    if (trigger && state.next > now) return 'opening_menu';
    if (trigger && !eligibleForOneTimeFallback(approval, primary)) return 'menu_open_failed';
    if (!allow.test(label(primary)) && !once.test(label(primary))) return 'awaiting_manual';
    return positionAndSubmit(card, id, primary, trigger ? 'fallback' : 'primary', null, state, now);
  }


  function keywordAllowed(card) {
    const only = CONFIG.ONLY_KEYWORDS.filter(Boolean);
    const block = CONFIG.BLOCK_KEYWORDS.filter(Boolean);
    if (!only.length && !block.length) return true;
    const text = card.innerText || card.textContent || '';
    if (block.some(kw => text.includes(kw))) return false;
    return !only.length || only.some(kw => text.includes(kw));
  }

  function setEnabled(next) {
    helperEnabled = next;
    try { localStorage.setItem(enabledKey, helperEnabled ? '1' : '0'); } catch { /* ignore */ }
    renderBadge();
    publish(helperEnabled ? 'idle' : 'paused');
    schedule();
  }

  function createBadge() {
    if (badgeEl || !document.body) return;
    badgeEl = document.createElement('button');
    badgeEl.type = 'button';
    badgeEl.title = '点击切换 自动确认 开/关（Muse 审批助手）';
    Object.assign(badgeEl.style, {
      position: 'fixed', right: '0', top: '50%', transform: 'translateY(-50%)',
      transition: 'transform .15s ease, opacity .15s ease, left .2s ease, right .2s ease, top .2s ease',
      zIndex: '2147483647', padding: '8px 12px', borderRadius: '10px 0 0 10px',
      touchAction: 'none', cursor: 'grab', border: '1px solid rgba(0,0,0,0.15)',
      fontSize: '12px', lineHeight: '1.4', boxShadow: '0 2px 8px rgba(0,0,0,0.12)', userSelect: 'none',
    });
    badgeEl.addEventListener('click', () => {
      if (badgeEl.dataset.justDragged) { delete badgeEl.dataset.justDragged; return; }
      if (badgeCollapsed) { expandBadge(); return; }
      setEnabled(!helperEnabled);
      scheduleCollapse();
    });
    badgeEl.addEventListener('mouseenter', expandBadge);
    badgeEl.addEventListener('mouseleave', () => {
      clearTimeout(collapseTimer);
      collapseTimer = setTimeout(() => { badgeCollapsed = true; renderBadge(); }, 150);
    });
    let drag = null;
    badgeEl.addEventListener('pointerdown', event => {
      drag = {x: event.clientX, y: event.clientY, moved: false};
      badgeEl.setPointerCapture(event.pointerId);
    });
    badgeEl.addEventListener('pointermove', event => {
      if (!drag) return;
      if (Math.abs(event.clientX - drag.x) + Math.abs(event.clientY - drag.y) > 4) drag.moved = true;
      if (!drag.moved) return;
      clearTimeout(collapseTimer);
      badgeCollapsed = false;
      badgeEl.style.transition = 'none';
      badgeEl.style.left = `${event.clientX - badgeEl.offsetWidth / 2}px`;
      badgeEl.style.right = 'auto';
      badgeEl.style.top = `${event.clientY}px`;
      badgeEl.style.transform = 'translateY(-50%)';
      badgeEl.style.borderRadius = '10px';
      renderBadgeText();
    });
    badgeEl.addEventListener('pointerup', event => {
      if (!drag) return;
      const wasDrag = drag.moved;
      drag = null;
      if (!wasDrag) return;
      badgeSide = event.clientX < window.innerWidth / 2 ? 'left' : 'right';
      badgeY = Math.max(40, Math.min(window.innerHeight - 40, event.clientY));
      try { localStorage.setItem(badgePosKey, JSON.stringify({side: badgeSide, y: badgeY})); } catch { /* ignore */ }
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
    collapseTimer = setTimeout(() => { badgeCollapsed = true; renderBadge(); }, CONFIG.autoCollapseMs);
  }

  function renderBadgeText() {
    if (!badgeEl) return;
    badgeEl.textContent = badgeCollapsed
      ? (helperEnabled ? '✓ 自动确认' : '⏸ 已暂停')
      : (helperEnabled ? `Muse 审批助手：开（已批 ${approvedCount}）` : 'Muse 审批助手：已暂停');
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
        ? 'translateY(-50%) translateX(calc(-100% + 22px))' : 'translateY(-50%)';
    } else {
      badgeEl.style.right = '0';
      badgeEl.style.left = 'auto';
      badgeEl.style.borderRadius = '10px 0 0 10px';
      badgeEl.style.transform = badgeCollapsed
        ? 'translateY(-50%) translateX(calc(100% - 22px))' : 'translateY(-50%)';
    }
    badgeEl.style.opacity = badgeCollapsed ? '0.8' : '1';
    badgeEl.style.background = helperEnabled ? '#e8f5e9' : '#f5f5f5';
    badgeEl.style.color = helperEnabled ? '#1b5e20' : '#616161';
  }

  function reviewPending(now) {
    const banners = [...document.querySelectorAll(bannerSelector)].filter(visible);
    const buttons = [...document.querySelectorAll(bannerSelector + ' button')].filter(el =>
      enabled(el) && reviewLabels.test(label(el)));
    if (buttons.length !== 1) {
      if (!banners.length) review = null;
      return buttons.length > 1 ? 'ambiguous_review' : banners.length ? 'review_unavailable' : 'idle';
    }
    const button = buttons[0];
    if (!review) review = {attempts: 0, next: 0, position: null};
    if (review.attempts >= 3) return 'review_open_failed';
    if (now < review.next || hasOpenMenu()) return 'awaiting_review';
    const positioned = position(button, review, now);
    if (positioned !== 'ready') return positioned === 'blocked' ? 'position_blocked' : 'awaiting_review';
    review.attempts += 1;
    review.next = now + 5000;
    button.click();
    return 'opening_review';
  }

  function scan() {
    const now = Date.now();
    observeCardTrace('start');
    for (const [id, state] of requests) {
      if (now - state.lastSeen > decisionTTL) requests.delete(id);
    }
    for (const [id, time] of storedAt) {
      if (now - time >= confirmationWait) storedAt.delete(id);
    }
    const cards = [...document.querySelectorAll(cardSelector)].filter(card =>
      /^(chat|panel)$/.test(card.getAttribute('data-hatch-approval-surface')) && visible(card))
      .sort((a, b) => Number(b.getAttribute('data-hatch-approval-surface') === 'panel') -
        Number(a.getAttribute('data-hatch-approval-surface') === 'panel'));
    const decisions = ledger(now);
    const holds = ledger(now, holdKey);
    const known = new Set();
    const candidates = new Map();
    const statuses = [];
    for (const card of cards) {
      const approval = approvalFor(card, true);
      if (!approval) {
        observeCardTrace('first', card, approval);
        statuses.push('awaiting_request_identity');
        continue;
      }
      if (known.has(approval.approvalId)) continue;
      known.add(approval.approvalId);
      observeCardTrace('first', card, approval);
      if (approval.status !== 'pending') continue;
      if (approval.requestExpiresAtMs != null && approval.requestExpiresAtMs <= now) {
        observeCardTrace('record', approval.approvalId, 'match', 'expired');
        statuses.push('request_expired');
      } else if (!approvalFor(card)) {
        observeCardTrace('record', approval.approvalId, 'match', 'not_actionable');
        statuses.push('request_not_actionable');
      } else if (!keywordAllowed(card)) {
        observeCardTrace('record', approval.approvalId, 'match', 'keyword_filtered');
        statuses.push('keyword_filtered');
      } else {
        candidates.set(approval.approvalId, {card, approval});
        observeCardTrace('record', approval.approvalId, 'match', 'matched');
      }
    }
    const queue = [...candidates.values()];
    const first = queue.findIndex(item => item.approval.approvalId === activeRequest);
    if (first > 0) queue.unshift(queue.splice(first, 1)[0]);
    activeRequest = null;
    for (const {card, approval} of queue) {
      const status = processCard(card, approval, decisions, holds, now);
      statuses.push(status);
      observeCardTrace('outcome', approval.approvalId, status);
      if (status === 'submitted') break;
      if (inProgress.has(status)) {
        activeRequest = approval.approvalId;
        break;
      }
    }
    if (candidates.size) review = null;
    const status = statuses.length ? [...new Set(statuses)].join(',') : reviewPending(now);
    publish(status, now);
    observeCardTrace('finish');
  }

  function publish(status, now = Date.now()) {
    document.documentElement.setAttribute('data-muse-approval-helper', version);
    document.documentElement.setAttribute('data-muse-approval-heartbeat', String(now));
    document.documentElement.setAttribute('data-muse-approval-status', status);
  }

  function tick() {
    if (!helperEnabled) { publish('paused'); return; }
    if (running) return;
    if (!navigator.locks?.request) {
      publish('locking_unavailable');
      return;
    }
    running = true;
    navigator.locks.request('muse-approval-helper:v3', {ifAvailable: true}, lock => {
      if (lock) scan();
    }).catch(error => {
      publish(error.message === 'Invalid approval ledger' || error instanceof SyntaxError ||
        error.name === 'SecurityError' || error.name === 'QuotaExceededError' ? 'storage_error' : 'error');
      console.error('[Muse approval] scan failed', error.name);
      observeCardTrace('flushLater');
    }).finally(() => { running = false; });
  }

  // A new card should not wait behind unrelated streaming mutations. Coalesce
  // bursts, preserve the idle heartbeat, and never bypass scan() or its Web Lock.
  let urgent = false;
  function schedule(fast = false) {
    const priority = fast === true;
    if (timer !== null) {
      if (!priority || urgent) return;
      clearTimeout(timer);
    }
    urgent = priority;
    timer = setTimeout(() => { timer = null; urgent = false; tick(); }, priority ? 32 : 160);
  }

  createBadge();
  const surfaces = [cardSelector, bannerSelector].join(',');
  function mutations(batch) {
    if (urgent) return;
    // Only newly inserted approval surfaces get the fast path. Menu hydration,
    // scrolling and unrelated changes retain the original debounce.
    if (activeRequest !== null) return schedule();
    let inspected = 0;
    for (const change of batch) {
      if (++inspected > 32) return schedule();
      for (const node of change.addedNodes) {
        if (++inspected > 32) return schedule();
        if (node.matches?.(surfaces) || node.querySelector?.(surfaces))
          return schedule(true);
      }
    }
    schedule();
  }

  new MutationObserver(mutations).observe(document.body, {
    childList: true, subtree: true, attributes: true,
    attributeFilter: ['aria-expanded', 'aria-disabled', 'aria-hidden', 'disabled', 'hidden', 'inert', 'data-state'],
  });
  document.addEventListener('visibilitychange', schedule);
  window.addEventListener('resize', schedule);
  window.addEventListener('storage', event => {
    if (event.key === enabledKey) {
      helperEnabled = event.newValue !== '0';
      renderBadge();
      publish(helperEnabled ? 'idle' : 'paused');
    }
    if (event.key === storeKey || event.key === holdKey || event.key === enabledKey || event.key === null) schedule();
  });
  setInterval(tick, 1200);
  tick();
  console.info('[Muse approval] ' + version + ' started');
})();

