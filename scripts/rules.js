/*!
 * Daggerheart: Custom Stat Tracker
 * 2026 https://github.com/brunocalado
 *
 * This program is free software: you can redistribute it and/or modify
 * it under the terms of the GNU General Public License version 3.
 */

/**
 * Tracker rules: what a rule can change on an actor, and keeping the Active Effect of each rule in
 * step with its tracker.
 */

import { MODULE_ID } from './constants.js';

// Read from the attacker and added to the target's thresholds, so a negative value favors the
// attacker. "Remove" is left as it reads, not turned around as in Critical: the label names the
// target's threshold, and removing from it is what happens.
const TARGET_THRESHOLDS = {
    targetMajorThreshold: { label: "Target's Major Threshold", name: "DHStatTracker: Target's Major Threshold",
        key: 'system.rules.attack.damage.modifyDamageThresholds.major' },
    targetSevereThreshold: { label: "Target's Severe Threshold", name: "DHStatTracker: Target's Severe Threshold",
        key: 'system.rules.attack.damage.modifyDamageThresholds.severe' }
};

// The system keeps one flat roll bonus and one flat damage bonus; what a bonus applies to (an
// action type, a damage type) is an effect conditional, not a sub-key of the path.
// The system's own `bonus` change type does not replace this: its `damageType` adds a type to the
// damage instead of limiting the bonus to that type.
// `label` is the option in the rules tab, `name` the name of the effect.
export const CHARACTER_RULE_TARGETS = {
    hope: { label: 'Hope Max', name: 'DHStatTracker: Hope', key: 'system.resources.hope.max' },
    hpMax: { label: 'HP Max', name: 'DHStatTracker: HP', key: 'system.resources.hitPoints.max' },
    stressMax: { label: 'Stress Max', name: 'DHStatTracker: Stress', key: 'system.resources.stress.max' },
    scars: { label: 'Scars', name: 'DHStatTracker: Scars', key: 'system.scars' },
    evasion: { label: 'Evasion', name: 'DHStatTracker: Evasion', key: 'system.evasion' },
    spellcasting: { label: 'Spellcasting', name: 'DHStatTracker: Spellcasting', key: 'system.bonuses.roll.bonus',
        conditionals: [{ type: 'actionType', actionTypes: ['spellcast'] }] },
    // Only characters roll duality dice, so only they have these two.
    hopeDamage: { label: 'Damage with Hope', name: 'DHStatTracker: Damage with Hope', key: 'system.bonuses.damage.bonus',
        conditionals: [{ type: 'duality', dualityType: 'hope' }] },
    fearDamage: { label: 'Damage with Fear', name: 'DHStatTracker: Damage with Fear', key: 'system.bonuses.damage.bonus',
        conditionals: [{ type: 'duality', dualityType: 'fear' }] },
    ...TARGET_THRESHOLDS
};

export const ADVERSARY_RULE_TARGETS = {
    stressMax: { label: 'Stress Max', name: 'DHStatTracker: Stress', key: 'system.resources.stress.max' },
    hpMax: { label: 'HP Max', name: 'DHStatTracker: HP', key: 'system.resources.hitPoints.max' },
    attackBonus: { label: 'Attack Bonus', name: 'DHStatTracker: Attack Bonus', key: 'system.bonuses.roll.bonus',
        conditionals: [{ type: 'actionType', actionTypes: ['attack'] }] },
    critical: { label: 'Critical', name: 'DHStatTracker: Critical', key: 'system.criticalThreshold', invertAction: true },
    physicalDmg: { label: 'Physical Damage', name: 'DHStatTracker: Physical Damage', key: 'system.bonuses.damage.bonus',
        conditionals: [{ type: 'damageType', damageType: 'physical' }] },
    magicalDmg: { label: 'Magical Damage', name: 'DHStatTracker: Magical Damage', key: 'system.bonuses.damage.bonus',
        conditionals: [{ type: 'damageType', damageType: 'magical' }] },
    majorThreshold: { label: 'Major Threshold', name: 'DHStatTracker: Major Threshold', key: 'system.damageThresholds.major' },
    severeThreshold: { label: 'Severe Threshold', name: 'DHStatTracker: Severe Threshold', key: 'system.damageThresholds.severe' },
    ...TARGET_THRESHOLDS
};

/** What sets a rule off, and what it does then, with the options shown in the rules tab. */
export const RULE_TRIGGERS = { mark: 'On Mark', unmark: 'On Unmark', maximum: 'On Maximum', minimum: 'On Minimum' };
export const RULE_ACTIONS = { add: 'Add', remove: 'Remove' };

/**
 * Reads the rules stored in a tracker's rules setting.
 * @param {string} settingKey
 * @returns {{ id: string, trigger: string, target: string, action: string }[]}
 */
export function readRules(settingKey) {
    try {
        return JSON.parse(game.settings.get(MODULE_ID, settingKey) || '[]');
    } catch { return []; }
}

/**
 * The `system` data of a rule's effect, in the system's own shape (`system.changes` with a change
 * `type`). `conditionals` is always written, on updates too: the system migrates any effect data
 * that carries changes but no conditionals by rebuilding the conditionals from the change keys,
 * which turns them into `[]` for a flat key and would silently drop a "spellcast only" or
 * "physical damage only" restriction.
 * @param {object} target - A {@link CHARACTER_RULE_TARGETS} / {@link ADVERSARY_RULE_TARGETS} entry.
 * @param {number} value
 * @returns {object}
 */
function _effectSystemData(target, value) {
    return {
        changes: [{ key: target.key, type: 'add', value, phase: 'initial', priority: null }],
        conditionals: target.conditionals ?? []
    };
}

// An evaluation reads an effect and then writes it, so two at once (two quick clicks) would both
// find no effect and both create it.
const _queue = new foundry.utils.Semaphore(1);

/**
 * Brings every rule's effect on an actor in line with its tracker.
 * @param {Actor} actor
 * @param {{ oldValue: number, newValue: number, max: number }} state - `oldValue` equals `newValue`
 *   when it was the maximum that changed.
 * @param {object[]} rules
 * @param {object} targets - {@link CHARACTER_RULE_TARGETS} or {@link ADVERSARY_RULE_TARGETS}.
 * @returns {Promise<void>}
 */
export function evaluateRules(actor, state, rules, targets) {
    return _queue.add(_evaluateRules, actor, state, rules, targets);
}

async function _evaluateRules(actor, { oldValue, newValue, max }, rules, targets) {
    const delta = newValue - oldValue;

    for (const rule of rules) {
        const target = targets[rule.target];
        // With the value unchanged only the maximum moved, and no other trigger depends on it.
        if (!target || (!delta && rule.trigger !== 'maximum')) continue;

        // For inverted targets (like Critical), a lower number is the better one.
        const sign = (rule.action === 'add' ? 1 : -1) * (target.invertAction ? -1 : 1);
        const effect = actor.effects.find(e => e.getFlag(MODULE_ID, 'ruleId') === rule.id);
        const current = Math.max(0, (Number(effect?.system.changes[0]?.value) || 0) * sign);

        // Counted in steps of 1 in the rule's own direction, so undoing pips that were marked before
        // the rule existed stops at zero instead of turning the effect around.
        let steps;
        switch (rule.trigger) {
            case 'mark': steps = Math.max(0, current + delta); break;
            case 'unmark': steps = Math.max(0, current - delta); break;
            case 'maximum': steps = newValue >= max ? 1 : 0; break;
            case 'minimum': steps = newValue === 0 ? 1 : 0; break;
            default: continue;
        }

        if (steps === 0) await effect?.delete();
        else if (!effect) {
            await actor.createEmbeddedDocuments('ActiveEffect', [{
                name: target.name,
                type: 'base',
                img: 'icons/magic/symbols/chevron-elipse-circle-blue.webp',
                description: '<p>Daggerheart: Custom Stat Tracker</p>',
                system: _effectSystemData(target, steps * sign),
                flags: { [MODULE_ID]: { ruleId: rule.id } }
            }]);
        }
        else if (steps !== current) await effect.update({ system: _effectSystemData(target, steps * sign) });
    }
}
