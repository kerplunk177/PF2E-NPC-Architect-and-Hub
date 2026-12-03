import { NpcArchitectApp } from "./NpcArchitectApp.js";
import { NpcDossierApp } from "./NpcDossierApp.js";
import { ArchitectAPI } from "./ArchitectAPI.js";

Hooks.once('init', async () => {
    console.log("NPC Architect | Initializing");

    game.settings.register("pf2e-npc-architect", "customArchetypes", {
        name: "Custom Archetypes",
        scope: "world",
        config: false,
        type: Object,
        default: {}
    });

    game.settings.register("pf2e-npc-architect", "presetOverrides", {
        name: "Preset Role Overrides",
        scope: "world",
        config: false,
        type: Object,
        default: {}
    });
    
    game.keybindings.register("pf2e-npc-architect", "openDossier", {
        name: "Open Campaign Dossier",
        hint: "Quickly toggle the NPC Campaign Dossier open or closed.",
        editable: [
            { key: "KeyD", modifiers: [KeyboardManager.MODIFIER_KEYS.ALT] }
        ],
        onDown: () => {
            const existingApp = foundry.applications.instances.get("npc-dossier-hub");
            if (existingApp) {
                existingApp.close(); 
            } else {
                new NpcDossierApp().render({ force: true }); 
            }
            return true; 
        },
        restricted: false, 
        precedence: CONST.KEYBINDING_PRECEDENCE.NORMAL
    });
    
    game.settings.register("pf2e-npc-architect", "activeCampaign", {
        name: "Active Campaign Sync",
        scope: "world", 
        config: false,  
        type: String,
        default: "All",
        onChange: () => {
            const dossier = foundry.applications.instances.get("npc-dossier-hub");
            if (dossier) dossier.render();
        }
    });

    game.settings.register("pf2e-npc-architect", "factionOrder", {
        name: "Faction Sort Order",
        scope: "world",
        config: false,
        type: Array,
        default: []
    });
    
    game.settings.register("pf2e-npc-architect", "factionColors", {
        name: "Faction Colors",
        scope: "world",
        config: false,
        type: Object,
        default: {}
    });
    
    game.settings.register("pf2e-npc-architect", "enableAnimations", {
        name: "Enable Background Animations",
        hint: "Toggles the breathing shadow animation on the Campaign Dossier background. Turn off for better performance.",
        scope: "client",
        config: true,
        type: Boolean,
        default: true
    });

    game.settings.register("pf2e-npc-architect", "compactDossierLayout", {
        name: "Compact Flex Dossier Layout",
        hint: "Displays factions in color-tinted flexbox containers that flow horizontally alongside each other instead of full-width stacked rows.",
        scope: "client",
        config: true,
        type: Boolean,
        default: false,
        onChange: () => {
            const dossier = foundry.applications.instances.get("npc-dossier-hub");
            if (dossier) dossier.render();
        }
    });

    // --- NEW FACTION DATABASE SETTINGS ---
    game.settings.register("pf2e-npc-architect", "factionData", {
        name: "Faction Database",
        scope: "world",
        config: false, 
        type: Array,
        default: []
    });

    game.settings.register("pf2e-npc-architect", "factionMigrationComplete", {
        name: "Migration Tracker",
        scope: "world",
        config: false, 
        type: Boolean,
        default: false
    });

    // Pre-cache active V2 templates via Foundry v14 namespace
    const loadTemplatesFn = foundry.applications?.handlebars?.loadTemplates ?? globalThis.loadTemplates;
    loadTemplatesFn([
        "modules/pf2e-npc-architect/templates/dossier-grid.hbs",
        "modules/pf2e-npc-architect/templates/faction-assigner.hbs",
        "modules/pf2e-npc-architect/templates/faction-manager.hbs",
        "modules/pf2e-npc-architect/templates/faction-sheet.hbs",
        "modules/pf2e-npc-architect/templates/hub-shell.hbs",
        "modules/pf2e-npc-architect/templates/public-sheet.hbs"
    ]);
});

Hooks.once("ready", async () => {
    if (game.user.isGM) {
        // 1. Ensure the Notes Journal exists
        let notesJournal = game.journal.getName("NPC Dossier Shared Notes");
        if (!notesJournal) {
            console.log("NPC Architect | Creating Shared Notes Journal...");
            await JournalEntry.create({
                name: "NPC Dossier Shared Notes",
                ownership: { default: 3 } 
            });
        }

        // 2. The Ironclad Faction Migrator
        const isMigrated = game.settings.get("pf2e-npc-architect", "factionMigrationComplete");
        
        if (!isMigrated) {
            console.log("NPC Architect | Initiating one-time Faction database migration...");
            const allTracked = game.actors.filter(a => a.getFlag("pf2e-npc-architect", "data")?.tracked);
            
            // Pluck all unique legacy string factions
            const legacyFactions = new Set();
            allTracked.forEach(a => {
                const f = a.getFlag("pf2e-npc-architect", "data")?.faction;
                if (typeof f === "string" && f.trim() !== "") {
                    const clean = f.trim();
                    // Ignore hardcoded system tabs
                    if (clean.toLowerCase() !== "unaligned" && clean.toLowerCase() !== "hidden" && clean.toLowerCase() !== "locations") {
                        legacyFactions.add(clean);
                    }
                }
            });

            // Scrape the new database
            let currentFactions = game.settings.get("pf2e-npc-architect", "factionData") || [];
            const existingNames = currentFactions.map(f => f.name.toLowerCase());

            // Build skeleton sheets for anything that doesn't exist yet
            let addedCount = 0;
            for (let factionName of legacyFactions) {
                if (!existingNames.includes(factionName.toLowerCase())) {
                    currentFactions.push({
                        id: foundry.utils.randomID(),
                        name: factionName,
                        blurb: "",
                        gmNotes: "",
                        parentFactionId: null,
                        customColor: "#e0e0e0" 
                    });
                    addedCount++;
                }
            }

            // Save the populated DB and lock the vault permanently
            await game.settings.set("pf2e-npc-architect", "factionData", currentFactions);
            await game.settings.set("pf2e-npc-architect", "factionMigrationComplete", true);
            
            if (addedCount > 0) {
                ui.notifications.info(`NPC Architect: Successfully migrated ${addedCount} legacy factions to the new database.`);
            }
        }
    }
    
    game.socket.on("module.pf2e-npc-architect", async (data) => {
        if (data.action === "forceRefresh") {
            for (const w of foundry.applications.instances.values()) {
                if (w.id === "npc-dossier-hub" || w.id === "faction-sheet-app" || w.id.startsWith("public-sheet-")) {
                    w.render({ force: true });
                }
            }
        } else if (data.action === "showSheet" && !game.user.isGM) {
            if (data.type === "actor") {
                const actor = game.actors.get(data.id);
                if (actor) {
                    const { NpcPublicSheetApp } = await import("./NpcPublicSheetApp.js");
                    new NpcPublicSheetApp(actor).render({ force: true });
                }
            } else if (data.type === "poi") {
                const notesJournal = game.journal.getName("NPC Dossier Shared Notes");
                const ephemerals = notesJournal ? (notesJournal.getFlag("pf2e-npc-architect", "ephemeralNPCs") || []) : [];
                const poi = ephemerals.find(e => e.id === data.id);
                if (poi) {
                    const { PoiPublicSheetApp } = await import("./NpcDossierApp.js");
                    new PoiPublicSheetApp(poi).render({ force: true });
                }
            } else if (data.type === "faction") {
                const { FactionSheetApp } = await import("./FactionSheetApp.js");
                new FactionSheetApp(data.id).render({ force: true });
            }
        }
    });

    Hooks.on("updateJournalEntry", (journal) => {
        if (journal.name !== "NPC Dossier Shared Notes") return;
        for (const w of foundry.applications.instances.values()) {
            if (w.id === "faction-sheet-app" || w.id.startsWith("public-sheet-")) {
                w.render();
            }
        }
    });
});

Hooks.on('getActorSheetHeaderButtons', (sheet, buttons) => {
    if (!sheet.actor?.isOwner) return;
    
    if (!["npc", "loot", "character"].includes(sheet.actor.type)) return;

    buttons.unshift({
        label: "", 
        class: "pf2e-npc-architect-btn",
        icon: "fas fa-chess-pawn",
        onclick: () => {
            import("./NpcArchitectApp.js").then(m => new m.NpcArchitectApp(sheet.actor).render(true));
        }
    });
});

Hooks.on('getApplicationHeaderButtons', (app, buttons) => {
    const actor = app.document;
    if (!actor || actor.documentName !== "Actor") return;
    if (!actor.isOwner) return;
    
    if (!["npc", "loot", "character"].includes(actor.type)) return;

    buttons.unshift({
        label: "", 
        class: "pf2e-npc-architect-btn",
        icon: "fas fa-chess-pawn",
        onClick: () => {
            import("./NpcArchitectApp.js").then(m => new m.NpcArchitectApp(actor).render(true));
        }
    });
});

Hooks.on("getSceneControlButtons", (controls) => {
    const dossierTool = {
        name: "npc-dossier",
        title: "Campaign Dossier",
        icon: "fas fa-users",
        visible: true,
        onClick: () => { new NpcDossierApp().render({ force: true }); },
        button: true
    };

    let tokenControls;
    if (Array.isArray(controls)) {
        tokenControls = controls.find(c => c.name === "token");
        if (tokenControls && Array.isArray(tokenControls.tools)) {
            tokenControls.tools.push(dossierTool);
        }
    } 
    else if (controls.tokens || controls.token) {
        tokenControls = controls.tokens || controls.token;
        if (Array.isArray(tokenControls.tools)) {
            tokenControls.tools.push(dossierTool);
        } else {
            tokenControls.tools["npc-dossier"] = dossierTool;
        }
    }
});
Hooks.once("init", () => {
    const module = game.modules.get("pf2e-npc-architect");
    if (module) {
        module.api = new ArchitectAPI();
        console.log("NPC Architect | API initialized and bound to game.modules.");
    }
});