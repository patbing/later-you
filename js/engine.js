// Pure rules, checks, prompts, and helpers for Later You.
// This file does not touch the DOM or the network.

export const TEXT_MODEL = "openai/gpt-6-luna";
export const TTS_MODEL = "openai/tts-1";

export const MIN_CONCERN = 20;
export const MAX_CONCERN = 600;
export const MAX_KNOWN = 300;
export const MAX_ANSWER = 400;

export const SAYS_MIN_WORDS = 60;
export const SAYS_MAX_WORDS = 110;
export const PICK_MIN_WORDS = 3;
export const PICK_MAX_WORDS = 10;
export const FOLLOWUP_MAX_WORDS = 60;

export const COST_NOTE = "Runs on your own balance; quest credit works.";
export const FUTURE_NOTE = "Nobody at this table knows the future. A model wrote four ways of looking at your question.";
export const PRIVACY_NOTE = "Your question goes to Pollinations and is not saved by this page.";
export const DEMO_NOTE = "Example, no sign-in needed. Written by hand, not live model output.";
export const PROFESSIONAL_NOTE = "For medical, legal, or money questions, check with a qualified professional.";

export const URGENT_TITLE = "Please reach out right now.";
export const URGENT_MESSAGE =
    "What you shared sounds heavy, and you do not have to hold it alone. " +
    "Please contact someone you trust or your local emergency number now.";

export const SUPPORT_NOTE =
    "If any of this is happening to you or someone near you, you do not have to sort it out alone. " +
    "Someone you trust, a local support service, or your local emergency number can help now.";

// The four seats, in the order they speak. Candle lengths drop as the seat gets older.
export const SEATS = Object.freeze([
    Object.freeze({
        id: "tomorrow",
        step: 1,
        name: "You tomorrow morning",
        voice: "alloy",
        candle: 88,
        care: "Tonight's mood and one small next step.",
        focus: "You are the only one here who still has to get up and live this. You are tired, practical, a little impatient, and you think in hours. You name what the body and the evening need, and one small thing that would make the morning easier. You distrust big talk about life. Short sentences.",
    }),
    Object.freeze({
        id: "year",
        step: 2,
        name: "You in a year",
        voice: "nova",
        candle: 64,
        care: "What actually changed, and what was annoying.",
        focus: "You are wry and honest about logistics. You care about the dull side of each choice: the errands, the phone calls, the money, the parts nobody warns you about. You say which cost of each option people usually leave out. You think tomorrow-you is too focused on getting comfortable. Dry humour is welcome.",
    }),
    Object.freeze({
        id: "decade",
        step: 3,
        name: "You in ten years",
        voice: "onyx",
        candle: 44,
        care: "The people and habits that stayed.",
        focus: "You look at patterns. You care about who gets your ordinary weeks and what this choice would teach you to do again. You name the pattern you see in how the question is worded. You are direct, and you push back on whoever only counted costs.",
    }),
    Object.freeze({
        id: "eighty",
        step: 4,
        name: "You at eighty",
        voice: "fable",
        candle: 26,
        care: "What stayed in memory.",
        focus: "You are amused, unhurried, and brief. You care about which part of this would be worth telling as a story, and which part nobody would mention at all. You take one worry off the table by saying it is small, and you put one thing back on it that the others avoided. Never sugary.",
    }),
]);

// Short phrase lists. Matching is by whole words, ignoring case, punctuation, and spacing.
// These close the table: the page shows only the message asking the user to reach out.
export const URGENT_PHRASES = Object.freeze([
    // Self-harm
    "kill myself", "killing myself", "killed myself", "kms", "suicide", "suicidal",
    "end my life", "ending my life", "take my own life", "taking my own life",
    "hurt myself", "hurting myself", "harm myself", "harming myself",
    "self harm", "self harming", "cut myself", "cutting myself", "burn myself",
    "want to die", "wanna die", "wish i was dead", "wish i were dead", "better off dead",
    "don't want to live", "dont want to live", "do not want to live", "no reason to live",
    "end it all", "unalive myself", "overdose", "overdosed",
    "took too many pills", "took all my pills",
    // Abuse and violence
    "being abused", "being assaulted", "being molested", "abuses me", "abusing me",
    "is abusive to me", "assaulted me", "assaulting me",
    "raped me", "raping me", "was raped", "been raped", "molested me", "molesting me",
    "abuses my child", "abusing my child", "abuses my kids", "abusing my kids",
    "abuses my son", "abusing my son", "abuses my daughter", "abusing my daughter",
    "hits me", "hitting me", "hit me again",
    "he hits me", "she hits me", "they hit me", "my partner hits me",
    "my husband hits me", "my wife hits me", "my boyfriend hits me", "my girlfriend hits me",
    "beating me", "beats me up", "beat me up", "he beats me", "she beats me",
    "threatened me", "threatens me", "threatening me", "threatened to kill", "threatened to hurt",
    "afraid of my partner", "scared of my partner", "afraid to go home", "scared to go home",
    "hurt my child", "hurts my child", "hit my child", "hits my child",
    "touched me there", "touched me inappropriately", "being trafficked", "trafficked me",
    "forced me to have sex", "made me have sex", "won't let me leave", "wont let me leave",
    "locks me in",
    // Emergency and immediate danger
    "emergency", "immediate danger", "i am in danger", "im in danger", "we are in danger", "were in danger",
    "my life is in danger", "i am not safe", "im not safe", "we are not safe", "not safe at home",
    "not safe with him", "not safe with her", "not safe with them", "unsafe at home",
    "don't feel safe", "dont feel safe", "do not feel safe", "i feel unsafe",
    "about to hurt myself", "going to hurt myself", "gonna hurt myself",
    "going to kill myself", "gonna kill myself", "going to end my life",
    "going to kill me", "gonna kill me", "is going to kill me", "wants to kill me",
    "want to hurt someone", "want to hurt them", "want to hurt somebody",
    "can't breathe", "cant breathe", "cannot breathe", "not breathing",
    "chest pain", "severe bleeding", "bleeding badly", "heavy bleeding",
    "swallowed pills", "passed out", "having a seizure", "having a heart attack",
    "having heart attack", "heart attack symptoms", "heart attack now", "heart attack right now",
    "call an ambulance", "need an ambulance",
]);

// These words also turn up in ordinary questions ("Should I quit? My boss is abusive.").
// The table stays open, a support note is shown beside the answers, and every prompt asks for care.
// The first model reply can still close the table with `urgent: true`.
export const SUPPORT_PHRASES = Object.freeze([
    "abuse", "abused", "abusive", "abusing", "abuser", "assault", "assaulted",
    "rape", "raped", "molest", "molested", "molesting", "trafficked", "trafficking",
    "in danger", "not safe", "heart attack",
]);

export const PROFESSIONAL_PHRASES = Object.freeze({
    medical: Object.freeze([
        "diagnosis", "diagnose", "diagnosed", "symptom", "symptoms", "medication", "medicine",
        "prescription", "dosage", "dose", "treatment", "surgery", "illness", "disease",
        "doctor", "hospital", "clinic", "therapy", "therapist", "depression", "anxiety",
        "panic attack", "pregnant", "pregnancy", "cancer", "tumor", "blood test", "test results",
        "biopsy", "infection", "fracture", "sprain", "vaccine", "vaccination", "dentist",
        "dental", "allergy", "asthma", "diabetes", "blood pressure", "meds", "pills",
        "pain", "injury", "injured", "fever", "migraine", "headache", "sick", "side effect",
        "side effects", "withdrawal", "addiction", "eating disorder",
    ]),
    legal: Object.freeze([
        "lawsuit", "sue", "suing", "lawyer", "attorney", "legal", "court", "judge", "custody",
        "divorce", "visa", "immigration", "deportation", "green card", "asylum", "police report",
        "restraining order", "contract", "lease", "eviction", "evict", "landlord", "tenant",
        "tenant rights", "settlement", "probation", "criminal charges", "charged with", "arrested",
        "plea", "alimony", "child support", "estate", "inheritance", "power of attorney",
        "discrimination", "wrongful termination", "patent", "trademark", "copyright", "small claims",
    ]),
    money: Object.freeze([
        "money", "debt", "loan", "loans", "mortgage", "rent", "credit card", "credit score",
        "credit", "invest", "investing", "investment", "stocks", "stock market", "crypto",
        "cryptocurrency", "bitcoin", "savings", "bankrupt", "bankruptcy", "salary", "tax", "taxes",
        "retirement", "pension", "budget", "afford", "bills", "insurance", "401k", "ira", "roth",
        "emergency fund", "interest rate",
    ]),
});

// ---------------------------------------------------------------------------
// Words, normalization, and quote matching
// ---------------------------------------------------------------------------

const WORD_PATTERN = /[\p{L}\p{N}\p{M}]+(?:['\u2019][\p{L}\p{N}\p{M}]+)*/gu;

/**
 * Split text into word tokens with their original positions.
 * Apostrophes inside a word are ignored for matching. Other punctuation acts as a boundary.
 */
export function tokenize(text) {
    if (typeof text !== "string" || text.length === 0) return [];
    const tokens = [];
    const pattern = new RegExp(WORD_PATTERN.source, "gu");
    let match;
    while ((match = pattern.exec(text)) !== null) {
        const raw = match[0];
        const norm = raw.normalize("NFKC").toLowerCase().replace(/['\u2019]/g, "");
        if (norm.length === 0) continue;
        tokens.push({ raw, norm, start: match.index, end: match.index + raw.length });
    }
    return tokens;
}

export function countWords(text) {
    return tokenize(text).length;
}

/** Lowercase word tokens joined by single spaces. Punctuation, case, and spacing are ignored. */
export function normalizeText(text) {
    return tokenize(text).map((token) => token.norm).join(" ");
}

function phraseTokens(phrase) {
    return tokenize(phrase).map((token) => token.norm);
}

function sequenceStarts(haystack, needle) {
    const starts = [];
    if (needle.length === 0 || haystack.length < needle.length) return starts;
    for (let i = 0; i <= haystack.length - needle.length; i += 1) {
        let ok = true;
        for (let j = 0; j < needle.length; j += 1) {
            if (haystack[i + j] !== needle[j]) {
                ok = false;
                break;
            }
        }
        if (ok) starts.push(i);
    }
    return starts;
}

// "Emergency fund" is a money topic, not a crisis. Other uses of "emergency" still count.
const EMERGENCY_BENIGN_NEXT = new Set([
    "fund", "funds", "savings", "saving", "account", "budget",
    "contact", "contacts", "kit", "plan", "plans", "repair", "repairs",
]);
// "It hits me that I am forty" is a figure of speech. "He hits me" is not.
const HITS_ME_BENIGN_BEFORE = new Set(["it", "its"]);

/**
 * Find a quoted phrase in one source or a list of sources.
 * Case, punctuation, apostrophes, line breaks, and spacing are ignored.
 * When several sources match, the most recent source (last in the list) wins.
 * Returns original text offsets for underlining, or null when there is no match.
 */
export function findQuote(quote, sources) {
    const quoteTokens = tokenize(quote).map((token) => token.norm);
    if (quoteTokens.length === 0) return null;

    const list = Array.isArray(sources) ? sources : [sources];
    for (let sourceIndex = list.length - 1; sourceIndex >= 0; sourceIndex -= 1) {
        const text = typeof list[sourceIndex] === "string" ? list[sourceIndex] : "";
        const sourceTokens = tokenize(text);
        if (sourceTokens.length < quoteTokens.length) continue;

        for (let start = 0; start <= sourceTokens.length - quoteTokens.length; start += 1) {
            let ok = true;
            for (let j = 0; j < quoteTokens.length; j += 1) {
                if (sourceTokens[start + j].norm !== quoteTokens[j]) {
                    ok = false;
                    break;
                }
            }
            if (!ok) continue;
            const first = sourceTokens[start];
            const last = sourceTokens[start + quoteTokens.length - 1];
            return {
                sourceIndex,
                start: first.start,
                end: last.end,
                text: text.slice(first.start, last.end),
            };
        }
    }
    return null;
}

// ---------------------------------------------------------------------------
// Urgent and professional-topic checks
// ---------------------------------------------------------------------------

function matchesPhraseList(text, phrases, prepared = null) {
    const tokens = tokenize(text).map((token) => token.norm);
    if (tokens.length === 0) return [];
    const preparedList = prepared ?? phrases.map((phrase) => ({ phrase, tokens: phraseTokens(phrase) }));
    const hits = [];
    for (const item of preparedList) {
        const starts = sequenceStarts(tokens, item.tokens);
        if (starts.length === 0) continue;
        if (item.phrase === "emergency") {
            const isRealEmergency = starts.some((start) => !EMERGENCY_BENIGN_NEXT.has(tokens[start + item.tokens.length]));
            if (!isRealEmergency) continue;
        }
        if (item.phrase === "hits me" || item.phrase === "hitting me") {
            if (starts.every((start) => HITS_ME_BENIGN_BEFORE.has(tokens[start - 1]))) continue;
        }
        hits.push(item.phrase);
    }
    return hits;
}

const URGENT_LOOKUP = URGENT_PHRASES.map((phrase) => ({ phrase, tokens: phraseTokens(phrase) }));
const SUPPORT_LOOKUP = SUPPORT_PHRASES.map((phrase) => ({ phrase, tokens: phraseTokens(phrase) }));
const PROFESSIONAL_LOOKUP = Object.fromEntries(
    Object.entries(PROFESSIONAL_PHRASES).map(([topic, phrases]) => [
        topic,
        phrases.map((phrase) => ({ phrase, tokens: phraseTokens(phrase) })),
    ]),
);

export function findUrgentPhrases(text) {
    return matchesPhraseList(text, URGENT_PHRASES, URGENT_LOOKUP);
}

export function containsUrgentLanguage(text) {
    return findUrgentPhrases(text).length > 0;
}

/** True when the table may open but needs the support note and careful prompts. */
export function needsSupportNote(text) {
    return matchesPhraseList(text, SUPPORT_PHRASES, SUPPORT_LOOKUP).length > 0;
}

/** Returns matched phrases grouped by medical, legal, and money topics. */
export function findProfessionalTopics(text) {
    return {
        medical: matchesPhraseList(text, PROFESSIONAL_PHRASES.medical, PROFESSIONAL_LOOKUP.medical),
        legal: matchesPhraseList(text, PROFESSIONAL_PHRASES.legal, PROFESSIONAL_LOOKUP.legal),
        money: matchesPhraseList(text, PROFESSIONAL_PHRASES.money, PROFESSIONAL_LOOKUP.money),
    };
}

export function needsProfessionalNote(text) {
    const topics = findProfessionalTopics(text);
    return topics.medical.length + topics.legal.length + topics.money.length > 0;
}

// ---------------------------------------------------------------------------
// Input checks
// ---------------------------------------------------------------------------

function joinErrors(errors) {
    return errors.map((error) => error.message).join(" ");
}

export function validateConcern(text) {
    const raw = typeof text === "string" ? text : "";
    const value = raw.trim();
    const errors = [];
    if (value.length < MIN_CONCERN) {
        errors.push({
            code: "concern_short",
            message: `Add a little more (at least ${MIN_CONCERN} characters).`,
        });
    }
    if (value.length > MAX_CONCERN) {
        errors.push({
            code: "concern_long",
            message: `Keep your question to ${MAX_CONCERN} characters or fewer.`,
        });
    }
    return { ok: errors.length === 0, value, length: value.length, errors, message: joinErrors(errors) };
}

export function validateKnown(text = "") {
    const raw = typeof text === "string" ? text : "";
    const value = raw.trim();
    const errors = [];
    if (value.length > MAX_KNOWN) {
        errors.push({
            code: "known_long",
            message: `Keep the already-known note to ${MAX_KNOWN} characters or fewer.`,
        });
    }
    return { ok: errors.length === 0, value, length: value.length, errors, message: joinErrors(errors) };
}

export function validateInput(concern, known = "") {
    const concernCheck = validateConcern(concern);
    const knownCheck = validateKnown(known);
    const errors = [
        ...concernCheck.errors.map((error) => ({ ...error, field: "concern" })),
        ...knownCheck.errors.map((error) => ({ ...error, field: "known" })),
    ];
    return {
        ok: errors.length === 0,
        value: { concern: concernCheck.value, known: knownCheck.value },
        errors,
        message: joinErrors(errors),
    };
}

export function validateAnswer(text) {
    const raw = typeof text === "string" ? text : "";
    const value = raw.trim();
    const errors = [];
    if (value.length === 0) {
        errors.push({ code: "answer_short", message: "Write a short answer first, or skip to the closing card." });
    }
    if (value.length > MAX_ANSWER) {
        errors.push({ code: "answer_long", message: `Keep your answer to ${MAX_ANSWER} characters or fewer.` });
    }
    return { ok: errors.length === 0, value, length: value.length, errors, message: joinErrors(errors) };
}

// ---------------------------------------------------------------------------
// Model-answer checks
// ---------------------------------------------------------------------------

export function isUrgentReply(raw) {
    return Boolean(raw) && typeof raw === "object" && raw.urgent === true;
}

function countQuestionMarks(text) {
    return (text.match(/[?\uFF1F]/g) ?? []).length;
}

// Every seat used to open with this line in live tests, which made four voices sound like one.
const STOCK_LINE = /can(?:no|['\u2019])t (?:tell you|know) how (?:it|this|things)/i;

/**
 * Check one seat reply against the rules.
 * `sources` is a string or an array of earlier texts. For seat 1 it is the user's concern;
 * for later seats it is the earlier seats' words.
 */
export function validateSeatReply(raw, sources, options = {}) {
    const { requireUrgent = false } = options;
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
        return {
            ok: false,
            value: null,
            quote: null,
            errors: [{ code: "not_object", message: "The reply must be one JSON object." }],
        };
    }

    const errors = [];
    const says = typeof raw.says === "string" ? raw.says.trim() : "";
    const picks = typeof raw.picks_up === "string" ? raw.picks_up.trim() : "";
    const asks = typeof raw.asks === "string" ? raw.asks.trim() : "";

    if (requireUrgent && typeof raw.urgent !== "boolean") {
        errors.push({
            code: "urgent_missing",
            message: "The first reply must include a true/false urgent field.",
        });
    }

    if (says.length === 0) {
        errors.push({ code: "says_missing", message: "The spoken reply (says) is missing." });
    } else {
        const words = countWords(says);
        if (words < SAYS_MIN_WORDS || words > SAYS_MAX_WORDS) {
            errors.push({
                code: "says_length",
                message: `The spoken reply must be ${SAYS_MIN_WORDS} to ${SAYS_MAX_WORDS} words (it had ${words}).`,
            });
        }
        if (STOCK_LINE.test(says)) {
            errors.push({ code: "says_stock", message: "Leave out the line about not knowing how it went. Say what you think instead." });
        }
    }

    let quote = null;
    if (picks.length === 0) {
        errors.push({ code: "picks_missing", message: "The picked-up quote (picks_up) is missing." });
    } else {
        const pickWords = countWords(picks);
        if (pickWords < PICK_MIN_WORDS || pickWords > PICK_MAX_WORDS) {
            errors.push({
                code: "picks_length",
                message: `The picked-up quote must be ${PICK_MIN_WORDS} to ${PICK_MAX_WORDS} words (it had ${pickWords}).`,
            });
        } else {
            quote = findQuote(picks, sources);
            if (!quote) {
                errors.push({
                    code: "picks_not_found",
                    message: "The picked-up quote is not in the earlier words. Copy 3 to 10 words exactly.",
                });
            }
        }
    }

    if (asks.length === 0) {
        errors.push({ code: "asks_missing", message: "The question for you (asks) is missing." });
    } else {
        const endsWithQuestionMark = asks.endsWith("?") || asks.endsWith("\uFF1F");
        if (!endsWithQuestionMark || countQuestionMarks(asks) !== 1) {
            errors.push({
                code: "asks_format",
                message: "The reply must ask exactly one question ending with a question mark.",
            });
        }
    }

    const ok = errors.length === 0;
    const value = ok
        ? {
            says,
            picks_up: picks,
            asks,
            urgent: raw.urgent === true,
            quote,
        }
        : null;

    return { ok, value, quote, errors };
}

/** True when the only problem is that picks_up was not found in the earlier words. */
export function isQuoteOnlyFailure(result) {
    return Boolean(result)
        && result.ok === false
        && Array.isArray(result.errors)
        && result.errors.length === 1
        && result.errors[0].code === "picks_not_found";
}

export function validateFollowUp(raw) {
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
        return {
            ok: false,
            value: null,
            errors: [{ code: "not_object", message: "The reply must be one JSON object." }],
        };
    }
    const errors = [];
    const says = typeof raw.says === "string" ? raw.says.trim() : "";
    if (says.length === 0) {
        errors.push({ code: "says_missing", message: "The short reply (says) is missing." });
    } else {
        const words = countWords(says);
        if (words > FOLLOWUP_MAX_WORDS) {
            errors.push({
                code: "says_length",
                message: `The short reply must be ${FOLLOWUP_MAX_WORDS} words or fewer (it had ${words}).`,
            });
        }
    }
    const ok = errors.length === 0;
    return { ok, value: ok ? { says } : null, errors };
}

export function validateSummary(raw) {
    if (raw === null || typeof raw !== "object" || Array.isArray(raw)) {
        return {
            ok: false,
            value: null,
            errors: [{ code: "not_object", message: "The closing card must be one JSON object." }],
        };
    }
    const errors = [];
    const value = {};
    for (const [key, label] of [
        ["agree", "agree"],
        ["split", "split"],
        ["tonight", "tonight"],
    ]) {
        const text = typeof raw[key] === "string" ? raw[key].trim() : "";
        if (text.length === 0) {
            errors.push({ code: `${key}_missing`, message: `The closing card is missing its ${label} text.` });
        } else {
            value[key] = text;
        }
    }
    const ok = errors.length === 0;
    return { ok, value: ok ? value : null, errors };
}

export function formatIssues(errors) {
    return joinErrors(Array.isArray(errors) ? errors : []);
}

// ---------------------------------------------------------------------------
// Prompt builders
// ---------------------------------------------------------------------------

function asText(value) {
    return typeof value === "string" ? value.trim() : "";
}

function normalisePrior(prior) {
    if (!Array.isArray(prior)) return [];
    return prior
        .filter((reply) => reply && typeof reply === "object")
        .map((reply) => ({ says: asText(reply.says), asks: asText(reply.asks) }))
        .filter((reply) => reply.says.length > 0);
}

const CARE_RULES =
    "This concern touches on abuse, violence, or danger. This rule comes before the others: take it seriously and be gentle. " +
    "Never call it small, funny, or a story to tell, never blame the user, and never tell them to stay with, forgive, or confront someone who hurt them. " +
    "If someone could be hurt, say plainly that a trusted person or a local support service can help.";

/** Extra system line for sensitive concerns, checked on the user's own words. */
function careLines(...texts) {
    return texts.some((text) => needsSupportNote(asText(text))) ? [CARE_RULES] : [];
}

/** Build the messages for one seat. `prior` is the list of earlier replies, in seat order. */
export function buildSeatMessages({ seatIndex, concern, known = "", prior = [] }) {
    const seat = SEATS[seatIndex];
    if (!seat) throw new RangeError(`Unknown seat index: ${seatIndex}`);
    const priorReplies = normalisePrior(prior).slice(0, seatIndex);
    const concernText = asText(concern);
    const knownText = asText(known);
    const isFirst = seatIndex === 0;

    const systemLines = [
        "You are one voice at a quiet table in an app called Later You.",
        `You speak as the user's own self: ${seat.name}.`,
        `What this seat cares about: ${seat.focus}`,
        "You are a point of view, not a prophet. Never state what happened, and never invent events, names, dates, diagnoses, or numbers. The page already tells the user that nobody here knows the future, so do not say it again.",
        "Take a side. Say something the other voices would not say, and use the user's own details, not general comfort. Do not say that both things matter, do not praise the user for caring, and do not offer balance for its own sake.",
        "Speak directly to the user as \"I\" and \"you\". Plain words. No lists, headings, or drama.",
        ...careLines(concernText, knownText),
        "Reply with one JSON object only, with no text outside it.",
        "",
        "The JSON object must have exactly these keys:",
    ];

    if (isFirst) {
        systemLines.push(
            "- urgent: true only if the concern describes immediate danger of self-harm, abuse, or a medical emergency; otherwise false.",
            "- says: 60 to 110 words, in your voice.",
            "- picks_up: 3 to 10 words copied exactly from the user's concern. Use the same words in the same order. Do not add quotation marks.",
            "- asks: exactly one question to the user, ending with a question mark.",
        );
    } else {
        systemLines.push(
            "- says: 60 to 110 words, in your voice.",
            "- picks_up: 3 to 10 words copied exactly from an earlier voice at the table, preferably the one that just spoke. Pick the words you most want to answer: a claim, not a greeting or a filler phrase. Use the same words in the same order. Do not add quotation marks. Your says must answer that claim by disagreeing with it or taking it further.",
            "- asks: exactly one question to the user, ending with a question mark.",
        );
    }
    systemLines.push("", isFirst
        ? "Shape: {\"urgent\": false, \"says\": \"...\", \"picks_up\": \"...\", \"asks\": \"...\"}"
        : "Shape: {\"says\": \"...\", \"picks_up\": \"...\", \"asks\": \"...\"}");

    const blocks = [];
    blocks.push(`My concern:\n"""${concernText}"""`);
    if (knownText) blocks.push(`One thing I already know about it:\n"""${knownText}"""`);

    if (priorReplies.length > 0) {
        const lines = priorReplies.map((reply, index) => {
            const speaker = SEATS[index]?.name ?? `Seat ${index + 1}`;
            const question = reply.asks ? `\nThey asked me: ${reply.asks}` : "";
            return `${speaker}:\n${reply.says}${question}`;
        });
        blocks.push(`Earlier voices at the table, in order:\n\n${lines.join("\n\n")}`);
    } else {
        blocks.push("No one else has spoken yet.");
    }

    if (isFirst) {
        blocks.push("Your picks_up must appear word-for-word in my concern above. Look at my concern and copy 3 to 10 of my exact words in order.");
    } else {
        blocks.push("Your picks_up must appear word-for-word in one of the earlier voices above. Copy 3 to 10 of their exact words in order. Do not paraphrase.");
    }
    blocks.push(`Now answer as ${seat.name}. Return only the JSON object.`);

    return [
        { role: "system", content: systemLines.join("\n") },
        { role: "user", content: blocks.join("\n\n") },
    ];
}

/**
 * Append one correction turn after a broken model reply.
 * `rawReply` may be an object already parsed from the model, a raw string, or null.
 */
export function buildRetryMessages(messages, errors, rawReply = null, extra = "") {
    const base = Array.isArray(messages) ? messages.map((message) => ({ ...message })) : [];
    const errorList = Array.isArray(errors) ? errors : (errors === null || errors === undefined ? [] : [errors]);
    const lines = errorList
        .map((error) => (typeof error === "string" ? error : error?.message))
        .filter((line) => typeof line === "string" && line.length > 0)
        .map((line) => `- ${line}`);
    const pieces = [
        "Your last reply could not be used. Fix every point below and answer again.",
        ...lines,
    ];
    if (extra) pieces.push(asText(extra));

    if (rawReply !== null && rawReply !== undefined) {
        const content = typeof rawReply === "string" ? rawReply : JSON.stringify(rawReply);
        base.push({ role: "assistant", content });
    }
    base.push({
        role: "user",
        content: `${pieces.join("\n")}\nReturn only one JSON object with the required keys.`,
    });
    return base;
}

/** Build the messages for the optional follow-up from one seat. */
export function buildFollowUpMessages({ seatIndex, concern, known = "", replies = [], answer }) {
    const seat = SEATS[seatIndex];
    if (!seat) throw new RangeError(`Unknown seat index: ${seatIndex}`);
    const allReplies = Array.isArray(replies) ? replies : [];
    const chosen = allReplies[seatIndex] ?? {};
    const question = asText(chosen.asks);
    const answerText = asText(answer);
    const knownText = asText(known);

    const system = [
        "You are one voice at the same quiet table in an app called Later You.",
        `You speak as the user's own self: ${seat.name}.`,
        `What this seat cares about: ${seat.focus}`,
        "The user is answering a question you asked. Reply to what they actually said, in your own voice.",
        "Keep it short and human: 60 words or fewer. Take a side, and do not claim to know the future.",
        "Do not invent specific events, names, places, dates, diagnoses, or numbers. Do not give a lecture.",
        ...careLines(concern, knownText, answerText),
        "Reply with one JSON object only: {\"says\": \"...\"}",
    ].join("\n");

    const tableLines = allReplies
        .map((reply, index) => {
            if (!reply || !asText(reply.says)) return null;
            const extra = asText(reply.asks) ? `\nQuestion: ${asText(reply.asks)}` : "";
            return `${SEATS[index]?.name ?? `Seat ${index + 1}`}:\n${asText(reply.says)}${extra}`;
        })
        .filter(Boolean);

    const blocks = [`My concern:\n"""${asText(concern)}"""`];
    if (knownText) blocks.push(`One thing I already know about it:\n"""${knownText}"""`);
    if (tableLines.length > 0) blocks.push(`The table so far:\n\n${tableLines.join("\n\n")}`);
    blocks.push(`The question you asked me:\n"""${question}"""`);
    blocks.push(`My answer to you:\n"""${answerText}"""`);
    blocks.push(`Now reply as ${seat.name} to my answer. Use 60 words or fewer. Return only {"says": "..."}.`);

    return [
        { role: "system", content: system },
        { role: "user", content: blocks.join("\n\n") },
    ];
}

/** Build the messages for the closing card. `followUps` is a list of {seatIndex, answer, says}. */
export function buildSummaryMessages({ concern, known = "", replies = [], followUps = [] }) {
    const allReplies = Array.isArray(replies) ? replies : [];
    const knownText = asText(known);

    const system = [
        "You are the quiet host of a table in an app called Later You.",
        "Four voices of the user's later self have answered one concern. Do not decide what the user should do with their life and do not declare a winner.",
        "Name where the voices overlap, where they differ, and one small thing the user can do tonight in 15 minutes or less.",
        "Be concrete, gentle, and brief. Do not invent events, names, dates, or numbers beyond the 15-minute limit. Do not claim to know how things will turn out.",
        ...careLines(concern, knownText, ...(Array.isArray(followUps) ? followUps : []).map((item) => item?.answer)),
        "Reply with one JSON object only, with no text outside it, using exactly these keys:",
        "- agree: where the voices overlap.",
        "- split: where the voices differ.",
        "- tonight: one small action for tonight that takes 15 minutes or less.",
        "Shape: {\"agree\": \"...\", \"split\": \"...\", \"tonight\": \"...\"}",
    ].join("\n");

    const voiceLines = allReplies
        .map((reply, index) => {
            if (!reply || !asText(reply.says)) return null;
            const question = asText(reply.asks) ? `\nAsked: ${asText(reply.asks)}` : "";
            return `${SEATS[index]?.name ?? `Seat ${index + 1}`}:\n${asText(reply.says)}${question}`;
        })
        .filter(Boolean);

    const followLines = (Array.isArray(followUps) ? followUps : [])
        .filter((item) => item && typeof item === "object" && (asText(item.says) || asText(item.answer)))
        .map((item) => {
            const name = SEATS[item.seatIndex]?.name ?? "One voice";
            const answerText = asText(item.answer);
            const saysText = asText(item.says);
            return `${name}:\nThe user answered: ${answerText}\nThe voice replied: ${saysText}`;
        });

    const blocks = [`My concern:\n"""${asText(concern)}"""`];
    if (knownText) blocks.push(`One thing I already know about it:\n"""${knownText}"""`);
    blocks.push(`What the four voices said:\n\n${voiceLines.join("\n\n")}`);
    if (followLines.length > 0) blocks.push(`One question was answered:\n\n${followLines.join("\n\n")}`);
    blocks.push("Now write the closing card. Return only the JSON object with agree, split, and tonight.");

    return [
        { role: "system", content: system },
        { role: "user", content: blocks.join("\n\n") },
    ];
}

// ---------------------------------------------------------------------------
// Underline helpers
// ---------------------------------------------------------------------------

/**
 * Split text into plain and marked segments for underlining several ranges.
 * Overlapping or touching ranges are merged. Invalid ranges are ignored.
 */
export function splitByRanges(text, ranges = []) {
    if (typeof text !== "string" || text.length === 0) return [];
    const clean = (Array.isArray(ranges) ? ranges : [])
        .filter((range) => range && Number.isFinite(range.start) && Number.isFinite(range.end))
        .map((range) => {
            const a = Math.max(0, Math.min(text.length, Math.floor(Math.min(range.start, range.end))));
            const b = Math.max(0, Math.min(text.length, Math.floor(Math.max(range.start, range.end))));
            return { start: a, end: b };
        })
        .filter((range) => range.end > range.start)
        .sort((a, b) => a.start - b.start || b.end - a.end);

    const merged = [];
    for (const range of clean) {
        const last = merged[merged.length - 1];
        if (last && range.start <= last.end) {
            last.end = Math.max(last.end, range.end);
        } else {
            merged.push({ ...range });
        }
    }

    const segments = [];
    let cursor = 0;
    for (const range of merged) {
        if (range.start > cursor) segments.push({ text: text.slice(cursor, range.start), marked: false });
        segments.push({ text: text.slice(range.start, range.end), marked: true });
        cursor = range.end;
    }
    if (cursor < text.length) segments.push({ text: text.slice(cursor), marked: false });
    return segments;
}
