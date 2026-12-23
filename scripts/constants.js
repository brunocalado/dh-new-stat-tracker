/*!
 * Daggerheart: Custom Stat Tracker
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Module-wide constants.
 * This is the single source of truth for the module ID and all flag/value limits.
 * Import from here — never hardcode the module ID as a string literal elsewhere.
 */

export const MODULE_ID = 'dh-new-stat-tracker';

/** Flag key for the character tracker value stored on each Actor. */
export const FLAG_KEY = 'value';

/** Flag key for the adversary tracker value stored on each Actor. */
export const ADV_FLAG_KEY = 'adversaryValue';

/** Absolute maximum number of pips for character trackers. */
export const MAX_POSSIBLE_VALUE = 15;

/** Absolute maximum number of pips for adversary trackers. */
export const ADV_MAX_POSSIBLE_VALUE = 9;

/**
 * Per-tracker world settings, expressed as logical field names.
 * Each entry is `[field, type, default]`. The same field list is registered once
 * per character tracker, mapped to that tracker's concrete setting keys (see
 * {@link CHARACTER_TRACKERS}). Path-based defaults are built from {@link MODULE_ID}.
 * The `enabled` default here is a placeholder — each tracker overrides it via its
 * own `defaults` map.
 */
export const TRACKER_SETTING_FIELDS = [
    ['enabled', Boolean, true],
    ['attributeName', String, 'Despair'],
    ['attributeMax', Number, 6],
    ['attributeInverted', Boolean, false],
    ['attributeIcon', String, 'fa-solid fa-skull'],
    ['attributeColor', String, '#e54e4e'],
    ['iconColor', String, '#e54e4e'],
    ['enableCustomBackground', Boolean, false],
    ['customBackgroundColor', String, '#18162e'],
    ['enableCustomBorder', Boolean, false],
    ['customBorderColor', String, '#f3c267'],
    ['attributeSound', String, `modules/${MODULE_ID}/assets/sfx/fear.mp3`],
    ['attributeVolume', Number, 0.9],
    ['pipClickSound', String, `modules/${MODULE_ID}/assets/sfx/pipchange.mp3`],
    ['pipClickVolume', Number, 0.8],
    ['attributeVerbose', Boolean, false],
    ['chatImage', String, ''],
    ['textMax', String, 'MAXIMUM REACHED'],
    ['textDepleted', String, 'DEPLETED'],
    ['trackerRules', String, '[]'],
    ['hideFromPlayers', Boolean, false]
];

/** The adversary tracker's settings, in the same shape as {@link TRACKER_SETTING_FIELDS}. */
export const ADVERSARY_SETTING_FIELDS = [
    ['attributeName', String, 'Tracker'],
    ['attributeMax', Number, 6],
    ['attributeInverted', Boolean, false],
    ['attributeIcon', String, 'fa-solid fa-skull'],
    ['attributeColor', String, '#e54e4e'],
    ['iconColor', String, '#e54e4e'],
    ['enableCustomBackground', Boolean, false],
    ['customBackgroundColor', String, '#18162e'],
    ['enableCustomBorder', Boolean, false],
    ['customBorderColor', String, '#f3c267'],
    ['trackerRules', String, '[]']
];

/**
 * Builds the concrete setting-key map for a tracker from a prefix.
 * Tracker 1 uses an empty prefix so its keys match the legacy names (backwards
 * compatible with existing worlds); tracker 2 uses a `t2` prefix.
 * @param {string} prefix - Camel-case prefix, or '' for the legacy tracker.
 * @param {Array<[string, Function, *]>} fields - {@link TRACKER_SETTING_FIELDS} or {@link ADVERSARY_SETTING_FIELDS}.
 * @returns {Object<string, string>} Map of logical field name → concrete setting key.
 */
function _buildTrackerKeys(prefix, fields) {
    return Object.fromEntries(fields.map(([field]) => {
        const key = prefix ? prefix + field.charAt(0).toUpperCase() + field.slice(1) : field;
        return [field, key];
    }));
}

/**
 * The character trackers supported on the official character sheet (up to two).
 * Each definition carries the actor-flag keys (value, per-actor max modifier, and
 * per-tracker visibility) plus the concrete world-setting key map. Tracker 1 keeps
 * the original un-prefixed keys and is enabled by default; tracker 2 is prefixed
 * and disabled by default.
 * @type {ReadonlyArray<object>}
 */
export const CHARACTER_TRACKERS = [
    {
        index: 1,
        prefix: '',
        flagKey: FLAG_KEY,
        modifierKey: 'maxModifier',
        visibilityKey: 'visibilityMode',
        gmHiddenKey: 'gmHidden',
        keys: _buildTrackerKeys('', TRACKER_SETTING_FIELDS),
        defaults: { enabled: true }
    },
    {
        index: 2,
        prefix: 't2',
        flagKey: 'value2',
        modifierKey: 'maxModifier2',
        visibilityKey: 'visibilityMode2',
        gmHiddenKey: 'gmHidden2',
        keys: _buildTrackerKeys('t2', TRACKER_SETTING_FIELDS),
        defaults: { enabled: false, attributeName: 'Tracker 2' }
    }
];

/** The tracker on adversary sheets, described like the character ones so the same window can edit it. */
export const ADVERSARY_TRACKER = {
    flagKey: ADV_FLAG_KEY,
    keys: {
        ..._buildTrackerKeys('adv', ADVERSARY_SETTING_FIELDS),
        hideAdversaryTracker: 'hideAdversaryTracker' // Never had the prefix.
    }
};

/** Every actor flag that holds a tracker's value. */
export const VALUE_FLAG_KEYS = [...CHARACTER_TRACKERS.map(t => t.flagKey), ADV_FLAG_KEY];

/**
 * All Font Awesome icon classes available for pip customisation.
 * The first entry is an empty string representing the default (skull) icon.
 */
export const AVAILABLE_ICONS = [
    "",
    "fa-solid fa-shield-halved", "fa-solid fa-skull", "fa-solid fa-dragon", "fa-solid fa-hand-fist",
    "fa-solid fa-map-location-dot", "fa-solid fa-compass", "fa-solid fa-key", "fa-solid fa-eye",
    "fa-solid fa-mountain", "fa-solid fa-ghost", "fa-solid fa-hat-wizard", "fa-solid fa-book", "fa-solid fa-flask",
    "fa-solid fa-bolt", "fa-solid fa-sun", "fa-solid fa-moon", "fa-solid fa-crown", "fa-solid fa-feather", "fa-solid fa-mask",
    "fa-solid fa-hand-holding-heart", "fa-solid fa-music", "fa-solid fa-balance-scale", "fa-solid fa-trophy", "fa-solid fa-gem",
    "fa-solid fa-hammer", "fa-solid fa-leaf", "fa-solid fa-anchor", "fa-solid fa-star", "fa-solid fa-khanda", "fa-solid fa-wand-magic-sparkles",
    "fa-solid fa-scroll", "fa-solid fa-coins", "fa-solid fa-dice", "fa-solid fa-fire", "fa-solid fa-snowflake", "fa-solid fa-droplet",
    "fa-solid fa-wind", "fa-solid fa-cloud-bolt", "fa-solid fa-brain", "fa-solid fa-person-running",
    "fa-solid fa-campground", "fa-solid fa-landmark", "fa-solid fa-biohazard", "fa-solid fa-eye-slash",
    "fa-solid fa-heart-pulse", "fa-solid fa-clover",
    "fa-solid fa-vial", "fa-solid fa-hourglass-half", "fa-solid fa-spider", "fa-solid fa-hand-sparkles", "fa-solid fa-crosshairs",
    "fa-solid fa-explosion", "fa-solid fa-ban", "fa-solid fa-handcuffs", "fa-solid fa-magnifying-glass", "fa-solid fa-mountain-sun",
    "fa-solid fa-wand-magic", "fa-solid fa-user-ninja", "fa-solid fa-shoe-prints", "fa-solid fa-puzzle-piece",
    "fa-solid fa-dungeon", "fa-solid fa-mound", "fa-solid fa-vault", "fa-solid fa-ring", "fa-solid fa-envelope-open-text",
    "fa-solid fa-lightbulb", "fa-solid fa-bullseye", "fa-solid fa-seedling", "fa-solid fa-virus",
    "fa-solid fa-link", "fa-solid fa-gears", "fa-solid fa-user-shield", "fa-solid fa-burst", "fa-solid fa-chess-knight"
];
