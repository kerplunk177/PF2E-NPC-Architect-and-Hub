const { ApplicationV2, HandlebarsApplicationMixin } = foundry.applications.api;
import {
    enrichHTML,
    getFormattedNotes,
    addNote,
    deleteNote,
    openEditNoteDialog,
    openV2Dialog,
    openImagePopout
} from "./NotesManager.js";

export class NpcPublicSheetApp extends HandlebarsApplicationMixin(ApplicationV2) {

    constructor(actor, options = {}) {
        options.id = `public-sheet-${actor.id}-${game.user.id}`;

        const savedPos = game.user?.getFlag("pf2e-npc-architect", "publicSheetBounds");
        if (savedPos) {
            options.position = foundry.utils.mergeObject(options.position || {}, savedPos);
        }

        super(options);
        this.actor = actor;
        this.previewAsPlayer = false;
    }

    static DEFAULT_OPTIONS = {
        tag: "div",
        window: {
            title: "NPC File",
            resizable: true
        },
        position: {
            width: 700,
            height: 650
        },
        classes: ["pf2e-npc-architect", "npc-architect", "public-sheet"]
    };

    static PARTS = {
        main: { template: "modules/pf2e-npc-architect/templates/public-sheet.hbs" }
    };

    _onClose(options) {
        game.user.setFlag("pf2e-npc-architect", "publicSheetBounds", {
            width: this.position.width,
            height: this.position.height,
            left: this.position.left,
            top: this.position.top
        });
    }

    async _prepareContext(options) {
        const flags = this.actor.getFlag("pf2e-npc-architect", "data") || {};
        const isMystified = this.actor.getFlag("pf2e-npc-architect", "mystified") || false;
        const opts = this.actor.getFlag("pf2e-npc-architect", "mystifyOptions") || {};

        const isGM = game.user.isGM;
        const enforceMystify = isMystified && (!isGM || this.previewAsPlayer);

        const hideName = enforceMystify && !opts.revealName;
        const hidePic = enforceMystify && !opts.revealPic;
        const hideFaction = enforceMystify && !opts.revealFaction;
        const hideAff = enforceMystify && !opts.revealAff;
        const hideBio = enforceMystify && !opts.revealBio;
        const hideConn = enforceMystify && !opts.revealConn;

        const rawAff = String(flags.affiliation || "").trim();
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

        const formattedNotes = await getFormattedNotes(this.actor.id, { enrich: true });

        const connectionsRaw = flags.connections || [];
        const resolvedConnections = [];

        if (!hideConn) {
            for (const conn of connectionsRaw) {
                if (conn.secret && (!isGM || this.previewAsPlayer)) continue;
                const linkedActor = game.actors.get(conn.id);
                if (linkedActor) {
                    const linkedFlags = linkedActor.getFlag("pf2e-npc-architect", "data") || {};
                    const linkedFaction = String(linkedFlags.faction || "").trim().toLowerCase();
                    if (linkedFaction === "hidden" && (!isGM || this.previewAsPlayer)) continue;

                    const connMystified = linkedActor.getFlag("pf2e-npc-architect", "mystified") || false;
                    const connOpts = linkedActor.getFlag("pf2e-npc-architect", "mystifyOptions") || {};
                    const enforceConnMystify = connMystified && (!isGM || this.previewAsPlayer);
                    const displayImg = (enforceConnMystify && !connOpts.revealPic) ? "icons/svg/mystery-man.svg" : linkedActor.img;
                    const displayName = (enforceConnMystify && !connOpts.revealName) ? "Unknown Entity" : linkedActor.name;

                    resolvedConnections.push({
                        id: linkedActor.id,
                        name: displayName,
                        img: displayImg,
                        label: conn.label,
                        isSecret: conn.secret
                    });
                }
            }
        }

        const rawBio = hideBio ? "Records redacted." : (flags.bioPublic || "");
        const enrichedBio = rawBio ? await enrichHTML(rawBio, { relativeTo: this.actor }) : "";

        return {
            actor: { name: hideName ? "Unknown Entity" : this.actor.name, id: this.actor.id },
            isGM: isGM,
            previewAsPlayer: this.previewAsPlayer,
            displayImage: hidePic ? "icons/svg/mystery-man.svg" : this.actor.img,
            faction: hideFaction ? "Unknown" : (flags.faction || "Unaligned"),
            affiliation: affLabel,
            affClass: affClass,
            bioPublic: enrichedBio,
            partyNotesList: formattedNotes,
            connections: resolvedConnections,
            isLocation: flags.isLocation || false,
            hasCodex: game.modules.get("terminal-lexicon")?.active
        };
    }

    _onRender(context, options) {
        super._onRender(context, options);
        const html = $(this.element);

        html.find("input, textarea").on("contextmenu", ev => ev.stopPropagation());

        html.find(".push-to-codex-btn").on("click", async ev => {
            ev.preventDefault();
            ev.stopPropagation();

            const api = game.modules.get("pf2e-npc-architect")?.api;
            if (api) {
                await api.pushToCodex(this.actor.id);
            } else {
                ui.notifications.error("ArchitectAPI is not loaded! Ensure your init hook is running in your main module file.");
            }
        });

        html.find(".broadcast-sheet-btn").on("click", ev => {
            ev.preventDefault();
            game.socket.emit("module.pf2e-npc-architect", { action: "showSheet", type: "actor", id: this.actor.id });
            ui.notifications.info(`Broadcasted ${this.actor.name}'s file to players.`);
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

        html.find(".preview-toggle").on("click", ev => {
            ev.preventDefault();
            this.previewAsPlayer = !this.previewAsPlayer;
            this.render({ force: true });
        });

        html.find(".mystify-toggle").on("click", ev => {
            ev.preventDefault();
            const isMystified = this.actor.getFlag("pf2e-npc-architect", "mystified") || false;
            const opts = this.actor.getFlag("pf2e-npc-architect", "mystifyOptions") || {};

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
                    <p style="color:#9e9b93; font-style:italic; margin:0; text-align:center; font-size:0.88em;">Select which details remain visible to players (leaving all hidden removes the card completely).</p>
                    ${makeToggle("rev-name", "Subject Name", opts.revealName)}
                    ${makeToggle("rev-pic", "Subject Portrait", opts.revealPic)}
                    ${makeToggle("rev-faction", "Faction", opts.revealFaction)}
                    ${makeToggle("rev-aff", "Party Affiliation", opts.revealAff)}
                    ${makeToggle("rev-bio", "Public Records", opts.revealBio)}
                    ${makeToggle("rev-conn", "Known Connections", opts.revealConn)}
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
                                revealBio: dHtml.find("#rev-bio").is(":checked"),
                                revealConn: dHtml.find("#rev-conn").is(":checked")
                            };
                            const masterSwitch = dHtml.find("#master-mystify").is(":checked");

                            await this.actor.update({
                                "flags.pf2e-npc-architect.mystifyOptions": newOpts,
                                "flags.pf2e-npc-architect.mystified": masterSwitch
                            });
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
            const isMystified = this.actor.getFlag("pf2e-npc-architect", "mystified") || false;
            const opts = this.actor.getFlag("pf2e-npc-architect", "mystifyOptions") || {};
            const enforceMystify = isMystified && (!game.user.isGM || this.previewAsPlayer);

            openImagePopout(src, {
                title: (enforceMystify && !opts.revealName) ? "Unknown Entity" : this.actor.name,
                uuid: this.actor.uuid
            });
        });

        html.find(".connection-item").on("click", ev => {
            const targetId = ev.currentTarget.dataset.id;
            const targetActor = game.actors.get(targetId);
            if (targetActor) {
                new this.constructor(targetActor).render(true);
            }
        });

        const postNote = async () => {
            const inputField = html.find(".new-note-input");
            const ok = await addNote(this.actor.id, inputField.val());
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
            const ok = await deleteNote(this.actor.id, noteId);
            if (ok) this.render({ force: true });
        });

        html.find(".edit-note-btn").on("click", ev => {
            const noteId = $(ev.currentTarget).data("id");
            openEditNoteDialog(this.actor.id, noteId, () => this.render({ force: true }));
        });
    }
}