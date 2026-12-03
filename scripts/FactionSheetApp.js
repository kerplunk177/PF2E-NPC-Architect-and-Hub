const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
import {
    enrichHTML,
    getFormattedNotes,
    addNote,
    deleteNote,
    openEditNoteDialog,
    openV2Dialog
} from "./NotesManager.js";

export class FactionSheetApp extends HandlebarsApplicationMixin(ApplicationV2) {
    constructor(factionId, options = {}) {
        const savedPos = game.user?.getFlag("pf2e-npc-architect", "factionSheetBounds");
        if (savedPos) {
            options.position = foundry.utils.mergeObject(options.position || {}, savedPos);
        }
        super(options);
        this.factionId = factionId;
        this.previewAsPlayer = false;
    }

    static DEFAULT_OPTIONS = {
        id: "faction-sheet-app",
        tag: "div",
        window: { title: "Faction File", resizable: true },
        position: { width: 620, height: 850 },
        classes: ["pf2e-npc-architect", "dossier-dark-dialog"]
    };

    static PARTS = {
        main: { template: "modules/pf2e-npc-architect/templates/faction-sheet.hbs" }
    };

    get title() {
        const factions = game.settings.get("pf2e-npc-architect", "factionData") || [];
        const faction = factions.find(f => f.id === this.factionId);
        return faction ? `Faction File: ${faction.name}` : "Faction File";
    }

    _onClose(options) {
        game.user.setFlag("pf2e-npc-architect", "factionSheetBounds", {
            width: this.position.width,
            height: this.position.height,
            left: this.position.left,
            top: this.position.top
        });
    }

    async _prepareContext(options) {
        const factions = game.settings.get("pf2e-npc-architect", "factionData") || [];
        const rawFaction = factions.find(f => f.id === this.factionId);
        if (!rawFaction) return { error: "Faction records not found." };

        const faction = foundry.utils.deepClone(rawFaction);
        const enforceFacMystify = faction.mystified && (!game.user.isGM || this.previewAsPlayer);
        const facOpts = faction.mystifyOptions || {};

        let mystifyBannerText = null;
        let mystifyBannerClass = "";
        if (game.user.isGM && faction.mystified) {
            const anyRevealed = (facOpts.revealName === true) || (facOpts.revealImg === true) || (facOpts.revealAff === true) || (facOpts.revealBlurb === true) || (facOpts.revealConn === true) || (facOpts.revealRanks === true);
            mystifyBannerText = anyRevealed ? "Partially Hidden" : "Fully Hidden";
            mystifyBannerClass = anyRevealed ? "banner-partial" : "banner-full";
        }

        faction.name = (enforceFacMystify && !facOpts.revealName) ? "Unknown Faction" : faction.name;
        faction.img = (enforceFacMystify && !facOpts.revealImg) ? null : faction.img;
        faction.blurb = (enforceFacMystify && !facOpts.revealBlurb) ? "Records redacted." : faction.blurb;
        faction.affiliation = (enforceFacMystify && !facOpts.revealAff) ? "???" : faction.affiliation;

        const parent = factions.find(f => f.id === faction.parentFactionId);
        const children = factions.filter(f => f.parentFactionId === faction.id);

        const processedConnections = (faction.connections || []).map(c => {
            if (enforceFacMystify && !facOpts.revealConn) return null;
            if (c.secret && (!game.user.isGM || this.previewAsPlayer)) return null;

            const targetFac = factions.find(f => f.id === c.id);
            if (!targetFac) return null;

            const targetEnforceMystify = targetFac.mystified && (!game.user.isGM || this.previewAsPlayer);
            const targetOpts = targetFac.mystifyOptions || {};
            if (targetEnforceMystify && !targetOpts.revealName) return null;

            return {
                id: targetFac.id,
                name: targetFac.name,
                color: targetFac.customColor || "#e0e0e0",
                label: c.label,
                secret: c.secret
            };
        }).filter(c => c !== null);

        let activeHierarchy = [];
        let activeLocHierarchy = [];

        if (!enforceFacMystify || facOpts.revealRanks) {
            const ranks = (faction.ranks || []).map(r => ({
                rank: typeof r === "string" ? r : r.name,
                color: typeof r === "string" ? faction.customColor : (r.color || faction.customColor),
                actors: []
            }));
            const unranked = { rank: "Unranked / Operatives", color: "#888888", actors: [] };

            const locGroups = (faction.locationGroups || []).map(lg => ({
                rank: typeof lg === "string" ? lg : lg.name,
                color: typeof lg === "string" ? faction.customColor : (lg.color || faction.customColor),
                actors: []
            }));
            const ungroupedLocs = { rank: "Uncategorized Locations", color: "#888888", actors: [] };

            const allTracked = game.actors.filter(a => a.getFlag("pf2e-npc-architect", "data")?.tracked);
            allTracked.forEach(a => {
                const data = a.getFlag("pf2e-npc-architect", "data") || {};
                if (data.faction !== rawFaction.name) return;

                const isMystified = a.getFlag("pf2e-npc-architect", "mystified") || false;
                const opts = a.getFlag("pf2e-npc-architect", "mystifyOptions") || {};
                const anyRevealed = (opts.revealName === true) || (opts.revealPic === true) || (opts.revealFaction === true) || (opts.revealAff === true) || (opts.revealBio === true) || (opts.revealConn === true);
                const enforceMystify = isMystified && (!game.user.isGM || this.previewAsPlayer);

                if (enforceMystify && (!anyRevealed || !opts.revealFaction)) return;

                const actorData = {
                    id: a.id,
                    name: (enforceMystify && !opts.revealName) ? "Unknown Entity" : a.name,
                    img: (enforceMystify && !opts.revealPic) ? "icons/svg/mystery-man.svg" : a.img,
                    rank: data.factionRank || "",
                    isEphemeral: false
                };

                if (data.isLocation) {
                    const tier = locGroups.find(t => t.rank === actorData.rank);
                    if (tier) tier.actors.push(actorData); else ungroupedLocs.actors.push(actorData);
                } else {
                    const tier = ranks.find(t => t.rank === actorData.rank);
                    if (tier) tier.actors.push(actorData); else unranked.actors.push(actorData);
                }
            });

            const notesJournal = game.journal.getName("NPC Dossier Shared Notes");
            const ephemerals = notesJournal ? (notesJournal.getFlag("pf2e-npc-architect", "ephemeralNPCs") || []) : [];
            ephemerals.forEach(e => {
                if (e.faction !== rawFaction.name) return;
                const isLoc = e.isLocation || false;
                const isMystified = e.mystified || false;
                const opts = e.mystifyOptions || {};
                const anyRevealed = (opts.revealName === true) || (opts.revealPic === true) || (opts.revealFaction === true) || (opts.revealAff === true) || (opts.revealBio === true);
                const enforceMystify = isMystified && (!game.user.isGM || this.previewAsPlayer);

                if (enforceMystify && (!anyRevealed || !opts.revealFaction)) return;

                const actorData = {
                    id: e.id,
                    name: (enforceMystify && !opts.revealName) ? "Unknown Entity" : e.name,
                    img: (enforceMystify && !opts.revealPic) ? "icons/svg/mystery-man.svg" : (e.img || (isLoc ? "icons/svg/tower.svg" : "icons/svg/mystery-man.svg")),
                    rank: e.factionRank || "",
                    isEphemeral: true
                };

                if (isLoc) {
                    const tier = locGroups.find(t => t.rank === actorData.rank);
                    if (tier) tier.actors.push(actorData); else ungroupedLocs.actors.push(actorData);
                } else {
                    const tier = ranks.find(t => t.rank === actorData.rank);
                    if (tier) tier.actors.push(actorData); else unranked.actors.push(actorData);
                }
            });

            activeHierarchy = ranks.filter(t => t.actors.length > 0);
            if (unranked.actors.length > 0) activeHierarchy.push(unranked);

            activeLocHierarchy = locGroups.filter(t => t.actors.length > 0);
            if (ungroupedLocs.actors.length > 0) activeLocHierarchy.push(ungroupedLocs);
        }

        if (faction.blurb) faction.blurb = await enrichHTML(faction.blurb);
        if (faction.gmNotes && game.user.isGM) faction.gmNotes = await enrichHTML(faction.gmNotes);

        const partyNotesList = await getFormattedNotes(faction.id, { enrich: true });

        return {
            faction: faction,
            parent: parent,
            children: children,
            partyNotesList: partyNotesList,
            connections: processedConnections,
            hasConnections: processedConnections.length > 0,
            hasRelationships: !!parent || children.length > 0,
            hierarchy: activeHierarchy,
            hasHierarchy: activeHierarchy.length > 0,
            locHierarchy: activeLocHierarchy,
            hasLocHierarchy: activeLocHierarchy.length > 0,
            isGM: game.user.isGM,
            previewAsPlayer: this.previewAsPlayer,
            mystifyBannerText: mystifyBannerText,
            mystifyBannerClass: mystifyBannerClass,
            hasCodex: game.modules.get("terminal-lexicon")?.active
        };
    }

    _onRender(context, options) {
        super._onRender(context, options);
        const html = $(this.element);

        html.off("contextmenu").on("contextmenu", ev => {
            if (!$(ev.target).closest(".org-node, .delete-note-btn, .edit-note-btn").length) ev.stopPropagation();
        });

        html.find(".preview-toggle").on("click", () => {
            this.previewAsPlayer = !this.previewAsPlayer;
            this.render(true);
        });

        html.find(".broadcast-sheet-btn").on("click", ev => {
            ev.preventDefault();
            game.socket.emit("module.pf2e-npc-architect", { action: "showSheet", type: "faction", id: this.factionId });
            ui.notifications.info("Broadcasted Faction file to players.");
        });

        html.find(".push-to-codex-btn").on("click", async ev => {
            ev.preventDefault();
            ev.stopPropagation();
            const api = game.modules.get("pf2e-npc-architect")?.api;
            if (api) {
                await api.pushToCodex(this.factionId);
            } else {
                ui.notifications.error("ArchitectAPI is not loaded.");
            }
        });

        html.find(".mystify-toggle").on("click", () => {
            if (!game.user.isGM) return;
            const factionDB = foundry.utils.deepClone(game.settings.get("pf2e-npc-architect", "factionData") || []);
            const factionIndex = factionDB.findIndex(f => f.id === this.factionId);
            if (factionIndex === -1) return;
            const fac = factionDB[factionIndex];
            const isMystified = fac.mystified || false;
            const opts = fac.mystifyOptions || {};

            const makeToggle = (id, label, isChecked) => `
                <div class="v2-check-row">
                    <span>${label}</span>
                    <label style="display:flex; align-items:center; cursor:pointer; gap:10px;">
                        <span class="toggle-status" style="font-weight:bold; font-size:0.82em; text-transform:uppercase; color:${isChecked ? "#58c975" : "#d96b6b"};">
                            ${isChecked ? "Revealed" : "Hidden"}
                        </span>
                        <input type="checkbox" id="${id}" ${isChecked ? "checked" : ""} style="width:16px; height:16px; margin:0; cursor:pointer;">
                    </label>
                </div>
            `;

            const content = `
                <div class="v2-dialog-body">
                    <div class="v2-check-row master">
                        <span style="color:#ff9999;">Enable Mystification (Hide Faction)</span>
                        <input type="checkbox" id="mystify-master" ${isMystified ? "checked" : ""} style="width:18px; height:18px; margin:0; cursor:pointer;">
                    </div>
                    <p style="color:#9e9b93; font-style:italic; margin:0; text-align:center; font-size:0.88em;">Select which elements remain visible to players:</p>
                    ${makeToggle("rev-name", "Faction Name", opts.revealName)}
                    ${makeToggle("rev-img", "Flag / Logo", opts.revealImg)}
                    ${makeToggle("rev-aff", "Party Affiliation", opts.revealAff)}
                    ${makeToggle("rev-blurb", "Public Blurb", opts.revealBlurb)}
                    ${makeToggle("rev-conn", "Known Connections", opts.revealConn)}
                    ${makeToggle("rev-ranks", "Chain of Command", opts.revealRanks)}
                </div>
            `;

            openV2Dialog({
                title: "Faction Mystification",
                width: 430,
                content,
                buttons: [
                    {
                        action: "save",
                        label: "Save Settings",
                        icon: "fas fa-save",
                        default: true,
                        class: "primary",
                        callback: async dHtml => {
                            fac.mystified = dHtml.find("#mystify-master").is(":checked");
                            fac.mystifyOptions = {
                                revealName: dHtml.find("#rev-name").is(":checked"),
                                revealImg: dHtml.find("#rev-img").is(":checked"),
                                revealAff: dHtml.find("#rev-aff").is(":checked"),
                                revealBlurb: dHtml.find("#rev-blurb").is(":checked"),
                                revealConn: dHtml.find("#rev-conn").is(":checked"),
                                revealRanks: dHtml.find("#rev-ranks").is(":checked")
                            };
                            factionDB[factionIndex] = fac;
                            await game.settings.set("pf2e-npc-architect", "factionData", factionDB);
                            this.render(true);
                            const dossier = foundry.applications.instances.get("npc-dossier-hub");
                            if (dossier) dossier.render();
                            game.socket.emit("module.pf2e-npc-architect", { action: "forceRefresh" });
                        }
                    },
                    { action: "cancel", label: "Cancel", icon: "fas fa-times" }
                ],
                render: dHtml => {
                    dHtml.find('input[type="checkbox"]').not("#mystify-master").on("change", e => {
                        const box = $(e.currentTarget);
                        const statusSpan = box.siblings(".toggle-status");
                        if (box.is(":checked")) {
                            statusSpan.text("Revealed").css("color", "#58c975");
                        } else {
                            statusSpan.text("Hidden").css("color", "#d96b6b");
                        }
                    });
                }
            });
        });

        html.find(".org-node").on("click", async ev => {
            const actorId = $(ev.currentTarget).data("id");
            const isEphemeral = $(ev.currentTarget).data("ephemeral");
            if (isEphemeral) {
                const notesJournal = game.journal.getName("NPC Dossier Shared Notes");
                const ephemerals = notesJournal ? (notesJournal.getFlag("pf2e-npc-architect", "ephemeralNPCs") || []) : [];
                const poi = ephemerals.find(e => e.id === actorId);
                if (poi) {
                    const { PoiPublicSheetApp } = await import("./NpcDossierApp.js");
                    new PoiPublicSheetApp(poi).render(true);
                }
            } else {
                const actor = game.actors.get(actorId);
                if (!actor) return;
                import("./NpcPublicSheetApp.js").then(module => {
                    new module.NpcPublicSheetApp(actor).render(true);
                });
            }
        });

        html.find(".org-node").on("contextmenu", ev => {
            if (!game.user.isGM) return;
            ev.preventDefault();
            ev.stopPropagation();
            const actorId = $(ev.currentTarget).data("id");
            const isEphemeral = $(ev.currentTarget).data("ephemeral");
            if (isEphemeral) {
                ui.notifications.info("Edit Ephemerals from the main Campaign Dossier grid.");
            } else {
                const actor = game.actors.get(actorId);
                if (actor) {
                    import("./NpcArchitectApp.js").then(m => new m.NpcArchitectApp(actor).render(true));
                }
            }
        });

        html.find(".faction-link").on("click", ev => {
            const targetId = $(ev.currentTarget).data("id");
            if (targetId) {
                new FactionSheetApp(targetId).render(true);
                this.close();
            }
        });

        const postNote = async () => {
            const input = html.find(".note-input");
            const ok = await addNote(this.factionId, input.val());
            if (ok) this.render({ force: true });
        };

        html.find(".add-note-btn").on("click", ev => { ev.preventDefault(); postNote(); });
        html.find(".note-input").on("keydown", ev => {
            if (ev.key === "Enter" && !ev.shiftKey) {
                ev.preventDefault();
                postNote();
            }
        });

        html.find(".delete-note-btn").on("click", async ev => {
            const noteId = $(ev.currentTarget).data("id");
            const ok = await deleteNote(this.factionId, noteId);
            if (ok) this.render({ force: true });
        });

        html.find(".edit-note-btn").on("click", ev => {
            const noteId = $(ev.currentTarget).data("id");
            openEditNoteDialog(this.factionId, noteId, () => this.render({ force: true }));
        });
    }
}