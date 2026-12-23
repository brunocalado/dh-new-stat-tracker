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

// The system keeps one flat roll bonus and one flat damage bonus; what a bonus applies to (an
// action type, a damage type) is an effect conditional, not a sub-key of the path.
export const CHARACTER_RULE_TARGETS = {
    hope:      { key: 'system.resources.hope.max',      name: 'DHStatTracker: Hope' },
    hpMax:     { key: 'system.resources.hitPoints.max',  name: 'DHStatTracker: HP' },
    stressMax: { key: 'system.resources.stress.max',     name: 'DHStatTracker: Stress' },
    scars:        { key: 'system.scars',             name: 'DHStatTracker: Scars' },
    evasion:      { key: 'system.evasion',           name: 'DHStatTracker: Evasion' },
    spellcasting: { key: 'system.bonuses.roll.bonus', name: 'DHStatTracker: Spellcasting',
                    conditionals: [{ type: 'actionType', actionTypes: ['spellcast'] }] }
};

export const ADVERSARY_RULE_TARGETS = {
    stressMax:      { key: 'system.resources.stress.max',     name: 'DHStatTracker: Stress' },
    hpMax:          { key: 'system.resources.hitPoints.max',  name: 'DHStatTracker: HP' },
    attackBonus:    { key: 'system.bonuses.roll.bonus',       name: 'DHStatTracker: Attack Bonus',
                      conditionals: [{ type: 'actionType', actionTypes: ['attack'] }] },
    critical:       { key: 'system.criticalThreshold',        name: 'DHStatTracker: Critical', invertAction: true },
    physicalDmg:    { key: 'system.bonuses.damage.bonus',     name: 'DHStatTracker: Physical Damage',
                      conditionals: [{ type: 'damageType', damageType: 'physical' }] },
    magicalDmg:     { key: 'system.bonuses.damage.bonus',     name: 'DHStatTracker: Magical Damage',
                      conditionals: [{ type: 'damageType', damageType: 'magical' }] },
    majorThreshold: { key: 'system.damageThresholds.major',   name: 'DHStatTracker: Major Threshold' },
    severeThreshold:{ key: 'system.damageThresholds.severe',  name: 'DHStatTracker: Severe Threshold' }
};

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
