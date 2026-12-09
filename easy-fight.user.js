// ==UserScript==
// @name        Newest easy-fight (All-in-one version)
// @namespace   seintz.torn.easy-fight
// @version     2.11
// @updateURL   https://raw.githubusercontent.com/godzirrarawr/easy-fight-firefox/main/easy-fight.user.js
// @downloadURL https://raw.githubusercontent.com/godzirrarawr/easy-fight-firefox/main/easy-fight.user.js
// @description move start fight, outcome and continue buttons for easy click. Includes All-in-One and specific weapon options.
// @author      seintz [2460991], Finaly [2060206], Anxiety [2149726], Brother [2590792]
// @license     GNU GPLv3
// @run-at      document-end
// @match       https://www.torn.com/loader.php?sid=attack*
// @match       https://www.torn.com/page.php?sid=attack*
// @grant       GM_setValue
// @grant       GM_getValue
// ==/UserScript==

(function () {
    'use strict';

    // ---- storage: GM_* when available (Tampermonkey/Violentmonkey), else localStorage
    // (Greasemonkey 4 on Firefox has no synchronous GM_* functions).
    const store = {
        get(key, def) {
            try {
                if (typeof GM_getValue === 'function') return GM_getValue(key, def);
            } catch (e) { /* fall through */ }
            try {
                const v = localStorage.getItem('easyfight.' + key);
                return v === null ? def : JSON.parse(v);
            } catch (e) { return def; }
        },
        set(key, val) {
            try {
                if (typeof GM_setValue === 'function') return GM_setValue(key, val);
            } catch (e) { /* fall through */ }
            try { localStorage.setItem('easyfight.' + key, JSON.stringify(val)); } catch (e) { /* ignore */ }
        },
    };

    // TornPDA can inject the same script twice into one page; only run once.
    if (window.__easyFightLoaded) return;
    window.__easyFightLoaded = true;

    // Validate stored values: some managers' GM shims (e.g. TornPDA) can hand back
    // promises or strings instead of the stored value.
    function pick(key, def, allowed) {
        let v = store.get(key, def);
        if (typeof def === 'boolean' && typeof v === 'string') v = v === 'true';
        if (allowed ? !allowed.includes(v) : typeof v !== typeof def) return def;
        return v;
    }

    // ---- where the Continue button takes you. 'default' leaves Torn's own behaviour alone.
    const targetId = (new URLSearchParams(location.search).get('user2ID') || '').replace(/\D/g, '');
    const DESTINATIONS = [
        ['default', "Torn's default"],
        ['profile', "Target's profile"],
        ['targets', 'Targets list', '/page.php?sid=list&type=targets'],
        ['enemies', 'Enemies list', '/page.php?sid=list&type=enemies'],
        ['faction', 'My faction', '/factions.php?step=your'],
        ['war', 'Ranked war', '/factions.php?step=your#/war/rank'],
        ['home', 'Home', '/index.php'],
        ['hospital', 'Hospital', '/hospitalview.php'],
        ['gym', 'Gym', '/gym.php'],
        ['items', 'Items', '/item.php'],
        ['custom', 'Custom URL'],
    ];

    // Only torn.com pages are allowed as a custom destination.
    function tornUrl(text) {
        if (!text.trim()) return null;
        try {
            const u = new URL(text.trim(), 'https://www.torn.com/');
            return u.protocol === 'https:' && u.hostname === 'www.torn.com' ? u.href : null;
        } catch (e) { return null; }
    }

    // null means "let Torn handle it".
    function continueUrl() {
        if (settings.after === 'custom') return tornUrl(settings.customUrl);
        if (settings.after === 'profile') return targetId ? tornUrl('/profiles.php?XID=' + targetId) : null;
        const dest = DESTINATIONS.find((d) => d[0] === settings.after);
        return dest && dest[2] ? tornUrl(dest[2]) : null;
    }

    // Capture phase on document runs before Torn's own click handler. Your click is
    // still the only thing that triggers the navigation.
    function onClick(event) {
        const btn = event.target.closest && event.target.closest(CONTAINER + ' > button');
        if (!btn || (btn.textContent || '').trim().toLowerCase() !== 'continue') return;
        const url = continueUrl();
        if (!url) return;
        event.preventDefault();
        event.stopImmediatePropagation();
        location.assign(url);
    }

    const isPhone = window.innerWidth <= 600;
    const settings = {
        outcome: pick('outcome', 'leave', ['leave', 'mug', 'hosp']),
        weapon: pick('defaultWeapon', 'all', ['all', 'primary', 'secondary', 'melee']),
        useTemp: pick('useTemp', true),
        after: pick('afterContinue', 'default', DESTINATIONS.map((d) => d[0])),
        customUrl: pick('customUrl', ''),
        collapsed: pick('panelCollapsed', isPhone), // start folded up on phones
    };

    const OUTCOME_INDEX = { leave: 0, mug: 1, hosp: 2 };
    const OUTCOME_TEXTS = ['leave', 'mug', 'hospitalize'];
    const CONTAINER = 'div[class*="dialogButtons___"]';
    const MOVED = 'ef-move';

    // ---- styling: one <style> element, rewritten only when settings change.
    // Breakpoints: mobile <=600px, tablet <=1000px, desktop above.
    const styleEl = document.getElementById('easyfight-style') || document.createElement('style');
    styleEl.id = 'easyfight-style';
    if (!styleEl.isConnected) (document.head || document.documentElement).appendChild(styleEl);

    function buildCss() {
        const left = ['-100px', '-140px', '-150px'];
        let top, height, extra = '';
        if (settings.weapon === 'all') {
            top = ['10px', '10px', '10px'];
            height = ['245px', '350px', '350px'];
            extra = 'opacity: 0.8; font-size: 24px;';
        } else {
            height = ['60px', '60px', '60px'];
            if (settings.useTemp) top = ['192.5px', '297.5px', '297.5px'];
            else if (settings.weapon === 'primary') top = ['10px', '10px', '10px'];
            else if (settings.weapon === 'secondary') top = ['75px', '110px', '110px'];
            else top = ['140px', '210px', '210px']; // melee
        }
        const rule = (i) => `${CONTAINER} > button.${MOVED} {
            position: absolute !important; left: ${left[i]}; top: ${top[i]};
            height: ${height[i]}; width: 120px; z-index: 10; ${extra}
        }`;
        // Phones (<=600px, e.g. TornPDA) don't get these layout overrides at all: forcing the
        // player windows to overflow lets the target's window cover your weapons. There the
        // button is placed over the real weapon slots by placeOnPhone() instead.
        return `
            @media (min-width: 601px) {
                ${rule(2)}
                [class*="playerWindow___"] { overflow: visible !important; }
                [class*="modelWrap___"] { visibility: visible !important; width: 322px !important; }
            }
            @media (min-width: 601px) and (max-width: 1000px) { ${rule(1)} }
            @media (max-width: 600px) {
                ${CONTAINER} > button.${MOVED} { z-index: 1000; ${extra} }
            }
            /* hide the empty popup left behind once its button has moved; its text still shows.
               Separate rules so one unsupported selector can't drop the other. */
            [class*="dialog___"]:has(button.${MOVED}) {
                background: transparent !important; border-color: transparent !important; box-shadow: none !important;
            }
            div:has(> ${CONTAINER} > button.${MOVED}) {
                background: transparent !important; border-color: transparent !important; box-shadow: none !important;
            }
        `;
    }

    function applyStyle() { styleEl.textContent = buildCss(); }

    // ---- button handling
    function processButtons() {
        const box = document.querySelector(CONTAINER);
        if (!box) return;

        const buttons = [...box.children];
        const texts = buttons.map((b) => (b.textContent || '').trim().toLowerCase());
        const isOutcome = texts.some((t) => OUTCOME_TEXTS.includes(t));
        const isContinue = !isOutcome && texts.includes('continue');
        const phase = isOutcome ? 'outcome:' : isContinue ? 'continue:' : 'fight:';
        const state = phase + settings.outcome + ':' + texts.join('|');
        if (box.dataset.efState === state) return; // nothing changed since last pass
        box.dataset.efState = state;

        const wanted = OUTCOME_INDEX[settings.outcome];
        buttons.forEach((btn, i) => {
            // fight -> chosen outcome -> continue all land in the same spot
            const move = isOutcome ? i === wanted
                : isContinue ? texts[i] === 'continue'
                : texts[i].includes('fight');
            btn.classList.toggle(MOVED, move);
            btn.style.display = isOutcome && !move ? 'none' : '';
        });
    }

    // ---- phones: put the moved button exactly over your own weapon slots.
    const phoneQuery = window.matchMedia('(max-width: 600px)');
    const PLACED = ['position', 'left', 'top', 'width', 'height'];

    function weaponRect() {
        const ids = settings.weapon === 'all' ? ['weapon_main', 'weapon_second', 'weapon_melee']
            : settings.useTemp ? ['weapon_temp']
            : [{ primary: 'weapon_main', secondary: 'weapon_second', melee: 'weapon_melee' }[settings.weapon]];
        const rects = ids.map((id) => document.getElementById(id))
            .filter(Boolean).map((el) => el.getBoundingClientRect())
            .filter((r) => r.width > 0 && r.height > 0);
        if (!rects.length) return null;
        const left = Math.min(...rects.map((r) => r.left));
        const top = Math.min(...rects.map((r) => r.top));
        return { left, top,
                 width: Math.max(...rects.map((r) => r.right)) - left,
                 height: Math.max(...rects.map((r) => r.bottom)) - top };
    }

    function placeOnPhone() {
        document.querySelectorAll(`${CONTAINER} > button`).forEach((btn) => {
            const r = phoneQuery.matches && btn.classList.contains(MOVED) ? weaponRect() : null;
            if (!r) { // not a phone, not moved, or no weapon slots found: leave it where Torn put it
                PLACED.forEach((p) => btn.style.removeProperty(p));
                return;
            }
            btn.style.setProperty('position', 'fixed', 'important');
            btn.style.setProperty('left', r.left + 'px', 'important');
            btn.style.setProperty('top', r.top + 'px', 'important');
            btn.style.setProperty('width', r.width + 'px', 'important');
            btn.style.setProperty('height', r.height + 'px', 'important');
        });
    }

    // Coalesce bursts of DOM mutations into one pass per animation frame.
    let queued = false;
    function schedule() {
        if (queued) return;
        queued = true;
        requestAnimationFrame(() => { queued = false; processButtons(); placeOnPhone(); });
    }

    function resetButtons() {
        const box = document.querySelector(CONTAINER);
        if (box) delete box.dataset.efState;
        schedule();
    }

    // ---- settings panel (changes apply live, no reload)
    function injectUI() {
        if (document.getElementById('parameterUI')) return;
        const ui = document.createElement('div');
        ui.id = 'parameterUI';
        ui.style.cssText = 'position: fixed; top: 210px; left: 10px; z-index: 999; background-color: #333; color: white; padding: 6px 10px; border: 2px solid #555; border-radius: 5px; font-family: Arial, sans-serif; font-size: 13px; max-width: 170px;';
        ui.innerHTML = `
            <div id="efToggle" style="cursor: pointer; user-select: none; font-weight: bold;"></div>
            <div id="efBody" style="margin-top: 8px;">
            <div style="margin-bottom: 10px;">
                <label for="outcomeSelect" style="display: block; margin-bottom: 5px;">Attack Outcome:</label>
                <select id="outcomeSelect" style="width: 100%; padding: 5px;">
                    <option value="leave">Leave</option>
                    <option value="mug">Mug</option>
                    <option value="hosp">Hospitalize</option>
                </select>
            </div>
            <div style="margin-bottom: 10px;">
                <label for="weaponSelect" style="display: block; margin-bottom: 5px;">Weapon Button Style:</label>
                <select id="weaponSelect" style="width: 100%; padding: 5px;">
                    <option value="all">All-in-One</option>
                    <option value="primary">Primary</option>
                    <option value="secondary">Secondary</option>
                    <option value="melee">Melee</option>
                </select>
            </div>
            <div style="margin-bottom: 10px;">
                <label for="afterSelect" style="display: block; margin-bottom: 5px;">After Continue:</label>
                <select id="afterSelect" style="width: 100%; padding: 5px;"></select>
                <input type="text" id="customUrlInput" placeholder="torn.com link" style="width: 100%; box-sizing: border-box; padding: 5px; margin-top: 5px;">
                <div id="customUrlNote" style="color: #f88; margin-top: 3px;">Not a torn.com link, using default.</div>
            </div>
            <div>
                <label for="useTempCheckbox" style="display: flex; align-items: center;">
                    <input type="checkbox" id="useTempCheckbox" style="margin-right: 5px;"> Use Temporary
                </label>
            </div>
            </div>`;
        // On phones the top-left corner is over your weapon slots; use the top-right instead.
        if (phoneQuery.matches) { ui.style.left = 'auto'; ui.style.right = '6px'; ui.style.top = '58px'; }
        document.body.appendChild(ui);

        // Tap the header to fold the panel away (it covers a lot of a phone screen).
        const toggle = ui.querySelector('#efToggle');
        const body = ui.querySelector('#efBody');
        const renderCollapsed = () => {
            body.style.display = settings.collapsed ? 'none' : '';
            toggle.textContent = settings.collapsed ? '⚔ Easy Fight ▸' : '⚔ Easy Fight ▾';
        };
        renderCollapsed();
        toggle.addEventListener('click', () => {
            settings.collapsed = !settings.collapsed;
            store.set('panelCollapsed', settings.collapsed);
            renderCollapsed();
        });

        const outcomeSel = ui.querySelector('#outcomeSelect');
        const weaponSel = ui.querySelector('#weaponSelect');
        const tempBox = ui.querySelector('#useTempCheckbox');
        const afterSel = ui.querySelector('#afterSelect');
        const customInput = ui.querySelector('#customUrlInput');
        const customNote = ui.querySelector('#customUrlNote');
        DESTINATIONS.forEach(([value, label]) => afterSel.add(new Option(label, value)));
        afterSel.value = settings.after;
        customInput.value = settings.customUrl;
        const renderCustom = () => {
            const custom = settings.after === 'custom';
            customInput.style.display = custom ? '' : 'none';
            customNote.style.display = custom && settings.customUrl.trim() && !tornUrl(settings.customUrl) ? '' : 'none';
        };
        renderCustom();
        afterSel.addEventListener('change', () => {
            settings.after = afterSel.value;
            store.set('afterContinue', settings.after);
            renderCustom();
        });
        customInput.addEventListener('input', () => {
            settings.customUrl = customInput.value;
            store.set('customUrl', settings.customUrl);
            renderCustom();
        });

        outcomeSel.value = settings.outcome;
        weaponSel.value = settings.weapon;
        tempBox.checked = settings.useTemp;

        outcomeSel.addEventListener('change', () => {
            settings.outcome = outcomeSel.value;
            store.set('outcome', settings.outcome);
            resetButtons();
        });
        weaponSel.addEventListener('change', () => {
            settings.weapon = weaponSel.value;
            store.set('defaultWeapon', settings.weapon);
            applyStyle();
            schedule();
        });
        tempBox.addEventListener('change', () => {
            settings.useTemp = tempBox.checked;
            store.set('useTemp', settings.useTemp);
            applyStyle();
            schedule();
        });
    }

    // ---- start. Don't wait for window 'load': on Firefox the script is often
    // injected after it has already fired, so the handler would never run.
    function start() {
        applyStyle();
        injectUI();
        processButtons();
        placeOnPhone();
        document.addEventListener('click', onClick, true);
        new MutationObserver(schedule).observe(document.body, { childList: true, subtree: true, characterData: true });
        // the phone placement uses screen coordinates, so redo it when the page moves
        window.addEventListener('scroll', schedule, { passive: true });
        window.addEventListener('resize', schedule, { passive: true });
    }

    if (document.body) start();
    else document.addEventListener('DOMContentLoaded', start, { once: true });
})();
