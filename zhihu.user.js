// ==UserScript==
// @name         知乎美化增强
// @version      1.3.0
// @author       X.I.U（原作者）/ mobaiit（合并维护）
// @description  精简版：宽屏居中、暗黑切换、去广告/登录弹窗、站外直链、高清原图、解除复制限制、移除高亮链接
// @icon         data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAACAAAAAgCAYAAABzenr0AAAFo0lEQVR4nJWXT4hlVxHGf9/tJyYuzJtxIziQN8RBFDEtIWB0MW+Mi4CIk4UuAtqvAxPcqAkJRNxMshDUTc8s3TjdO3c9QbIKod+o4CIuZtRFDEi3EIgEM/02jpPIPZ+LqnPv6TeB4IHLPfeeP1X11VdV54i2vewtOhaITcQDdEgdthAdINAGNkgd0IEVbwR17rAmx1TniSVil6e0V0UKgJc8pWdfG5yvwqRhs1FQIyQ3trvcpxsVGd4xf/gelO24yV0usK1VB6APOMDMKSADBShIBWNwj1WwjClAzLEL0CMc86jj9cl/LgRs8ZjCJvexH5r/xAuJa260TatG6DosIee4lHO0ZnWDXH5bgYQ8uql122Iis2Xnj4JtRH675AIHMAQKuAsdrLV3dYXTwQ7Bir1jrzJ+Wyw698yVkLmgxgVg+PGjcPw8zD6JKcgFUcD94AoNa0eXkO600lVqXOPqPrPZNT6tjylYBRZfgp0n4GgFR7dDkEieeNys6ZPCBq4MCicXdFLWdIKBHtMFfC4JY8Hf/nxEyY0jmD+IM7Cgy77gxtto+jF4+NMj8+tY84YOLd8JnZJPpiDxI7shUigimJ2Gwxf5yLb9aryvffOj5+pXKbzJDxOVoIw7REkLhedno7+6CzffgdkpmE3z+5/Nrq7JJMfejc3bNj+TnT4tTyRtmLiAlARKliK09Uis2fsTPPcqvvwNdPlxuP4mbO+P4aQObz0cG958F77+mxMJh9kDcPh0IpCcUIerqycYuc8FGX7zczB/CI6O4cofAA9GjuRjUFhN2I0hmISlNFCUzCGMSkxqfFJw3XD6cXjuOt57A1YfpM/KSSEqY9zLo4w0psLsVnknyhkVYgNPMlRQh+qE63+GSsaBoK2VJcdTKTcKDLmhA/o1BDKFKzKl3aOJcoNBu3SHAAe4ahwwKgBkFRhdMMIc6Chzf+VphruT6urwZBh1aEQXjL/2fZidHoVP74/3xS8GP1IBLQ/hxuGonCLFxpZKjtTpDpRrSjYwYa2p4GcvoPm59ZFU5L54apvP4MZhY2XJMh1u+DB0Qk7ybaIR2EGHl34LV1/HGU5CsP8MbH4Gnvw1vPJX7G48pGw/OiLgyoEKf4PAYH0f6VtdIOAmlwCwugOrO0mDOHRodjrG/vGv9HvyQEprRwQjPB3rWg5oXBNR0A+Vf2wtJwDZaP5ZPL0fVv+B4zto5yJjKK6R0CUPMI7K6jUEsgpKGYqTwXpneGiExKnR4iuZ6d6Ggx/C7FNwdBuu/C6ROBmiUU/6PDuWhh9tEssQHxFQVlmP3wKfPY23Hotfe3+Eq8tYf/kJmE2jdK8pIPWJTDmJAFmq1We57iNnDQol9HWFDbr8rfg8eg+Wb8KV19DyrQjLa08hNal4/hD4l3D+LNr/HvhncPhC49+Ev5475DHfeUjjGrPt4jHY+upgvZOAPL0XRJ2fgwdPNS7IdvADuPgF7m15UDEDOhaXXKQT6RyAzTNw8DxMPxHWn/1p6ObMjc8+DjvfhVMvwOr9EcLjnwc6V38PL78Gq7vYG8PBxAqTzUbInJwoGtlbfA3tfCeEL/8G23sZEaAMIV99HW2egdW/m9Is/Mpf0O4bsPw7tY4os+OAbuUXHZKe8W3gVDLeEjr/uTgRHb0Hy7fyf0PUQd2YH4eZesrRmMBqDhF5gRFiIxSRQoGJxS0Kc8XNRSasHlqStOZ3Nf1aKVQzIKkMzeHTGZaRoEzWmyxIyw6zW6FRQ6c2NapC5pCjuAl5+Od7Tru41vxagEpTOeN0LAq7oe0lH0DeC6uVH0Lito03kbVUnmSrp+yE/967Y8dNfqEvdwD+L09a3BrgbqA/IZS4H4osLE3mHlDzYB30iUJ7XwwklrzPhXWk4ZIXdGxROM//g0ZbQrKXVza0EQcQiWNvcIuOXXbG6/n/AAwhLDO9HaqBAAAAAElFTkSuQmCC
// @match        *://www.zhihu.com/*
// @match        *://zhuanlan.zhihu.com/*
// @exclude      https://www.zhihu.com/signin*
// @grant        GM_registerMenuCommand
// @grant        GM_unregisterMenuCommand
// @grant        GM_getValue
// @grant        GM_setValue
// @grant        GM_notification
// @license      GPL-3.0 License
// @run-at       document-start
// @namespace    https://github.com/mobaiit/UserScript
// @supportURL   https://github.com/mobaiit/UserScript/issues
// @homepageURL  https://github.com/mobaiit/UserScript
// @updateURL    https://raw.githubusercontent.com/mobaiit/UserScript/master/zhihu.user.js
// @downloadURL  https://raw.githubusercontent.com/mobaiit/UserScript/master/zhihu.user.js
// ==/UserScript==

/*
 * 精简说明（mobaiit，2026-12-30，v1.3.0）：
 * 原脚本由「知乎美化」+「知乎增强」合并，约 2400 行。知乎新版布局下
 * 大量旧选择器失效，且屏蔽类功能鸡肋、维护成本高，本版删掉：
 * 屏蔽类别/用户/关键词/低赞低评/盐选/热榜杂项、默认收起回答、
 * 一键/快捷收起、快捷回顶、净化搜索/标题、置顶时间、区分问题文章、
 * 直达问题、问题作者/创建时间、折叠邀请、暗黑滤镜方案2-4、反馈菜单。
 * 保留：宽屏居中、暗黑切换（知乎原生深色）、去广告/登录弹窗、
 * 站外直链、高清原图、复制限制解除、移除高亮链接、图片限高、
 * 隐藏文章大图、顶栏自动隐藏。设置键名与旧版一致，已有设置不丢。
 */
(function () {
    'use strict';

    // [设置键, 菜单名, 默认值]，键名沿用旧版
    var menu_ALL = [
        ['menu_widescreenDisplayIndex', '宽屏显示（首页）', true],
        ['menu_widescreenDisplayQuestion', '宽屏显示（问题页）', true],
        ['menu_widescreenDisplaySearch', '宽屏显示（搜索/话题页）', true],
        ['menu_widescreenDisplayCollection', '宽屏显示（收藏页）', true],
        ['menu_darkMode', '暗黑模式', false],
        ['menu_darkModeAuto', '暗黑模式跟随浏览器', false],
        ['menu_picHeight', '调整图片最大高度', true],
        ['menu_postimg', '隐藏文章开头大图', true],
        ['menu_hideTitle', '向下翻时自动隐藏顶栏', true],
        ['menu_cleanHighlightLink', '移除高亮链接', true]
    ], menu_ID = [];
    for (let i = 0; i < menu_ALL.length; i++) {
        if (GM_getValue(menu_ALL[i][0]) == null) GM_setValue(menu_ALL[i][0], menu_ALL[i][2]);
    }
    if (GM_getValue('menu_widescreenDisplayWidth') == null) GM_setValue('menu_widescreenDisplayWidth', '1100');
    // 旧默认宽度 1000/1280 在新版布局下不合适，一次性迁到 1100
    if ((GM_getValue('menu_widescreenDisplayWidth') == '1000' || GM_getValue('menu_widescreenDisplayWidth') == '1280') && !GM_getValue('menu_widthMigrated1100')) {
        GM_setValue('menu_widescreenDisplayWidth', '1100');
        GM_setValue('menu_widthMigrated1100', true);
    }
    // 暗黑默认关：旧存值 true 的一次性改回白色
    if (GM_getValue('menu_darkMode') === true && !GM_getValue('menu_darkMigratedLight')) {
        GM_setValue('menu_darkMode', false);
        GM_setValue('menu_darkMigratedLight', true);
    }

    function menu_value(name) {
        for (let m of menu_ALL) if (m[0] === name) return GM_getValue(name);
    }

    function registerMenuCommand() {
        for (let id of menu_ID) GM_unregisterMenuCommand(id);
        menu_ID = [];
        for (let m of menu_ALL) {
            const on = GM_getValue(m[0]);
            menu_ID.push(GM_registerMenuCommand(`${on ? '✅' : '❌'} ${m[1]}`, function () {
                GM_setValue(m[0], !on);
                if (m[0] === 'menu_darkMode') {
                    setTheme(!on ? 'dark' : 'light');
                } else {
                    GM_notification({text: `已${!on ? '开启' : '关闭'} [${m[1]}]（点击刷新后生效）`, timeout: 3500, onclick: function () { location.reload(); }});
                    registerMenuCommand();
                }
            }));
        }
        menu_ID.push(GM_registerMenuCommand('宽屏宽度设置', function () {
            const v = prompt('宽屏宽度（像素，默认 1100）', GM_getValue('menu_widescreenDisplayWidth'));
            if (v && /^\d+$/.test(v.trim())) { GM_setValue('menu_widescreenDisplayWidth', v.trim()); location.reload(); }
        }));
    }
    registerMenuCommand();

    // ---- 主题（知乎原生深色，cookie themeApp）----
    function getTheme() {
        for (let c of document.cookie.split(';')) {
            c = c.trim();
            if (c.indexOf('themeApp=') === 0) return c.substring(9);
        }
        return 'light';
    }
    function setTheme(theme) {
        document.cookie = `themeApp=${theme}; path=/; domain=.zhihu.com; max-age=31536000`;
        if (document.documentElement) document.documentElement.setAttribute('data-theme', theme);
        location.reload();
    }
    // 暗黑开关与当前主题对齐；跟随浏览器时按系统配色
    (function applyTheme() {
        let wantDark = menu_value('menu_darkMode');
        if (wantDark && menu_value('menu_darkModeAuto')) {
            wantDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        }
        if (wantDark && getTheme() !== 'dark') setTheme('dark');
        if (!wantDark && getTheme() === 'dark') setTheme('light');
    })();

    // ---- 样式 ----
    function addStyle() {
        const W = `min(${GM_getValue('menu_widescreenDisplayWidth')}px, calc(100vw - 360px))`;
        let style = `
/* 去登录提示/广告/文章页推荐 */
.Question-mainColumnLogin, .Pc-card.Card, .Pc-Business-Card-PcTopFeedBanner,
.Recommendations-Main, .TopstoryItem--advertCard {display: none !important;}
/* 解除盐选内容选中复制限制 */
div[class*="ManuscriptIntro-root-"] {user-select: auto !important;}
`;
        if (menu_value('menu_widescreenDisplayIndex')) style += `
/* 宽屏 - 首页 */
.Topstory-mainColumn, .QuestionWaiting-mainColumn {width: 100% !important; min-width: 0 !important;}
.Topstory-mainColumn~div, [data-za-detail-view-path-module="RightSideBar"] {display: none !important;}
.Topstory-container {width: ${W} !important; margin: 0 auto !important; box-sizing: border-box !important;}
`;
        if (menu_value('menu_widescreenDisplayQuestion') && location.pathname.indexOf('/question/') > -1) style += `
/* 宽屏 - 问题页（新版布局结构选择器） */
.Question-main, .Question-mainColumn, .ListShortcut, .QuestionHeader-content {
    width: ${W} !important; max-width: ${W} !important;
    margin-left: auto !important; margin-right: auto !important;
    float: none !important; box-sizing: border-box !important;}
.AnswerItem, .ContentItem, div:has(> h1), div:has(> .RichContent-inner) {
    max-width: ${W} !important; margin-left: auto !important; margin-right: auto !important;
    box-sizing: border-box !important;}
.Question-main {display: flex !important; justify-content: center !important;}
.Question-mainColumn {flex: 0 1 auto !important;}
.Question-mainColumn+div, .Question-sideColumn, .GlobalSideBar {display: none !important;}
.AuthorInfo {max-width: 100% !important;}
`;
        if (menu_value('menu_widescreenDisplaySearch') && (location.pathname === '/search' || location.pathname.indexOf('/topic/') > -1)) style += `
/* 宽屏 - 搜索/话题页 */
.SearchMain {width: inherit !important;}
.SearchMain+div {display: none !important;}
.Search-container {width: ${W} !important; margin: 0 auto !important; box-sizing: border-box !important;}
`;
        if (menu_value('menu_widescreenDisplayCollection') && location.pathname.indexOf('/collection/') > -1) style += `
/* 宽屏 - 收藏页 */
.CollectionsDetailPage-mainColumn {width: inherit !important;}
.CollectionsDetailPage-mainColumn+div {display: none !important;}
.CollectionsDetailPage {width: ${W} !important; margin: 0 auto !important; box-sizing: border-box !important;}
`;
        if (menu_value('menu_picHeight')) style += `
/* 图片限高 */
.ztext .content_image, .ztext .origin_image, .GifPlayer img {max-height: 500px !important; width: auto !important;}
`;
        if (menu_value('menu_postimg')) style += `
/* 隐藏列表中文章开头大图 */
.RichContent img.ArticleItem-image {display: none !important;}
`;
        const el = document.createElement('style');
        el.textContent = style;
        (document.head || document.documentElement).appendChild(el);
    }
    addStyle();

    // ---- 顶栏自动隐藏 ----
    if (menu_value('menu_hideTitle')) {
        document.addEventListener('DOMContentLoaded', function () {
            const header = document.getElementsByTagName('header')[0];
            if (!header) return;
            let before = document.documentElement.scrollTop;
            window.addEventListener('scroll', function () {
                const now = document.documentElement.scrollTop;
                if (now === before) return;
                header.hidden = now > before && now > 100;
                before = now;
            }, {passive: true});
        });
    }

    // ---- 页面加载后的增强 ----
    document.addEventListener('DOMContentLoaded', function () {
        removeLoginModal();
        if (menu_value('menu_cleanHighlightLink')) cleanHighlightLink();
        // 站外直链 + 高清原图：动态加载内容靠定时扫描，间隔放宽省性能
        directLink(); originalPic();
        setInterval(function () { directLink(); originalPic(); }, 1000);
    });

    // 移除登录弹窗（未登录时）
    function removeLoginModal() {
        const observer = new MutationObserver(function (mutations) {
            for (const m of mutations) for (const n of m.addedNodes) {
                if (n.nodeType !== 1 || !n.querySelector) continue;
                const modal = n.querySelector('.signFlowModal');
                if (modal) {
                    const btn = n.querySelector('.Button.Modal-closeButton.Button--plain');
                    if (btn) btn.click();
                }
            }
        });
        observer.observe(document, {childList: true, subtree: true});
    }

    // 移除高亮链接（直达搜索的营销链接，还原为纯文字）
    function cleanHighlightLink() {
        const clean = function (root) {
            root.querySelectorAll && root.querySelectorAll('span > a[data-za-not-track-link][href^="https://zhida.zhihu.com/search?"]')
                .forEach(e => e.parentElement.replaceWith(e.textContent));
        };
        clean(document);
        new MutationObserver(function (mutations) {
            for (const m of mutations) for (const n of m.addedNodes) {
                if (n.nodeType === 1) clean(n);
            }
        }).observe(document, {childList: true, subtree: true});
    }

    // 站外直链：跳过 link.zhihu.com 中转
    function directLink() {
        document.querySelectorAll('a[href*="link.zhihu.com/?target="]').forEach(function (a) {
            try { a.href = decodeURIComponent(a.href.substring(a.href.indexOf('link.zhihu.com/?target=') + 23)); } catch (e) {}
        });
    }

    // 高清原图（无水印）
    function originalPic() {
        document.querySelectorAll('img[data-original][data-original-token][data-lazy-status]:not([data-original-xiu]):not(.comment_sticker):not(.Avatar)')
            .forEach(function (img) {
                img.src = 'https://' + img.dataset.original.split('/')[2] + '/' + img.dataset.originalToken + '.webp';
                img.dataset.originalXiu = 'true';
            });
    }
})();
