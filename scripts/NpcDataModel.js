import { openV2Dialog } from "./NotesManager.js";

export const LEVEL_MATRICES = {
    "-1": { hp: { e: 12,  h: 9,   m: 8,   l: 6,   t: 4   }, ac: { e: 18, h: 15, m: 14, l: 12, t: 10 }, atk: { e: 10, h: 8,  m: 6,  l: 4,  t: 2  }, dmg: { e: 4,  h: 3,  m: 2,  l: 1,  t: 1  }, save: { e: 9,  h: 8,  m: 5,  l: 2,  t: 0  }, skill: { e: 8,  h: 5,  m: 4,  l: 2,  t: 0  } },
    0:    { hp: { e: 24,  h: 19,  m: 15,  l: 12,  t: 8   }, ac: { e: 19, h: 16, m: 15, l: 13, t: 11 }, atk: { e: 10, h: 8,  m: 6,  l: 4,  t: 2  }, dmg: { e: 6,  h: 5,  m: 4,  l: 3,  t: 2  }, save: { e: 10, h: 9,  m: 6,  l: 3,  t: 1  }, skill: { e: 9,  h: 6,  m: 5,  l: 3,  t: 1  } },
    1:    { hp: { e: 32,  h: 25,  m: 20,  l: 15,  t: 10  }, ac: { e: 19, h: 16, m: 15, l: 13, t: 11 }, atk: { e: 11, h: 9,  m: 7,  l: 5,  t: 3  }, dmg: { e: 8,  h: 6,  m: 5,  l: 4,  t: 2  }, save: { e: 11, h: 10, m: 7,  l: 4,  t: 2  }, skill: { e: 10, h: 7,  m: 6,  l: 4,  t: 2  } },
    2:    { hp: { e: 48,  h: 38,  m: 30,  l: 23,  t: 16  }, ac: { e: 21, h: 18, m: 17, l: 15, t: 13 }, atk: { e: 13, h: 11, m: 9,  l: 7,  t: 5  }, dmg: { e: 11, h: 9,  m: 8,  l: 6,  t: 4  }, save: { e: 12, h: 11, m: 8,  l: 5,  t: 3  }, skill: { e: 11, h: 8,  m: 7,  l: 5,  t: 3  } },
    3:    { hp: { e: 72,  h: 57,  m: 44,  l: 34,  t: 24  }, ac: { e: 22, h: 19, m: 18, l: 16, t: 14 }, atk: { e: 14, h: 12, m: 10, l: 8,  t: 6  }, dmg: { e: 15, h: 12, m: 10, l: 8,  t: 5  }, save: { e: 14, h: 12, m: 9,  l: 6,  t: 4  }, skill: { e: 13, h: 10, m: 9,  l: 6,  t: 4  } },
    4:    { hp: { e: 95,  h: 76,  m: 60,  l: 45,  t: 32  }, ac: { e: 24, h: 21, m: 20, l: 18, t: 16 }, atk: { e: 16, h: 14, m: 12, l: 9,  t: 7  }, dmg: { e: 18, h: 14, m: 12, l: 9,  t: 6  }, save: { e: 15, h: 14, m: 11, l: 8,  t: 6  }, skill: { e: 15, h: 12, m: 10, l: 8,  t: 6  } },
    5:    { hp: { e: 120, h: 95,  m: 75,  l: 55,  t: 40  }, ac: { e: 25, h: 22, m: 21, l: 19, t: 17 }, atk: { e: 17, h: 15, m: 13, l: 11, t: 9  }, dmg: { e: 20, h: 16, m: 14, l: 11, t: 8  }, save: { e: 17, h: 15, m: 12, l: 9,  t: 7  }, skill: { e: 16, h: 13, m: 12, l: 9,  t: 7  } },
    6:    { hp: { e: 150, h: 120, m: 95,  l: 70,  t: 50  }, ac: { e: 27, h: 24, m: 23, l: 21, t: 19 }, atk: { e: 19, h: 17, m: 15, l: 12, t: 10 }, dmg: { e: 23, h: 19, m: 16, l: 12, t: 9  }, save: { e: 18, h: 17, m: 14, l: 11, t: 8  }, skill: { e: 18, h: 15, m: 13, l: 11, t: 8  } },
    7:    { hp: { e: 180, h: 145, m: 115, l: 86,  t: 60  }, ac: { e: 28, h: 25, m: 24, l: 22, t: 20 }, atk: { e: 20, h: 18, m: 16, l: 13, t: 11 }, dmg: { e: 26, h: 21, m: 18, l: 14, t: 10 }, save: { e: 20, h: 18, m: 15, l: 12, t: 10 }, skill: { e: 20, h: 16, m: 15, l: 12, t: 10 } },
    8:    { hp: { e: 212, h: 170, m: 135, l: 100, t: 70  }, ac: { e: 30, h: 27, m: 26, l: 24, t: 22 }, atk: { e: 22, h: 20, m: 18, l: 15, t: 13 }, dmg: { e: 28, h: 23, m: 20, l: 15, t: 11 }, save: { e: 21, h: 19, m: 16, l: 13, t: 11 }, skill: { e: 21, h: 18, m: 16, l: 13, t: 11 } },
    9:    { hp: { e: 245, h: 195, m: 155, l: 118, t: 82  }, ac: { e: 31, h: 28, m: 27, l: 25, t: 23 }, atk: { e: 23, h: 21, m: 19, l: 16, t: 14 }, dmg: { e: 31, h: 26, m: 22, l: 17, t: 12 }, save: { e: 23, h: 21, m: 18, l: 15, t: 12 }, skill: { e: 23, h: 19, m: 18, l: 15, t: 12 } },
    10:   { hp: { e: 275, h: 220, m: 175, l: 130, t: 92  }, ac: { e: 33, h: 30, m: 29, l: 27, t: 25 }, atk: { e: 25, h: 23, m: 21, l: 17, t: 15 }, dmg: { e: 34, h: 28, m: 24, l: 18, t: 13 }, save: { e: 24, h: 22, m: 19, l: 16, t: 14 }, skill: { e: 25, h: 21, m: 19, l: 16, t: 14 } },
    11:   { hp: { e: 305, h: 245, m: 195, l: 148, t: 104 }, ac: { e: 34, h: 31, m: 30, l: 28, t: 26 }, atk: { e: 27, h: 24, m: 22, l: 19, t: 16 }, dmg: { e: 36, h: 30, m: 26, l: 20, t: 14 }, save: { e: 26, h: 24, m: 21, l: 18, t: 15 }, skill: { e: 26, h: 22, m: 21, l: 18, t: 15 } },
    12:   { hp: { e: 338, h: 270, m: 215, l: 160, t: 112 }, ac: { e: 36, h: 33, m: 32, l: 30, t: 28 }, atk: { e: 28, h: 26, m: 24, l: 20, t: 18 }, dmg: { e: 39, h: 33, m: 28, l: 22, t: 16 }, save: { e: 27, h: 25, m: 22, l: 19, t: 16 }, skill: { e: 28, h: 24, m: 22, l: 19, t: 16 } },
    13:   { hp: { e: 370, h: 295, m: 235, l: 177, t: 124 }, ac: { e: 37, h: 34, m: 33, l: 31, t: 29 }, atk: { e: 29, h: 27, m: 25, l: 21, t: 19 }, dmg: { e: 42, h: 35, m: 30, l: 23, t: 17 }, save: { e: 29, h: 26, m: 23, l: 20, t: 18 }, skill: { e: 30, h: 25, m: 24, l: 20, t: 18 } },
    14:   { hp: { e: 400, h: 320, m: 255, l: 190, t: 134 }, ac: { e: 39, h: 36, m: 35, l: 33, t: 31 }, atk: { e: 31, h: 29, m: 27, l: 23, t: 20 }, dmg: { e: 44, h: 37, m: 32, l: 25, t: 18 }, save: { e: 30, h: 28, m: 25, l: 22, t: 19 }, skill: { e: 31, h: 27, m: 25, l: 22, t: 19 } },
    15:   { hp: { e: 430, h: 345, m: 275, l: 206, t: 144 }, ac: { e: 40, h: 37, m: 36, l: 34, t: 32 }, atk: { e: 32, h: 30, m: 28, l: 24, t: 21 }, dmg: { e: 47, h: 40, m: 34, l: 26, t: 19 }, save: { e: 32, h: 29, m: 26, l: 23, t: 20 }, skill: { e: 33, h: 28, m: 27, l: 23, t: 20 } },
    16:   { hp: { e: 462, h: 370, m: 295, l: 221, t: 155 }, ac: { e: 42, h: 39, m: 38, l: 36, t: 34 }, atk: { e: 34, h: 32, m: 30, l: 25, t: 23 }, dmg: { e: 50, h: 42, m: 36, l: 28, t: 20 }, save: { e: 33, h: 30, m: 28, l: 25, t: 22 }, skill: { e: 35, h: 30, m: 28, l: 25, t: 22 } },
    17:   { hp: { e: 495, h: 395, m: 315, l: 236, t: 165 }, ac: { e: 43, h: 40, m: 39, l: 37, t: 35 }, atk: { e: 35, h: 33, m: 31, l: 27, t: 24 }, dmg: { e: 52, h: 45, m: 38, l: 29, t: 21 }, save: { e: 35, h: 32, m: 29, l: 26, t: 23 }, skill: { e: 36, h: 32, m: 30, l: 26, t: 23 } },
    18:   { hp: { e: 525, h: 420, m: 335, l: 250, t: 175 }, ac: { e: 45, h: 42, m: 41, l: 39, t: 37 }, atk: { e: 37, h: 35, m: 33, l: 28, t: 25 }, dmg: { e: 55, h: 47, m: 40, l: 31, t: 22 }, save: { e: 36, h: 33, m: 30, l: 27, t: 24 }, skill: { e: 38, h: 33, m: 31, l: 27, t: 24 } },
    19:   { hp: { e: 555, h: 445, m: 355, l: 268, t: 188 }, ac: { e: 46, h: 43, m: 42, l: 40, t: 38 }, atk: { e: 38, h: 36, m: 34, l: 29, t: 27 }, dmg: { e: 58, h: 49, m: 42, l: 33, t: 24 }, save: { e: 38, h: 35, m: 32, l: 29, t: 26 }, skill: { e: 40, h: 35, m: 33, l: 29, t: 26 } },
    20:   { hp: { e: 588, h: 470, m: 375, l: 280, t: 196 }, ac: { e: 48, h: 45, m: 44, l: 42, t: 40 }, atk: { e: 40, h: 38, m: 36, l: 31, t: 28 }, dmg: { e: 60, h: 52, m: 44, l: 34, t: 25 }, save: { e: 39, h: 36, m: 33, l: 30, t: 27 }, skill: { e: 41, h: 36, m: 34, l: 30, t: 27 } },
    21:   { hp: { e: 625, h: 500, m: 400, l: 300, t: 210 }, ac: { e: 49, h: 46, m: 45, l: 43, t: 41 }, atk: { e: 41, h: 39, m: 37, l: 32, t: 29 }, dmg: { e: 63, h: 54, m: 46, l: 36, t: 26 }, save: { e: 41, h: 38, m: 35, l: 32, t: 28 }, skill: { e: 43, h: 38, m: 36, l: 32, t: 28 } },
    22:   { hp: { e: 675, h: 540, m: 430, l: 322, t: 225 }, ac: { e: 51, h: 48, m: 47, l: 45, t: 43 }, atk: { e: 43, h: 41, m: 39, l: 33, t: 31 }, dmg: { e: 66, h: 57, m: 48, l: 38, t: 28 }, save: { e: 43, h: 39, m: 36, l: 33, t: 30 }, skill: { e: 45, h: 39, m: 37, l: 33, t: 30 } },
    23:   { hp: { e: 720, h: 575, m: 460, l: 345, t: 242 }, ac: { e: 52, h: 49, m: 48, l: 46, t: 44 }, atk: { e: 44, h: 42, m: 40, l: 35, t: 32 }, dmg: { e: 68, h: 59, m: 50, l: 40, t: 29 }, save: { e: 44, h: 40, m: 37, l: 34, t: 31 }, skill: { e: 46, h: 41, m: 39, l: 34, t: 31 } },
    24:   { hp: { e: 790, h: 633, m: 500, l: 375, t: 262 }, ac: { e: 54, h: 51, m: 50, l: 48, t: 46 }, atk: { e: 46, h: 44, m: 42, l: 36, t: 33 }, dmg: { e: 72, h: 62, m: 52, l: 42, t: 30 }, save: { e: 46, h: 42, m: 38, l: 36, t: 32 }, skill: { e: 48, h: 42, m: 40, l: 36, t: 32 } }
};

export const DEFAULT_ROLE_PRESETS = {
    soldier:    { label: "Soldier",    desc: "Armored frontliner with reliable accuracy and Fortitude", hp: "high", ac: "high", fort: "high", ref: "mod",  will: "low",  per: "mod",  atk: "high", dmg: "high" },
    brute:      { label: "Brute",      desc: "Massive HP pool and crushing hits at the cost of AC",     hp: "ext",  ac: "low",  fort: "high", ref: "low",  will: "mod",  per: "low",  atk: "high", dmg: "ext"  },
    skirmisher: { label: "Skirmisher", desc: "Mobile striker with sharp Perception and Reflex",         hp: "mod",  ac: "mod",  fort: "mod",  ref: "high", will: "low",  per: "high", atk: "high", dmg: "mod"  },
    caster:     { label: "Caster",     desc: "Fragile backline threat built around Will and spells",    hp: "low",  ac: "low",  fort: "low",  ref: "mod",  will: "high", per: "mod",  atk: "mod",  dmg: "low"  },
    boss:       { label: "Boss",       desc: "Solo apex threat with elite offense and defenses",        hp: "ext",  ac: "high", fort: "high", ref: "high", will: "high", per: "high", atk: "ext",  dmg: "high" }
};

export const ROLE_PRESETS = DEFAULT_ROLE_PRESETS;

const PRESET_STAT_KEYS = ["hp", "ac", "fort", "ref", "will", "per", "atk", "dmg"];

export function getRolePresets() {
    let overrides = {};
    try {
        overrides = game.settings.get("pf2e-npc-architect", "presetOverrides") || {};
    } catch (err) {
        overrides = {};
    }

    const merged = {};
    for (const [key, def] of Object.entries(DEFAULT_ROLE_PRESETS)) {
        const ov = overrides[key] || {};
        const entry = { ...def, ...ov, label: def.label, desc: def.desc };
        entry.isModified = PRESET_STAT_KEYS.some(stat => entry[stat] !== def[stat]);
        merged[key] = entry;
    }
    return merged;
}

export function computeStrikeFormula(currentFormula, targetAvgDamage) {
    const safeTarget = Math.max(1, Math.round(targetAvgDamage));
    const diceMatch = String(currentFormula || "").match(/(\d+)d(\d+)/);
    if (!diceMatch) return `${safeTarget}`;

    const dieFaces = parseInt(diceMatch[2]);
    const avgDieResult = (dieFaces + 1) / 2;
    let newDiceCount = Math.floor((safeTarget * 0.75) / avgDieResult);
    if (newDiceCount < 1) newDiceCount = 1;
    let flatMod = Math.round(safeTarget - (newDiceCount * avgDieResult));
    if (flatMod < 0) flatMod = 0;

    return flatMod > 0 ? `${newDiceCount}d${dieFaces} + ${flatMod}` : `${newDiceCount}d${dieFaces}`;
}

const SKILL_MAP = {
    "acrobatics": "acr", "arcana": "arc", "athletics": "ath", "crafting": "cra",
    "deception": "dec", "diplomacy": "dip", "intimidation": "itm", "medicine": "med",
    "nature": "nat", "occultism": "occ", "performance": "prf", "religion": "rel",
    "society": "soc", "stealth": "ste", "survival": "sur", "thievery": "thi"
};

export function normalizeTierKey(val, fallback = "mod") {
    const clean = String(val || fallback).trim().toLowerCase();
    if (clean === "e" || clean === "ext" || clean === "extreme") return "e";
    if (clean === "h" || clean === "high") return "h";
    if (clean === "m" || clean === "mod" || clean === "moderate") return "m";
    if (clean === "l" || clean === "low") return "l";
    if (clean === "t" || clean === "ter" || clean === "terrible") return "t";
    return normalizeTierKey(fallback, "m");
}

function getTemplateAdjustmentDeltas(baseLevel, adjustment = "normal") {
    if (adjustment === "elite") {
        const hp = baseLevel <= 1 ? 10 : baseLevel <= 4 ? 15 : baseLevel <= 19 ? 20 : 30;
        return { levelDelta: 1, hp, stat: 2, dmg: 2 };
    }
    if (adjustment === "weak") {
        const hp = baseLevel <= 2 ? -10 : baseLevel <= 5 ? -15 : baseLevel <= 20 ? -20 : -30;
        return { levelDelta: -1, hp, stat: -2, dmg: -2 };
    }
    return { levelDelta: 0, hp: 0, stat: 0, dmg: 0 };
}

function resolveBlueprint(targetLevel, roleKey) {
    let blueprint = null;
    const boostedSkills = new Set();
    let customArchetypeDef = null;
    const livePresets = getRolePresets();

    if (livePresets[roleKey]) {
        const p = livePresets[roleKey];
        blueprint = {
            hp: normalizeTierKey(p.hp),
            ac: normalizeTierKey(p.ac),
            fort: normalizeTierKey(p.fort),
            ref: normalizeTierKey(p.ref),
            will: normalizeTierKey(p.will),
            per: normalizeTierKey(p.per),
            atk: normalizeTierKey(p.atk),
            dmg: normalizeTierKey(p.dmg),
            items: []
        };
    } else {
        const customArchetypes = game.settings.get("pf2e-npc-architect", "customArchetypes") || {};
        const archetype = customArchetypes[roleKey];
        customArchetypeDef = archetype || null;

        if (archetype && Array.isArray(archetype.levels) && archetype.levels.length > 0) {
            const clampedLookup = Math.max(1, Math.min(archetype.levels.length, targetLevel));
            const levelData = archetype.levels.find(l => l.level === clampedLookup) || archetype.levels[archetype.levels.length - 1];

            archetype.levels.forEach(l => {
                if (l.level <= targetLevel && l.skill) {
                    l.skill.split(",").forEach(s => {
                        const cleanName = s.trim().toLowerCase();
                        if (SKILL_MAP[cleanName]) {
                            boostedSkills.add(SKILL_MAP[cleanName]);
                        }
                    });
                }
            });

            if (levelData) {
                blueprint = {
                    hp: normalizeTierKey(levelData.hp, "mod"),
                    ac: normalizeTierKey(levelData.ac, "mod"),
                    fort: normalizeTierKey(levelData.fort, "mod"),
                    ref: normalizeTierKey(levelData.ref, "mod"),
                    will: normalizeTierKey(levelData.will, "mod"),
                    per: normalizeTierKey(levelData.per, "mod"),
                    atk: normalizeTierKey(levelData.atk, "high"),
                    dmg: normalizeTierKey(levelData.dmg, "high"),
                    items: levelData.items || []
                };
            }
        }
    }

    return { blueprint, boostedSkills, customArchetypeDef };
}

/**
 * Builds a complete level-by-level numeric progression table for a preset or custom archetype.
 */
export function getArchetypeProgressionTable(roleKey) {
    const livePresets = getRolePresets();
    const rows = [];

    if (livePresets[roleKey]) {
        const p = livePresets[roleKey];
        const tiers = {
            hp: normalizeTierKey(p.hp),
            ac: normalizeTierKey(p.ac),
            fort: normalizeTierKey(p.fort),
            ref: normalizeTierKey(p.ref),
            will: normalizeTierKey(p.will),
            per: normalizeTierKey(p.per),
            atk: normalizeTierKey(p.atk),
            dmg: normalizeTierKey(p.dmg)
        };

        for (let lvl = -1; lvl <= 24; lvl++) {
            const m = LEVEL_MATRICES[lvl];
            if (!m) continue;
            const atkVal = m.atk[tiers.atk];
            rows.push({
                level: lvl,
                hp: m.hp[tiers.hp],
                ac: m.ac[tiers.ac],
                fort: m.save[tiers.fort],
                ref: m.save[tiers.ref],
                will: m.save[tiers.will],
                per: m.save[tiers.per],
                atk: atkVal,
                dmg: m.dmg[tiers.dmg],
                spellDc: atkVal + 8,
                tiers,
                skill: "",
                items: []
            });
        }
        return { isCustom: false, isCaster: roleKey === "caster", rows };
    }

    const customArchetypes = game.settings.get("pf2e-npc-architect", "customArchetypes") || {};
    const archetype = customArchetypes[roleKey];
    if (!archetype || !Array.isArray(archetype.levels)) return null;

    for (const l of archetype.levels) {
        const lvl = parseInt(l.level);
        const m = LEVEL_MATRICES[lvl];
        if (!m) continue;
        const tiers = {
            hp: normalizeTierKey(l.hp, "mod"),
            ac: normalizeTierKey(l.ac, "mod"),
            fort: normalizeTierKey(l.fort, "mod"),
            ref: normalizeTierKey(l.ref, "mod"),
            will: normalizeTierKey(l.will, "mod"),
            per: normalizeTierKey(l.per, "mod"),
            atk: normalizeTierKey(l.atk, "high"),
            dmg: normalizeTierKey(l.dmg, "high")
        };
        const atkVal = m.atk[tiers.atk];
        rows.push({
            level: lvl,
            hp: m.hp[tiers.hp],
            ac: m.ac[tiers.ac],
            fort: m.save[tiers.fort],
            ref: m.save[tiers.ref],
            will: m.save[tiers.will],
            per: m.save[tiers.per],
            atk: atkVal,
            dmg: m.dmg[tiers.dmg],
            spellDc: atkVal + 8,
            tiers,
            skill: l.skill || "",
            items: Array.isArray(l.items) ? l.items : []
        });
    }

    return { isCustom: true, isCaster: !!archetype.isCaster, rows };
}

/**
 * Pure non-destructive preview calculator for the Scaling Dashboard & Strike Matrix.
 */
export function computeStatPreview(actor, rawTargetLevel, roleKey, adjustment = "normal", strikeOverrides = {}) {
    const baseLevel = Math.max(-1, Math.min(24, parseInt(rawTargetLevel) || 0));
    const matrix = LEVEL_MATRICES[baseLevel];
    const { blueprint, boostedSkills, customArchetypeDef } = resolveBlueprint(baseLevel, roleKey);
    if (!matrix || !blueprint) return null;

    const adj = getTemplateAdjustmentDeltas(baseLevel, adjustment);
    const effectiveLevel = Math.max(-1, Math.min(25, baseLevel + adj.levelDelta));

    const targetHp = Math.max(1, matrix.hp[blueprint.hp] + adj.hp);
    const targetAc = matrix.ac[blueprint.ac] + adj.stat;
    const targetFort = matrix.save[blueprint.fort] + adj.stat;
    const targetRef = matrix.save[blueprint.ref] + adj.stat;
    const targetWill = matrix.save[blueprint.will] + adj.stat;
    const targetPer = matrix.save[blueprint.per] + adj.stat;
    const targetAtk = matrix.atk[blueprint.atk] + adj.stat;
    const targetDmg = Math.max(1, matrix.dmg[blueprint.dmg] + adj.dmg);
    const targetSpellAtk = matrix.atk[blueprint.atk] + adj.stat;
    const targetSpellDc = targetSpellAtk + 8;

    const currentStrikes = actor.items.filter(i => i.type === "melee");
    let currentMaxAtk = null;
    const strikePreviews = currentStrikes.map(s => {
        const currentBonus = parseInt(s.system?.bonus?.value) || 0;
        if (currentMaxAtk === null || currentBonus > currentMaxAtk) currentMaxAtk = currentBonus;

        const ov = strikeOverrides?.[s.id] || {};
        const atkTier = normalizeTierKey(ov.atk, blueprint.atk);
        const dmgTier = normalizeTierKey(ov.dmg, blueprint.dmg);
        const skip = !!ov.skip;

        const newBonus = matrix.atk[atkTier] + adj.stat;
        const newAvgDmg = Math.max(1, matrix.dmg[dmgTier] + adj.dmg);

        const damageRolls = s.system?.damageRolls || {};
        const firstRollKey = Object.keys(damageRolls)[0];
        const currentFormula = firstRollKey ? (damageRolls[firstRollKey].damage || "") : "";
        const damageType = firstRollKey ? (damageRolls[firstRollKey].damageType || "") : "";
        const newFormula = firstRollKey ? computeStrikeFormula(currentFormula, newAvgDmg) : "";

        return {
            id: s.id,
            name: s.name,
            img: s.img || "systems/pf2e/icons/default-icons/melee.svg",
            isRanged: s.system?.weaponType?.value === "ranged",
            currentBonus,
            newBonus,
            currentFormula,
            newFormula,
            newAvgDmg,
            damageType,
            atkTier,
            dmgTier,
            isCustom: !!(ov.atk || ov.dmg || ov.skip),
            skip
        };
    });

    const currentSpellEntries = actor.items.filter(i => i.type === "spellcastingEntry");
    const currentSpellDc = currentSpellEntries.length > 0 ? (currentSpellEntries[0].system?.spelldc?.dc ?? null) : null;

    const current = {
        level: actor.system?.details?.level?.value ?? 0,
        hp: actor.system?.attributes?.hp?.max ?? 0,
        ac: actor.system?.attributes?.ac?.value ?? 10,
        fort: actor.system?.saves?.fortitude?.value ?? 0,
        ref: actor.system?.saves?.reflex?.value ?? 0,
        will: actor.system?.saves?.will?.value ?? 0,
        per: actor.system?.attributes?.perception?.value ?? 0,
        atk: currentMaxAtk,
        spellDc: currentSpellDc
    };

    let pendingItemsCount = 0;
    if (customArchetypeDef?.levels) {
        customArchetypeDef.levels.forEach(l => {
            if (l.level <= baseLevel && Array.isArray(l.items)) pendingItemsCount += l.items.length;
        });
    }

    return {
        baseLevel,
        effectiveLevel,
        adjustment,
        blueprint,
        current,
        target: {
            level: effectiveLevel,
            hp: targetHp,
            ac: targetAc,
            fort: targetFort,
            ref: targetRef,
            will: targetWill,
            per: targetPer,
            atk: targetAtk,
            dmg: targetDmg,
            spellAtk: targetSpellAtk,
            spellDc: targetSpellDc
        },
        strikes: strikePreviews,
        boostedSkills: Array.from(boostedSkills),
        pendingItemsCount,
        isCaster: !!(customArchetypeDef?.isCaster || roleKey === "caster" || currentSpellEntries.length > 0),
        hasStrikes: currentStrikes.length > 0
    };
}

export async function updateNpcStats(actor, targetLevel, roleKey, adjustment = "normal", strikeOverrides = {}) {
    if (actor._isArchitectScaling) {
        ui.notifications.warn("NPC Architect: Processing update, please wait...");
        return;
    }
    actor._isArchitectScaling = true;

    try {
        const parsedLevel = parseInt(targetLevel);
        const matrix = LEVEL_MATRICES[parsedLevel];
        if (!matrix) {
            return ui.notifications.error("NPC Architect: Level out of bounds (-1 to 24).");
        }

        const { blueprint, boostedSkills, customArchetypeDef } = resolveBlueprint(parsedLevel, roleKey);
        if (!blueprint) {
            return ui.notifications.error("NPC Architect: No role or custom class data found.");
        }

        const currentLevel = actor.system?.details?.level?.value || 0;
        const adj = getTemplateAdjustmentDeltas(parsedLevel, adjustment);
        const effectiveLevel = Math.max(-1, Math.min(25, parsedLevel + adj.levelDelta));

        const targetHp = Math.max(1, matrix.hp[blueprint.hp] + adj.hp);
        const targetAc = matrix.ac[blueprint.ac] + adj.stat;
        const targetFort = matrix.save[blueprint.fort] + adj.stat;
        const targetRef = matrix.save[blueprint.ref] + adj.stat;
        const targetWill = matrix.save[blueprint.will] + adj.stat;
        const targetPer = matrix.save[blueprint.per] + adj.stat;
        const targetAttackBonus = matrix.atk[blueprint.atk] + adj.stat;
        const targetAvgDamage = Math.max(1, matrix.dmg[blueprint.dmg] + adj.dmg);
        const targetSpellAttack = matrix.atk[blueprint.atk] + adj.stat;
        const targetSpellDc = targetSpellAttack + 8;

        const updateData = {
            "system.details.level.value": effectiveLevel,
            "system.attributes.hp.max": targetHp,
            "system.attributes.hp.value": targetHp,
            "system.attributes.ac.value": targetAc,
            "system.saves.fortitude.value": targetFort,
            "system.saves.reflex.value": targetRef,
            "system.saves.will.value": targetWill,
            "system.attributes.perception.value": targetPer
        };
        await actor.update(updateData);

        const levelDiff = effectiveLevel - currentLevel;
        const skillUpdates = {};

        if (levelDiff !== 0 && actor.system?.skills) {
            for (const [key, skill] of Object.entries(actor.system.skills)) {
                const currentBase = skill.base || 0;
                if (currentBase > 0) {
                    skillUpdates[`system.skills.${key}.base`] = currentBase + levelDiff;
                }
            }
        }

        boostedSkills.forEach(skillKey => {
            skillUpdates[`system.skills.${skillKey}.base`] = matrix.skill.h + adj.stat;
        });

        if (Object.keys(skillUpdates).length > 0) {
            await actor.update(skillUpdates);
            if (boostedSkills.size > 0) {
                ui.notifications.info(`Skills Trained to High: ${Array.from(boostedSkills).join(", ")}`);
            }
        }

        const spellcastingEntries = actor.items.filter(i => i.type === "spellcastingEntry");
        if (spellcastingEntries.length > 0) {
            const spellUpdates = spellcastingEntries.map(entry => ({
                _id: entry.id,
                "system.spelldc.value": targetSpellAttack,
                "system.spelldc.dc": targetSpellDc
            }));
            await actor.updateEmbeddedDocuments("Item", spellUpdates);
        }

        const strikes = actor.items.filter(i => i.type === "melee");
        if (strikes.length > 0) {
            const itemUpdates = [];

            for (const strike of strikes) {
                const ov = strikeOverrides?.[strike.id] || {};
                if (ov.skip) continue;

                const atkTier = normalizeTierKey(ov.atk, blueprint.atk);
                const dmgTier = normalizeTierKey(ov.dmg, blueprint.dmg);
                const strikeAtk = matrix.atk[atkTier] + adj.stat;
                const strikeDmg = Math.max(1, matrix.dmg[dmgTier] + adj.dmg);

                const update = { _id: strike.id, "system.bonus.value": strikeAtk };

                const damageRolls = strike.system.damageRolls || {};
                const firstRollKey = Object.keys(damageRolls)[0];
                if (firstRollKey) {
                    const currentFormula = damageRolls[firstRollKey].damage;
                    update[`system.damageRolls.${firstRollKey}.damage`] = computeStrikeFormula(currentFormula, strikeDmg);
                }
                itemUpdates.push(update);
            }

            if (itemUpdates.length > 0) {
                await actor.updateEmbeddedDocuments("Item", itemUpdates);
            }
        } else {
            openForgeWeaponDialog(actor, parsedLevel, targetAttackBonus, targetAvgDamage, targetSpellDc, true);
        }

        if (customArchetypeDef && customArchetypeDef.levels) {
            const itemsToFetch = [];
            customArchetypeDef.levels.forEach(l => {
                if (l.level <= parsedLevel && l.items) {
                    l.items.forEach(i => itemsToFetch.push({ uuid: i.uuid, rank: i.rank }));
                }
            });

            itemsToFetch.reverse();

            if (itemsToFetch.length > 0 || customArchetypeDef.isCaster) {
                let entryId = null;
                const itemsToCreate = [];
                const itemsToDelete = new Set();
                const processedItemNames = new Set();
                const processedSpells = new Set();

                if (customArchetypeDef.isCaster) {
                    const wType = customArchetypeDef.tradition || "arcane";
                    const maxSpellLevel = Math.max(1, Math.min(10, Math.ceil(parsedLevel / 2)));
                    const slotConfig = {};
                    for (let i = 1; i <= maxSpellLevel; i++) {
                        slotConfig[`slot${i}`] = { max: 3, value: 3 };
                    }

                    const existingEntry = actor.items.find(i => i.type === "spellcastingEntry" && i.system.tradition?.value === wType);
                    if (existingEntry) {
                        entryId = existingEntry.id;
                        await existingEntry.update({
                            "system.slots": slotConfig,
                            "system.spelldc.value": targetSpellAttack,
                            "system.spelldc.dc": targetSpellDc
                        });
                    } else {
                        const spellcastingEntry = {
                            name: `${wType.charAt(0).toUpperCase() + wType.slice(1)} Spells`,
                            type: "spellcastingEntry",
                            img: "systems/pf2e/icons/default-icons/spellcastingEntry.svg",
                            system: {
                                tradition: { value: wType },
                                prepared: { value: "spontaneous" },
                                spelldc: { value: targetSpellAttack, dc: targetSpellDc },
                                slots: slotConfig
                            }
                        };
                        const createdEntry = await actor.createEmbeddedDocuments("Item", [spellcastingEntry]);
                        entryId = createdEntry[0].id;
                    }
                }

                for (const req of itemsToFetch) {
                    const sourceItem = await fromUuid(req.uuid);
                    if (sourceItem) {
                        let shouldInject = true;

                        if (sourceItem.type === "spell") {
                            const incomingRank = req.rank ? parseInt(req.rank) : (sourceItem.system?.level?.value || 1);
                            const spellKey = `${sourceItem.name}-${incomingRank}`;

                            const exactDuplicates = actor.items.filter(i =>
                                i.name === sourceItem.name &&
                                i.type === "spell" &&
                                (i.flags?.["pf2e-npc-architect"]?.injectedRank === incomingRank ||
                                 (i.system?.location?.heightenedLevel || i.system?.level?.value || 1) === incomingRank)
                            );

                            if (exactDuplicates.length > 0 || processedSpells.has(spellKey)) {
                                shouldInject = false;
                            } else {
                                processedSpells.add(spellKey);
                            }
                        } else {
                            if (processedItemNames.has(sourceItem.name)) {
                                shouldInject = false;
                            } else {
                                processedItemNames.add(sourceItem.name);
                                const duplicates = actor.items.filter(i => i.name === sourceItem.name && i.type !== "spell");
                                if (duplicates.length > 0) {
                                    duplicates.forEach(d => itemsToDelete.add(d.id));
                                }
                            }
                        }

                        if (shouldInject) {
                            const itemData = sourceItem.toObject();
                            delete itemData._id;

                            if (itemData.type === "spell") {
                                itemData.flags = itemData.flags || {};
                                itemData.flags["pf2e-npc-architect"] = { injectedRank: req.rank ? parseInt(req.rank) : (itemData.system?.level?.value || 1) };

                                if (entryId) {
                                    if (!itemData.system) itemData.system = {};
                                    if (!itemData.system.location) itemData.system.location = {};
                                    itemData.system.location.value = entryId;
                                    if (req.rank) {
                                        itemData.system.location.heightenedLevel = parseInt(req.rank);
                                    }
                                }
                            }
                            itemsToCreate.push(itemData);
                        }
                    }
                }

                if (itemsToDelete.size > 0) {
                    await actor.deleteEmbeddedDocuments("Item", Array.from(itemsToDelete));
                }

                if (itemsToCreate.length > 0) {
                    await actor.createEmbeddedDocuments("Item", itemsToCreate);
                    ui.notifications.info(`Injected ${itemsToCreate.length} features. Overwrote ${itemsToDelete.size} outdated abilities.`);
                }
            }
        }

        const adjTag = adjustment !== "normal" ? ` (${adjustment.charAt(0).toUpperCase() + adjustment.slice(1)})` : "";
        ui.notifications.info(`NPC Architect: Scaled ${actor.name} to Level ${effectiveLevel}${adjTag}.`);
    } finally {
        actor._isArchitectScaling = false;
    }
}

export async function quickForge(actor) {
    const rawLevel = actor.system?.details?.level?.value ?? 0;
    const clampedLevel = Math.max(-1, Math.min(24, rawLevel));
    const matrix = LEVEL_MATRICES[clampedLevel];
    if (!matrix) return ui.notifications.error("NPC Architect: Level out of bounds.");

    const targetAttackBonus = matrix.atk.h;
    const targetAvgDamage = matrix.dmg.h;
    const targetSpellDc = targetAttackBonus + 8;

    openForgeWeaponDialog(actor, clampedLevel, targetAttackBonus, targetAvgDamage, targetSpellDc, false);
}

function openForgeWeaponDialog(actor, targetLevel, targetAttackBonus, targetAvgDamage, targetSpellDc, includeCasterSpells) {
    const dialogContent = `
        <div class="v2-dialog-body">
            <p style="margin:0; color:#cfccc4;">${includeCasterSpells ? "This NPC is unarmed." : `Level ${targetLevel} Quick Forge.`} Target math: <strong style="color:#f0ca7d;">${targetAvgDamage} avg damage, +${targetAttackBonus} to hit</strong>.</p>
            <div class="v2-field">
                <label>Weapon Name</label>
                <input type="text" id="forge-name" value="${includeCasterSpells ? "Basic Strike" : "Quick Strike"}" autofocus>
            </div>
            <div class="v2-row">
                <div class="v2-field">
                    <label>Combat Style</label>
                    <select id="forge-type">
                        <option value="melee">Martial: Melee</option>
                        <option value="ranged">Martial: Ranged</option>
                        <option value="arcane">Caster: Arcane</option>
                        <option value="divine">Caster: Divine</option>
                        <option value="occult">Caster: Occult</option>
                        <option value="primal">Caster: Primal</option>
                    </select>
                </div>
                <div class="v2-field">
                    <label>Damage Type</label>
                    <select id="forge-dmg">
                        <option value="bludgeoning">Bludgeoning</option>
                        <option value="piercing">Piercing</option>
                        <option value="slashing">Slashing</option>
                        <option value="fire">Fire</option>
                        <option value="cold">Cold</option>
                        <option value="electricity">Electricity</option>
                        <option value="acid">Acid</option>
                        <option value="sonic">Sonic</option>
                        <option value="force">Force</option>
                        <option value="mental">Mental</option>
                        <option value="void">Void</option>
                        <option value="vitality">Vitality</option>
                    </select>
                </div>
                <div class="v2-field" style="flex:0.6;">
                    <label>Base Die</label>
                    <select id="forge-die">
                        <option value="random">Random</option>
                        <option value="4">d4</option>
                        <option value="6">d6</option>
                        <option value="8">d8</option>
                        <option value="10">d10</option>
                        <option value="12">d12</option>
                    </select>
                </div>
            </div>
            <div class="v2-field">
                <label>Common Traits</label>
                <div class="v2-trait-grid">
                    <label><input type="checkbox" class="forge-trait" value="agile"> Agile</label>
                    <label><input type="checkbox" class="forge-trait" value="finesse"> Finesse</label>
                    <label><input type="checkbox" class="forge-trait" value="reach"> Reach</label>
                    <label><input type="checkbox" class="forge-trait" value="sweep"> Sweep</label>
                    <label><input type="checkbox" class="forge-trait" value="thrown"> Thrown</label>
                    <label><input type="checkbox" class="forge-trait" value="magical"> Magical</label>
                </div>
            </div>
            <div class="v2-field">
                <label>Extra Traits (Comma-Separated)</label>
                <input type="text" id="forge-custom-traits" placeholder="deadly-d12, range-increment-60">
            </div>
        </div>
    `;

    openV2Dialog({
        title: includeCasterSpells ? "Forge NPC Loadout" : "Quick Forge Loadout",
        width: 480,
        content: dialogContent,
        buttons: [
            {
                action: "forge",
                icon: "fas fa-hammer",
                label: includeCasterSpells ? "Forge Loadout" : "Forge Now",
                default: true,
                class: "primary",
                callback: async html => {
                    const wName = html.find("#forge-name").val() || "Quick Strike";
                    const wType = html.find("#forge-type").val();
                    const wDmg = html.find("#forge-dmg").val();
                    let wDie = html.find("#forge-die").val();

                    const isCaster = ["arcane", "divine", "occult", "primal"].includes(wType);

                    if (wDie === "random") {
                        const diceOptions = [4, 6, 8, 10, 12];
                        wDie = diceOptions[Math.floor(Math.random() * diceOptions.length)];
                    } else {
                        wDie = parseInt(wDie);
                    }

                    const avgDieResult = (wDie + 1) / 2;
                    let diceCount = Math.floor((targetAvgDamage * 0.75) / avgDieResult);
                    if (diceCount < 1) diceCount = 1;
                    let finalFlatMod = Math.round(targetAvgDamage - (diceCount * avgDieResult));
                    if (finalFlatMod < 0) finalFlatMod = 0;

                    const traits = [];
                    html.find(".forge-trait:checked").each((i, cb) => traits.push(cb.value));
                    if (isCaster && !traits.includes("magical")) traits.push("magical");

                    const customTraitsStr = html.find("#forge-custom-traits").val();
                    if (customTraitsStr) {
                        customTraitsStr.split(",").forEach(t => {
                            const clean = t.trim().toLowerCase().replace(/\s+/g, "-");
                            if (clean) traits.push(clean);
                        });
                    }

                    const itemsToCreate = [{
                        name: wName,
                        type: "melee",
                        img: isCaster || wType === "ranged" ? "systems/pf2e/icons/default-icons/ranged.svg" : "systems/pf2e/icons/default-icons/melee.svg",
                        system: {
                            weaponType: { value: isCaster ? "ranged" : wType },
                            traits: { value: traits },
                            damageRolls: { "strike1": { damage: `${diceCount}d${wDie} + ${finalFlatMod}`, damageType: wDmg } },
                            bonus: { value: targetAttackBonus }
                        }
                    }];

                    let maxSpellLevel = 0;
                    if (isCaster && includeCasterSpells) {
                        maxSpellLevel = Math.max(1, Math.min(10, Math.ceil(parseInt(targetLevel) / 2)));
                        const slotConfig = {};
                        for (let i = 1; i <= maxSpellLevel; i++) {
                            slotConfig[`slot${i}`] = { max: 3, value: 3 };
                        }

                        itemsToCreate.push({
                            name: `${wType.charAt(0).toUpperCase() + wType.slice(1)} Spells`,
                            type: "spellcastingEntry",
                            img: "systems/pf2e/icons/default-icons/spellcastingEntry.svg",
                            system: {
                                tradition: { value: wType },
                                prepared: { value: "spontaneous" },
                                spelldc: { value: targetAttackBonus, dc: targetSpellDc },
                                slots: slotConfig
                            }
                        });
                    }

                    const createdItems = await actor.createEmbeddedDocuments("Item", itemsToCreate);
                    ui.notifications.info(`NPC Architect: Forged ${wName} for ${actor.name}.`);

                    if (isCaster && includeCasterSpells) {
                        const entryId = createdItems.find(i => i.type === "spellcastingEntry")?.id;
                        if (entryId) {
                            await populateDefaultSpells(actor, entryId, wType, maxSpellLevel);
                        }
                    }
                }
            },
            { action: "cancel", icon: "fas fa-times", label: includeCasterSpells ? "Skip" : "Cancel" }
        ]
    });
}

async function populateDefaultSpells(actor, entryId, tradition, maxSpellLevel) {
    const spellLists = {
        arcane: {
            0: ["Ignition", "Shield", "Detect Magic", "Phase Bolt"],
            1: ["Force Barrage", "Charm", "Mystic Armor", "Grease"],
            2: ["Invisibility", "Resist Energy", "Sticky Fire", "Web"],
            3: ["Fireball", "Slow", "Haste", "Lightning Bolt"],
            4: ["Phantasmal Killer", "Wall of Fire", "Fire Shield", "Fly"],
            5: ["Cone of Cold", "Fireball", "Control Water", "Acid Storm"],
            6: ["Disintegrate", "Skeleton Army", "Chain Lightning", "Frost Pillar"],
            7: ["Vacuum", "Frigid Flurry", "Momentary Recovery", "Eclipse Burst"],
            8: ["Quandary", "Boil Blood", "Arctic Rift", "Whirlpool"],
            9: ["Foresight", "Phantasmagoria"],
            10: ["Cataclysm"]
        },
        divine: {
            0: ["Divine Lance", "Shield", "Detect Magic"],
            1: ["Heal", "Bless"],
            2: ["Dispel Magic", "Clear Mind"],
            3: ["Holy Light", "Heroism"],
            4: ["Divine Wrath", "Vital Beacon"],
            5: ["Sending", "Breath of Life"],
            6: ["Raise Dead", "Heal"],
            7: ["Moon Burst", "Energy Aegis"],
            8: ["Spirit Song", "Divine Aura"],
            9: ["Massacre", "Wails of the Damned"],
            10: ["Avatar"]
        },
        occult: {
            0: ["Telekinetic Projectile", "Shield", "Detect Magic"],
            1: ["Soothe", "Command"],
            2: ["Invisibility", "Paranoia"],
            3: ["Slow", "Vampiric Feast"],
            4: ["Vision of Death", "Translocate"],
            5: ["Synaptic Pulse", "Hallucination"],
            6: ["Blinding Fury", "Nevermind"],
            7: ["True Target", "Fireball"],
            8: ["Spirit Song", "Disappearance"],
            9: ["Phantasmagoria", "Voracious Gestalt"],
            10: ["Freeze Time"]
        },
        primal: {
            0: ["Ignition", "Shield", "Detect Magic"],
            1: ["Heal", "Breathe Fire"],
            2: ["Dispel Magic", "Resist Energy"],
            3: ["Fireball", "Earthbind"],
            4: ["Wall of Fire", "Vital Beacon"],
            5: ["Howling Blizzard", "Control Water"],
            6: ["Chain Lightning", "Tree of Seasons"],
            7: ["Moonburst", "Sunburst", "Fiery Body"],
            8: ["Earthquake", "Whirlwind"],
            9: ["Wrathful Storm", "Implosion"],
            10: ["Nature Incarnate"]
        }
    };

    const targetList = spellLists[tradition];
    if (!targetList) return;

    const spellsToFind = [...targetList[0]];
    for (let i = 1; i <= maxSpellLevel; i++) {
        if (targetList[i]) spellsToFind.push(...targetList[i]);
    }

    let pack = game.packs.get("pf2e.spells-srd") || game.packs.get("sf2e.spells-srd");
    if (!pack) {
        pack = game.packs.find(p => p.metadata.type === "Item" && p.collection && p.collection.includes("spell"));
    }
    if (!pack) return ui.notifications.error("NPC Architect: Could not locate a spell compendium.");

    const index = await pack.getIndex({ fields: ["name"] });
    const spellDocs = [];
    const missingSpells = [];

    for (const spellName of spellsToFind) {
        const idxEntry = index.find(e => e.name && e.name.toLowerCase() === spellName.toLowerCase());
        if (idxEntry) {
            const spellDoc = await pack.getDocument(idxEntry._id);
            if (spellDoc) {
                const spellData = spellDoc.toObject();
                delete spellData._id;
                if (spellData.system?.location) {
                    spellData.system.location.value = entryId;
                }
                spellDocs.push(spellData);
            }
        } else {
            missingSpells.push(spellName);
        }
    }

    if (spellDocs.length > 0) {
        await actor.createEmbeddedDocuments("Item", spellDocs);
        let msg = `Populated ${spellDocs.length} spells.`;
        if (missingSpells.length > 0) msg += ` Missing: ${missingSpells.join(", ")}`;
        ui.notifications.info(msg);
    }
}