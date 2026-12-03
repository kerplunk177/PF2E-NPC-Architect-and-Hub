const { DialogV2 } = foundry.applications.api;

// ==========================================================================
// FOUNDRY V14 UI HELPERS (DialogV2, FilePicker, ImagePopout)
// ==========================================================================

export function openV2Dialog({ title, content, buttons, width = 440, classes = [], render = null }) {
    const mappedButtons = buttons.map(b => ({
        action: b.action,
        label: b.label,
        icon: b.icon || "",
        default: !!b.default,
        class: b.class || "",
        callback: b.callback
            ? (event, button, dialog) => {
                const root = dialog?.element ?? dialog;
                return b.callback($(root), event, button, dialog);
            }
            : undefined
    }));

    const dialog = new DialogV2({
        window: { title },
        classes: ["pf2e-npc-architect", "architect-v2-dialog", ...classes],
        position: { width },
        content,
        buttons: mappedButtons
    });

    dialog.addEventListener("render", event => {
        const root = dialog.element;
        if (!root) return;
        const $root = $(root);$root.find("input, textarea").on("contextmenu", ev => ev.stopPropagation());
        if (typeof render === "function") {
            render($root, event, dialog);
        }
    });

    dialog.render({ force: true });
    return dialog;
}

export async function openV2Confirm({ title, content, yesLabel = "Confirm", noLabel = "Cancel" }) {
    return DialogV2.confirm({
        window: { title },
        classes: ["pf2e-npc-architect", "architect-v2-dialog"],
        content,
        yes: { label: yesLabel, icon: "fas fa-check" },
        no: { label: noLabel, icon: "fas fa-times" }
    });
}

export function openFilePicker({ type = "imagevideo", current = "", callback }) {
    const FilePickerCls =
        foundry.applications?.apps?.FilePicker?.implementation ??
        foundry.applications?.apps?.FilePicker ??
        globalThis.FilePicker;

    new FilePickerCls({ type, current, callback }).render({ force: true });
}

export function openImagePopout(src, { title = "", uuid = null } = {}) {
    const V2Popout = foundry.applications?.apps?.ImagePopout;
    if (V2Popout) {
        const opts = { src, window: { title } };
        if (uuid) opts.uuid = uuid;
        return new V2Popout(opts).render({ force: true });
    }
    return new globalThis.ImagePopout(src, { title, uuid }).render(true);
}

export async function enrichHTML(content, options = {}) {
    if (!content) return "";
    const TextEditorCls = foundry.applications?.ux?.TextEditor?.implementation ?? globalThis.TextEditor;
    return TextEditorCls.enrichHTML(content, { async: true, ...options });
}

// ==========================================================================
// UNIFIED PARTY NOTES ENGINE (NPCs, POIs, AND FACTIONS)
// ==========================================================================

export function getSharedNotesJournal() {
    return game.journal.getName("NPC Dossier Shared Notes");
}

function stripHtmlForSearch(str) {
    return String(str || "")
        .replace(/<[^>]*>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .toLowerCase();
}

function normalizeRawNotes(rawNotes) {
    if (typeof rawNotes === "string") {
        const trimmed = rawNotes.trim();
        if (!trimmed) return [];
        return [{ id: "legacy-note", userId: "legacy", text: trimmed, time: Date.now() }];
    }
    if (!Array.isArray(rawNotes)) return [];

    return rawNotes.map((n, idx) => ({
        id: String(n.id ?? n.time ?? n.timestamp ?? `note-${idx}`),
        userId: n.userId || null,
        author: n.author || null,
        text: String(n.text || ""),
        time: n.time ?? n.timestamp ?? Date.now()
    }));
}

function canUserEditNote(note) {
    if (game.user.isGM) return true;
    if (note.userId === game.user.id) return true;
    if (note.userId === "legacy") return true;
    if (!note.userId && note.author && note.author === game.user.name) return true;
    return false;
}

export function getEntityNotesSummary(notesJournal, entityId) {
    const journal = notesJournal || getSharedNotesJournal();
    if (!journal) return { count: 0, text: "" };
    const notes = normalizeRawNotes(journal.getFlag("pf2e-npc-architect", `notes_${entityId}`));
    if (notes.length === 0) return { count: 0, text: "" };
    return {
        count: notes.length,
        text: notes.map(n => stripHtmlForSearch(n.text)).join(" ")
    };
}

export async function getFormattedNotes(entityId, { enrich = true } = {}) {
    const journal = getSharedNotesJournal();
    if (!journal) return [];

    const notes = normalizeRawNotes(journal.getFlag("pf2e-npc-architect", `notes_${entityId}`));

    const formatted = [];
    for (const n of notes) {
        let authorName = "Archived Note";
        let cssColor = "#777777";

        if (n.userId && n.userId !== "legacy") {
            const author = game.users.get(n.userId);
            if (author) {
                authorName = author.name;
                cssColor = author.color?.css || author.color || "#777777";
            }
        } else if (n.author) {
            authorName = n.author;
            const matchedUser = game.users.find(u => u.name === n.author);
            if (matchedUser) {
                cssColor = matchedUser.color?.css || matchedUser.color || "#777777";
            }
        }

        const date = new Date(n.time);
        const text = enrich && n.text ? await enrichHTML(n.text) : n.text;

        formatted.push({
            id: n.id,
            text,
            authorName,
            color: cssColor,
            timestamp: `${date.toLocaleDateString()} ${date.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })}`,
            canEdit: canUserEditNote(n)
        });
    }

    return formatted.reverse();
}

export async function addNote(entityId, rawText) {
    const text = String(rawText || "").trim();
    if (!text) return false;

    const journal = getSharedNotesJournal();
    if (!journal) {
        ui.notifications.warn("NPC Architect: Shared notes journal missing.");
        return false;
    }

    const notes = normalizeRawNotes(journal.getFlag("pf2e-npc-architect", `notes_${entityId}`));
    notes.push({
        id: foundry.utils.randomID(),
        userId: game.user.id,
        text,
        time: Date.now()
    });

    await journal.setFlag("pf2e-npc-architect", `notes_${entityId}`, notes);
    return true;
}

export async function deleteNote(entityId, noteId) {
    const journal = getSharedNotesJournal();
    if (!journal) return false;

    const notes = normalizeRawNotes(journal.getFlag("pf2e-npc-architect", `notes_${entityId}`));
    const target = notes.find(n => n.id === String(noteId));
    if (!target) return false;
    if (!canUserEditNote(target)) {
        ui.notifications.warn("You do not have permission to delete another player's note.");
        return false;
    }

    const remaining = notes.filter(n => n.id !== String(noteId));
    await journal.setFlag("pf2e-npc-architect", `notes_${entityId}`, remaining);
    return true;
}

export function openEditNoteDialog(entityId, noteId, onSaved = null) {
    const journal = getSharedNotesJournal();
    if (!journal) return;

    const notes = normalizeRawNotes(journal.getFlag("pf2e-npc-architect", `notes_${entityId}`));
    const idx = notes.findIndex(n => n.id === String(noteId));
    if (idx === -1) return;

    if (!canUserEditNote(notes[idx])) {
        return ui.notifications.warn("You do not have permission to edit another player's note.");
    }

    const safeText = foundry.utils.escapeHTML(notes[idx].text);

    openV2Dialog({
        title: "Edit Party Note",
        width: 440,
        content: `
            <div class="v2-dialog-body">
                <textarea id="edit-note-text" rows="7" placeholder="Update observation...">${safeText}</textarea>
            </div>
        `,
        buttons: [
            {
                action: "save",
                label: "Save Changes",
                icon: "fas fa-save",
                default: true,
                class: "primary",
                callback: async dHtml => {
                    const newText = dHtml.find("#edit-note-text").val().trim();
                    if (!newText) return;
                    notes[idx].text = newText;
                    await journal.setFlag("pf2e-npc-architect", `notes_${entityId}`, notes);
                    if (typeof onSaved === "function") onSaved();
                }
            },
            {
                action: "cancel",
                label: "Cancel",
                icon: "fas fa-times"
            }
        ]
    });
}