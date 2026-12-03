const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
import {
    enrichHTML,
    getEntityNotesSummary,
    getFormattedNotes,
    addNote,
    deleteNote,
    openEditNoteDialog,
    openV2Dialog,
    openFilePicker,
    openImagePopout
} from "./NotesManager.js";

function stripHtmlForSearch(str) {
    return String(str || "")
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
}

// ======================================================================
// 1. PERSON OF INTEREST (EPHEMERAL) PUBLIC SHEET
// ======================================================================
export class PoiPublicSheetApp extends HandlebarsApplicationMixin(ApplicationV2) {

    constructor(poi, options = {}) {
        options.id = `public-sheet-poi-${poi.id}-${game.user.id}`;
        super(options);
        this.poi = poi;
        this.previewAsPlayer = false;
    }

    static DEFAULT_OPTIONS = {
        tag: "div",
        window: { title: "NPC File", resizable: true },
        position: { width: 700, height: 650 },
        classes: ["pf2e-npc-architect", "npc-architect", "public-sheet"]
    };

    static PARTS = {
        main: { template: "modules/pf2e-npc-architect/templates/public-sheet.hbs" }
    };

    async _prepareContext(options) {
        const notesJournal = game.journal.getName("NPC Dossier Shared Notes");
        const ephemerals = notesJournal ? (notesJournal.getFlag("pf2e-npc-architect", "ephemeralNPCs") || []) : [];
        const livePoi = ephemerals.find(e => e.id === this.poi.id);
        if (livePoi) this.poi = livePoi;

        const isGM = game.user.isGM;
        const isMystified = this.poi.mystified || false;
        const opts = this.poi.mystifyOptions || {};
        const enforceMystify = isMystified && (!isGM || this.previewAsPlayer);

        const hideName = enforceMystify && !opts.revealName;
        const hidePic = enforceMystify && !opts.revealPic;
        const hideFaction = enforceMystify && !opts.revealFaction;
        const hideAff = enforceMystify && !opts.revealAff;
        const hideBio = enforceMystify && !opts.revealBio;

        let rawAff = String(this.poi.affiliation || "").trim();
        let affLabel = "Neutral";
        let affClass = "neutral";
        const validAffs = ["Allied", "Friendly", "Neutral", "Dislike", "Enemy", "Unknown"];

        if (validAffs.includes(rawAff)) {
            affLabel = rawAff === "Unknown" ? "???" : rawAff;
            affClass = rawAff.toLowerCase();
        }

        if (hideAff) {
            affLabel = "???";
            affClass = "unknown";
        }

        const formattedNotes = await getFormattedNotes(this.poi.id, { enrich: true });
        const rawBio = hideBio ? "Records redacted." : (this.poi.bioPublic || "");
        const enrichedBio = rawBio ? await enrichHTML(rawBio) : "";

        const defaultImg = this.poi.isLocation ? "icons/svg/tower.svg" : "icons/svg/mystery-man.svg";

        return {
            actor: { name: hideName ? "Unknown Entity" : this.poi.name, id: this.poi.id },
            isGM: isGM,
            previewAsPlayer: this.previewAsPlayer,
            isMystified: isMystified,
            displayImage: hidePic ? "icons/svg/mystery-man.svg" : (this.poi.img || defaultImg),
            faction: hideFaction ? "Unknown" : (this.poi.faction || "Unaligned"),
            affiliation: affLabel,
            affClass: affClass,
            bioPublic: enrichedBio,
            partyNotesList: formattedNotes,
            connections: [],
            isLocation: this.poi.isLocation || false,
            hasCodex: game.modules.get("terminal-lexicon")?.active
        };
    }

    _onRender(context, options) {
        super._onRender(context, options);
        const html = $(this.element);

        html.find(".push-to-codex-btn").on("click", async ev => {
            ev.preventDefault();
            ev.stopPropagation();

            const api = game.modules.get("pf2e-npc-architect")?.api;
            if (api) {
                await api.pushToCodex(this.poi.id);
            } else {
                ui.notifications.error("ArchitectAPI is not loaded! Ensure your init hook is running in your main module file.");
            }
        });

        html.find(".broadcast-sheet-btn").on("click", ev => {
            ev.preventDefault();
            game.socket.emit("module.pf2e-npc-architect", { action: "showSheet", type: "poi", id: this.poi.id });
            ui.notifications.info(`Broadcasted ${this.poi.name}'s file to players.`);
        });

        html.find(".npc-faction-link").on("click", async ev => {
            ev.preventDefault();
            ev.stopPropagation();

            const factionName = $(ev.currentTarget).data("name");
            if (!factionName || factionName === "Unaligned" || factionName === "Locations" || factionName === "Unknown") return;

            const factionDB = game.settings.get("pf2e-npc-architect", "factionData") || [];
            const faction = factionDB.find(f => f.name === factionName);

            if (faction) {
                const module = await import("./FactionSheetApp.js");
                new module.FactionSheetApp(faction.id).render(true);
            } else {
                ui.notifications.warn(`NPC Architect: No detailed records exist for "${factionName}".`);
            }
        });

        html.find("input, textarea").on("contextmenu", ev => ev.stopPropagation());

        html.find(".preview-toggle").on("click", ev => {
            ev.preventDefault();
            this.previewAsPlayer = !this.previewAsPlayer;
            this.render({ force: true });
        });

        html.find(".mystify-toggle").on("click", ev => {
            ev.preventDefault();
            const isMystified = this.poi.mystified || false;
            const opts = this.poi.mystifyOptions || {};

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
                        <span>Enable Mystification</span>
                        <input type="checkbox" id="master-mystify" ${isMystified ? "checked" : ""} style="width:18px; height:18px; margin:0; cursor:pointer;">
                    </div>
                    <p style="color:#9e9b93; font-style:italic; margin:0; text-align:center; font-size:0.88em;">Select which details remain visible to players.</p>
                    ${makeToggle("rev-name", "Subject Name", opts.revealName)}
                    ${makeToggle("rev-pic", "Subject Portrait", opts.revealPic)}
                    ${makeToggle("rev-faction", "Faction", opts.revealFaction)}
                    ${makeToggle("rev-aff", "Party Affiliation", opts.revealAff)}
                    ${makeToggle("rev-bio", "Public Records", opts.revealBio)}
                </div>
            `;

            openV2Dialog({
                title: "Mystification Settings",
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
                            const newOpts = {
                                revealName: dHtml.find("#rev-name").is(":checked"),
                                revealPic: dHtml.find("#rev-pic").is(":checked"),
                                revealFaction: dHtml.find("#rev-faction").is(":checked"),
                                revealAff: dHtml.find("#rev-aff").is(":checked"),
                                revealBio: dHtml.find("#rev-bio").is(":checked")
                            };
                            const masterSwitch = dHtml.find("#master-mystify").is(":checked");

                            const notesJournal = game.journal.getName("NPC Dossier Shared Notes");
                            if (!notesJournal) return;
                            const ephemerals = foundry.utils.deepClone(notesJournal.getFlag("pf2e-npc-architect", "ephemeralNPCs") || []);
                            const idx = ephemerals.findIndex(e => e.id === this.poi.id);
                            if (idx !== -1) {
                                ephemerals[idx].mystified = masterSwitch;
                                ephemerals[idx].mystifyOptions = newOpts;
                                this.poi = ephemerals[idx];
                                await notesJournal.setFlag("pf2e-npc-architect", "ephemeralNPCs", ephemerals);
                            }

                            this.render({ force: true });
                            const dossier = foundry.applications.instances.get("npc-dossier-hub");
                            if (dossier) dossier.render();
                            game.socket.emit("module.pf2e-npc-architect", { action: "forceRefresh" });
                        }
                    },
                    { action: "cancel", label: "Cancel", icon: "fas fa-times" }
                ],
                render: dHtml => {
                    dHtml.find('input[type="checkbox"]').not("#master-mystify").on("change", e => {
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

        html.find(".profile-img").on("click", ev => {
            const src = $(ev.currentTarget).attr("src");
            const isMystified = this.poi.mystified || false;
            const opts = this.poi.mystifyOptions || {};
            const enforceMystify = isMystified && (!game.user.isGM || this.previewAsPlayer);
            openImagePopout(src, { title: (enforceMystify && !opts.revealName) ? "Unknown Entity" : this.poi.name });
        });

        const postNote = async () => {
            const inputField = html.find(".new-note-input");
            const ok = await addNote(this.poi.id, inputField.val());
            if (ok) this.render({ force: true });
        };

        html.find(".post-note-btn").on("click", ev => { ev.preventDefault(); postNote(); });
        html.find(".new-note-input").on("keydown", ev => {
            if (ev.key === "Enter" && !ev.shiftKey) {
                ev.preventDefault();
                postNote();
            }
        });

        html.find(".delete-note-btn").on("click", async ev => {
            const noteId = $(ev.currentTarget).data("id");
            const ok = await deleteNote(this.poi.id, noteId);
            if (ok) this.render({ force: true });
        });

        html.find(".edit-note-btn").on("click", ev => {
            const noteId = $(ev.currentTarget).data("id");
            openEditNoteDialog(this.poi.id, noteId, () => this.render({ force: true }));
        });
    }
}

// ======================================================================
// 2. MAIN DOSSIER CAMPAIGN GRID
// ======================================================================
export class NpcDossierApp extends HandlebarsApplicationMixin(ApplicationV2) {

    constructor(options = {}) {
        const savedPos = game.user?.getFlag("pf2e-npc-architect", "dossierBounds");
        if (savedPos) {
            options.position = foundry.utils.mergeObject(options.position || {}, savedPos);
        }
        super(options);
        this.currentSort = "affiliation";
        this.previewAsPlayer = false;
        this._scenePanCycle = {};
        this.filters = {
            search: "",
            entityType: "all",
            hideDeceased: false,
            hideEmpty: false,
            affiliations: new Set()
        };
    }

    static DEFAULT_OPTIONS = {
        id: "npc-dossier-hub",
        tag: "div",
        classes: ["pf2e-npc-architect"],
        window: {
            title: "Campaign Dossier",
            resizable: true,
            contentClasses: ["dossier-container"]
        },
        position: { width: 960, height: 740 },
        actions: {
            manageFactions: async () => {
                const module = await import("./FactionManagerApp.js");
                new module.FactionManagerApp().render(true);
            },
            assignPersonnel: async () => {
                const module = await import("./FactionAssignmentApp.js");
                new module.FactionAssignmentApp().render(true);
            },
            createPoi: NpcDossierApp.#createPoiDialog
        }
    };

    static PARTS = {
        main: { template: "modules/pf2e-npc-architect/templates/dossier-grid.hbs" }
    };

    _onFirstRender(context, options) {
        super._onFirstRender(context, options);

        this._liveHooks = {
            actor: Hooks.on("updateActor", (actor, changes) => {
                const isTracked = actor.getFlag("pf2e-npc-architect", "data")?.tracked;
                const changedFlags = foundry.utils.hasProperty(changes, "flags.pf2e-npc-architect");
                if (isTracked || changedFlags) this.render();
            }),
            journal: Hooks.on("updateJournalEntry", journal => {
                if (journal.name === "NPC Dossier Shared Notes") {
                    this.render();
                }
            }),
            createToken: Hooks.on("createToken", tokenDoc => {
                if (tokenDoc.actor?.getFlag("pf2e-npc-architect", "data")?.tracked) {
                    this.render();
                }
            }),
            deleteToken: Hooks.on("deleteToken", tokenDoc => {
                if (tokenDoc.actor?.getFlag("pf2e-npc-architect", "data")?.tracked) {
                    this.render();
                }
            }),
            canvasReady: Hooks.on("canvasReady", () => {
                this.render();
            })
        };
    }

    _onClose(options) {
        if (this._liveHooks) {
            Hooks.off("updateActor", this._liveHooks.actor);
            Hooks.off("updateJournalEntry", this._liveHooks.journal);
            Hooks.off("createToken", this._liveHooks.createToken);
            Hooks.off("deleteToken", this._liveHooks.deleteToken);
            Hooks.off("canvasReady", this._liveHooks.canvasReady);
        }

        game.user.setFlag("pf2e-npc-architect", "dossierBounds", {
            width: this.position.width,
            height: this.position.height,
            left: this.position.left,
            top: this.position.top
        });
    }

    static async #createPoiDialog(event, target) {
        const factionDB = game.settings.get("pf2e-npc-architect", "factionData") || [];
        const factions = factionDB.map(f => f.name).sort();
        if (!factions.includes("Unaligned")) factions.unshift("Unaligned");

        const facOptions = factions.map(f => `<option value="${f}">${f}</option>`).join("");
        const activeCamp = game.settings.get("pf2e-npc-architect", "activeCampaign") || "Global";
        const defaultCamp = activeCamp === "All" ? "Global" : activeCamp;

        const content = `
            <div class="v2-dialog-body">
                <p style="margin:0; color:#9e9b93; font-size:0.9em;">Create a narrative entry without generating a full Actor sheet.</p>
                <div class="v2-field">
                    <label>Name</label>
                    <input type="text" id="poi-name" autofocus>
                </div>
                <div class="v2-row">
                    <div class="v2-field">
                        <label>Status</label>
                        <select id="poi-status">
                            <option value="Alive">Alive</option>
                            <option value="Missing">Missing</option>
                            <option value="Deceased">Deceased</option>
                        </select>
                    </div>
                    <div class="v2-field">
                        <label>Campaign Arc</label>
                        <input type="text" id="poi-campaign" value="${defaultCamp}">
                    </div>
                </div>
                <div class="v2-check-row">
                    <span>Is this a Location?</span>
                    <input type="checkbox" id="poi-is-location" style="width:16px; height:16px; margin:0; cursor:pointer;">
                </div>
                <div class="v2-row">
                    <div class="v2-field">
                        <label>Faction</label>
                        <select id="poi-faction">${facOptions}</select>
                    </div>
                    <div class="v2-field">
                        <label id="poi-rank-label">Rank / Title</label>
                        <select id="poi-rank"><option value="">-- No Rank --</option></select>
                    </div>
                </div>
                <div class="v2-field">
                    <label>Affiliation</label>
                    <select id="poi-affiliation">
                        <option value="Neutral">Neutral</option>
                        <option value="Allied">Allied</option>
                        <option value="Friendly">Friendly</option>
                        <option value="Dislike">Dislike</option>
                        <option value="Enemy">Enemy</option>
                        <option value="Unknown">???</option>
                    </select>
                </div>
            </div>
        `;

        openV2Dialog({
            title: "Add Person of Interest",
            width: 460,
            content,
            buttons: [
                {
                    action: "create",
                    label: "Create File",
                    icon: "fas fa-feather-alt",
                    default: true,
                    class: "primary",
                    callback: async html => {
                        const isLoc = html.find("#poi-is-location").is(":checked");
                        const newPoi = {
                            id: foundry.utils.randomID(),
                            ownerId: game.user.id,
                            name: html.find("#poi-name").val().trim() || "Unknown",
                            status: html.find("#poi-status").val() || "Alive",
                            img: isLoc ? "icons/svg/tower.svg" : "icons/svg/mystery-man.svg",
                            faction: html.find("#poi-faction").val(),
                            factionRank: html.find("#poi-rank").val(),
                            affiliation: html.find("#poi-affiliation").val(),
                            bioPublic: "",
                            campaign: html.find("#poi-campaign").val().trim() || "Global",
                            isLocation: isLoc
                        };
                        const journal = game.journal.getName("NPC Dossier Shared Notes");
                        if (journal) {
                            const ephemerals = foundry.utils.deepClone(journal.getFlag("pf2e-npc-architect", "ephemeralNPCs") || []);
                            ephemerals.push(newPoi);
                            await journal.setFlag("pf2e-npc-architect", "ephemeralNPCs", ephemerals);

                            const dossier = foundry.applications.instances.get("npc-dossier-hub");
                            if (dossier) dossier.render();
                        }
                    }
                },
                { action: "cancel", label: "Cancel", icon: "fas fa-times" }
            ],
            render: dHtml => {
                const updateRanks = () => {
                    const facName = dHtml.find("#poi-faction").val();
                    const isLoc = dHtml.find("#poi-is-location").is(":checked");
                    const facObj = factionDB.find(f => f.name === facName);
                    const rankSelect = dHtml.find("#poi-rank");
                    const rankLabel = dHtml.find("#poi-rank-label");

                    rankSelect.empty();
                    if (isLoc) {
                        rankLabel.text("Facility Type");
                        rankSelect.append('<option value="">-- No Category --</option>');
                        (facObj?.locationGroups || []).forEach(lg => {
                            const lgName = typeof lg === "string" ? lg : lg.name;
                            rankSelect.append(`<option value="${lgName}">${lgName}</option>`);
                        });
                    } else {
                        rankLabel.text("Rank / Title");
                        rankSelect.append('<option value="">-- No Rank --</option>');
                        (facObj?.ranks || []).forEach(r => {
                            const rName = typeof r === "string" ? r : r.name;
                            rankSelect.append(`<option value="${rName}">${rName}</option>`);
                        });
                    }
                };
                dHtml.find("#poi-faction, #poi-is-location").on("change", updateRanks);
                updateRanks();
            }
        });
    }

    static async #editPoiDialog(poiId) {
        const journal = game.journal.getName("NPC Dossier Shared Notes");
        if (!journal) return;

        const ephemerals = foundry.utils.deepClone(journal.getFlag("pf2e-npc-architect", "ephemeralNPCs") || []);
        const poiIndex = ephemerals.findIndex(e => e.id === poiId);
        if (poiIndex === -1) return;
        const poi = ephemerals[poiIndex];

        const factionDB = game.settings.get("pf2e-npc-architect", "factionData") || [];
        const factions = factionDB.map(f => f.name).sort();
        if (!factions.includes("Unaligned")) factions.unshift("Unaligned");

        const facOptions = factions.map(f => `<option value="${f}" ${poi.faction === f ? "selected" : ""}>${f}</option>`).join("");
        const currentStatus = poi.status || "Alive";
        const currentCampaign = poi.campaign || "Global";
        const safeBio = foundry.utils.escapeHTML(poi.bioPublic || "");

        const content = `
            <div class="v2-dialog-body">
                <div class="v2-field">
                    <label>Name</label>
                    <input type="text" id="edit-poi-name" value="${foundry.utils.escapeHTML(poi.name)}">
                </div>
                <div class="v2-row">
                    <div class="v2-field">
                        <label>Status</label>
                        <select id="edit-poi-status">
                            <option value="Alive" ${currentStatus === "Alive" ? "selected" : ""}>Alive</option>
                            <option value="Missing" ${currentStatus === "Missing" ? "selected" : ""}>Missing</option>
                            <option value="Deceased" ${currentStatus === "Deceased" ? "selected" : ""}>Deceased</option>
                        </select>
                    </div>
                    <div class="v2-field">
                        <label>Campaign Arc</label>
                        <input type="text" id="edit-poi-campaign" value="${foundry.utils.escapeHTML(currentCampaign)}">
                    </div>
                </div>
                <div class="v2-check-row">
                    <span>Is this a Location?</span>
                    <input type="checkbox" id="edit-poi-is-location" ${poi.isLocation ? "checked" : ""} style="width:16px; height:16px; margin:0; cursor:pointer;">
                </div>
                <div class="v2-field">
                    <label>Portrait Image</label>
                    <div class="v2-row">
                        <input type="text" id="edit-poi-img" value="${poi.img || ""}" style="flex:1;">
                        <button type="button" class="file-picker v2-file-btn" data-type="imagevideo" data-target="edit-poi-img"><i class="fas fa-file-import fa-fw"></i></button>
                    </div>
                </div>
                <div class="v2-row">
                    <div class="v2-field">
                        <label>Faction</label>
                        <select id="edit-poi-faction">${facOptions}</select>
                    </div>
                    <div class="v2-field">
                        <label id="edit-poi-rank-label">Rank / Title</label>
                        <select id="edit-poi-rank"><option value="">-- No Rank --</option></select>
                    </div>
                </div>
                <div class="v2-field">
                    <label>Affiliation</label>
                    <select id="edit-poi-affiliation">
                        <option value="Neutral" ${poi.affiliation === "Neutral" ? "selected" : ""}>Neutral</option>
                        <option value="Allied" ${poi.affiliation === "Allied" ? "selected" : ""}>Allied</option>
                        <option value="Friendly" ${poi.affiliation === "Friendly" ? "selected" : ""}>Friendly</option>
                        <option value="Dislike" ${poi.affiliation === "Dislike" ? "selected" : ""}>Dislike</option>
                        <option value="Enemy" ${poi.affiliation === "Enemy" ? "selected" : ""}>Enemy</option>
                        <option value="Unknown" ${poi.affiliation === "Unknown" ? "selected" : ""}>???</option>
                    </select>
                </div>
                <div class="v2-field">
                    <label>Public Bio / Details</label>
                    <textarea id="edit-poi-bio" rows="5">${safeBio}</textarea>
                </div>
            </div>
        `;

        openV2Dialog({
            title: "Edit Person of Interest",
            width: 480,
            content,
            buttons: [
                {
                    action: "save",
                    label: "Save Changes",
                    icon: "fas fa-save",
                    default: true,
                    class: "primary",
                    callback: async html => {
                        ephemerals[poiIndex] = {
                            ...poi,
                            name: html.find("#edit-poi-name").val().trim() || "Unknown",
                            status: html.find("#edit-poi-status").val() || "Alive",
                            campaign: html.find("#edit-poi-campaign").val().trim() || "Global",
                            isLocation: html.find("#edit-poi-is-location").is(":checked"),
                            img: html.find("#edit-poi-img").val() || "icons/svg/mystery-man.svg",
                            faction: html.find("#edit-poi-faction").val(),
                            factionRank: html.find("#edit-poi-rank").val(),
                            affiliation: html.find("#edit-poi-affiliation").val(),
                            bioPublic: html.find("#edit-poi-bio").val()
                        };
                        await journal.setFlag("pf2e-npc-architect", "ephemeralNPCs", ephemerals);
                        const dossier = foundry.applications.instances.get("npc-dossier-hub");
                        if (dossier) dossier.render();
                    }
                },
                {
                    action: "promote",
                    label: "Promote to Actor",
                    icon: "fas fa-user-plus",
                    callback: async html => {
                        const updatedPoi = {
                            ...poi,
                            name: html.find("#edit-poi-name").val().trim() || "Unknown",
                            status: html.find("#edit-poi-status").val() || "Alive",
                            campaign: html.find("#edit-poi-campaign").val().trim() || "Global",
                            isLocation: html.find("#edit-poi-is-location").is(":checked"),
                            img: html.find("#edit-poi-img").val() || "icons/svg/mystery-man.svg",
                            faction: html.find("#edit-poi-faction").val(),
                            factionRank: html.find("#edit-poi-rank").val(),
                            affiliation: html.find("#edit-poi-affiliation").val(),
                            bioPublic: html.find("#edit-poi-bio").val()
                        };

                        const newActor = await Actor.create({
                            name: updatedPoi.name,
                            type: "npc",
                            img: updatedPoi.img,
                            "prototypeToken.texture.src": updatedPoi.img,
                            flags: {
                                "pf2e-npc-architect": {
                                    mystified: !!updatedPoi.mystified,
                                    mystifyOptions: updatedPoi.mystifyOptions || {},
                                    data: {
                                        campaign: updatedPoi.campaign,
                                        faction: updatedPoi.faction || "Unaligned",
                                        factionRank: updatedPoi.factionRank || "",
                                        isLocation: updatedPoi.isLocation || false,
                                        affiliation: updatedPoi.affiliation || "Neutral",
                                        bioPublic: updatedPoi.bioPublic || "",
                                        status: updatedPoi.status,
                                        tracked: true
                                    }
                                }
                            }
                        });

                        if (!newActor) return;

                        const poiNotes = journal.getFlag("pf2e-npc-architect", `notes_${poiId}`) || [];
                        if (poiNotes.length > 0) {
                            await journal.setFlag("pf2e-npc-architect", `notes_${newActor.id}`, poiNotes);
                            await journal.unsetFlag("pf2e-npc-architect", `notes_${poiId}`);
                        }

                        const remaining = (journal.getFlag("pf2e-npc-architect", "ephemeralNPCs") || []).filter(e => e.id !== poiId);
                        await journal.setFlag("pf2e-npc-architect", "ephemeralNPCs", remaining);

                        const dossier = foundry.applications.instances.get("npc-dossier-hub");
                        if (dossier) dossier.render();

                        ui.notifications.info(`Promoted ${newActor.name} to a full Actor!`);
                        const { NpcArchitectApp } = await import("./NpcArchitectApp.js");
                        new NpcArchitectApp(newActor).render(true);
                    }
                },
                {
                    action: "delete",
                    label: "Delete",
                    icon: "fas fa-trash",
                    class: "danger",
                    callback: async () => {
                        ephemerals.splice(poiIndex, 1);
                        await journal.setFlag("pf2e-npc-architect", "ephemeralNPCs", ephemerals);
                        await journal.unsetFlag("pf2e-npc-architect", `notes_${poiId}`);
                        const dossier = foundry.applications.instances.get("npc-dossier-hub");
                        if (dossier) dossier.render();
                    }
                }
            ],
            render: dHtml => {
                dHtml.find(".file-picker").on("click", ev => {
                    ev.preventDefault();
                    const button = ev.currentTarget;
                    const target = button.dataset.target;
                    openFilePicker({
                        type: button.dataset.type || "imagevideo",
                        current: dHtml.find(`#${target}`).val(),
                        callback: path => { dHtml.find(`#${target}`).val(path); }
                    });
                });

                const updateRanks = () => {
                    const facName = dHtml.find("#edit-poi-faction").val();
                    const isLoc = dHtml.find("#edit-poi-is-location").is(":checked");
                    const facObj = factionDB.find(f => f.name === facName);
                    const rankSelect = dHtml.find("#edit-poi-rank");
                    const rankLabel = dHtml.find("#edit-poi-rank-label");

                    rankSelect.empty();
                    if (isLoc) {
                        rankLabel.text("Facility Type");
                        rankSelect.append('<option value="">-- No Category --</option>');
                        (facObj?.locationGroups || []).forEach(lg => {
                            const lgName = typeof lg === "string" ? lg : lg.name;
                            const isSelected = poi.factionRank === lgName ? "selected" : "";
                            rankSelect.append(`<option value="${lgName}" ${isSelected}>${lgName}</option>`);
                        });
                    } else {
                        rankLabel.text("Rank / Title");
                        rankSelect.append('<option value="">-- No Rank --</option>');
                        (facObj?.ranks || []).forEach(r => {
                            const rName = typeof r === "string" ? r : r.name;
                            const isSelected = poi.factionRank === rName ? "selected" : "";
                            rankSelect.append(`<option value="${rName}" ${isSelected}>${rName}</option>`);
                        });
                    }
                };
                dHtml.find("#edit-poi-faction, #edit-poi-is-location").on("change", updateRanks);
                updateRanks();
            }
        });
    }

    static async #viewPoiPublicDialog(poiId) {
        const journal = game.journal.getName("NPC Dossier Shared Notes");
        if (!journal) return;

        const ephemerals = journal.getFlag("pf2e-npc-architect", "ephemeralNPCs") || [];
        const poi = ephemerals.find(e => e.id === poiId);
        if (poi) new PoiPublicSheetApp(poi).render(true);
    }

    async _prepareContext(options) {
        const allTracked = game.actors.filter(a => a.getFlag("pf2e-npc-architect", "data")?.tracked);
        const notesJournal = game.journal.getName("NPC Dossier Shared Notes");
        const allEphemerals = notesJournal ? (notesJournal.getFlag("pf2e-npc-architect", "ephemeralNPCs") || []) : [];

        // Gather campaigns across BOTH tracked Actors and Ephemeral POIs
        const campaignSet = new Set();
        allTracked.forEach(a => {
            const c = a.getFlag("pf2e-npc-architect", "data")?.campaign?.trim();
            if (c) campaignSet.add(c);
        });
        allEphemerals.forEach(poi => {
            const c = poi.campaign?.trim();
            if (c) campaignSet.add(c);
        });

        const campaigns = ["All", ...Array.from(campaignSet).sort()];
        const currentCampaign = game.settings.get("pf2e-npc-architect", "activeCampaign") || "All";
        const campaignOptions = campaigns.map(c => ({ name: c, isSelected: c === currentCampaign }));

        const trackedActors = allTracked.filter(a => {
            if (currentCampaign === "All") return true;
            const c = a.getFlag("pf2e-npc-architect", "data")?.campaign?.trim() || "Global";
            return c === currentCampaign;
        });

        const filteredEphemerals = allEphemerals.filter(poi => {
            if (currentCampaign === "All") return true;
            const c = poi.campaign?.trim() || "Global";
            return c === currentCampaign;
        });

        // Snapshot which Actor IDs currently have tokens on the active scene
        const sceneActorIds = new Set();
        if (canvas?.ready && canvas?.tokens?.placeables) {
            for (const token of canvas.tokens.placeables) {
                if (token.actor?.id && (game.user.isGM || token.visible)) {
                    sceneActorIds.add(token.actor.id);
                }
            }
        }

        const isAnimated = game.settings.get("pf2e-npc-architect", "enableAnimations");
        const isCompact = game.settings.get("pf2e-npc-architect", "compactDossierLayout") || false;

        const cards = trackedActors.map(actor => {
            const flags = actor.getFlag("pf2e-npc-architect", "data") || {};
            const isMystified = actor.getFlag("pf2e-npc-architect", "mystified") || false;
            const opts = actor.getFlag("pf2e-npc-architect", "mystifyOptions") || {};
            const anyRevealed = (opts.revealName === true) || (opts.revealPic === true) || (opts.revealFaction === true) || (opts.revealAff === true) || (opts.revealBio === true) || (opts.revealConn === true);

            const enforceMystify = isMystified && (!game.user.isGM || this.previewAsPlayer);
            if (enforceMystify && !anyRevealed) return null;

            let mystifyBannerText = null;
            let mystifyBannerClass = "";
            if (game.user.isGM && isMystified) {
                mystifyBannerText = anyRevealed ? "Partially Hidden" : "Fully Hidden";
                mystifyBannerClass = anyRevealed ? "banner-partial" : "banner-full";
            }
            const isLocation = flags.isLocation || false;

            const hideName = enforceMystify && !opts.revealName;
            const hidePic = enforceMystify && !opts.revealPic;
            const hideFaction = enforceMystify && !opts.revealFaction;
            const hideAff = enforceMystify && !opts.revealAff;
            const hideBio = enforceMystify && !opts.revealBio;

            let rawAff = flags.affiliation;
            if (Array.isArray(rawAff)) rawAff = rawAff[0];
            rawAff = String(rawAff || "").trim();

            let affLabel = "Neutral";
            let affClass = "neutral";
            const validAffs = ["Allied", "Friendly", "Neutral", "Dislike", "Enemy", "Unknown"];

            if (validAffs.includes(rawAff)) {
                affLabel = rawAff === "Unknown" ? "???" : rawAff;
                affClass = rawAff.toLowerCase();
            } else {
                const num = parseInt(rawAff) || 0;
                if (num >= 80) { affLabel = "Allied"; affClass = "allied"; }
                else if (num >= 30) { affLabel = "Friendly"; affClass = "friendly"; }
                else if (num <= -80) { affLabel = "Enemy"; affClass = "enemy"; }
                else if (num <= -30) { affLabel = "Dislike"; affClass = "dislike"; }
            }

            if (hideAff) {
                affLabel = "???";
                affClass = "unknown";
            }

            const rawConnections = flags.connections || [];
            let processedConnections = [];
            if (!(enforceMystify && !opts.revealConn)) {
                processedConnections = rawConnections.map(c => {
                    if (c.secret && (!game.user.isGM || this.previewAsPlayer)) return null;
                    const connActor = game.actors.get(c.id);
                    if (!connActor) return null;
                    const connMystified = connActor.getFlag("pf2e-npc-architect", "mystified") || false;
                    const connOpts = connActor.getFlag("pf2e-npc-architect", "mystifyOptions") || {};
                    const enforceConnMystify = connMystified && (!game.user.isGM || this.previewAsPlayer);
                    const realName = (enforceConnMystify && !connOpts.revealName) ? "Unknown Entity" : connActor.name;
                    const displayImg = (enforceConnMystify && !connOpts.revealPic) ? "icons/svg/mystery-man.svg" : connActor.img;
                    return { id: c.id, label: c.label, name: realName, img: displayImg, isSecret: c.secret };
                }).filter(c => c !== null);
            }

            const status = flags.status || "Alive";
            let displayName = hideName ? "Unknown Entity" : actor.name;
            let statusClass = "";

            if (status === "Deceased") {
                displayName += " (Deceased)";
                statusClass = "status-deceased";
            } else if (status === "Missing") {
                displayName += " (Missing)";
                statusClass = "status-missing";
            }

            let finalFaction = flags.faction || "Unaligned";
            if (hideFaction) finalFaction = "Unknown";
            else if (isLocation && (finalFaction === "Unaligned" || finalFaction === "")) finalFaction = "Locations";

            let safeRank = flags.factionRank || "";
            if (safeRank === "[object Object]" || typeof safeRank === "object") safeRank = "";

            const noteInfo = getEntityNotesSummary(notesJournal, actor.id);
            const searchableBio = hideBio ? "" : stripHtmlForSearch(flags.bioPublic);
            const searchBlob = [
                stripHtmlForSearch(displayName),
                stripHtmlForSearch(finalFaction),
                hideFaction ? "" : stripHtmlForSearch(safeRank),
                status.toLowerCase(),
                searchableBio,
                noteInfo.text
            ].filter(Boolean).join(" ");

            return {
                id: actor.id,
                name: displayName,
                img: hidePic ? "icons/svg/mystery-man.svg" : actor.img,
                status: status,
                statusClass: statusClass,
                role: flags.role || "Unknown",
                campaignOptions: campaignOptions,
                activeCampaign: currentCampaign,
                isLocation: isLocation,
                faction: finalFaction,
                factionRank: safeRank,
                affiliation: affLabel,
                affClass: affClass,
                blurb: hideBio ? "Records redacted." : (flags.bioPublic ? flags.bioPublic.substring(0, 100) + (flags.bioPublic.length > 100 ? "..." : "") : (isLocation ? "No location details." : "No public details.")),
                connections: processedConnections,
                mystifyBannerText: mystifyBannerText,
                mystifyBannerClass: mystifyBannerClass,
                noteCount: noteInfo.count,
                onScene: sceneActorIds.has(actor.id),
                searchBlob: searchBlob
            };
        }).filter(c => c !== null);

        const ephemeralCards = filteredEphemerals.map(poi => {
            const isMystified = poi.mystified || false;
            const opts = poi.mystifyOptions || {};
            const anyRevealed = (opts.revealName === true) || (opts.revealPic === true) || (opts.revealFaction === true) || (opts.revealAff === true) || (opts.revealBio === true);
            const enforceMystify = isMystified && (!game.user.isGM || this.previewAsPlayer);

            if (enforceMystify && !anyRevealed) return null;

            let mystifyBannerText = null;
            let mystifyBannerClass = "";
            if (game.user.isGM && isMystified) {
                mystifyBannerText = anyRevealed ? "Partially Hidden" : "Fully Hidden";
                mystifyBannerClass = anyRevealed ? "banner-partial" : "banner-full";
            }

            const hideName = enforceMystify && !opts.revealName;
            const hidePic = enforceMystify && !opts.revealPic;
            const hideFaction = enforceMystify && !opts.revealFaction;
            const hideAff = enforceMystify && !opts.revealAff;
            const hideBio = enforceMystify && !opts.revealBio;

            let affLabel = "Neutral";
            let affClass = "neutral";
            const validAffs = ["Allied", "Friendly", "Neutral", "Dislike", "Enemy", "Unknown"];
            const rawAff = String(poi.affiliation || "").trim();
            const isLoc = poi.isLocation || false;
            if (validAffs.includes(rawAff)) {
                affLabel = rawAff === "Unknown" ? "???" : rawAff;
                affClass = rawAff.toLowerCase();
            }
            if (hideAff) {
                affLabel = "???";
                affClass = "unknown";
            }

            let safeFaction = poi.faction || "Unaligned";
            if (hideFaction) safeFaction = "Unknown";
            else if (isLoc && (safeFaction === "Unaligned" || safeFaction === "")) safeFaction = "Locations";

            let safeRank = poi.factionRank || "";
            if (safeRank === "[object Object]" || typeof safeRank === "object") safeRank = "";

            const status = poi.status || "Alive";
            let displayName = hideName ? "Unknown Entity" : poi.name;
            let statusClass = "";

            if (status === "Deceased") {
                displayName += " (Deceased)";
                statusClass = "status-deceased";
            } else if (status === "Missing") {
                displayName += " (Missing)";
                statusClass = "status-missing";
            }

            const noteInfo = getEntityNotesSummary(notesJournal, poi.id);
            const searchableBio = hideBio ? "" : stripHtmlForSearch(poi.bioPublic);
            const searchBlob = [
                stripHtmlForSearch(displayName),
                stripHtmlForSearch(safeFaction),
                hideFaction ? "" : stripHtmlForSearch(safeRank),
                status.toLowerCase(),
                searchableBio,
                noteInfo.text
            ].filter(Boolean).join(" ");

            return {
                id: poi.id,
                name: displayName,
                img: hidePic ? "icons/svg/mystery-man.svg" : (poi.img || (isLoc ? "icons/svg/tower.svg" : "icons/svg/mystery-man.svg")),
                status: status,
                statusClass: statusClass,
                role: isLoc ? "Location" : "Person of Interest",
                campaignOptions: campaignOptions,
                activeCampaign: poi.campaign || "Global",
                isLocation: isLoc,
                faction: safeFaction,
                factionRank: safeRank,
                affiliation: affLabel,
                affClass: affClass,
                blurb: hideBio ? "Records redacted." : (poi.bioPublic ? poi.bioPublic.substring(0, 100) + (poi.bioPublic.length > 100 ? "..." : "") : (isLoc ? "No location details." : "No public details.")),
                connections: [],
                isEphemeral: true,
                mystifyBannerText: mystifyBannerText,
                mystifyBannerClass: mystifyBannerClass,
                noteCount: noteInfo.count,
                onScene: false,
                searchBlob: searchBlob
            };
        }).filter(c => c !== null);

        cards.push(...ephemeralCards);

        const groups = cards.reduce((acc, card) => {
            let safeFaction = "Unaligned";
            if (typeof card.faction === "string") {
                safeFaction = card.faction.trim();
            } else if (Array.isArray(card.faction)) {
                safeFaction = String(card.faction[0] || "").trim();
            }
            if (safeFaction === "") safeFaction = "Unaligned";

            const isHidden = safeFaction.toLowerCase() === "hidden";
            if (isHidden && (!game.user.isGM || this.previewAsPlayer)) return acc;

            const key = isHidden ? "Hidden" : safeFaction;
            if (!acc[key]) acc[key] = [];
            acc[key].push(card);
            return acc;
        }, {});

        const factionDB = game.settings.get("pf2e-npc-architect", "factionData") || [];
        const savedColors = game.settings.get("pf2e-npc-architect", "factionColors") || {};
        const affWeights = { "Allied": 5, "Friendly": 4, "Neutral": 3, "???": 2, "Dislike": 1, "Enemy": 0 };
        const savedOrder = game.settings.get("pf2e-npc-architect", "factionOrder") || [];

        const factionList = [];

        Object.keys(groups).forEach(key => {
            groups[key].sort((a, b) => {
                if (this.currentSort === "affiliation") {
                    const weightA = affWeights[a.affiliation] ?? 2;
                    const weightB = affWeights[b.affiliation] ?? 2;
                    if (weightA !== weightB) return weightB - weightA;
                    return a.name.localeCompare(b.name);
                } else {
                    return a.name.localeCompare(b.name);
                }
            });
        });

        const topLevelFactions = factionDB.filter(f => !f.parentFactionId || !factionDB.find(p => p.id === f.parentFactionId));
        topLevelFactions.sort((a, b) => {
            const indexA = savedOrder.indexOf(a.name);
            const indexB = savedOrder.indexOf(b.name);
            if (indexA === -1 && indexB === -1) return a.name.localeCompare(b.name);
            if (indexA === -1) return 1;
            if (indexB === -1) return -1;
            return indexA - indexB;
        });

        const processFaction = (facObj, isSub) => {
            const facCards = groups[facObj.name] || [];
            const personnelCards = facCards.filter(c => !c.isLocation);
            const locationCards = facCards.filter(c => c.isLocation);

            const enforceMystify = facObj.mystified && (!game.user.isGM || this.previewAsPlayer);
            const opts = facObj.mystifyOptions || {};

            if (facCards.length === 0 && enforceMystify && !opts.revealName) return;

            const displayName = (enforceMystify && !opts.revealName) ? "Unknown Faction" : facObj.name;
            const displayImg = (enforceMystify && !opts.revealImg) ? null : (facObj.img || null);
            const showTree = facObj.displayAsTree && !(enforceMystify && !opts.revealRanks);

            let hierarchy = [];
            let locHierarchy = [];

            if (showTree) {
                const ranks = (facObj.ranks || []).map(r => ({
                    rank: typeof r === "string" ? r : r.name,
                    color: typeof r === "string" ? (facObj.customColor || savedColors[facObj.name] || "#e0e0e0") : (r.color || facObj.customColor || savedColors[facObj.name] || "#e0e0e0"),
                    actors: []
                }));
                const unranked = { rank: "Unranked / Operatives", color: "#888888", actors: [] };

                personnelCards.forEach(c => {
                    const tier = ranks.find(t => t.rank === c.factionRank);
                    if (tier) tier.actors.push(c);
                    else unranked.actors.push(c);
                });
                hierarchy = ranks.filter(t => t.actors.length > 0);
                if (unranked.actors.length > 0) hierarchy.push(unranked);

                const locGroups = (facObj.locationGroups || []).map(lg => ({
                    rank: typeof lg === "string" ? lg : lg.name,
                    color: typeof lg === "string" ? (facObj.customColor || savedColors[facObj.name] || "#e0e0e0") : (lg.color || facObj.customColor || savedColors[facObj.name] || "#e0e0e0"),
                    actors: []
                }));
                const ungroupedLocs = { rank: "Uncategorized Locations", color: "#888888", actors: [] };

                locationCards.forEach(c => {
                    const tier = locGroups.find(t => t.rank === c.factionRank);
                    if (tier) tier.actors.push(c);
                    else ungroupedLocs.actors.push(c);
                });
                locHierarchy = locGroups.filter(t => t.actors.length > 0);
                if (ungroupedLocs.actors.length > 0) locHierarchy.push(ungroupedLocs);
            }

            factionList.push({
                id: facObj.id,
                name: displayName,
                color: facObj.customColor || savedColors[facObj.name] || "#e0e0e0",
                img: displayImg,
                personnelCards: personnelCards,
                locationCards: locationCards,
                hasAnyCards: facCards.length > 0,
                isSubFaction: isSub,
                displayAsTree: showTree,
                hierarchy: hierarchy,
                locHierarchy: locHierarchy
            });

            delete groups[facObj.name];

            const children = factionDB.filter(f => f.parentFactionId === facObj.id).sort((a, b) => a.name.localeCompare(b.name));
            children.forEach(child => processFaction(child, true));
        };

        topLevelFactions.forEach(f => processFaction(f, false));

        Object.keys(groups).sort((a, b) => {
            if (a === "Unaligned") return 1;
            if (b === "Unaligned") return -1;
            return a.localeCompare(b);
        }).forEach(facName => {
            if (groups[facName].length > 0) {
                const facDbEntry = factionDB.find(f => f.name === facName);
                factionList.push({
                    id: facDbEntry ? facDbEntry.id : facName,
                    name: facName,
                    color: savedColors[facName] || "#e0e0e0",
                    img: facDbEntry ? facDbEntry.img : null,
                    personnelCards: groups[facName].filter(c => !c.isLocation),
                    locationCards: groups[facName].filter(c => c.isLocation),
                    hasAnyCards: true,
                    isSubFaction: false,
                    displayAsTree: false,
                    hierarchy: [],
                    locHierarchy: []
                });
            }
        });

        const affFilterPills = [
            { key: "allied",   label: "Allied",   active: this.filters.affiliations.has("allied") },
            { key: "friendly", label: "Friendly", active: this.filters.affiliations.has("friendly") },
            { key: "neutral",  label: "Neutral",  active: this.filters.affiliations.has("neutral") },
            { key: "dislike",  label: "Dislike",  active: this.filters.affiliations.has("dislike") },
            { key: "enemy",    label: "Enemy",    active: this.filters.affiliations.has("enemy") },
            { key: "unknown",  label: "???",      active: this.filters.affiliations.has("unknown") }
        ];

        return {
            factionList: factionList,
            campaignOptions: campaignOptions,
            activeCampaign: currentCampaign,
            isGM: game.user.isGM,
            previewAsPlayer: this.previewAsPlayer,
            currentSort: this.currentSort,
            isAnimated: isAnimated,
            isCompact: isCompact,
            searchValue: this.filters.search,
            filterEntityType: this.filters.entityType,
            filterHideDeceased: this.filters.hideDeceased,
            filterHideEmpty: this.filters.hideEmpty,
            affFilterPills: affFilterPills
        };
    }

    _applyFilters(html) {
        const term = (this.filters.search || "").trim().toLowerCase();
        const { entityType, hideDeceased, hideEmpty, affiliations } = this.filters;
        const hasCardFilter = !!term || entityType !== "all" || hideDeceased || affiliations.size > 0;
        let totalVisible = 0;

        html.find(".faction-group").each((i, groupEl) => {
            const $group = $(groupEl);
            let groupVisibleCards = 0;

            $group.find(".dossier-card, .org-node").each((j, cardEl) => {
                const searchBlob = (cardEl.dataset.search || "").toLowerCase();
                const status = cardEl.dataset.status || "Alive";
                const aff = cardEl.dataset.aff || "neutral";
                const isLoc = cardEl.dataset.location === "true";

                const matchSearch = !term || searchBlob.includes(term);
                const matchStatus = !(hideDeceased && status === "Deceased");
                const matchType =
                    entityType === "all" ||
                    (entityType === "locations" && isLoc) ||
                    (entityType === "personnel" && !isLoc);
                const matchAff = affiliations.size === 0 || affiliations.has(aff);

                if (matchSearch && matchStatus && matchType && matchAff) {
                    $(cardEl).removeClass("hidden-by-search");
                    groupVisibleCards++;
                    totalVisible++;
                } else {
                    $(cardEl).addClass("hidden-by-search");
                }
            });

            // Hide empty Facilities section headers / sub-wrappers cleanly
            $group.find(".facilities-block").each((_, blockEl) => {
                const visibleInBlock = $(blockEl).find(".dossier-card:not(.hidden-by-search)").length;
                $(blockEl).toggleClass("hidden-by-search", visibleInBlock === 0);
            });

            // Hide empty Org Chart tiers and dividers cleanly
            $group.find(".org-tier").each((_, tierEl) => {
                const visibleInTier = $(tierEl).find(".org-node:not(.hidden-by-search)").length;
                $(tierEl).toggleClass("hidden-by-search", visibleInTier === 0);
            });
            $group.find(".org-loc-section").each((_, secEl) => {
                const visibleInSec = $(secEl).find(".org-node:not(.hidden-by-search)").length;
                $(secEl).toggleClass("hidden-by-search", visibleInSec === 0);
            });

            const shouldHideGroup =
                (hasCardFilter && groupVisibleCards === 0) ||
                (hideEmpty && groupVisibleCards === 0);

            $group.toggleClass("hidden-by-search", shouldHideGroup);
        });

        const anyFilterActive = hasCardFilter || hideEmpty;
        html.find(".clear-filters-btn").toggle(anyFilterActive);
        html.find(".filter-result-count").text(`${totalVisible} shown`);
    }

    _onRender(context, options) {
        super._onRender(context, options);

        const deceased = this.element.querySelectorAll(".status-deceased");
        for (const el of deceased) {
            el.style.filter = "grayscale(100%) contrast(1.1)";
            el.style.opacity = "0.6";
        }

        const missing = this.element.querySelectorAll(".status-missing");
        for (const el of missing) {
            el.style.filter = "sepia(60%) hue-rotate(180deg)";
            el.style.opacity = "0.8";
        }

        const html = $(this.element);

        // Apply persisted search + filter pills immediately on render
        this._applyFilters(html);

        html.find(".preview-toggle").on("click", ev => {
            ev.preventDefault();
            this.previewAsPlayer = !this.previewAsPlayer;
            this.render({ force: true });
        });

        html.find(".layout-toggle").on("click", async ev => {
            ev.preventDefault();
            const current = game.settings.get("pf2e-npc-architect", "compactDossierLayout") || false;
            await game.settings.set("pf2e-npc-architect", "compactDossierLayout", !current);
        });

        html.find("input, textarea").on("contextmenu", ev => ev.stopPropagation());

        // ============================================================
        // DEEP SEARCH & QUICK FILTER PILLS
        // ============================================================
        html.find(".dossier-search").on("input", ev => {
            this.filters.search = ev.currentTarget.value || "";
            this._applyFilters(html);
        });

        html.find(".filter-type-btn").on("click", ev => {
            ev.preventDefault();
            this.filters.entityType = ev.currentTarget.dataset.type || "all";
            html.find(".filter-type-btn").removeClass("active");
            $(ev.currentTarget).addClass("active");
            this._applyFilters(html);
        });

        html.find(".filter-deceased-btn").on("click", ev => {
            ev.preventDefault();
            this.filters.hideDeceased = !this.filters.hideDeceased;
            $(ev.currentTarget).toggleClass("active", this.filters.hideDeceased);
            this._applyFilters(html);
        });

        html.find(".filter-empty-btn").on("click", ev => {
            ev.preventDefault();
            this.filters.hideEmpty = !this.filters.hideEmpty;
            $(ev.currentTarget).toggleClass("active", this.filters.hideEmpty);
            this._applyFilters(html);
        });

        html.find(".filter-aff-pill").on("click", ev => {
            ev.preventDefault();
            const affKey = ev.currentTarget.dataset.aff;
            if (!affKey) return;
            if (this.filters.affiliations.has(affKey)) {
                this.filters.affiliations.delete(affKey);
                $(ev.currentTarget).removeClass("active");
            } else {
                this.filters.affiliations.add(affKey);
                $(ev.currentTarget).addClass("active");
            }
            this._applyFilters(html);
        });

        html.find(".clear-filters-btn").on("click", ev => {
            ev.preventDefault();
            this.filters.search = "";
            this.filters.entityType = "all";
            this.filters.hideDeceased = false;
            this.filters.hideEmpty = false;
            this.filters.affiliations.clear();

            html.find(".dossier-search").val("");
            html.find(".filter-type-btn").removeClass("active");
            html.find('.filter-type-btn[data-type="all"]').addClass("active");
            html.find(".filter-deceased-btn, .filter-empty-btn, .filter-aff-pill").removeClass("active");
            this._applyFilters(html);
        });

        // ============================================================
        // FIND ON SCENE PIN (CANVAS PAN + CYCLE)
        // ============================================================
        html.find(".find-on-scene-btn").on("click", async ev => {
            ev.preventDefault();
            ev.stopPropagation();

            const actorId = ev.currentTarget.dataset.id;
            if (!canvas?.ready || !canvas?.tokens?.placeables) {
                return ui.notifications.warn("No active scene is loaded.");
            }

            const matchingTokens = canvas.tokens.placeables.filter(
                t => t.actor?.id === actorId && (game.user.isGM || t.visible)
            );
            if (matchingTokens.length === 0) {
                return ui.notifications.warn("No token for this entity is currently visible on this scene.");
            }

            const idx = (this._scenePanCycle[actorId] || 0) % matchingTokens.length;
            this._scenePanCycle[actorId] = idx + 1;
            const targetToken = matchingTokens[idx];

            await canvas.animatePan({ x: targetToken.center.x, y: targetToken.center.y, duration: 400 });
            if (game.user.isGM || targetToken.isOwner) {
                targetToken.control({ releaseOthers: true });
            }
        });

        // ============================================================
        // CARD & AFFILIATION INTERACTIONS
        // ============================================================
        html.find(".card-image").on("click", ev => {
            if ($(ev.target).closest(".find-on-scene-btn").length) return;
            ev.stopPropagation();
            const card = ev.currentTarget.closest(".dossier-card");

            if (card.classList.contains("ephemeral")) {
                NpcDossierApp.#viewPoiPublicDialog(card.dataset.id);
                return;
            }

            const actorId = card.dataset.id;
            const actor = game.actors.get(actorId);
            if (actor) {
                import("./NpcPublicSheetApp.js").then(module => {
                    new module.NpcPublicSheetApp(actor).render(true);
                });
            }
        });

        html.find(".dossier-card.ephemeral").on("contextmenu", ev => {
            ev.preventDefault();
            ev.stopPropagation();
            NpcDossierApp.#editPoiDialog(ev.currentTarget.dataset.id);
        });

        html.find(".dossier-card:not(.ephemeral)").on("contextmenu", ev => {
            if (!game.user.isGM) return;
            ev.preventDefault();
            ev.stopPropagation();
            const actorId = ev.currentTarget.dataset.id;
            const actor = game.actors.get(actorId);
            import("./NpcArchitectApp.js").then(module => {
                new module.NpcArchitectApp(actor).render(true);
            });
        });

        html.find(".aff-badge").on("click", async ev => {
            if (!game.user.isGM || !ev.shiftKey) return;
            ev.preventDefault();
            ev.stopPropagation();

            const cycle = ["Enemy", "Dislike", "Neutral", "Friendly", "Allied", "Unknown"];
            const card = ev.currentTarget.closest(".dossier-card");
            const entityId = card.dataset.id;

            if (card.classList.contains("ephemeral")) {
                const journal = game.journal.getName("NPC Dossier Shared Notes");
                if (!journal) return;
                const ephemerals = foundry.utils.deepClone(journal.getFlag("pf2e-npc-architect", "ephemeralNPCs") || []);
                const idx = ephemerals.findIndex(e => e.id === entityId);
                if (idx !== -1) {
                    const current = ephemerals[idx].affiliation || "Neutral";
                    const next = cycle[(cycle.indexOf(current) + 1) % cycle.length];
                    ephemerals[idx].affiliation = next;
                    await journal.setFlag("pf2e-npc-architect", "ephemeralNPCs", ephemerals);
                }
            } else {
                const actor = game.actors.get(entityId);
                if (!actor) return;
                const current = actor.getFlag("pf2e-npc-architect", "data")?.affiliation || "Neutral";
                const next = cycle[(cycle.indexOf(current) + 1) % cycle.length];
                await actor.setFlag("pf2e-npc-architect", "data.affiliation", next);
            }
            game.socket.emit("module.pf2e-npc-architect", { action: "forceRefresh" });
        });

        html.find(".card-content").on("click", ev => {
            const card = ev.currentTarget.closest(".dossier-card");
            if (card.classList.contains("ephemeral")) {
                NpcDossierApp.#viewPoiPublicDialog(card.dataset.id);
                return;
            }

            const actorId = card.dataset.id;
            const actor = game.actors.get(actorId);
            if (actor) {
                if (actor.testUserPermission(game.user, "LIMITED")) {
                    actor.sheet.render(true);
                } else {
                    ui.notifications.warn(`You observe ${actor.name}, but do not know them well enough to see their stats.`);
                }
            }
        });

        html.find(".dossier-card:not(.ephemeral)").each((i, el) => {
            el.addEventListener("dragstart", ev => {
                const actorId = ev.currentTarget.dataset.id;
                const actor = game.actors.get(actorId);
                if (actor) {
                    const dragData = { type: "Actor", uuid: actor.uuid };
                    ev.dataTransfer.setData("text/plain", JSON.stringify(dragData));
                }
            });
        });

        html.find(".dossier-card.ephemeral").on("dragstart", ev => ev.preventDefault());
        html.find(".dossier-card.ephemeral").on("dragover", ev => ev.preventDefault());

        html.find(".dossier-card.ephemeral").on("drop", async ev => {
            ev.preventDefault();
            if (!game.user.isGM) return;

            let data;
            try { data = JSON.parse(ev.originalEvent.dataTransfer.getData("text/plain")); } catch (err) { return; }
            if (data.type !== "Actor") return;

            const targetActor = await fromUuid(data.uuid);
            if (!targetActor) return;
            const poiId = ev.currentTarget.dataset.id;

            openV2Dialog({
                title: "Bind Person of Interest",
                width: 420,
                content: `
                    <div class="v2-dialog-body">
                        <p style="margin:0;">Bind this Person of Interest to <strong>${targetActor.name}</strong>?</p>
                        <div class="v2-check-row">
                            <span>Overwrite Actor name &amp; portrait with POI identity</span>
                            <input type="checkbox" id="overwrite-identity" checked style="width:16px; height:16px; margin:0; cursor:pointer;">
                        </div>
                    </div>
                `,
                buttons: [
                    {
                        action: "bind",
                        label: "Bind to Actor",
                        icon: "fas fa-link",
                        default: true,
                        class: "primary",
                        callback: async dHtml => {
                            const overwrite = dHtml.find("#overwrite-identity").is(":checked");
                            const notesJournal = game.journal.getName("NPC Dossier Shared Notes");
                            const ephemerals = notesJournal.getFlag("pf2e-npc-architect", "ephemeralNPCs") || [];
                            const poi = ephemerals.find(e => e.id === poiId);
                            if (!poi) return;

                            await targetActor.update({
                                "flags.pf2e-npc-architect.mystified": !!poi.mystified,
                                "flags.pf2e-npc-architect.mystifyOptions": poi.mystifyOptions || {},
                                "flags.pf2e-npc-architect.data": {
                                    campaign: poi.campaign || "Global",
                                    faction: poi.faction || "Unaligned",
                                    factionRank: poi.factionRank || "",
                                    isLocation: poi.isLocation || false,
                                    affiliation: poi.affiliation || "Neutral",
                                    bioPublic: poi.bioPublic || "",
                                    status: poi.status || "Alive",
                                    tracked: true
                                }
                            });

                            if (overwrite) {
                                const updates = { name: poi.name };
                                if (poi.img && poi.img !== "icons/svg/mystery-man.svg") {
                                    updates.img = poi.img;
                                    updates["prototypeToken.texture.src"] = poi.img;
                                }
                                await targetActor.update(updates);
                            }

                            const poiNotes = notesJournal.getFlag("pf2e-npc-architect", `notes_${poi.id}`) || [];
                            const existingNotes = notesJournal.getFlag("pf2e-npc-architect", `notes_${targetActor.id}`) || [];
                            const mergedNotes = [...existingNotes, ...poiNotes].sort((a, b) => (a.time ?? 0) - (b.time ?? 0));

                            await notesJournal.setFlag("pf2e-npc-architect", `notes_${targetActor.id}`, mergedNotes);
                            await notesJournal.unsetFlag("pf2e-npc-architect", `notes_${poi.id}`);

                            const updatedEphemerals = ephemerals.filter(e => e.id !== poiId);
                            await notesJournal.setFlag("pf2e-npc-architect", "ephemeralNPCs", updatedEphemerals);

                            this.render();
                            ui.notifications.info(`Successfully bound ${poi.name} to ${targetActor.name}`);
                        }
                    },
                    { action: "cancel", label: "Cancel", icon: "fas fa-times" }
                ]
            });
        });

        html.find(".dossier-sort:not(.campaign-filter)").on("change", ev => {
            this.currentSort = ev.currentTarget.value;
            this.render();
        });

        html.find(".campaign-filter").on("change", async ev => {
            if (game.user.isGM) {
                await game.settings.set("pf2e-npc-architect", "activeCampaign", ev.target.value);
            }
        });

        // Direct child bindings (zero AppV2 root stacking)
        html.find(".faction-name-link").on("click", async ev => {
            ev.stopPropagation();
            const factionId = String($(ev.currentTarget).data("id"));
            const factionDB = game.settings.get("pf2e-npc-architect", "factionData") || [];
            const faction = factionDB.find(f => f.id === factionId || f.name === factionId);

            if (faction) {
                const module = await import("./FactionSheetApp.js");
                new module.FactionSheetApp(faction.id).render(true);
            } else {
                ui.notifications.warn("No detailed records exist for this group yet.");
            }
        });

        html.find(".faction-name-link").on("contextmenu", async ev => {
            if (!game.user.isGM) return;
            ev.preventDefault();
            ev.stopPropagation();

            const factionId = String($(ev.currentTarget).data("id"));
            const factionDB = foundry.utils.deepClone(game.settings.get("pf2e-npc-architect", "factionData") || []);
            let faction = factionDB.find(f => f.id === factionId || f.name === factionId);

            if (!faction) {
                const newId = foundry.utils.randomID();
                faction = {
                    id: newId, name: factionId, img: "", displayAsTree: false,
                    mystified: false, mystifyOptions: { revealName: false, revealImg: false, revealBlurb: false, revealAff: false, revealConn: false, revealRanks: false },
                    blurb: "", gmNotes: "", affiliation: "Neutral", parentFactionId: null, customColor: "#e0e0e0", ranks: [], locationGroups: [], connections: []
                };
                factionDB.push(faction);
                await game.settings.set("pf2e-npc-architect", "factionData", factionDB);
                ui.notifications.info(`NPC Architect: Initialized new faction database for "${factionId}".`);
            }

            const module = await import("./FactionManagerApp.js");
            const app = new module.FactionManagerApp();
            app.activeFactionId = faction.id;
            app.render(true);
        });

        html.find(".faction-toggle-icon").on("click", ev => {
            ev.stopPropagation();
            const icon = $(ev.currentTarget);
            const grid = icon.closest(".faction-group").find(".dossier-grid");
            grid.slideToggle(200, () => {
                if (grid.is(":visible")) {
                    icon.removeClass("fa-chevron-right").addClass("fa-chevron-down");
                } else {
                    icon.removeClass("fa-chevron-down").addClass("fa-chevron-right");
                }
            });
        });

        html.find(".org-node").on("click", async ev => {
            const card = ev.currentTarget;
            const actorId = card.dataset.id;
            const isEphemeral = card.dataset.ephemeral === "true";

            if (isEphemeral) {
                NpcDossierApp.#viewPoiPublicDialog(actorId);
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

            const card = ev.currentTarget;
            const actorId = card.dataset.id;
            const isEphemeral = card.dataset.ephemeral === "true";

            if (isEphemeral) {
                NpcDossierApp.#editPoiDialog(actorId);
            } else {
                const actor = game.actors.get(actorId);
                if (actor) {
                    import("./NpcArchitectApp.js").then(m => new m.NpcArchitectApp(actor).render(true));
                }
            }
        });
    }
}