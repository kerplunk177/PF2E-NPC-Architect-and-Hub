const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
import { openFilePicker, openV2Confirm } from "./NotesManager.js";

export class FactionManagerApp extends HandlebarsApplicationMixin(ApplicationV2) {
    constructor(options = {}) {
        const savedPos = game.user?.getFlag("pf2e-npc-architect", "factionManagerBounds");
        if (savedPos) {
            options.position = foundry.utils.mergeObject(options.position || {}, savedPos);
        }
        super(options);
        this.factions = foundry.utils.deepClone(game.settings.get("pf2e-npc-architect", "factionData") || []);
        this.activeFactionId = this.factions.length ? this.factions[0].id : null;
    }

    static DEFAULT_OPTIONS = {
        id: "faction-manager-hub",
        tag: "div",
        window: { title: "Faction Command Center", resizable: true },
        position: { width: 950, height: 640 },
        classes: ["pf2e-npc-architect"]
    };

    static PARTS = {
        main: { template: "modules/pf2e-npc-architect/templates/faction-manager.hbs" }
    };

    _onClose(options) {
        game.user.setFlag("pf2e-npc-architect", "factionManagerBounds", {
            width: this.position.width,
            height: this.position.height,
            left: this.position.left,
            top: this.position.top
        });
    }

    async _prepareContext(options) {
        this.factions.forEach(f => {
            if (!f.connections) f.connections = [];
            if (!f.locationGroups) f.locationGroups = [];
            if (f.mystified === undefined) f.mystified = false;
            if (!f.mystifyOptions) f.mystifyOptions = { revealName: false, revealImg: false, revealBlurb: false, revealAff: false, revealConn: false, revealRanks: false };

            if (f.ranks && f.ranks.length) {
                f.ranks = f.ranks.map(r => typeof r === "string" ? { name: r, color: f.customColor || "#e0e0e0" } : r);
            }
            if (f.locationGroups && f.locationGroups.length) {
                f.locationGroups = f.locationGroups.map(lg => typeof lg === "string" ? { name: lg, color: f.customColor || "#e0e0e0" } : lg);
            }
        });

        const sortedFactions = [...this.factions].sort((a, b) => a.name.localeCompare(b.name));
        const activeFaction = this.factions.find(f => f.id === this.activeFactionId);

        const otherFactions = this.factions.filter(f => f.id !== this.activeFactionId);
        const parentOptions = otherFactions.map(f => ({
            id: f.id,
            name: f.name,
            isSelected: activeFaction?.parentFactionId === f.id
        }));

        const connectionChoices = {};
        otherFactions.forEach(f => { connectionChoices[f.id] = f.name; });

        return {
            factions: sortedFactions,
            activeFaction: activeFaction,
            parentOptions: parentOptions,
            connectionChoices: connectionChoices,
            hasFactions: this.factions.length > 0
        };
    }

    _onRender(context, options) {
        super._onRender(context, options);
        const html = $(this.element);

        html.find("input, textarea").on("contextmenu", ev => ev.stopPropagation());

        html.find(".file-picker").on("click", ev => {
            ev.preventDefault();
            const button = ev.currentTarget;
            const target = button.dataset.target;
            openFilePicker({
                type: button.dataset.type || "imagevideo",
                current: html.find(`#${target}`).val(),
                callback: path => { html.find(`#${target}`).val(path); }
            });
        });

        html.find(".faction-list-item").on("click", ev => {
            this.activeFactionId = $(ev.currentTarget).data("id");
            this.render(true);
        });

        html.find(".add-faction-btn").on("click", () => {
            const newId = foundry.utils.randomID();
            this.factions.push({
                id: newId, name: "New Faction", img: "", displayAsTree: false,
                mystified: false, mystifyOptions: { revealName: false, revealImg: false, revealBlurb: false, revealAff: false, revealConn: false, revealRanks: false },
                blurb: "", gmNotes: "", affiliation: "Neutral", parentFactionId: null, customColor: "#e0e0e0",
                ranks: [], locationGroups: [], connections: []
            });
            this.activeFactionId = newId;
            this.render(true);
        });

        html.find(".save-faction-btn").on("click", async () => {
            if (!this.activeFactionId) return;
            const active = this.factions.find(f => f.id === this.activeFactionId);
            if (!active) return;

            const oldName = active.name;
            const newName = html.find("#fac-name").val().trim() || "Unnamed Faction";
            active.name = newName;
            active.customColor = html.find("#fac-color").val();
            active.img = html.find("#fac-img").val().trim();
            active.parentFactionId = html.find("#fac-parent").val() || null;
            active.affiliation = html.find("#fac-affiliation").val();
            active.blurb = html.find("#fac-blurb").val() || "";
            active.gmNotes = html.find("#fac-gm-notes").val() || "";

            const newRanks = [];
            html.find(".rank-row").each((i, el) => {
                const val = $(el).find(".rank-name-input").val().trim();
                const col = $(el).find(".rank-color-input").val();
                if (val) newRanks.push({ name: val, color: col });
            });
            active.ranks = newRanks;

            const newLocs = [];
            html.find(".loc-row").each((i, el) => {
                const val = $(el).find(".loc-name-input").val().trim();
                const col = $(el).find(".loc-color-input").val();
                if (val) newLocs.push({ name: val, color: col });
            });
            active.locationGroups = newLocs;

            const prevConns = active.connections || [];
            const newConns = [];
            html.find(".fac-connection-row").each((i, el) => {
                const id = $(el).find(".conn-id").val();
                const label = $(el).find(".conn-label").val().trim();
                const isMutual = $(el).find(".conn-mutual").is(":checked");
                const isSecret = $(el).find(".conn-secret").is(":checked");
                if (id && label) newConns.push({ id, label, mutual: isMutual, secret: isSecret });
            });
            active.displayAsTree = html.find("#fac-display-tree").is(":checked");
            active.connections = newConns;

            // 1. Handle 2-Way (Mutual) vs 1-Way (Uni-directional) sync on target Factions
            for (const conn of newConns) {
                const targetFac = this.factions.find(f => f.id === conn.id);
                if (!targetFac) continue;
                targetFac.connections = targetFac.connections || [];
                const existingIdx = targetFac.connections.findIndex(c => c.id === active.id);

                if (conn.mutual) {
                    if (existingIdx === -1) {
                        targetFac.connections.push({ id: active.id, label: conn.label, mutual: true, secret: conn.secret });
                    } else {
                        targetFac.connections[existingIdx].secret = conn.secret;
                        targetFac.connections[existingIdx].mutual = true;
                    }
                } else {
                    const wasMutual = prevConns.find(c => c.id === conn.id)?.mutual;
                    if (wasMutual && existingIdx !== -1) {
                        targetFac.connections.splice(existingIdx, 1);
                    }
                }
            }

            // 2. Remove reciprocal connection from target Faction if a 2-Way connection was deleted
            const currentConnIds = new Set(newConns.map(c => c.id));
            for (const oldConn of prevConns) {
                if (oldConn.mutual && !currentConnIds.has(oldConn.id)) {
                    const exFac = this.factions.find(f => f.id === oldConn.id);
                    if (exFac && Array.isArray(exFac.connections)) {
                        exFac.connections = exFac.connections.filter(c => c.id !== active.id);
                    }
                }
            }

            await game.settings.set("pf2e-npc-architect", "factionData", this.factions);

            // Cascade faction rename to tracked Actors and Ephemeral POIs
            if (oldName && oldName !== newName) {
                const affectedActors = game.actors.filter(a => a.getFlag("pf2e-npc-architect", "data")?.faction === oldName);
                for (const a of affectedActors) {
                    await a.setFlag("pf2e-npc-architect", "data.faction", newName);
                }

                const notesJournal = game.journal.getName("NPC Dossier Shared Notes");
                if (notesJournal) {
                    const ephemerals = foundry.utils.deepClone(notesJournal.getFlag("pf2e-npc-architect", "ephemeralNPCs") || []);
                    let ephemChanged = false;
                    ephemerals.forEach(e => {
                        if (e.faction === oldName) {
                            e.faction = newName;
                            ephemChanged = true;
                        }
                    });
                    if (ephemChanged) {
                        await notesJournal.setFlag("pf2e-npc-architect", "ephemeralNPCs", ephemerals);
                    }
                }
            }

            ui.notifications.info(`NPC Architect: Saved ${active.name}`);

            const dossier = foundry.applications.instances.get("npc-dossier-hub");
            if (dossier) dossier.render();

            this.render(true);
        });

        html.find(".delete-faction-btn").on("click", async () => {
            if (!this.activeFactionId) return;
            const active = this.factions.find(f => f.id === this.activeFactionId);
            const confirmed = await openV2Confirm({
                title: "Delete Faction",
                content: `<p>Are you sure you want to permanently delete <strong>${active?.name || "this faction"}</strong>?</p>`,
                yesLabel: "Delete",
                noLabel: "Cancel"
            });
            if (!confirmed) return;

            this.factions = this.factions.filter(f => f.id !== this.activeFactionId);
            this.activeFactionId = this.factions.length ? this.factions[0].id : null;
            await game.settings.set("pf2e-npc-architect", "factionData", this.factions);

            const dossier = foundry.applications.instances.get("npc-dossier-hub");
            if (dossier) dossier.render();
            this.render(true);
        });

        // Ranks
        html.find(".add-rank-btn").on("click", () => {
            if (!this.activeFactionId) return;
            const active = this.factions.find(f => f.id === this.activeFactionId);
            if (!active.ranks) active.ranks = [];
            active.ranks.push({ name: "New Rank", color: active.customColor || "#e0e0e0" });
            this.render(true);
        });
        html.find(".delete-rank-btn").on("click", ev => {
            const idx = $(ev.currentTarget).data("index");
            const active = this.factions.find(f => f.id === this.activeFactionId);
            active.ranks.splice(idx, 1);
            this.render(true);
        });

        // Location Groups
        html.find(".add-loc-btn").on("click", () => {
            if (!this.activeFactionId) return;
            const active = this.factions.find(f => f.id === this.activeFactionId);
            if (!active.locationGroups) active.locationGroups = [];
            active.locationGroups.push({ name: "New Facility Type", color: active.customColor || "#e0e0e0" });
            this.render(true);
        });
        html.find(".delete-loc-btn").on("click", ev => {
            const idx = $(ev.currentTarget).data("index");
            const active = this.factions.find(f => f.id === this.activeFactionId);
            active.locationGroups.splice(idx, 1);
            this.render(true);
        });

        // Connections
        html.find(".add-connection-btn").on("click", () => {
            if (!this.activeFactionId) return;
            const active = this.factions.find(f => f.id === this.activeFactionId);
            if (!active.connections) active.connections = [];
            active.connections.push({ id: "", label: "", mutual: true, secret: false });
            this.render(true);
        });
        html.find(".delete-connection-btn").on("click", ev => {
            const idx = $(ev.currentTarget).data("index");
            const active = this.factions.find(f => f.id === this.activeFactionId);
            active.connections.splice(idx, 1);
            this.render(true);
        });
    }
}