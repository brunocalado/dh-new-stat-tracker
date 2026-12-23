/*!
 * Daggerheart: Custom Stat Tracker
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Settings, Constants, and Static Definitions
 * Responsible for:
 * 1. Registering settings in Foundry VTT.
 * 2. Managing the Settings Menu (UI).
 * 3. Integrations with System UI (Menu Buttons).
 */

import {
    MODULE_ID, MAX_POSSIBLE_VALUE, ADV_MAX_POSSIBLE_VALUE, AVAILABLE_ICONS,
    CHARACTER_TRACKERS, ADVERSARY_TRACKER, TRACKER_SETTING_FIELDS, ADVERSARY_SETTING_FIELDS
} from './constants.js';
import { CHARACTER_RULE_TARGETS, ADVERSARY_RULE_TARGETS, RULE_TRIGGERS, RULE_ACTIONS, readRules } from './rules.js';

const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;

/**
 * Builds the icon choice list for the <select> in the settings template.
 * @returns {{ value: string, label: string }[]}
 */
function _getIconChoices() {
    return AVAILABLE_ICONS.reduce((acc, icon) => {
        const label = !icon
            ? "Default (Skull)"
            : icon.replace('fa-solid fa-', '').replace(/-/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
        acc.push({ value: icon, label });
        return acc;
    }, []);
}

const _TEMPLATES = `modules/${MODULE_ID}/templates`;

const _PARTIALS = ['tab-nav', 'visual-identity', 'rules', 'rule-row'].map(name => `${_TEMPLATES}/partials/${name}.hbs`);

const _TABS = {
    identity: { id: 'identity', icon: 'fas fa-fingerprint', label: 'Identity' },
    mechanics: { id: 'mechanics', icon: 'fas fa-calculator', label: 'Mechanics' },
    audio: { id: 'audio', icon: 'fas fa-volume-up', label: 'Audio' },
    chat: { id: 'chat', icon: 'fas fa-comments', label: 'Chat' },
    rules: { id: 'rules', icon: 'fas fa-cogs', label: 'Rules' }
};

/**
 * The settings window of one tracker. Each subclass says which tracker it edits, what its rules can
 * change, and which tabs and template it has. Every input carries the name of the field it edits.
 */
class TrackerSettingsApp extends HandlebarsApplicationMixin(ApplicationV2) {
    /** A {@link CHARACTER_TRACKERS} entry or {@link ADVERSARY_TRACKER}. */
    static TRACKER = null;

    /** The targets offered in the rules tab. */
    static RULE_TARGETS = null;

    /** The highest value accepted for the tracker's maximum. */
    static MAX_PIPS = MAX_POSSIBLE_VALUE;

    static DEFAULT_OPTIONS = {
        classes: [MODULE_ID],
        tag: 'form',
        window: { resizable: true },
        position: { width: 570, height: 640 },
        form: { handler: TrackerSettingsApp.#onSubmit, closeOnSubmit: true },
        actions: { addRule: TrackerSettingsApp.#onAddRule, deleteRule: TrackerSettingsApp.#onDeleteRule }
    };

    /**
     * @param {object} options
     * @returns {Promise<object>}
     */
    async _prepareContext(options) {
        const { TRACKER, RULE_TARGETS, MAX_PIPS } = this.constructor;
        const settings = Object.fromEntries(Object.entries(TRACKER.keys)
            .map(([field, key]) => [field, game.settings.get(MODULE_ID, key)]));

        return {
            ...await super._prepareContext(options), // The tabs.
            ...settings,
            rules: readRules(TRACKER.keys.trackerRules),
            ruleChoices: { triggers: RULE_TRIGGERS, targets: RULE_TARGETS, actions: RULE_ACTIONS },
            iconChoices: _getIconChoices(),
            maxPossible: MAX_PIPS
        };
    }

    /** @override */
    async _onFirstRender(context, options) {
        await super._onFirstRender(context, options);
        // The browser can't point at an invalid field in a hidden tab: it refuses to save and says
        // nothing. Showing the tab first lets it show its message.
        this.element.addEventListener('invalid', event => {
            this.changeTab(event.target.closest('.tab').dataset.tab, 'primary');
        }, { capture: true });
    }

    /**
     * Saves every field of the window.
     * @this {TrackerSettingsApp}
     * @param {SubmitEvent} _event
     * @param {HTMLFormElement} form
     * @param {FormDataExtended} formData
     */
    static async #onSubmit(_event, form, formData) {
        const rules = Array.from(form.querySelectorAll('.rule-row'), row => ({
            id: row.dataset.ruleId,
            trigger: row.querySelector('.rule-trigger').value,
            target: row.querySelector('.rule-target').value,
            action: row.querySelector('.rule-action').value
        }));
        const values = { ...formData.object, trackerRules: JSON.stringify(rules) };

        // Written in parallel so the changed settings' onChange calls (which refresh the open
        // sheets) arrive together and their debounce collapses them into one refresh, instead
        // of one per server round trip.
        await Promise.all(Object.entries(this.constructor.TRACKER.keys)
            .map(([field, key]) => game.settings.set(MODULE_ID, key, values[field])));
    }

    /**
     * Adds a rule row, cloned from the blank one in the template.
     * @param {PointerEvent} _event
     * @param {HTMLElement} target
     */
    static #onAddRule(_event, target) {
        const card = target.closest('.config-card');
        const row = card.querySelector('template').content.firstElementChild.cloneNode(true);
        row.dataset.ruleId = foundry.utils.randomID();
        card.querySelector('.rules-list').append(row);
    }

    /**
     * @param {PointerEvent} _event
     * @param {HTMLElement} target
     */
    static #onDeleteRule(_event, target) {
        target.closest('.rule-row').remove();
    }
}

/** What both character tracker windows share. */
class CharacterTrackerSettingsApp extends TrackerSettingsApp {
    static RULE_TARGETS = CHARACTER_RULE_TARGETS;

    static TABS = {
        primary: { initial: 'identity', tabs: [_TABS.identity, _TABS.mechanics, _TABS.audio, _TABS.chat, _TABS.rules] }
    };

    static PARTS = {
        content: { template: `${_TEMPLATES}/settings-menu.hbs`, templates: _PARTIALS }
    };
}

class Tracker1SettingsApp extends CharacterTrackerSettingsApp {
    static TRACKER = CHARACTER_TRACKERS[0];

    static DEFAULT_OPTIONS = {
        id: `${MODULE_ID}-tracker-1-settings`,
        window: { title: 'Tracker 1 Configuration' }
    };
}

class Tracker2SettingsApp extends CharacterTrackerSettingsApp {
    static TRACKER = CHARACTER_TRACKERS[1];

    static DEFAULT_OPTIONS = {
        id: `${MODULE_ID}-tracker-2-settings`,
        window: { title: 'Tracker 2 Configuration' }
    };
}

class AdversaryTrackerSettingsApp extends TrackerSettingsApp {
    static TRACKER = ADVERSARY_TRACKER;

    static RULE_TARGETS = ADVERSARY_RULE_TARGETS;

    static MAX_PIPS = ADV_MAX_POSSIBLE_VALUE;

    static DEFAULT_OPTIONS = {
        id: `${MODULE_ID}-adversary-settings`,
        window: { title: 'Adversary Tracker Configuration' },
        position: { height: 500 }
    };

    static TABS = {
        primary: { initial: 'identity', tabs: [_TABS.identity, _TABS.mechanics, _TABS.rules] }
    };

    static PARTS = {
        content: { template: `${_TEMPLATES}/adversary-settings-menu.hbs`, templates: _PARTIALS }
    };
}

/**
 * Registers the "Tracker Manager" button in the Daggerheart system sidebar menu.
 */
export function registerDaggerheartMenuButton() {
    // DaggerheartMenu is an ApplicationV2, so the hook receives an HTMLElement.
    Hooks.on("renderDaggerheartMenu", (app, html, data) => {

        const myButton = document.createElement("button");
        myButton.type = "button";
        myButton.innerHTML = `<i class="fas fa-tasks"></i> Tracker Manager`;
        myButton.classList.add("dh-custom-btn", "dh-new-stat-tracker-menu-btn");

        myButton.onclick = () => {
            if (window.DHStatTracker) {
                window.DHStatTracker.openManager();
            } else {
                ui.notifications.error("Stat Tracker module not fully initialized.");
            }
        };

        const fieldset = html.querySelector("fieldset");
        if (fieldset) {
            const newFieldset = document.createElement("fieldset");
            const legend = document.createElement("legend");
            legend.innerText = "Custom Stat Tracker";
            newFieldset.appendChild(legend);
            newFieldset.appendChild(myButton);
            fieldset.after(newFieldset);
        } else {
            html.appendChild(myButton);
        }
    });
}

/**
 * Registers all module settings. Every setting that changes what a sheet shows refreshes the
 * open sheets through its onChange, the settings windows' saves included.
 * Called during the `init` hook.
 * @param {Function} refreshCallback - Called whenever a visual setting changes so all open sheets re-render.
 * @param {Function} applyMaxCallback - Called as well when a character tracker is enabled or its maximum
 *   changes. Kept apart because it evaluates rules, which a new color must not do.
 */
export function registerModuleSettings(refreshCallback, applyMaxCallback) {
    // --- CHARACTER TRACKER SETTINGS (hidden from the standard settings menu) ---
    // The same field list is registered once per tracker, mapped to that tracker's
    // concrete keys. Tracker 2 overrides a few defaults (notably `enabled: false`).
    for (const tracker of CHARACTER_TRACKERS) {
        for (const [field, type, defaultValue] of TRACKER_SETTING_FIELDS) {
            const value = field in tracker.defaults ? tracker.defaults[field] : defaultValue;
            const affectsMax = field === 'enabled' || field === 'attributeMax';
            game.settings.register(MODULE_ID, tracker.keys[field], {
                scope: 'world',
                config: false,
                type,
                default: value,
                onChange: () => {
                    refreshCallback();
                    if (affectsMax) applyMaxCallback();
                }
            });
        }
    }

    // --- ADVERSARY SETTINGS (hidden from the standard settings menu) ---
    for (const [field, type, defaultValue] of ADVERSARY_SETTING_FIELDS) {
        game.settings.register(MODULE_ID, ADVERSARY_TRACKER.keys[field], {
            scope: 'world',
            config: false,
            type,
            default: defaultValue,
            onChange: refreshCallback
        });
    }

    // --- VISIBLE SETTINGS (shown in the standard settings menu) ---
    game.settings.register(MODULE_ID, 'gmOnly', {
        name: 'GM Only Mode',
        hint: 'If checked, only the GM can modify tracker values directly on the sheet.',
        scope: 'world',
        config: true,
        type: Boolean,
        default: false,
        onChange: refreshCallback
    });

    game.settings.register(MODULE_ID, 'hideAdversaryTracker', {
        name: 'Hide Adversary Tracker',
        hint: 'If checked, the tracker will not be displayed on adversary sheets for anyone, including the GM.',
        scope: 'world',
        config: false,
        type: Boolean,
        default: false,
        onChange: refreshCallback
    });

    // --- MENU BUTTONS ---
    game.settings.registerMenu(MODULE_ID, 'trackerSettingsMenu', {
        name: 'Tracker 1 Configuration',
        label: 'Open Tracker 1 Settings',
        hint: 'Configure the first character tracker: activation, attributes, visuals, sounds, and chat notifications.',
        icon: 'fas fa-cogs',
        type: Tracker1SettingsApp,
        restricted: true
    });

    game.settings.registerMenu(MODULE_ID, 'tracker2SettingsMenu', {
        name: 'Tracker 2 Configuration',
        label: 'Open Tracker 2 Settings',
        hint: 'Configure the optional second character tracker (disabled by default).',
        icon: 'fas fa-cogs',
        type: Tracker2SettingsApp,
        restricted: true
    });

    game.settings.registerMenu(MODULE_ID, 'advTrackerSettingsMenu', {
        name: 'Adversary Configuration',
        label: 'Open Adversary Tracker Settings',
        hint: 'Configure adversary tracker visuals and mechanics.',
        icon: 'fas fa-cogs',
        type: AdversaryTrackerSettingsApp,
        restricted: true
    });
}
