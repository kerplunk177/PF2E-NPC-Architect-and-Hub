const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
const FormDataExtendedCls = foundry.applications?.ux?.FormDataExtended ?? globalThis.FormDataExtended;
import {
    updateNpcStats,
    quickForge,
    computeStatPreview,
    getRolePresets,
    getArchetypeProgressionTable
} from "./NpcDataModel.js";
import { openV2Confirm } from "./NotesManager.js";

const TIER_ORDER = ["ter", "low", "mod", "high", "ext"];
const TIER_LABELS = { ter: "TER", low: "LOW", mod: "MOD", high: "HIGH", ext: "EXT" };
const STAT_COLS = [
    { key: "hp",   label: "HP" },
    { key: "ac",   label: "AC" },
    { key: "fort", label: "Fort" },
    { key: "ref",  label: "Ref" },
    { key: "will", label: "Will" },
    { key: "per",  label: "Per" },
    { key: "atk",  label: "Atk" },
    { key: "dmg",  label: "Dmg" }
];

function sanitizeTier(val, fallback = "mod") {
    const clean = String(val || fallback).trim().toLowerCase();
    if (clean === "e" || clean === "ext" || clean === "extreme") return "ext";
    if (clean === "h" || clean === "high") return "high";
    if (clean === "m" || clean === "mod" || clean === "moderate") return "mod";
    if (clean === "l" || clean === "low") return "low";
    if (clean === "t" || clean === "ter" || clean === "terrible") return "ter";
    return fallback;
}

export class NpcArchitectApp extends HandlebarsApplicationMixin(ApplicationV2) {

    constructor(actor, options = {}) {
        options.id = `pf2e-npc-architect-app-${actor.id}`;
        super(options);
        this.actor = actor;
        this.activeTab = "dossier";
        this._editingArchetype = null;
        this._expandedRoles = new Set();

        const flags = actor.getFlag("pf2e-npc-architect", "data") || {};
        this._scaleState = {
            role: flags.role || "soldier",
            targetLevel: actor.system?.details?.level?.value ?? 0,
            adjustment: flags.adjustment || "normal",
            strikeOverrides: foundry.utils.deepClone(flags.strikeTiers || {})
        };
    }

    static DEFAULT_OPTIONS = {
        tag: "div",
        window: {
            title: "NPC Architect",
            resizable: true
        },
        position: {
            width: 980,
            height: 780
        },
        classes: ["pf2e-npc-architect", "architect-workbench-app"]
    };

    static PARTS = {
        main: { template: "modules/pf2e-npc-architect/templates/hub-shell.hbs" }
    };

    get title() {
        return `NPC Architect: ${this.actor.name}`;
    }

    async _prepareContext(options) {
        const data = {};
        const flags = this.actor.getFlag("pf2e-npc-architect", "data") || {};

        data.activeTab = this.activeTab;
        data.currentStatus = flags.status || "Alive";
        data.statusOptions = {
            "Alive": "Alive",
            "Missing": "Missing",
            "Deceased": "Deceased"
        };

        data.actor = this.actor;
        data.actorLevel = this.actor.system?.details?.level?.value ?? 0;
        data.tracked = flags.tracked || false;
        data.isLocation = flags.isLocation || false;
        data.campaign = flags.campaign || "Global";

        const factionDB = game.settings.get("pf2e-npc-architect", "factionData") || [];
        const existingFactions = factionDB.map(f => f.name).sort();
        if (!existingFactions.includes("Unaligned")) existingFactions.unshift("Unaligned");

        const currentFactionName = String(flags.faction || "Unaligned").trim();
        const currentFactionObj = factionDB.find(f => f.name === currentFactionName);
        const rawCategories = (data.isLocation ? currentFactionObj?.locationGroups : currentFactionObj?.ranks) || [];
        const availableRanks = rawCategories.map(r => typeof r === "string" ? r : r.name);

        let safeRank = flags.factionRank || "";
        if (safeRank === "[object Object]" || typeof safeRank === "object") safeRank = "";

        data.faction = currentFactionName;
        data.availableFactions = existingFactions;
        data.factionRank = safeRank;
        data.availableRanks = availableRanks;
        data.hasRanks = availableRanks.length > 0;
        data.rankLabel = data.isLocation ? "Facility Type" : "Rank / Title";

        data.affiliations = {
            "Allied": "Allied",
            "Friendly": "Friendly",
            "Neutral": "Neutral",
            "Dislike": "Dislike",
            "Enemy": "Enemy",
            "Unknown": "???"
        };

        let rawAff = flags.affiliation;
        if (Array.isArray(rawAff)) rawAff = rawAff[0];
        rawAff = String(rawAff || "").trim();

        let currentAff = "Neutral";
        if (data.affiliations[rawAff]) {
            currentAff = rawAff;
        } else {
            const num = parseInt(rawAff) || 0;
            if (num >= 80) currentAff = "Allied";
            else if (num >= 30) currentAff = "Friendly";
            else if (num <= -80) currentAff = "Enemy";
            else if (num <= -30) currentAff = "Dislike";
        }
        data.affiliationStatus = currentAff;

        // Live Presets & Custom Archetypes
        const livePresets = getRolePresets();
        const customArchetypes = game.settings.get("pf2e-npc-architect", "customArchetypes") || {};
        data.savedArchetypes = customArchetypes;

        data.roles = {
            "soldier": `Soldier / Frontliner${livePresets.soldier.isModified ? " (Edited)" : ""}`,
            "brute": `Brute / Juggernaut${livePresets.brute.isModified ? " (Edited)" : ""}`,
            "skirmisher": `Skirmisher / Rogue${livePresets.skirmisher.isModified ? " (Edited)" : ""}`,
            "caster": `Spellcaster${livePresets.caster.isModified ? " (Edited)" : ""}`,
            "boss": `Boss / Solo Threat${livePresets.boss.isModified ? " (Edited)" : ""}`,
            ...Object.keys(customArchetypes).reduce((acc, id) => {
                acc[id] = `[Custom] ${customArchetypes[id].name}`;
                return acc;
            }, {})
        };

        if (!data.roles[this._scaleState.role]) {
            this._scaleState.role = "soldier";
        }

        // Breakdown rows for Built-In Presets (Editable in Directory)
        data.presetBreakdown = Object.entries(livePresets).map(([key, p]) => ({
            key,
            label: p.label,
            desc: p.desc,
            isModified: p.isModified,
            stats: STAT_COLS.map(col => {
                const tier = sanitizeTier(p[col.key], "mod");
                return {
                    key: col.key,
                    label: col.label,
                    tier,
                    tierLabel: TIER_LABELS[tier]
                };
            })
        }));

        // Breakdown rows for Saved Custom Archetypes
        data.customBreakdown = Object.values(customArchetypes)
            .sort((a, b) => (a.name || "").localeCompare(b.name || ""))
            .map(cls => {
                const levels = Array.isArray(cls.levels) ? cls.levels : [];
                const lvl1 = levels[0] || {};
                let itemCount = 0;
                const skillSet = new Set();

                levels.forEach(l => {
                    if (Array.isArray(l.items)) itemCount += l.items.length;
                    if (l.skill) {
                        l.skill.split(",").forEach(s => {
                            const clean = s.trim();
                            if (clean) skillSet.add(clean);
                        });
                    }
                });

                const stats = STAT_COLS.map(col => {
                    const fallback = col.key === "atk" || col.key === "dmg" ? "high" : "mod";
                    const baseTier = sanitizeTier(lvl1[col.key], fallback);
                    const varies = levels.some(l => sanitizeTier(l[col.key], fallback) !== baseTier);
                    return {
                        key: col.key,
                        label: col.label,
                        tier: baseTier,
                        tierLabel: TIER_LABELS[baseTier],
                        varies
                    };
                });

                return {
                    id: cls.id,
                    name: cls.name,
                    isCaster: !!cls.isCaster,
                    tradition: cls.tradition ? (cls.tradition.charAt(0).toUpperCase() + cls.tradition.slice(1)) : "",
                    itemCount,
                    skillsSummary: Array.from(skillSet).join(", "),
                    stats
                };
            });

        data.hasCustomClasses = data.customBreakdown.length > 0;
        data.currentRole = this._scaleState.role;
        data.currentRoleLabel = data.roles[this._scaleState.role] || "Soldier";
        data.targetLevel = this._scaleState.targetLevel;
        data.adjustment = this._scaleState.adjustment;
        data.editingArchetypeId = this._editingArchetype?.id || "";

        data.bioPublic = flags.bioPublic || "";
        data.bioSecret = flags.bioSecret || "";

        const eligibleActors = [];
        game.actors.forEach(a => {
            if (a.id === this.actor.id) return;
            const isPC = a.type === "character";
            const isTracked = a.getFlag("pf2e-npc-architect", "data")?.tracked;
            if (isPC || isTracked) {
                eligibleActors.push({ id: a.id, name: a.name });
            }
        });

        eligibleActors.sort((a, b) => a.name.localeCompare(b.name));
        data.availableActors = eligibleActors.reduce((acc, a) => {
            acc[a.id] = a.name;
            return acc;
        }, {});

        data.connections = flags.connections || [];

        return {
            actor: this.actor,
            data: data,
            ...data
        };
    }

    async _updateObject(event, formData) {
        const html = $(this.element);

        const prevFlags = this.actor.getFlag("pf2e-npc-architect", "data") || {};
        const prevConnections = prevFlags.connections || [];

        const payload = {
            ...prevFlags,
            tracked: !!formData.tracked,
            isLocation: !!formData.isLocation,
            campaign: String((Array.isArray(formData.campaign) ? formData.campaign[0] : formData.campaign) || "Global").trim(),
            faction: String((Array.isArray(formData.faction) ? formData.faction[0] : formData.faction) || "Unaligned").trim(),
            factionRank: String(formData.factionRank || "").trim(),
            affiliation: String((Array.isArray(formData.affiliation) ? formData.affiliation[0] : formData.affiliation) || "Neutral").trim(),
            status: html.find('[name="status"]').val() || "Alive",
            bioPublic: formData.bioPublic ?? prevFlags.bioPublic ?? "",
            bioSecret: formData.bioSecret ?? prevFlags.bioSecret ?? ""
        };

        const connections = [];
        html.find(".connection-row").each((i, row) => {
            const id = $(row).find(".conn-id").val();
            const label = $(row).find(".conn-label").val().trim();
            const isMutual = $(row).find(".conn-mutual").is(":checked");
            const isSecret = $(row).find(".conn-secret").is(":checked");

            if (id && label) {
                connections.push({ id, label, mutual: isMutual, secret: isSecret });
            }
        });
        payload.connections = connections;

        if (event?.target?.name === "faction" || event?.target?.name === "isLocation") {
            payload.factionRank = "";
        }

        await this.actor.setFlag("pf2e-npc-architect", "data", payload);

        // 1. Handle 2-Way (Mutual) vs 1-Way (Uni-directional) sync on target Actors
        for (const conn of connections) {
            const targetActor = game.actors.get(conn.id);
            if (!targetActor) continue;
            const targetFlags = foundry.utils.deepClone(targetActor.getFlag("pf2e-npc-architect", "data") || {});
            targetFlags.connections = targetFlags.connections || [];
            const existingIdx = targetFlags.connections.findIndex(c => c.id === this.actor.id);

            if (conn.mutual) {
                if (existingIdx === -1) {
                    targetFlags.connections.push({
                        id: this.actor.id,
                        label: conn.label,
                        mutual: true,
                        secret: conn.secret
                    });
                    await targetActor.setFlag("pf2e-npc-architect", "data", targetFlags);
                } else if (targetFlags.connections[existingIdx].secret !== conn.secret || !targetFlags.connections[existingIdx].mutual) {
                    targetFlags.connections[existingIdx].secret = conn.secret;
                    targetFlags.connections[existingIdx].mutual = true;
                    await targetActor.setFlag("pf2e-npc-architect", "data", targetFlags);
                }
            } else {
                const wasMutual = prevConnections.find(c => c.id === conn.id)?.mutual;
                if (wasMutual && existingIdx !== -1) {
                    targetFlags.connections.splice(existingIdx, 1);
                    await targetActor.setFlag("pf2e-npc-architect", "data", targetFlags);
                }
            }
        }

        // 2. If a 2-Way connection was deleted here, remove the reciprocal connection from the target Actor
        const currentIds = new Set(connections.map(c => c.id));
        for (const oldConn of prevConnections) {
            if (oldConn.mutual && !currentIds.has(oldConn.id)) {
                const exTarget = game.actors.get(oldConn.id);
                if (!exTarget) continue;
                const exFlags = foundry.utils.deepClone(exTarget.getFlag("pf2e-npc-architect", "data") || {});
                if (Array.isArray(exFlags.connections)) {
                    exFlags.connections = exFlags.connections.filter(c => c.id !== this.actor.id);
                    await exTarget.setFlag("pf2e-npc-architect", "data", exFlags);
                }
            }
        }

        if (event?.target?.name === "faction" || event?.target?.name === "isLocation") {
            this.render();
        }
    }

    _switchTab(html, tab) {
        if (!tab) return;
        this.activeTab = tab;
        html.find(".architect-nav .item").removeClass("active");
        html.find(`.architect-nav .item[data-tab="${tab}"]`).addClass("active");
        html.find(".architect-body .tab").removeClass("active");
        html.find(`.architect-body .tab[data-tab="${tab}"]`).addClass("active");
    }

    _onRender(context, options) {
        super._onRender(context, options);
        const html = $(this.element);

        // 1. Native contextmenu restoration on inputs
        html.find("input, textarea").on("contextmenu", ev => ev.stopPropagation());

        // 2. Native ApplicationV2 Tab Switching
        html.find(".architect-nav .item").on("click", ev => {
            ev.preventDefault();
            this._switchTab(html, ev.currentTarget.dataset.tab);
        });

        // 3. Auto-save Dossier & Connections tabs ONLY
        html.find("form.architect-dossier-form").on("change", ev => {
            if ($(ev.target).closest(".scaling-panel, .builder-panel").length) return;
            const formData = new FormDataExtendedCls(ev.currentTarget).object;
            this._updateObject(ev, formData);
        });

        html.find("form.architect-dossier-form").on("submit", ev => {
            ev.preventDefault();
            const formData = new FormDataExtendedCls(ev.currentTarget).object;
            this._updateObject(ev, formData);
        });

        // ============================================================
        // SCALING DASHBOARD & STRIKE CALIBRATION LOGIC
        // ============================================================
        const syncScalePreview = () => this._renderScalePreview(html);

        html.find("#scale-role-select").on("change", ev => {
            this._scaleState.role = ev.currentTarget.value;
            syncScalePreview();
        });

        html.find(".open-directory-btn").on("click", ev => {
            ev.preventDefault();
            this._editingArchetype = null;
            html.find("#archetype-select").val("");
            html.find("#builder-editor").hide();
            html.find(".back-to-directory-btn").hide();
            html.find("#builder-directory").show();
            this._switchTab(html, "builder");
        });

        html.find("#scale-level-input").on("input change", ev => {
            const val = parseInt(ev.currentTarget.value);
            if (!Number.isNaN(val)) {
                this._scaleState.targetLevel = Math.max(-1, Math.min(24, val));
                syncScalePreview();
            }
        });

        html.find(".level-step-btn").on("click", ev => {
            ev.preventDefault();
            const delta = parseInt(ev.currentTarget.dataset.step) || 0;
            this._scaleState.targetLevel = Math.max(-1, Math.min(24, (parseInt(this._scaleState.targetLevel) || 0) + delta));
            html.find("#scale-level-input").val(this._scaleState.targetLevel);
            syncScalePreview();
        });

        html.find(".adj-seg-btn").on("click", ev => {
            ev.preventDefault();
            const adj = ev.currentTarget.dataset.adj || "normal";
            this._scaleState.adjustment = adj;
            html.find(".adj-seg-btn").removeClass("active");
            $(ev.currentTarget).addClass("active");
            syncScalePreview();
        });

        html.find(".reset-strikes-btn").on("click", ev => {
            ev.preventDefault();
            this._scaleState.strikeOverrides = {};
            syncScalePreview();
        });

        html.find(".apply-scaling-btn").on("click", async ev => {
            ev.preventDefault();
            const { role, targetLevel, adjustment, strikeOverrides } = this._scaleState;
            await updateNpcStats(this.actor, targetLevel, role, adjustment, strikeOverrides);

            const existing = this.actor.getFlag("pf2e-npc-architect", "data") || {};
            await this.actor.setFlag("pf2e-npc-architect", "data", {
                ...existing,
                role,
                targetLevel: parseInt(targetLevel),
                adjustment,
                strikeTiers: strikeOverrides
            });
            this._scaleState.targetLevel = this.actor.system?.details?.level?.value ?? targetLevel;
            this.render();
        });

        html.find(".quick-forge-btn").on("click", async ev => {
            ev.preventDefault();
            await quickForge(this.actor);
        });

        syncScalePreview();

        // ============================================================
        // ARCHETYPE DIRECTORY & LIVE PRESET EDITOR
        // ============================================================
        const cyclePresetTier = async (btn, direction) => {
            const presetKey = btn.dataset.preset;
            const statKey = btn.dataset.stat;
            const current = btn.dataset.tier || "mod";
            const idx = TIER_ORDER.indexOf(current);
            const nextTier = TIER_ORDER[(idx + direction + TIER_ORDER.length) % TIER_ORDER.length];

            const overrides = foundry.utils.deepClone(game.settings.get("pf2e-npc-architect", "presetOverrides") || {});
            overrides[presetKey] = overrides[presetKey] || {};
            overrides[presetKey][statKey] = nextTier;
            await game.settings.set("pf2e-npc-architect", "presetOverrides", overrides);

            const updatedPresets = getRolePresets();
            const isMod = updatedPresets[presetKey]?.isModified;

            btn.dataset.tier = nextTier;
            btn.textContent = TIER_LABELS[nextTier];
            btn.className = `tier-pill preset-tier-pill tier-${nextTier}`;

            const $item = $(btn).closest(".dir-item");
            $item.find(".preset-mod-badge").toggle(!!isMod);
            $item.find(".reset-preset-btn").toggle(!!isMod);

            // Live-update expanded numeric progression table if currently open
            if (this._expandedRoles.has(presetKey)) {
                const $drawer = $item.find(".dir-expand-drawer");
                this._renderArchetypeDrawer(html, presetKey, $drawer);
            }

            // Refresh Scaling Forge live preview immediately
            syncScalePreview();
        };

        html.find(".preset-tier-pill").on("click", ev => {
            ev.preventDefault();
            cyclePresetTier(ev.currentTarget, 1);
        });

        html.find(".preset-tier-pill").on("contextmenu", ev => {
            ev.preventDefault();
            ev.stopPropagation();
            cyclePresetTier(ev.currentTarget, -1);
        });

        html.find(".reset-preset-btn").on("click", async ev => {
            ev.preventDefault();
            const presetKey = ev.currentTarget.dataset.preset;
            const overrides = foundry.utils.deepClone(game.settings.get("pf2e-npc-architect", "presetOverrides") || {});
            delete overrides[presetKey];
            await game.settings.set("pf2e-npc-architect", "presetOverrides", overrides);
            ui.notifications.info(`Reset ${presetKey} preset back to GM Core defaults.`);
            this.render();
        });

        html.find(".clone-preset-btn").on("click", ev => {
            ev.preventDefault();
            const presetKey = ev.currentTarget.dataset.preset;
            const preset = getRolePresets()[presetKey];
            if (!preset) return;

            this._editingArchetype = {
                id: foundry.utils.randomID(),
                name: `${preset.label} (Custom)`,
                isCaster: presetKey === "caster",
                tradition: "arcane",
                levels: Array.from({ length: 20 }, (_, i) => ({
                    level: i + 1,
                    hp: preset.hp, ac: preset.ac,
                    fort: preset.fort, ref: preset.ref, will: preset.will, per: preset.per,
                    atk: preset.atk, dmg: preset.dmg,
                    skill: "",
                    items: []
                }))
            };
            this._renderBuilderUI();
        });

        html.find(".use-archetype-btn").on("click", ev => {
            ev.preventDefault();
            const roleKey = ev.currentTarget.dataset.role;
            if (!roleKey) return;
            this._scaleState.role = roleKey;
            html.find("#scale-role-select").val(roleKey);
            syncScalePreview();
            this._switchTab(html, "scaling");
        });

        html.find(".edit-custom-btn").on("click", ev => {
            ev.preventDefault();
            const id = ev.currentTarget.dataset.id;
            if (!id) return;
            html.find("#archetype-select").val(id);
            this._loadArchetype(id);
        });

        html.find(".delete-custom-card-btn").on("click", async ev => {
            ev.preventDefault();
            const id = ev.currentTarget.dataset.id;
            const allArchetypes = foundry.utils.deepClone(game.settings.get("pf2e-npc-architect", "customArchetypes") || {});
            const target = allArchetypes[id];
            if (!target) return;

            const confirmed = await openV2Confirm({
                title: "Delete Custom Class",
                content: `<p>Permanently delete <strong>${target.name}</strong>? Existing NPCs already scaled with it will keep their stats.</p>`,
                yesLabel: "Delete",
                noLabel: "Cancel"
            });
            if (!confirmed) return;

            delete allArchetypes[id];
            await game.settings.set("pf2e-npc-architect", "customArchetypes", allArchetypes);
            ui.notifications.info(`Deleted Class: ${target.name}`);
            if (this._editingArchetype?.id === id) this._editingArchetype = null;
            this.render();
        });

        // Expand / Collapse full level-by-level numeric progression drawers
        html.find(".dir-expand-trigger").on("click", ev => {
            ev.preventDefault();
            const roleKey = ev.currentTarget.dataset.role;
            if (!roleKey) return;

            const $item = $(ev.currentTarget).closest(".dir-item");
            const $drawer = $item.find(".dir-expand-drawer");

            if (this._expandedRoles.has(roleKey)) {
                this._expandedRoles.delete(roleKey);
                $item.removeClass("is-expanded");
                $drawer.slideUp(150);
            } else {
                this._expandedRoles.add(roleKey);
                $item.addClass("is-expanded");
                this._renderArchetypeDrawer(html, roleKey, $drawer);
                $drawer.slideDown(150);
            }
        });

        // Restore any drawers that were open prior to a re-render
        for (const openRole of this._expandedRoles) {
            const $item = html.find(`.dir-item[data-role="${openRole}"]`);
            if ($item.length) {
                const $drawer = $item.find(".dir-expand-drawer");
                $item.addClass("is-expanded");
                this._renderArchetypeDrawer(html, openRole, $drawer);
                $drawer.show();
            }
        }

        // ============================================================
        // CLASS BUILDER WORKBENCH LOGIC
        // ============================================================
        const archetypeSelect = html.find("#archetype-select");

        archetypeSelect.on("change", ev => {
            const val = ev.target.value;
            if (val === "new") {
                this._createNewArchetype();
            } else if (val) {
                this._loadArchetype(val);
            } else {
                this._editingArchetype = null;
                html.find("#builder-editor").hide();
                html.find(".back-to-directory-btn").hide();
                html.find("#builder-directory").show();
            }
        });

        html.find(".back-to-directory-btn").on("click", ev => {
            ev.preventDefault();
            this._editingArchetype = null;
            archetypeSelect.val("");
            html.find("#builder-editor").hide();
            html.find(".back-to-directory-btn").hide();
            html.find("#builder-directory").show();
        });

        html.find(".new-archetype-btn").on("click", ev => {
            ev.preventDefault();
            this._createNewArchetype();
        });

        html.find(".save-archetype-btn").on("click", async ev => {
            ev.preventDefault();
            if (!this._editingArchetype) return ui.notifications.warn("Select or create a custom class first.");
            await this._saveCurrentArchetype(html);
        });

        html.find(".delete-archetype-btn").on("click", async ev => {
            ev.preventDefault();
            if (!this._editingArchetype) return;
            const confirmed = await openV2Confirm({
                title: "Delete Custom Class",
                content: `<p>Permanently delete <strong>${this._editingArchetype.name}</strong>? Existing NPCs already scaled with it will keep their stats.</p>`,
                yesLabel: "Delete",
                noLabel: "Cancel"
            });
            if (!confirmed) return;

            const allArchetypes = foundry.utils.deepClone(game.settings.get("pf2e-npc-architect", "customArchetypes") || {});
            delete allArchetypes[this._editingArchetype.id];
            await game.settings.set("pf2e-npc-architect", "customArchetypes", allArchetypes);
            ui.notifications.info(`Deleted Class: ${this._editingArchetype.name}`);
            this._editingArchetype = null;
            this.render();
        });

        html.find(".export-archetypes-btn").on("click", ev => {
            ev.preventDefault();
            const allArchetypes = game.settings.get("pf2e-npc-architect", "customArchetypes") || {};
            const exportObj = this._editingArchetype
                ? { [this._editingArchetype.id]: this._editingArchetype }
                : allArchetypes;

            if (Object.keys(exportObj).length === 0) {
                return ui.notifications.warn("No custom classes available to export.");
            }
            const fileName = this._editingArchetype
                ? `architect-class-${this._editingArchetype.name.slugify()}.json`
                : "architect-custom-classes.json";
            foundry.utils.saveDataToFile(JSON.stringify(exportObj, null, 2), "application/json", fileName);
        });

        const fileInput = html.find(".import-archetypes-input");
        html.find(".import-archetypes-btn").on("click", ev => {
            ev.preventDefault();
            fileInput.val("").trigger("click");
        });

        fileInput.on("change", async ev => {
            const file = ev.target.files?.[0];
            if (!file) return;
            try {
                const rawText = await file.text();
                const parsed = JSON.parse(rawText);
                const entries = Array.isArray(parsed) ? parsed : Object.values(parsed);
                const valid = entries.filter(e => e && typeof e.name === "string" && Array.isArray(e.levels));
                if (valid.length === 0) {
                    return ui.notifications.error("Invalid class JSON format.");
                }

                const allArchetypes = foundry.utils.deepClone(game.settings.get("pf2e-npc-architect", "customArchetypes") || {});
                let lastImported = null;
                for (const cls of valid) {
                    const id = cls.id || foundry.utils.randomID();
                    cls.id = id;
                    allArchetypes[id] = cls;
                    lastImported = cls;
                }
                await game.settings.set("pf2e-npc-architect", "customArchetypes", allArchetypes);
                ui.notifications.info(`Imported ${valid.length} custom class${valid.length > 1 ? "es" : ""}.`);
                this._editingArchetype = foundry.utils.deepClone(lastImported);
                this.render();
            } catch (err) {
                console.error("NPC Architect | JSON Import Error:", err);
                ui.notifications.error("Could not parse JSON file.");
            }
        });

        html.find(".seed-preset-btn").on("click", ev => {
            ev.preventDefault();
            if (!this._editingArchetype) return;
            const presetKey = ev.currentTarget.dataset.preset;
            const preset = getRolePresets()[presetKey];
            if (!preset) return;

            this._editingArchetype.levels.forEach(lvl => {
                STAT_COLS.forEach(col => {
                    lvl[col.key] = preset[col.key];
                });
            });
            ui.notifications.info(`Seeded all 20 levels with ${preset.label} baseline.`);
            this._renderBuilderUI();
        });

        if (this._editingArchetype) {
            archetypeSelect.val(this._editingArchetype.id);
            this._renderBuilderUI();
        }

        // ============================================================
        // CONNECTIONS TAB LOGIC
        // ============================================================
        html.find(".add-connection-btn").on("click", () => {
            const actorsObj = [];
            game.actors.forEach(a => {
                if (a.id === this.actor.id) return;
                if (a.type === "character" || a.getFlag("pf2e-npc-architect", "data")?.tracked) {
                    actorsObj.push({ id: a.id, name: a.name });
                }
            });
            actorsObj.sort((a, b) => a.name.localeCompare(b.name));
            const optionsHtml = actorsObj.map(a => `<option value="${a.id}">${a.name}</option>`).join("");

            const newRow = `
                <div class="connection-row">
                    <select class="conn-id">
                        <option value="">-- Select Actor --</option>
                        ${optionsHtml}
                    </select>
                    <input type="text" class="conn-label" placeholder="e.g. Brother, Sworn Rival">
                    <label class="conn-pill-toggle" title="Sync a reciprocal connection onto the target's sheet">
                        <input type="checkbox" class="conn-mutual" checked>
                        <i class="fas fa-exchange-alt"></i> 2-Way
                    </label>
                    <label class="conn-pill-toggle" title="Hide this connection from players">
                        <input type="checkbox" class="conn-secret">
                        <i class="fas fa-user-secret"></i> Secret
                    </label>
                    <button type="button" class="remove-connection-btn arch-btn danger icon-only"><i class="fas fa-trash"></i></button>
                </div>
            `;
            html.find("#connections-list").append(newRow);
            html.find(".remove-connection-btn").off("click").on("click", e => {
                $(e.currentTarget).closest(".connection-row").remove();
                html.find("form.architect-dossier-form").trigger("change");
            });
        });

        html.find(".remove-connection-btn").off("click").on("click", e => {
            $(e.currentTarget).closest(".connection-row").remove();
            html.find("form.architect-dossier-form").trigger("change");
        });
    }

    _renderArchetypeDrawer(html, roleKey, $drawer) {
        const table = getArchetypeProgressionTable(roleKey);
        if (!table || !table.rows.length) {
            $drawer.html(`<div class="prog-empty">No progression math found for this archetype.</div>`);
            return;
        }

        const actorLevel = this.actor.system?.details?.level?.value ?? 0;
        const targetLevel = parseInt(this._scaleState.targetLevel);
        const fmtSign = n => (n >= 0 ? `+${n}` : `${n}`);
        const cellTier = (t) => `prog-tier-${sanitizeTier(t, "mod")}`;

        const showExtrasCol = table.isCustom;
        const showDcCol = !table.isCustom || table.isCaster;

        const rowsHtml = table.rows.map(r => {
            const isActorLvl = r.level === actorLevel;
            const isTargetLvl = r.level === targetLevel && this._scaleState.role === roleKey;
            const rowClasses = [
                "prog-row",
                isActorLvl ? "is-actor-level" : "",
                isTargetLvl ? "is-target-level" : ""
            ].filter(Boolean).join(" ");

            let extrasHtml = "";
            if (showExtrasCol) {
                const bits = [];
                if (r.skill) {
                    bits.push(`<span class="prog-skill-tag"><i class="fas fa-graduation-cap"></i> ${foundry.utils.escapeHTML(r.skill)}</span>`);
                }
                if (r.items.length > 0) {
                    const names = r.items.map(i => foundry.utils.escapeHTML(i.name + (i.rank ? ` (R${i.rank})` : ""))).join(", ");
                    bits.push(`<span class="prog-item-tag"><i class="fas fa-cube"></i> ${names}</span>`);
                }
                extrasHtml = `<td class="prog-extras">${bits.join(" ") || '<span class="prog-muted">-</span>'}</td>`;
            }

            const lvlBadge = isActorLvl ? ` <span class="prog-now-dot" title="Current Actor Level">NOW</span>` : "";

            return `
                <tr class="${rowClasses}" data-role="${roleKey}" data-level="${r.level}" title="Click to load Level ${r.level} in Scaling Forge">
                    <td class="prog-lvl">${r.level}${lvlBadge}</td>
                    <td class="${cellTier(r.tiers.hp)}">${r.hp}</td>
                    <td class="${cellTier(r.tiers.ac)}">${r.ac}</td>
                    <td class="${cellTier(r.tiers.fort)}">${fmtSign(r.fort)}</td>
                    <td class="${cellTier(r.tiers.ref)}">${fmtSign(r.ref)}</td>
                    <td class="${cellTier(r.tiers.will)}">${fmtSign(r.will)}</td>
                    <td class="${cellTier(r.tiers.per)}">${fmtSign(r.per)}</td>
                    <td class="${cellTier(r.tiers.atk)}">${fmtSign(r.atk)}</td>
                    <td class="${cellTier(r.tiers.dmg)}">${r.dmg}</td>
                    ${showDcCol ? `<td class="prog-dc">${r.spellDc}</td>` : ""}
                    ${extrasHtml}
                </tr>
            `;
        }).join("");

        $drawer.html(`
            <div class="prog-drawer-bar">
                <span>Standard GM Core numbers by level &bull; <strong>Click any row</strong> to load that level in the Scaling Forge</span>
                <span class="prog-drawer-hint">Current NPC: Level ${actorLevel}</span>
            </div>
            <div class="prog-scroll">
                <table class="prog-table">
                    <thead>
                        <tr>
                            <th class="prog-lvl">Lvl</th>
                            <th>HP</th>
                            <th>AC</th>
                            <th>Fort</th>
                            <th>Ref</th>
                            <th>Will</th>
                            <th>Per</th>
                            <th>Atk</th>
                            <th>Avg Dmg</th>
                            ${showDcCol ? `<th>Spell DC</th>` : ""}
                            ${showExtrasCol ? `<th class="prog-extras">Skills &amp; Features</th>` : ""}
                        </tr>
                    </thead>
                    <tbody>${rowsHtml}</tbody>
                </table>
            </div>
        `);

        $drawer.find(".prog-row").on("click", ev => {
            ev.preventDefault();
            const chosenRole = ev.currentTarget.dataset.role;
            const chosenLvl = parseInt(ev.currentTarget.dataset.level);
            if (!chosenRole || Number.isNaN(chosenLvl)) return;

            this._scaleState.role = chosenRole;
            this._scaleState.targetLevel = chosenLvl;
            html.find("#scale-role-select").val(chosenRole);
            html.find("#scale-level-input").val(chosenLvl);
            this._renderScalePreview(html);
            this._switchTab(html, "scaling");
        });
    }

    _renderScalePreview(html) {
        const container = html.find("#scale-preview-grid");
        const metaBanner = html.find("#scale-preview-meta");
        const strikesContainer = html.find("#scale-strikes-list");
        const resetStrikesBtn = html.find(".reset-strikes-btn");
        if (!container.length) return;

        const { role, targetLevel, adjustment, strikeOverrides } = this._scaleState;
        const preview = computeStatPreview(this.actor, targetLevel, role, adjustment, strikeOverrides);

        if (!preview) {
            container.html(`<div class="preview-empty">Select a valid level (-1 to 24) and chassis to preview math.</div>`);
            metaBanner.html("");
            strikesContainer.html("");
            return;
        }

        const formatSigned = (n) => (n >= 0 ? `+${n}` : `${n}`);
        const formatDelta = (curr, next) => {
            if (curr === null || curr === undefined) return `<span class="delta-badge neutral">NEW</span>`;
            const diff = next - curr;
            if (diff > 0) return `<span class="delta-badge up">+${diff}</span>`;
            if (diff < 0) return `<span class="delta-badge down">${diff}</span>`;
            return `<span class="delta-badge neutral">=</span>`;
        };

        const tierTag = (t) => {
            const norm = sanitizeTier(t);
            return `<span class="mini-tier tier-${norm}">${TIER_LABELS[norm]}</span>`;
        };

        const cards = [
            { label: "Hit Points",  curr: preview.current.hp,   next: preview.target.hp,   tier: preview.blueprint.hp,   signed: false },
            { label: "Armor Class", curr: preview.current.ac,   next: preview.target.ac,   tier: preview.blueprint.ac,   signed: false },
            { label: "Fortitude",   curr: preview.current.fort, next: preview.target.fort, tier: preview.blueprint.fort, signed: true },
            { label: "Reflex",      curr: preview.current.ref,  next: preview.target.ref,  tier: preview.blueprint.ref,  signed: true },
            { label: "Will",        curr: preview.current.will, next: preview.target.will, tier: preview.blueprint.will, signed: true },
            { label: "Perception",  curr: preview.current.per,  next: preview.target.per,  tier: preview.blueprint.per,  signed: true },
            { label: "Base Strike", curr: preview.current.atk,  next: preview.target.atk,  tier: preview.blueprint.atk,  signed: true },
            { label: "Base Avg Dmg", curr: null,                next: preview.target.dmg,  tier: preview.blueprint.dmg,  signed: false }
        ];

        if (preview.isCaster) {
            cards.push({
                label: "Spell DC",
                curr: preview.current.spellDc,
                next: preview.target.spellDc,
                tier: preview.blueprint.atk,
                signed: false
            });
        }

        const cardsHtml = cards.map(c => {
            const currStr = c.curr === null ? "--" : (c.signed ? formatSigned(c.curr) : c.curr);
            const nextStr = c.signed ? formatSigned(c.next) : c.next;
            return `
                <div class="stat-preview-card">
                    <div class="stat-preview-top">
                        <span class="stat-preview-label">${c.label}</span>
                        ${tierTag(c.tier)}
                    </div>
                    <div class="stat-preview-values">
                        <span class="stat-old">${currStr}</span>
                        <i class="fas fa-arrow-right stat-arrow"></i>
                        <span class="stat-new">${nextStr}</span>
                        ${formatDelta(c.curr, c.next)}
                    </div>
                </div>
            `;
        }).join("");

        container.html(cardsHtml);

        const adjLabel = adjustment === "elite"
            ? `<span class="adj-pill elite">ELITE (+1 Lvl)</span>`
            : adjustment === "weak"
                ? `<span class="adj-pill weak">WEAK (-1 Lvl)</span>`
                : `<span class="adj-pill normal">STANDARD</span>`;

        const extras = [];
        if (preview.pendingItemsCount > 0) extras.push(`<i class="fas fa-cubes"></i> ${preview.pendingItemsCount} features/spells queued`);
        if (preview.boostedSkills.length > 0) extras.push(`<i class="fas fa-graduation-cap"></i> High Skills: ${preview.boostedSkills.join(", ")}`);
        if (!preview.hasStrikes) extras.push(`<i class="fas fa-hammer"></i> Unarmed (will prompt Quick Forge)`);

        metaBanner.html(`
            <div class="preview-meta-left">
                <span>Level <strong>${preview.current.level}</strong> <i class="fas fa-arrow-right"></i> <strong>${preview.effectiveLevel}</strong></span>
                ${adjLabel}
            </div>
            <div class="preview-meta-right">
                ${extras.length ? extras.join(" &bull; ") : "Ready to commit math to actor"}
            </div>
        `);

        // Render Per-Strike Calibration Rows
        const anyCustomStrike = preview.strikes.some(s => s.isCustom);
        resetStrikesBtn.toggle(anyCustomStrike);

        if (!preview.strikes.length) {
            strikesContainer.html(`<div class="strike-empty-note"><i class="fas fa-hammer"></i> This NPC currently has no strikes. Applying scaling will open Quick Forge, or click <strong>Quick Forge Strike</strong> below.</div>`);
            return;
        }

        const strikesHtml = preview.strikes.map(s => {
            const atkTier = sanitizeTier(s.atkTier, "high");
            const dmgTier = sanitizeTier(s.dmgTier, "high");
            const modeIcon = s.isRanged ? "fa-crosshairs" : "fa-khanda";
            const dmgLine = s.currentFormula
                ? `<span class="strike-old">${s.currentFormula}</span> <i class="fas fa-arrow-right stat-arrow"></i> <span class="strike-new">${s.skip ? s.currentFormula : s.newFormula}</span> <span class="strike-avg">(${s.skip ? "unchanged" : `~${s.newAvgDmg} avg`})</span>`
                : `<span class="strike-avg">No damage roll</span>`;

            return `
                <div class="strike-calib-row ${s.skip ? "is-skipped" : ""}" data-strike-id="${s.id}">
                    <label class="strike-skip-wrap" title="Uncheck to skip scaling this strike">
                        <input type="checkbox" class="strike-enable-check" data-strike-id="${s.id}" ${s.skip ? "" : "checked"}>
                    </label>
                    <img src="${s.img}" class="strike-icon" width="28" height="28">
                    <div class="strike-info">
                        <div class="strike-name"><i class="fas ${modeIcon}"></i> ${s.name}</div>
                        <div class="strike-math">
                            <span class="strike-atk-preview">
                                <span class="strike-old">${formatSigned(s.currentBonus)}</span>
                                <i class="fas fa-arrow-right stat-arrow"></i>
                                <span class="strike-new">${formatSigned(s.skip ? s.currentBonus : s.newBonus)}</span>
                            </span>
                            <span class="strike-sep">&bull;</span>
                            <span class="strike-dmg-preview">${dmgLine}</span>
                        </div>
                    </div>
                    <div class="strike-tiers">
                        <div class="strike-tier-group">
                            <span class="strike-tier-lbl">Atk</span>
                            <button type="button" class="tier-pill strike-tier-pill tier-${atkTier}" data-strike-id="${s.id}" data-field="atk" data-tier="${atkTier}" ${s.skip ? "disabled" : ""} title="Left-click: Tier Up | Right-click: Tier Down">${TIER_LABELS[atkTier]}</button>
                        </div>
                        <div class="strike-tier-group">
                            <span class="strike-tier-lbl">Dmg</span>
                            <button type="button" class="tier-pill strike-tier-pill tier-${dmgTier}" data-strike-id="${s.id}" data-field="dmg" data-tier="${dmgTier}" ${s.skip ? "disabled" : ""} title="Left-click: Tier Up | Right-click: Tier Down">${TIER_LABELS[dmgTier]}</button>
                        </div>
                    </div>
                </div>
            `;
        }).join("");

        strikesContainer.html(strikesHtml);

        const cycleStrikeTier = (btn, direction) => {
            const strikeId = btn.dataset.strikeId;
            const field = btn.dataset.field;
            const current = btn.dataset.tier || "high";
            const idx = TIER_ORDER.indexOf(current);
            const nextTier = TIER_ORDER[(idx + direction + TIER_ORDER.length) % TIER_ORDER.length];

            this._scaleState.strikeOverrides[strikeId] = {
                ...(this._scaleState.strikeOverrides[strikeId] || {}),
                [field]: nextTier
            };
            this._renderScalePreview(html);
        };

        strikesContainer.find(".strike-tier-pill").on("click", ev => {
            ev.preventDefault();
            cycleStrikeTier(ev.currentTarget, 1);
        });

        strikesContainer.find(".strike-tier-pill").on("contextmenu", ev => {
            ev.preventDefault();
            ev.stopPropagation();
            cycleStrikeTier(ev.currentTarget, -1);
        });

        strikesContainer.find(".strike-enable-check").on("change", ev => {
            const strikeId = ev.currentTarget.dataset.strikeId;
            const isEnabled = ev.currentTarget.checked;
            this._scaleState.strikeOverrides[strikeId] = {
                ...(this._scaleState.strikeOverrides[strikeId] || {}),
                skip: !isEnabled
            };
            this._renderScalePreview(html);
        });
    }

    _createNewArchetype() {
        this._editingArchetype = {
            id: foundry.utils.randomID(),
            name: "New Custom Class",
            isCaster: false,
            tradition: "arcane",
            levels: Array.from({ length: 20 }, (_, i) => ({
                level: i + 1,
                hp: "mod", ac: "mod",
                fort: "mod", ref: "mod", will: "mod", per: "mod",
                atk: "high", dmg: "high",
                skill: "",
                items: []
            }))
        };
        this._renderBuilderUI();
    }

    _loadArchetype(id) {
        const saved = game.settings.get("pf2e-npc-architect", "customArchetypes") || {};
        const loaded = saved[id] ? foundry.utils.deepClone(saved[id]) : null;
        if (loaded) {
            loaded.levels = loaded.levels.map((l, idx) => ({
                ...l,
                level: l.level || idx + 1,
                hp: sanitizeTier(l.hp, "mod"),
                ac: sanitizeTier(l.ac, "mod"),
                fort: sanitizeTier(l.fort, "mod"),
                ref: sanitizeTier(l.ref, "mod"),
                will: sanitizeTier(l.will, "mod"),
                per: sanitizeTier(l.per, "mod"),
                atk: sanitizeTier(l.atk, "high"),
                dmg: sanitizeTier(l.dmg, "high"),
                skill: l.skill || "",
                items: Array.isArray(l.items) ? l.items : []
            }));
        }
        this._editingArchetype = loaded;
        this._renderBuilderUI();
    }

    _renderBuilderUI() {
        if (!this._editingArchetype) return;

        const html = $(this.element);
        const editor = html.find("#builder-editor");
        const directory = html.find("#builder-directory");
        const backBtn = html.find(".back-to-directory-btn");
        const container = html.find(".level-container");

        const nameInput = html.find("#arch-name");
        const isCasterCheck = html.find("#arch-iscaster");
        const tradSelect = html.find("#arch-tradition");

        nameInput.val(this._editingArchetype.name);
        isCasterCheck.prop("checked", this._editingArchetype.isCaster || false);
        tradSelect.val(this._editingArchetype.tradition || "arcane");
        tradSelect.toggle(this._editingArchetype.isCaster || false);

        nameInput.off("input").on("input", ev => {
            this._editingArchetype.name = ev.currentTarget.value;
        });
        isCasterCheck.off("change").on("change", ev => {
            this._editingArchetype.isCaster = ev.currentTarget.checked;
            tradSelect.toggle(ev.currentTarget.checked);
        });
        tradSelect.off("change").on("change", ev => {
            this._editingArchetype.tradition = ev.currentTarget.value;
        });

        const makePill = (lvlNum, statKey, rawVal) => {
            const tier = sanitizeTier(rawVal, statKey === "atk" || statKey === "dmg" ? "high" : "mod");
            return `<button type="button" class="tier-pill tier-${tier}" data-level="${lvlNum}" data-stat="${statKey}" data-tier="${tier}" title="Left-click: Tier Up | Right-click: Tier Down">${TIER_LABELS[tier]}</button>`;
        };

        let rows = "";
        this._editingArchetype.levels.forEach(lvl => {
            const itemsHtml = (lvl.items || []).map(item => {
                const rankInput = item.type === "spell"
                    ? `<input type="number" class="item-rank-input" data-level="${lvl.level}" data-uuid="${item.uuid}" value="${item.rank || ""}" placeholder="Rnk" min="1" max="10" title="Heighten to Rank">`
                    : "";

                return `
                    <span class="builder-item-chip">
                        <img src="${item.img}" width="16" height="16">
                        <span class="chip-label">${item.name}</span>
                        ${rankInput}
                        <i class="fas fa-times delete-item-btn" data-uuid="${item.uuid}" title="Remove"></i>
                    </span>`;
            }).join("");

            const pillsHtml = STAT_COLS.map(col => `<div class="col-pill">${makePill(lvl.level, col.key, lvl[col.key])}</div>`).join("");

            rows += `
                <div class="level-row" data-level="${lvl.level}">
                    <div class="col-lvl">${lvl.level}</div>
                    ${pillsHtml}
                    <div class="col-copy">
                        <button type="button" class="copy-row-down-btn" data-level="${lvl.level}" title="Copy this row's stat tiers down to levels ${lvl.level + 1}-20">
                            <i class="fas fa-angle-double-down"></i>
                        </button>
                    </div>
                    <div class="col-skill">
                        <input type="text" class="skill-input" data-level="${lvl.level}" value="${lvl.skill || ""}" placeholder="stealth, arcana" title="Comma-separated skills to train to High">
                    </div>
                    <div class="col-drop drop-zone">
                        ${itemsHtml || '<span class="drop-placeholder">Drop items/spells</span>'}
                    </div>
                </div>`;
        });

        container.html(rows);
        directory.hide();
        backBtn.show();
        editor.show();

        const cycleTier = (btn, direction) => {
            const level = parseInt(btn.dataset.level);
            const stat = btn.dataset.stat;
            const current = btn.dataset.tier || "mod";
            const idx = TIER_ORDER.indexOf(current);
            const nextTier = TIER_ORDER[(idx + direction + TIER_ORDER.length) % TIER_ORDER.length];

            const lvlObj = this._editingArchetype.levels.find(l => l.level === level);
            if (lvlObj) lvlObj[stat] = nextTier;

            btn.dataset.tier = nextTier;
            btn.textContent = TIER_LABELS[nextTier];
            btn.className = `tier-pill tier-${nextTier}`;
        };

        container.find(".tier-pill").on("click", ev => {
            ev.preventDefault();
            cycleTier(ev.currentTarget, 1);
        });

        container.find(".tier-pill").on("contextmenu", ev => {
            ev.preventDefault();
            ev.stopPropagation();
            cycleTier(ev.currentTarget, -1);
        });

        container.find(".copy-row-down-btn").on("click", ev => {
            ev.preventDefault();
            const sourceLevel = parseInt(ev.currentTarget.dataset.level);
            const sourceObj = this._editingArchetype.levels.find(l => l.level === sourceLevel);
            if (!sourceObj) return;

            this._editingArchetype.levels.forEach(lvl => {
                if (lvl.level > sourceLevel) {
                    STAT_COLS.forEach(col => {
                        lvl[col.key] = sourceObj[col.key];
                    });
                }
            });
            ui.notifications.info(`Copied Level ${sourceLevel} stat tiers down through Level 20.`);
            this._renderBuilderUI();
        });

        container.find(".skill-input").on("input", ev => {
            const level = parseInt(ev.currentTarget.dataset.level);
            const lvlObj = this._editingArchetype.levels.find(l => l.level === level);
            if (lvlObj) lvlObj.skill = ev.currentTarget.value.trim();
        });

        container.find("input").on("contextmenu", ev => ev.stopPropagation());

        container.find(".delete-item-btn").on("click", ev => {
            const level = parseInt($(ev.currentTarget).closest(".level-row").data("level"));
            const uuid = $(ev.currentTarget).data("uuid");
            this._removeItemFromLevel(level, uuid);
        });

        container.find(".item-rank-input").on("change", ev => {
            const level = parseInt(ev.currentTarget.dataset.level);
            const uuid = ev.currentTarget.dataset.uuid;
            const val = ev.currentTarget.value;
            const lvlObj = this._editingArchetype.levels.find(l => l.level === level);
            if (lvlObj) {
                const item = lvlObj.items.find(i => i.uuid === uuid);
                if (item) item.rank = val;
            }
        });

        const dropZones = container.find(".level-row");
        dropZones.on("dragover", ev => {
            ev.preventDefault();
            $(ev.currentTarget).addClass("drag-over");
        });
        dropZones.on("dragleave", ev => {
            $(ev.currentTarget).removeClass("drag-over");
        });
        dropZones.on("drop", ev => {
            $(ev.currentTarget).removeClass("drag-over");
            this._onManualDrop(ev);
        });
    }

    async _saveCurrentArchetype(html) {
        this._editingArchetype.name = html.find("#arch-name").val().trim() || "Unnamed Class";
        this._editingArchetype.isCaster = html.find("#arch-iscaster").is(":checked");
        this._editingArchetype.tradition = html.find("#arch-tradition").val();

        const allArchetypes = foundry.utils.deepClone(game.settings.get("pf2e-npc-architect", "customArchetypes") || {});
        allArchetypes[this._editingArchetype.id] = foundry.utils.deepClone(this._editingArchetype);
        await game.settings.set("pf2e-npc-architect", "customArchetypes", allArchetypes);

        ui.notifications.info(`Saved Custom Class: ${this._editingArchetype.name}`);
        this.render();
    }

    _removeItemFromLevel(level, uuid) {
        if (!this._editingArchetype) return;
        const lvlObj = this._editingArchetype.levels.find(l => l.level === level);
        if (lvlObj) {
            lvlObj.items = lvlObj.items.filter(i => i.uuid !== uuid);
            this._renderBuilderUI();
        }
    }

    async _onManualDrop(event) {
        event.preventDefault();
        let data;
        try {
            data = JSON.parse(event.originalEvent.dataTransfer.getData("text/plain"));
        } catch (err) {
            return;
        }
        if (data.type !== "Item") return;

        const row = $(event.currentTarget).closest(".level-row");
        const level = parseInt(row.data("level"));
        const item = await fromUuid(data.uuid);
        if (!item) return;

        const lvlObj = this._editingArchetype.levels.find(l => l.level === level);
        if (lvlObj) {
            if (!lvlObj.items.find(i => i.uuid === data.uuid)) {
                lvlObj.items.push({ name: item.name, img: item.img, uuid: data.uuid, type: item.type });
                this._renderBuilderUI();
            }
        }
    }
}