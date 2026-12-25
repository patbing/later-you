// Later You: screen, state, and the glue between the pure engine and Pollinations.
// Every model reply is treated as untrusted text and checked before it is shown.

import { chatJson, signedIn, speak } from "./api.js";
import {
    TEXT_MODEL,
    TTS_MODEL,
    SEATS,
    COST_NOTE,
    FUTURE_NOTE,
    PRIVACY_NOTE,
    PROFESSIONAL_NOTE,
    URGENT_TITLE,
    URGENT_MESSAGE,
    SUPPORT_NOTE,
    MIN_CONCERN,
    MAX_CONCERN,
    MAX_KNOWN,
    MAX_ANSWER,
    validateConcern,
    validateKnown,
    validateInput,
    validateAnswer,
    validateSeatReply,
    validateFollowUp,
    validateSummary,
    isQuoteOnlyFailure,
    isUrgentReply,
    formatIssues,
    containsUrgentLanguage,
    needsProfessionalNote,
    needsSupportNote,
    buildSeatMessages,
    buildRetryMessages,
    buildFollowUpMessages,
    buildSummaryMessages,
    splitByRanges,
} from "./engine.js";
import { DEMO } from "./demo.js";

const API_SHAPE_ERROR = "The model did not answer in the expected form. Try again.";

// ---------------------------------------------------------------------------
// Small DOM helpers. Model and user text only ever enters through textContent.
// ---------------------------------------------------------------------------

function h(tag, props = {}, ...children) {
    const element = document.createElement(tag);
    for (const [key, value] of Object.entries(props ?? {})) {
        if (value === null || value === undefined || value === false) continue;
        if (key === "class") element.className = value;
        else if (key === "style" && typeof value === "object") {
            for (const [name, setting] of Object.entries(value)) element.style.setProperty(name, setting);
        } else if (key === "disabled" || key === "checked" || key === "selected" || key === "hidden") {
            element[key] = Boolean(value);
        } else if (value === true) {
            element.setAttribute(key, "");
        } else {
            element.setAttribute(key, String(value));
        }
    }
    for (const child of children.flat(Infinity)) {
        if (child === null || child === undefined || child === false) continue;
        element.append(child instanceof Node ? child : document.createTextNode(String(child)));
    }
    return element;
}

function setText(id, text) {
    const node = document.getElementById(id);
    if (node) node.textContent = text;
}

let announceTimer = null;
function announce(message) {
    const region = document.getElementById("live-region");
    if (!region) return;
    region.textContent = "";
    window.clearTimeout(announceTimer);
    announceTimer = window.setTimeout(() => {
        region.textContent = message;
    }, 50);
}

function updateCount(id, length, max) {
    setText(id, `${length} / ${max}`);
}

// ---------------------------------------------------------------------------
// State
// ---------------------------------------------------------------------------

const state = {
    screen: "home", // home | compose | round | example
    composeDraft: { concern: "", known: "" },
    concern: "",
    known: "",
    proNote: false,
    supportNote: false,
    urgent: false,
    seats: [], // [{ status, reply, followUp }]
    stage: "idle", // idle | seats | followup | closing | closed
    closing: null,
    busy: null, // { kind, seatIndex?, label }
    error: null, // { kind, seatIndex?, message, modelReply }
    followUpDone: false,
    pendingFollowUp: null,
    followUpDraft: { seatIndex: null, answer: "" },
};

let roundToken = 0;
let controller = new AbortController();

const audio = {
    urls: new Map(),
    el: document.createElement("audio"),
    active: false,
    playingKey: null,
    loadingKey: null,
    fetchController: null,
    stopPlay: null,
    token: 0,
    startedAt: 0,
    note: "",
    noteKind: "info",
};
audio.el.preload = "none";
audio.el.setAttribute("playsinline", "");

const SIGNED_LABEL = "Start a round";
const SIGNED_OUT_LABEL = "Connect at the top right to play live";

// ---------------------------------------------------------------------------
// Error and abort helpers
// ---------------------------------------------------------------------------

function isAbortError(error) {
    return Boolean(error) && (error?.name === "AbortError" || error?.code === 20);
}

function isShapeError(error) {
    return error instanceof Error && error.message === API_SHAPE_ERROR;
}

function modelError(message) {
    const error = new Error(message);
    error.modelReply = true;
    return error;
}

function readableError(error) {
    if (error instanceof TypeError) return "Could not reach Pollinations. Check your connection and try again.";
    if (error && typeof error.message === "string" && error.message.trim()) return error.message.trim();
    return "Something went wrong. Try again.";
}

function errorState(kind, error, extra = {}) {
    return {
        kind,
        ...extra,
        message: readableError(error),
        modelReply: Boolean(error && error.modelReply),
    };
}

// ---------------------------------------------------------------------------
// Audio: speech is requested only after Listen or Play all is pressed.
// ---------------------------------------------------------------------------

function audioTracks() {
    const tracks = [];
    state.seats.forEach((seat, index) => {
        if (seat.status !== "done" || !seat.reply) return;
        const meta = SEATS[index];
        tracks.push({
            key: `seat-${index}`,
            text: seat.reply.says,
            voice: meta.voice,
            label: meta.name,
        });
        if (seat.followUp) {
            tracks.push({
                key: `followup-${index}`,
                text: seat.followUp.says,
                voice: meta.voice,
                label: `${meta.name}, after your answer`,
            });
        }
    });
    return tracks;
}

function revokeAllAudio() {
    for (const url of audio.urls.values()) {
        try {
            URL.revokeObjectURL(url);
        } catch {
            // The URL may already be gone. Nothing else to clean up.
        }
    }
    audio.urls.clear();
}

function updateAudioUI() {
    const active = audio.active;
    document.querySelectorAll('[data-action="play-all"]').forEach((button) => {
        const label = active ? "Stop audio" : "Play all";
        if (button.textContent !== label) button.textContent = label;
        button.disabled = active ? false : (Boolean(state.busy) || audioTracks().length === 0);
    });
    document.querySelectorAll("[data-audio-key]").forEach((button) => {
        const key = button.dataset.audioKey;
        let label = "Listen";
        if (audio.loadingKey === key) label = "Preparing voice…";
        else if (audio.playingKey === key) label = "Playing…";
        if (button.textContent !== label) button.textContent = label;
        button.disabled = Boolean(state.busy) || active;
    });
    const note = document.getElementById("audio-note");
    if (note) {
        note.hidden = audio.note.length === 0;
        if (note.textContent !== audio.note) note.textContent = audio.note;
        note.dataset.kind = audio.noteKind;
    }
}

function setAudioNote(text, kind = "info") {
    audio.note = text;
    audio.noteKind = kind;
    updateAudioUI();
}

function stopAudio({ clearNote = false } = {}) {
    audio.token += 1;
    if (audio.fetchController) {
        audio.fetchController.abort();
        audio.fetchController = null;
    }
    if (audio.stopPlay) audio.stopPlay("stopped");
    audio.active = false;
    audio.playingKey = null;
    audio.loadingKey = null;
    try {
        audio.el.pause();
        audio.el.removeAttribute("src");
        audio.el.load();
    } catch {
        // Audio may not be available in this browser. The text still works.
    }
    if (clearNote) {
        audio.note = "";
        audio.noteKind = "info";
    }
    updateAudioUI();
}

function playUrl(url) {
    return new Promise((resolve) => {
        const element = audio.el;
        let settled = false;
        const finish = (outcome) => {
            if (settled) return;
            settled = true;
            element.removeEventListener("ended", onEnded);
            element.removeEventListener("error", onError);
            if (audio.stopPlay === stop) audio.stopPlay = null;
            resolve(outcome);
        };
        const onEnded = () => finish("ended");
        const onError = () => finish("error");
        const stop = (outcome = "stopped") => finish(outcome);
        audio.stopPlay = stop;
        element.addEventListener("ended", onEnded);
        element.addEventListener("error", onError);
        element.src = url;
        let played;
        try {
            played = element.play();
        } catch {
            finish("error");
            return;
        }
        if (played && typeof played.catch === "function") {
            played.catch((error) => {
                if (error && error.name === "AbortError") finish("stopped");
                else finish("error");
            });
        }
    });
}

async function ensureAudioUrl(track, token) {
    if (audio.urls.has(track.key)) return audio.urls.get(track.key);

    const fetchController = new AbortController();
    audio.fetchController = fetchController;
    audio.loadingKey = track.key;
    setAudioNote(`Preparing the voice for ${track.label}…`, "info");
    announce(`Preparing the voice for ${track.label}.`);
    let url;
    try {
        url = await speak(TTS_MODEL, track.text, track.voice, fetchController.signal);
    } finally {
        if (audio.fetchController === fetchController) audio.fetchController = null;
        if (audio.loadingKey === track.key) audio.loadingKey = null;
    }
    if (token !== audio.token || state.screen !== "round") {
        try {
            URL.revokeObjectURL(url);
        } catch {
            // Already gone.
        }
        throw new DOMException("Audio was stopped.", "AbortError");
    }
    audio.urls.set(track.key, url);
    return url;
}

async function playTracks(tracks) {
    if (state.screen !== "round" || state.busy || audio.active) return;
    if (!Array.isArray(tracks) || tracks.length === 0) return;

    const token = ++audio.token;
    audio.active = true;
    audio.startedAt = performance.now();
    audio.note = "";
    audio.noteKind = "info";
    updateAudioUI();

    let failures = 0;
    for (let index = 0; index < tracks.length; index += 1) {
        if (token !== audio.token) return;
        const track = tracks[index];
        let url;
        try {
            url = await ensureAudioUrl(track, token);
        } catch (error) {
            if (token !== audio.token || isAbortError(error)) return;
            failures += 1;
            setAudioNote("Audio is not available right now. You can still read the reply.", "error");
            announce("Audio is not available right now. You can still read the reply.");
            break;
        }
        if (token !== audio.token) return;

        audio.playingKey = track.key;
        const place = tracks.length > 1 ? ` (${index + 1} of ${tracks.length})` : "";
        setAudioNote(`Playing ${track.label}${place}…`, "info");
        announce(`Playing ${track.label}.`);

        const outcome = await playUrl(url);
        if (token !== audio.token) return;
        audio.playingKey = null;
        if (outcome === "error") {
            failures += 1;
            if (tracks.length > 1) {
                setAudioNote("Some audio could not play. You can still read the words above.", "error");
                announce("Some audio could not play. You can still read the words above.");
            } else {
                setAudioNote("Audio could not play. You can still read the reply.", "error");
                announce("Audio could not play. You can still read the reply.");
            }
        }
    }

    if (token !== audio.token) return;
    audio.active = false;
    audio.playingKey = null;
    audio.loadingKey = null;
    if (failures === 0) {
        setAudioNote("Audio finished.", "info");
        announce("Audio finished.");
    } else {
        setAudioNote(
            tracks.length > 1
                ? "Some audio was not available. The words are still above."
                : "Audio is not available right now. You can still read the reply.",
            "error",
        );
    }
}

// ---------------------------------------------------------------------------
// Quote marks and shared pieces
// ---------------------------------------------------------------------------

function collectMarks(replies) {
    const marks = { concern: [], seats: new Map() };
    (Array.isArray(replies) ? replies : []).forEach((reply, index) => {
        const quote = reply && reply.quote;
        if (!quote) return;
        if (index === 0) {
            marks.concern.push({ start: quote.start, end: quote.end });
        } else {
            const list = marks.seats.get(quote.sourceIndex) ?? [];
            list.push({ start: quote.start, end: quote.end });
            marks.seats.set(quote.sourceIndex, list);
        }
    });
    return marks;
}

function renderMarkedText(text, ranges, className) {
    const paragraph = h("p", { class: className });
    for (const segment of splitByRanges(text, ranges)) {
        if (segment.marked) paragraph.append(h("span", { class: "picked-up" }, segment.text));
        else paragraph.append(document.createTextNode(segment.text));
    }
    return paragraph;
}

function renderChair() {
    return h("div", { class: "chair", "aria-hidden": "true" });
}

function renderSeatSetting(meta) {
    return h(
        "div",
        { class: "seat-setting", "aria-hidden": "true" },
        h(
            "div",
            { class: "candle-slot" },
            h("div", { class: "candle", style: { "--candle-h": `${meta.candle}px` } }, h("span", { class: "flame" })),
        ),
        h("div", { class: "plate" }),
    );
}

function renderSeatHeading(meta, id) {
    return h(
        "div",
        { class: "seat-heading" },
        h("span", { class: "seat-step" }, `Seat ${meta.step}`),
        h("h3", { id }, meta.name),
        h("p", { class: "seat-care" }, meta.care),
    );
}

function renderQuestionSlip(concern, known, concernRanges, { privacy = false, proNote = false, supportNote = false } = {}) {
    return h(
        "aside",
        { class: "question-slip paper", "aria-label": "Your question on the table" },
        h("p", { class: "slip-label" }, "On the table"),
        renderMarkedText(concern, concernRanges, "slip-text"),
        known
            ? h(
                "p",
                { class: "slip-known" },
                h("span", { class: "slip-known-label" }, "One thing you already know: "),
                known,
            )
            : null,
        supportNote ? h("p", { class: "pro-note support-note", role: "note" }, SUPPORT_NOTE) : null,
        proNote ? h("p", { class: "pro-note" }, PROFESSIONAL_NOTE) : null,
        privacy ? h("p", { class: "fine fine--ink slip-fine" }, PRIVACY_NOTE) : null,
    );
}

function renderReplyContent(reply, index, marks, { live = false, key = "", busy = false } = {}) {
    const ranges = marks.seats.get(index) ?? [];
    const nodes = [renderMarkedText(reply.says, ranges, "seat-says")];

    if (reply.quote) {
        const sourceName = index === 0
            ? "your question"
            : (SEATS[reply.quote.sourceIndex]?.name ?? "an earlier voice");
        nodes.push(
            h(
                "p",
                { class: "pickup" },
                h("span", { class: "pickup-label" }, `Picks up from ${sourceName}`),
                " ",
                h("span", { class: "pickup-quote" }, `“${reply.quote.text}”`),
            ),
        );
    }

    nodes.push(
        h(
            "div",
            { class: "seat-asks" },
            h("p", { class: "asks-label" }, "Asks you"),
            h("p", { class: "asks-text" }, reply.asks),
        ),
    );

    if (live) {
        nodes.push(
            h(
                "div",
                { class: "seat-audio" },
                h(
                    "button",
                    {
                        class: "btn btn--audio",
                        type: "button",
                        "data-action": "listen",
                        "data-audio-key": key,
                        disabled: busy,
                    },
                    "Listen",
                ),
            ),
        );
    }
    return nodes;
}

function renderFollowUpContent(followUp, index, busy) {
    return h(
        "div",
        { class: "followup-reply" },
        h("p", { class: "followup-label" }, "After you answered"),
        h(
            "p",
            { class: "your-answer" },
            h("span", { class: "your-answer-label" }, "You said: "),
            `“${followUp.answer}”`,
        ),
        h("p", { class: "seat-says" }, followUp.says),
        h(
            "div",
            { class: "seat-audio" },
            h(
                "button",
                {
                    class: "btn btn--audio",
                    type: "button",
                    "data-action": "listen",
                    "data-audio-key": `followup-${index}`,
                    disabled: Boolean(busy),
                },
                "Listen",
            ),
        ),
    );
}

function renderClosingCard(closing, { headingId = "closing-heading", actions = false, busy = false, privacy = true } = {}) {
    return h(
        "section",
        { class: "closing-card paper", "aria-labelledby": headingId },
        h("p", { class: "slip-label" }, "Closing card"),
        h("h3", { id: headingId, tabindex: "-1" }, "What the table heard"),
        h(
            "p",
            { class: "closing-lead" },
            "No verdict. Only what the voices share, where they part, and one small thing for tonight.",
        ),
        h(
            "dl",
            { class: "closing-list" },
            h(
                "div",
                { class: "closing-item" },
                h("dt", {}, "Where the voices agree"),
                h("dd", {}, closing.agree),
            ),
            h(
                "div",
                { class: "closing-item" },
                h("dt", {}, "Where they split"),
                h("dd", {}, closing.split),
            ),
            h(
                "div",
                { class: "closing-item closing-item--tonight" },
                h("dt", {}, "Tonight, in 15 minutes or less"),
                h("dd", {}, closing.tonight),
            ),
        ),
        actions
            ? h(
                "div",
                { class: "form-actions closing-actions" },
                h(
                    "button",
                    {
                        class: "btn btn--primary",
                        type: "button",
                        "data-action": "ask-another",
                        disabled: busy,
                    },
                    "Ask another question",
                ),
                h(
                    "button",
                    {
                        class: "btn btn--outline-dark",
                        type: "button",
                        "data-action": "back-home",
                        disabled: busy,
                    },
                    "Back to the start",
                ),
            )
            : null,
        privacy ? h("p", { class: "fine fine--ink" }, PRIVACY_NOTE) : null,
    );
}

// ---------------------------------------------------------------------------
// Screens
// ---------------------------------------------------------------------------

function renderHome() {
    return h(
        "section",
        { class: "home", "aria-labelledby": "home-title" },
        h(
            "div",
            { class: "home-copy" },
            h("p", { class: "eyebrow" }, "A quiet table for one real question"),
            h("h2", { id: "home-title", tabindex: "-1" }, "Four ages of you answer one real worry, in turn."),
            h(
                "p",
                { class: "lead" },
                "Write the thing you keep turning over. You tomorrow morning, you in a year, you in ten years, and you at eighty take a seat. " +
                    "The first voice picks up words from your question, and each later voice picks up words from one already at the table. " +
                    "A real quote gets underlined where it was said.",
            ),
            h(
                "div",
                { class: "home-actions" },
                h(
                    "button",
                    {
                        class: "btn btn--primary btn--large",
                        type: "button",
                        "data-action": "connect-start",
                        "data-connect-start": "",
                        "data-label-signed": SIGNED_LABEL,
                        disabled: !signedIn(),
                        "aria-describedby": signedIn() ? null : "home-connect-hint",
                    },
                    signedIn() ? SIGNED_LABEL : SIGNED_OUT_LABEL,
                ),
                h(
                    "button",
                    { class: "btn btn--secondary btn--large", type: "button", "data-action": "show-example" },
                    "See an example",
                ),
            ),
            h(
                "p",
                { class: "connect-hint", id: "home-connect-hint", hidden: signedIn() },
                "Sign in with the button at the top right to start a live round. The example works without an account.",
            ),
            h(
                "div",
                { class: "fine-group" },
                h("p", { class: "fine" }, COST_NOTE),
                h("p", { class: "fine" }, PRIVACY_NOTE),
                h("p", { class: "fine fine--demo", id: "home-demo-note" }, DEMO.note),
            ),
        ),
        h(
            "div",
            { class: "home-table", role: "group", "aria-label": "The table, seen from above, set for four voices" },
            h(
                "div",
                { class: "home-table-head" },
                h("p", { class: "table-caption" }, "The table, from above"),
                h("p", { class: "table-subcaption" }, "Candles stay dark until a seat opens."),
            ),
            h(
                "div",
                { class: "table-wrap" },
                h(
                    "div",
                    { class: "table-top table-top--preview" },
                    h(
                        "div",
                        { class: "preview-grid" },
                        SEATS.map((meta, index) =>
                            h(
                                "div",
                                { class: `preview-seat preview-seat--${index}` },
                                renderChair(),
                                renderSeatSetting(meta),
                                h(
                                    "div",
                                    { class: "preview-card" },
                                    h("span", { class: "seat-step" }, `Seat ${meta.step}`),
                                    h("h3", {}, meta.name),
                                    h("p", {}, meta.care),
                                ),
                            ),
                        ),
                    ),
                ),
            ),
        ),
    );
}

function renderCompose() {
    const draft = state.composeDraft;
    const concern = h("textarea", {
        id: "concern",
        name: "concern",
        rows: "6",
        maxlength: String(MAX_CONCERN),
        required: true,
        "aria-describedby": "concern-hint concern-count concern-error",
    });
    concern.value = draft.concern ?? "";
    const known = h("textarea", {
        id: "known",
        name: "known",
        rows: "2",
        maxlength: String(MAX_KNOWN),
        "aria-describedby": "known-hint known-count known-error",
    });
    known.value = draft.known ?? "";

    return h(
        "section",
        { class: "compose", "aria-labelledby": "compose-title" },
        h(
            "div",
            { class: "section-head" },
            h("p", { class: "eyebrow" }, "Live round"),
            h("h2", { id: "compose-title", tabindex: "-1" }, "What is on your mind tonight?"),
            h(
                "p",
                { class: "lead" },
                "Write one real worry. Four seats will answer in order. The first picks up words from your worry; every later seat sees what came before and must pick up words that were really spoken.",
            ),
        ),
        h(
            "form",
            { class: "compose-paper paper", "data-form": "compose", novalidate: true },
            h(
                "div",
                { class: "field" },
                h("label", { class: "field-label", for: "concern" }, "Your worry"),
                h(
                    "p",
                    { class: "field-hint", id: "concern-hint" },
                    `Write ${MIN_CONCERN} to ${MAX_CONCERN} characters. One real thing is enough.`,
                ),
                concern,
                h(
                    "div",
                    { class: "field-meta" },
                    h("span", { class: "char-count", id: "concern-count" }, `${(draft.concern ?? "").length} / ${MAX_CONCERN}`),
                    h("span", { class: "field-error", id: "concern-error" }),
                ),
            ),
            h(
                "div",
                { class: "field" },
                h(
                    "label",
                    { class: "field-label", for: "known" },
                    "One thing you already know about it ",
                    h("span", { class: "optional" }, "(optional)"),
                ),
                h(
                    "p",
                    { class: "field-hint", id: "known-hint" },
                    `Up to ${MAX_KNOWN} characters. Something the table does not need to tell you.`,
                ),
                known,
                h(
                    "div",
                    { class: "field-meta" },
                    h("span", { class: "char-count", id: "known-count" }, `${(draft.known ?? "").length} / ${MAX_KNOWN}`),
                    h("span", { class: "field-error", id: "known-error" }),
                ),
            ),
            h(
                "div",
                { class: "form-actions" },
                h("button", { class: "btn btn--primary", type: "submit" }, "Take a seat"),
                h("button", { class: "btn btn--outline-dark", type: "button", "data-action": "back-home" }, "Back"),
            ),
            h(
                "div",
                { class: "fine-group" },
                h("p", { class: "fine fine--ink" }, PRIVACY_NOTE),
                h("p", { class: "fine fine--ink" }, COST_NOTE),
            ),
        ),
    );
}

function renderUrgent() {
    return h(
        "section",
        { class: "urgent", "aria-labelledby": "urgent-heading" },
        h("p", { class: "eyebrow" }, "Before the table opens"),
        h(
            "div",
            { class: "urgent-paper paper", role: "alert" },
            h("h2", { id: "urgent-heading", tabindex: "-1" }, URGENT_TITLE),
            h("p", { class: "urgent-text" }, URGENT_MESSAGE),
            h(
                "p",
                { class: "urgent-small" },
                "This page cannot provide crisis support. A real person nearby or your local emergency number can.",
            ),
            state.proNote ? h("p", { class: "pro-note" }, PROFESSIONAL_NOTE) : null,
        ),
        h(
            "div",
            { class: "form-actions" },
            h("button", { class: "btn btn--primary", type: "button", "data-action": "back-home" }, "Back to the start"),
        ),
        h("p", { class: "fine" }, PRIVACY_NOTE),
    );
}

function roundStatusText() {
    if (state.busy) return state.busy.label;
    if (state.error) {
        if (state.error.kind === "seat") return `Seat ${state.error.seatIndex + 1} is paused. Use Try again or start over.`;
        if (state.error.kind === "followup") return "The short reply is paused. Use Try again or start over.";
        if (state.error.kind === "summary") return "The closing card is paused. Use Try again or start over.";
    }
    if (state.stage === "followup") return "All four seats have spoken. Answer one question below, or skip to the closing card.";
    if (state.stage === "closed") return "The closing card is ready below the table.";
    return "The table is quiet.";
}

function renderErrorPanel(error) {
    const message = error.modelReply
        ? `The model's reply did not meet the rules. ${error.message}`
        : error.message;
    return h(
        "div",
        { class: "notice notice--error", role: "alert" },
        h("h3", { id: "error-title" }, "We need to pause here."),
        h("p", { class: "notice-text" }, message),
        h(
            "p",
            { class: "notice-small" },
            "What has already been said stays on the table. You can try this step again, or start over.",
        ),
        h(
            "div",
            { class: "notice-actions" },
            h(
                "button",
                { class: "btn btn--primary", type: "button", id: "retry-button", "data-action": "retry" },
                "Try again",
            ),
            h("button", { class: "btn btn--ghost-dark", type: "button", "data-action": "start-over" }, "Start over"),
        ),
    );
}

function renderAudioBar() {
    return h(
        "div",
        { class: "audio-bar", role: "group", "aria-label": "Read aloud" },
        h("button", { class: "btn btn--audio", type: "button", "data-action": "play-all" }, "Play all"),
        h("p", { class: "audio-note", id: "audio-note", hidden: true }),
    );
}

function renderLiveSeat(seat, index, marks, busy) {
    const meta = SEATS[index];
    const isActive = seat.status === "thinking" || seat.status === "done" || seat.status === "paused";
    const classes = ["seat", `seat--${index}`, isActive ? "is-lit is-open" : "is-dark"];
    const paper = h("div", { class: isActive ? "seat-paper paper" : "seat-paper seat-cover" });

    if (seat.status === "done" && seat.reply) {
        paper.append(...renderReplyContent(seat.reply, index, marks, { live: true, key: `seat-${index}`, busy }));
        if (seat.followUp) paper.append(renderFollowUpContent(seat.followUp, index, busy));
    } else if (seat.status === "thinking") {
        paper.append(
            h("p", { class: "seat-waiting-text" }, "Answering…"),
            h("p", { class: "seat-waiting-small" }, "Listening to what was already said."),
        );
    } else if (seat.status === "paused") {
        paper.append(
            h("p", { class: "seat-waiting-text" }, "Paused."),
            h("p", { class: "seat-waiting-small" }, "Use Try again above, or start over."),
        );
    } else if (seat.status === "checking") {
        paper.append(
            h("p", { class: "seat-waiting-text" }, "Checking your question first."),
            h("p", { class: "seat-waiting-small" }, "The table opens only after this check."),
        );
    } else {
        paper.append(
            h("p", { class: "seat-waiting-text" }, "Waiting for its turn."),
            h("p", { class: "seat-waiting-small" }, "Opens after the earlier seats."),
        );
    }

    return h(
        "article",
        { class: classes.join(" "), "aria-labelledby": `seat-title-${index}` },
        renderChair(),
        renderSeatSetting(meta),
        renderSeatHeading(meta, `seat-title-${index}`),
        paper,
    );
}

function renderFollowUpPanel() {
    if (state.followUpDone || state.stage !== "followup") return null;
    const disabled = Boolean(state.busy) || Boolean(state.error);
    const draft = state.followUpDraft;
    const textarea = h("textarea", {
        id: "followup-answer",
        name: "followup-answer",
        rows: "3",
        maxlength: String(MAX_ANSWER),
        "aria-describedby": "followup-hint answer-count answer-error",
        disabled,
    });
    textarea.value = draft.answer ?? "";

    return h(
        "form",
        { class: "followup paper", "data-form": "followup", novalidate: true, "aria-labelledby": "followup-heading" },
        h("p", { class: "slip-label" }, "One question back"),
        h("h3", { id: "followup-heading", tabindex: "-1" }, "You can answer one of the four questions."),
        h(
            "p",
            { class: "followup-intro" },
            "Pick one seat and write a short answer. That seat will speak once more in 60 words or fewer. This step is optional.",
        ),
        h(
            "fieldset",
            { class: "question-picker", disabled },
            h("legend", {}, "Choose a question"),
            SEATS.map((meta, index) =>
                h(
                    "label",
                    { class: "question-option" },
                    h("input", {
                        type: "radio",
                        name: "followup-seat",
                        value: String(index),
                        checked: draft.seatIndex === index,
                        disabled,
                        "aria-describedby": "followup-choice-error",
                        "aria-label": `${meta.name}: ${state.seats[index]?.reply?.asks ?? ""}`,
                    }),
                    h(
                        "span",
                        { class: "question-option-body" },
                        h("span", { class: "question-option-name" }, meta.name),
                        h("span", { class: "question-option-text" }, state.seats[index]?.reply?.asks ?? ""),
                    ),
                ),
            ),
        ),
        h("p", { class: "field-error", id: "followup-choice-error" }),
        h("label", { class: "field-label", for: "followup-answer" }, "Your answer"),
        h("p", { class: "field-hint", id: "followup-hint" }, `Up to ${MAX_ANSWER} characters. Keep it plain.`),
        textarea,
        h(
            "div",
            { class: "field-meta" },
            h("span", { class: "char-count", id: "answer-count" }, `${(draft.answer ?? "").length} / ${MAX_ANSWER}`),
            h("span", { class: "field-error", id: "answer-error" }),
        ),
        h(
            "div",
            { class: "form-actions" },
            h("button", { class: "btn btn--primary", type: "submit", disabled }, "Send answer"),
            h(
                "button",
                { class: "btn btn--outline-dark", type: "button", "data-action": "skip-followup", disabled },
                "Skip to closing card",
            ),
        ),
    );
}

function renderClosingPanel() {
    if (state.stage !== "closing" && state.stage !== "closed") return null;
    if (!state.closing) {
        const busy = Boolean(state.busy);
        return h(
            "section",
            { class: "closing-card closing-card--pending paper", "aria-labelledby": "closing-pending-title" },
            h("p", { class: "slip-label" }, "Closing card"),
            h("h3", { id: "closing-pending-title" }, busy ? "Gathering what the table heard…" : "The closing card is paused."),
            h(
                "p",
                {},
                busy
                    ? "One short card will name where the voices agree, where they split, and one small thing for tonight."
                    : "Use Try again above to ask for the closing card again.",
            ),
        );
    }
    return renderClosingCard(state.closing, {
        headingId: "closing-heading",
        actions: true,
        busy: Boolean(state.busy),
        privacy: true,
    });
}

function renderRound() {
    const marks = collectMarks(state.seats.map((seat) => seat.reply));
    const busy = Boolean(state.busy);
    const hasTracks = audioTracks().length > 0;

    return h(
        "section",
        { class: "round", "aria-labelledby": "round-title" },
        h(
            "div",
            { class: "round-head" },
            h(
                "div",
                {},
                h("p", { class: "eyebrow" }, "Live round"),
                h("h2", { id: "round-title", tabindex: "-1" }, "The table"),
                h("p", { class: "fine" }, FUTURE_NOTE),
            ),
            h(
                "button",
                { class: "btn btn--quiet btn--small", type: "button", "data-action": "start-over", disabled: busy },
                "Start over",
            ),
        ),
        renderQuestionSlip(state.concern, state.known, marks.concern, { privacy: true, proNote: state.proNote, supportNote: state.supportNote }),
        h("p", { class: "round-status", id: "round-status", tabindex: "-1" }, roundStatusText()),
        state.error ? renderErrorPanel(state.error) : null,
        hasTracks ? renderAudioBar() : null,
        h(
            "div",
            { class: "table-wrap" },
            h(
                "div",
                { class: "table-top table-top--round" },
                h(
                    "div",
                    { class: "table-grid" },
                    state.seats.map((seat, index) => renderLiveSeat(seat, index, marks, busy)),
                ),
            ),
        ),
        renderFollowUpPanel(),
        renderClosingPanel(),
    );
}

function exampleReplies() {
    const replies = [];
    DEMO.seats.forEach((raw, index) => {
        const sources = index === 0 ? [DEMO.concern] : replies.map((reply) => reply.says);
        const result = validateSeatReply(raw, sources, { requireUrgent: index === 0 });
        if (result.ok) replies.push(result.value);
        else {
            replies.push({
                says: raw.says,
                picks_up: "",
                asks: raw.asks,
                urgent: false,
                quote: null,
            });
        }
    });
    return replies;
}

function renderExampleSeat(reply, index, marks) {
    const meta = SEATS[index];
    const paper = h("div", { class: "seat-paper paper" });
    paper.append(...renderReplyContent(reply, index, marks, { live: false }));
    return h(
        "article",
        { class: `seat seat--${index} is-lit is-open`, "aria-labelledby": `example-seat-${index}` },
        renderChair(),
        renderSeatSetting(meta),
        renderSeatHeading(meta, `example-seat-${index}`),
        paper,
    );
}

function renderExample() {
    const replies = exampleReplies();
    const marks = collectMarks(replies);
    const connected = signedIn();

    return h(
        "section",
        { class: "example", "aria-labelledby": "example-heading" },
        h(
            "div",
            { class: "section-head example-head" },
            h("p", { class: "eyebrow" }, "Hand-written example"),
            h("p", { class: "demo-note" }, DEMO.note),
            h("h2", { id: "example-heading", tabindex: "-1" }, "One whole round, written by hand."),
            h(
                "p",
                { class: "lead" },
                "Read all four seats and the closing card without signing in. In a live round, the seats answer one at a time, " +
                    "and you can answer one of their questions afterward. Audio is off in this example; live seats have Listen buttons.",
            ),
        ),
        renderQuestionSlip(DEMO.concern, DEMO.known, marks.concern, { privacy: false, proNote: false }),
        h(
            "div",
            { class: "table-wrap" },
            h(
                "div",
                { class: "table-top table-top--round" },
                h(
                    "div",
                    { class: "table-grid" },
                    replies.map((reply, index) => renderExampleSeat(reply, index, marks)),
                ),
            ),
        ),
        renderClosingCard(DEMO.closing, { headingId: "example-closing-heading", actions: false, privacy: false }),
        h(
            "div",
            { class: "example-actions" },
            h(
                "button",
                {
                    class: "btn btn--primary btn--large",
                    type: "button",
                    "data-action": "connect-start",
                    "data-connect-start": "",
                    "data-label-signed": SIGNED_LABEL,
                    disabled: !connected,
                },
                connected ? SIGNED_LABEL : SIGNED_OUT_LABEL,
            ),
            h(
                "button",
                { class: "btn btn--secondary btn--large", type: "button", "data-action": "back-home" },
                "Back to the start",
            ),
        ),
        h(
            "div",
            { class: "fine-group" },
            h("p", { class: "fine" }, COST_NOTE),
            h("p", { class: "fine" }, PRIVACY_NOTE),
        ),
    );
}

function render(options = {}) {
    const main = document.getElementById("main");
    if (!main) return;

    let view;
    if (state.screen === "compose") view = renderCompose();
    else if (state.screen === "round") view = state.urgent ? renderUrgent() : renderRound();
    else if (state.screen === "example") view = renderExample();
    else view = renderHome();

    main.replaceChildren(view);
    updateAudioUI();
    updateConnectUI();

    if (options.focus) {
        const target = document.querySelector(options.focus);
        if (target && typeof target.focus === "function") {
            target.focus({ preventScroll: Boolean(options.preventScroll) });
        }
    }
}

// ---------------------------------------------------------------------------
// Navigation and round lifecycle
// ---------------------------------------------------------------------------

function resetRoundData() {
    state.concern = "";
    state.known = "";
    state.proNote = false;
    state.supportNote = false;
    state.urgent = false;
    state.seats = [];
    state.stage = "idle";
    state.closing = null;
    state.busy = null;
    state.error = null;
    state.followUpDone = false;
    state.pendingFollowUp = null;
    state.followUpDraft = { seatIndex: null, answer: "" };
}

function abandonRound() {
    roundToken += 1;
    controller.abort();
    controller = new AbortController();
    stopAudio({ clearNote: true });
    revokeAllAudio();
    resetRoundData();
}

function goHome() {
    abandonRound();
    state.screen = "home";
    render({ focus: "#home-title" });
}

function openCompose() {
    abandonRound();
    state.composeDraft = { concern: "", known: "" };
    state.screen = "compose";
    render({ focus: "#concern" });
}

function openExample() {
    abandonRound();
    state.screen = "example";
    render({ focus: "#example-heading" });
}

function beginLive(concern, known) {
    const check = validateInput(concern, known);
    if (!check.ok) return false;

    resetRoundData();
    roundToken += 1;
    controller.abort();
    controller = new AbortController();
    stopAudio({ clearNote: true });
    revokeAllAudio();

    state.screen = "round";
    state.concern = check.value.concern;
    state.known = check.value.known;
    const combined = `${state.concern}\n${state.known}`;
    state.proNote = needsProfessionalNote(combined);
    state.supportNote = needsSupportNote(combined);
    state.seats = SEATS.map(() => ({ status: "waiting", reply: null, followUp: null }));

    if (containsUrgentLanguage(combined)) {
        state.urgent = true;
        state.stage = "idle";
        render({ focus: "#urgent-heading" });
        return true;
    }

    state.urgent = false;
    state.stage = "seats";
    runSeats(0);
    return true;
}

// ---------------------------------------------------------------------------
// Model calls: one automatic retry for a broken reply, then a human error.
// ---------------------------------------------------------------------------

async function askSeat(index, token) {
    const prior = [];
    for (let earlier = 0; earlier < index; earlier += 1) prior.push(state.seats[earlier].reply);
    const sources = index === 0 ? [state.concern] : prior.map((reply) => reply.says);
    const baseMessages = buildSeatMessages({
        seatIndex: index,
        concern: state.concern,
        known: state.known,
        prior,
    });
    let messages = baseMessages;

    for (let attempt = 0; attempt < 2; attempt += 1) {
        let raw;
        try {
            raw = await chatJson(TEXT_MODEL, messages, { signal: controller.signal });
        } catch (error) {
            if (token !== roundToken) throw error;
            if (!isShapeError(error)) throw error;
            const parseErrors = [{
                code: "bad_json",
                message: "The reply was not valid JSON. Return one JSON object only, with no markdown or extra text.",
            }];
            if (attempt === 0) {
                messages = buildRetryMessages(baseMessages, parseErrors, null);
                continue;
            }
            throw modelError("The model's answer was not readable as JSON.");
        }
        if (token !== roundToken) return { cancelled: true };
        if (index === 0 && isUrgentReply(raw)) return { urgent: true };

        const result = validateSeatReply(raw, sources, { requireUrgent: index === 0 });
        if (result.ok) return { reply: result.value };

        if (attempt === 0) {
            messages = buildRetryMessages(
                baseMessages,
                result.errors,
                raw,
                "picks_up must be copied word-for-word from the words already on the table. Do not paraphrase it, and do not add quotation marks.",
            );
            continue;
        }

        if (isQuoteOnlyFailure(result)) {
            // The reply itself is fine, but the quote could not be verified.
            // Show it without a quote mark instead of showing a false quote.
            return {
                reply: {
                    says: raw.says.trim(),
                    picks_up: "",
                    asks: raw.asks.trim(),
                    urgent: raw.urgent === true,
                    quote: null,
                },
            };
        }
        throw modelError(formatIssues(result.errors));
    }
    throw modelError("The model did not return a usable reply.");
}

async function askJsonValidated(messages, validate, retryExtra = "") {
    let current = messages;
    for (let attempt = 0; attempt < 2; attempt += 1) {
        let raw;
        try {
            raw = await chatJson(TEXT_MODEL, current, { signal: controller.signal });
        } catch (error) {
            if (!isShapeError(error)) throw error;
            const parseErrors = [{
                code: "bad_json",
                message: "The reply was not valid JSON. Return one JSON object only, with no markdown or extra text.",
            }];
            if (attempt === 0) {
                current = buildRetryMessages(messages, parseErrors, null);
                continue;
            }
            throw modelError("The model's answer was not readable as JSON.");
        }
        const result = validate(raw);
        if (result.ok) return result.value;
        if (attempt === 0) {
            current = buildRetryMessages(messages, result.errors, raw, retryExtra);
            continue;
        }
        throw modelError(formatIssues(result.errors));
    }
    throw modelError("The model did not return a usable reply.");
}

async function runSeats(startIndex) {
    const token = roundToken;
    state.error = null;
    state.stage = "seats";
    stopAudio({ clearNote: true });

    for (let index = startIndex; index < SEATS.length; index += 1) {
        if (token !== roundToken || state.screen !== "round") return;
        const checking = index === 0;
        state.seats[index].status = checking ? "checking" : "thinking";
        state.busy = {
            kind: "seat",
            seatIndex: index,
            label: checking
                ? "Seat 1 of 4 · Checking your question before the table opens…"
                : `Seat ${index + 1} of 4 · ${SEATS[index].name} is answering…`,
        };
        render({ focus: "#round-status", preventScroll: true });
        announce(state.busy.label);

        try {
            const result = await askSeat(index, token);
            if (token !== roundToken || state.screen !== "round") return;
            if (result.urgent) {
                state.urgent = true;
                state.stage = "idle";
                state.busy = null;
                state.error = null;
                state.seats = [];
                stopAudio({ clearNote: true });
                render({ focus: "#urgent-heading" });
                return;
            }
            state.seats[index] = { ...state.seats[index], status: "done", reply: result.reply };
        } catch (error) {
            if (token !== roundToken || state.screen !== "round" || isAbortError(error)) return;
            state.seats[index].status = "paused";
            state.busy = null;
            state.error = errorState("seat", error, { seatIndex: index });
            render({ focus: "#retry-button" });
            return;
        }
    }

    if (token !== roundToken || state.screen !== "round") return;
    state.busy = null;
    state.stage = "followup";
    state.followUpDraft = { seatIndex: null, answer: "" };
    render({ focus: "#followup-heading" });
    announce("All four seats have spoken. You can answer one question below, or skip to the closing card.");
}

async function runSummary() {
    if (state.screen !== "round") return;
    const token = roundToken;
    state.error = null;
    state.stage = "closing";
    state.followUpDone = true;
    state.busy = { kind: "summary", label: "The table is gathering the closing card…" };
    stopAudio({ clearNote: true });
    render({ focus: "#round-status", preventScroll: true });
    announce(state.busy.label);

    try {
        const replies = state.seats.map((seat) => seat.reply);
        const followUps = [];
        state.seats.forEach((seat, index) => {
            if (seat.followUp) followUps.push({ seatIndex: index, answer: seat.followUp.answer, says: seat.followUp.says });
        });
        const messages = buildSummaryMessages({
            concern: state.concern,
            known: state.known,
            replies,
            followUps,
        });
        const value = await askJsonValidated(
            messages,
            validateSummary,
            "agree, split, and tonight must all be non-empty sentences.",
        );
        if (token !== roundToken || state.screen !== "round") return;
        state.closing = value;
        state.busy = null;
        state.stage = "closed";
        render({ focus: "#closing-heading" });
        announce("The closing card is ready below the table.");
    } catch (error) {
        if (token !== roundToken || state.screen !== "round" || isAbortError(error)) return;
        state.busy = null;
        state.error = errorState("summary", error);
        render({ focus: "#retry-button" });
    }
}

async function submitFollowUp(seatIndex, answer) {
    if (state.busy || state.screen !== "round") return;
    // The answer gets the same check as the first question before anything is sent.
    if (containsUrgentLanguage(answer)) {
        stopAudio({ clearNote: true });
        state.urgent = true;
        state.stage = "idle";
        state.error = null;
        render({ focus: "#urgent-heading" });
        return;
    }
    if (needsSupportNote(answer)) state.supportNote = true;
    const token = roundToken;
    state.error = null;
    state.stage = "followup";
    state.followUpDraft = { seatIndex, answer };
    state.pendingFollowUp = { seatIndex, answer };
    state.busy = {
        kind: "followup",
        seatIndex,
        label: `Seat ${seatIndex + 1} · ${SEATS[seatIndex].name} is answering you…`,
    };
    stopAudio({ clearNote: true });
    render({ focus: "#round-status", preventScroll: true });
    announce(state.busy.label);

    let value;
    try {
        const replies = state.seats.map((seat) => seat.reply);
        const messages = buildFollowUpMessages({
            seatIndex,
            concern: state.concern,
            known: state.known,
            replies,
            answer,
        });
        value = await askJsonValidated(
            messages,
            validateFollowUp,
            "Reply with a short says field of 60 words or fewer. Answer what I actually said.",
        );
    } catch (error) {
        if (token !== roundToken || state.screen !== "round" || isAbortError(error)) return;
        state.busy = null;
        state.error = errorState("followup", error, { seatIndex });
        render({ focus: "#retry-button" });
        return;
    }

    if (token !== roundToken || state.screen !== "round") return;
    state.seats[seatIndex].followUp = { answer, says: value.says };
    state.followUpDone = true;
    state.pendingFollowUp = null;
    state.followUpDraft = { seatIndex: null, answer: "" };
    state.busy = null;
    runSummary();
}

function skipFollowUp() {
    if (state.screen !== "round" || state.busy || state.error || state.stage !== "followup" || state.followUpDone) return;
    state.followUpDone = true;
    state.pendingFollowUp = null;
    state.followUpDraft = { seatIndex: null, answer: "" };
    runSummary();
}

function retryFailed() {
    if (state.busy || !state.error) return;
    const error = state.error;
    if (error.kind === "seat" && Number.isInteger(error.seatIndex)) {
        runSeats(error.seatIndex);
    } else if (error.kind === "followup" && state.pendingFollowUp) {
        submitFollowUp(state.pendingFollowUp.seatIndex, state.pendingFollowUp.answer);
    } else if (error.kind === "summary") {
        runSummary();
    }
}

// ---------------------------------------------------------------------------
// Connect status and event handling
// ---------------------------------------------------------------------------

function updateConnectUI(connected = signedIn()) {
    document.querySelectorAll("[data-connect-start]").forEach((button) => {
        const label = connected ? (button.dataset.labelSigned || SIGNED_LABEL) : SIGNED_OUT_LABEL;
        if (button.textContent !== label) button.textContent = label;
        if (button.disabled !== !connected) button.disabled = !connected;
    });
    const hint = document.getElementById("home-connect-hint");
    if (hint) hint.hidden = Boolean(connected);
}

function setFieldError(fieldId, errorId, message) {
    const input = document.getElementById(fieldId);
    if (input) {
        if (message) input.setAttribute("aria-invalid", "true");
        else input.removeAttribute("aria-invalid");
    }
    setText(errorId, message);
}

function clearFieldError(fieldId) {
    const errorId = fieldId === "followup-answer" ? "answer-error" : `${fieldId}-error`;
    setFieldError(fieldId, errorId, "");
}

function handleComposeSubmit(form) {
    if (state.busy) return;
    const concernEl = form.querySelector("#concern");
    const knownEl = form.querySelector("#known");
    const concernRaw = concernEl ? concernEl.value : "";
    const knownRaw = knownEl ? knownEl.value : "";
    state.composeDraft = { concern: concernRaw, known: knownRaw };

    const concernCheck = validateConcern(concernRaw);
    const knownCheck = validateKnown(knownRaw);
    setFieldError("concern", "concern-error", concernCheck.ok ? "" : concernCheck.message);
    setFieldError("known", "known-error", knownCheck.ok ? "" : knownCheck.message);

    if (!concernCheck.ok || !knownCheck.ok) {
        if (!concernCheck.ok) concernEl?.focus();
        else knownEl?.focus();
        announce([concernCheck.message, knownCheck.message].filter(Boolean).join(" "));
        return;
    }
    beginLive(concernCheck.value, knownCheck.value);
}

function handleFollowUpSubmit(form) {
    if (state.screen !== "round" || state.busy || state.error || state.followUpDone) return;
    const choiceInputs = Array.from(form.querySelectorAll('input[name="followup-seat"]'));
    const selected = choiceInputs.find((input) => input.checked);
    const seatIndex = selected ? Number(selected.value) : NaN;
    const validSeat = Number.isInteger(seatIndex) && seatIndex >= 0 && seatIndex < SEATS.length;
    const answerEl = form.querySelector("#followup-answer");
    const answerRaw = answerEl ? answerEl.value : "";
    const answerCheck = validateAnswer(answerRaw);
    const choiceError = validSeat ? "" : "Choose one of the four questions first.";
    const answerError = answerCheck.ok ? "" : answerCheck.message;

    setText("followup-choice-error", choiceError);
    choiceInputs.forEach((input) => {
        if (validSeat) input.removeAttribute("aria-invalid");
        else input.setAttribute("aria-invalid", "true");
    });
    if (answerEl) {
        if (answerError) answerEl.setAttribute("aria-invalid", "true");
        else answerEl.removeAttribute("aria-invalid");
    }
    setText("answer-error", answerError);

    if (choiceError || answerError) {
        if (!validSeat) choiceInputs[0]?.focus();
        else answerEl?.focus();
        announce([choiceError, answerError].filter(Boolean).join(" "));
        return;
    }
    submitFollowUp(seatIndex, answerCheck.value);
}

function handleClick(event) {
    const target = event.target instanceof Element ? event.target.closest("button, [data-action]") : null;
    if (!target) return;
    const action = target.dataset.action;
    if (!action) return;

    if (action === "connect-start") {
        if (target.disabled) return;
        if (!signedIn()) {
            updateConnectUI();
            announce("Connect at the top right first.");
            return;
        }
        openCompose();
        return;
    }
    if (action === "show-example") {
        openExample();
        return;
    }
    if (action === "back-home" || action === "start-over") {
        if (state.busy) return;
        goHome();
        return;
    }
    if (action === "retry") {
        retryFailed();
        return;
    }
    if (action === "skip-followup") {
        skipFollowUp();
        return;
    }
    if (action === "ask-another") {
        if (state.busy) return;
        openCompose();
        return;
    }
    if (action === "listen") {
        if (state.screen !== "round" || state.busy || audio.active) return;
        const key = target.dataset.audioKey;
        const track = audioTracks().find((item) => item.key === key);
        if (track) playTracks([track]);
        return;
    }
    if (action === "play-all") {
        if (state.screen !== "round") return;
        if (audio.active) {
            // A quick second click is a double-click, not a request to stop.
            if (performance.now() - audio.startedAt < 350) return;
            stopAudio();
            audio.note = "Audio stopped.";
            audio.noteKind = "info";
            updateAudioUI();
            announce("Audio stopped.");
            return;
        }
        if (state.busy) return;
        playTracks(audioTracks());
    }
}

function handleInput(event) {
    const target = event.target;
    if (!(target instanceof HTMLElement)) return;
    if (target.id === "concern") {
        updateCount("concern-count", target.value.length, MAX_CONCERN);
        clearFieldError("concern");
    } else if (target.id === "known") {
        updateCount("known-count", target.value.length, MAX_KNOWN);
        clearFieldError("known");
    } else if (target.id === "followup-answer") {
        updateCount("answer-count", target.value.length, MAX_ANSWER);
        clearFieldError("followup-answer");
    }
}

function handleChange(event) {
    const target = event.target;
    if (target instanceof HTMLInputElement && target.name === "followup-seat") {
        const form = target.closest("form");
        setText("followup-choice-error", "");
        form?.querySelectorAll('input[name="followup-seat"]').forEach((input) => input.removeAttribute("aria-invalid"));
    }
}

function init() {
    const main = document.getElementById("main");
    if (!main) return;

    main.addEventListener("click", handleClick);
    main.addEventListener("input", handleInput);
    main.addEventListener("change", handleChange);
    main.addEventListener("submit", (event) => {
        const form = event.target instanceof Element ? event.target.closest("form") : null;
        if (!form) return;
        event.preventDefault();
        if (form.dataset.form === "compose") handleComposeSubmit(form);
        else if (form.dataset.form === "followup") handleFollowUpSubmit(form);
    });

    window.setInterval(() => updateConnectUI(), 400);
    window.addEventListener("focus", () => updateConnectUI());
    document.addEventListener("change", () => updateConnectUI(), true);
    ["polli-connect-change", "polli-auth-change", "polli:connect-change", "polli:auth-change"].forEach((name) => {
        document.addEventListener(name, () => updateConnectUI());
    });
    window.addEventListener("pagehide", () => {
        controller.abort();
        stopAudio({ clearNote: true });
        revokeAllAudio();
    });

    render();
}

init();
