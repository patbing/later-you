import { describe, test } from "node:test";
import assert from "node:assert/strict";

import {
    COST_NOTE,
    PRIVACY_NOTE,
    DEMO_NOTE,
    SEATS,
    URGENT_PHRASES,
    SUPPORT_PHRASES,
    TEXT_MODEL,
    TTS_MODEL,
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
    countWords,
    normalizeText,
    findQuote,
    containsUrgentLanguage,
    findUrgentPhrases,
    findProfessionalTopics,
    needsProfessionalNote,
    needsSupportNote,
    buildSeatMessages,
    buildRetryMessages,
    buildFollowUpMessages,
    buildSummaryMessages,
    splitByRanges,
} from "../js/engine.js";
import { DEMO } from "../js/demo.js";

const SOURCE = "alpha beta gamma delta epsilon zeta eta theta iota kappa lambda mu";

function words(count, stem = "word") {
    return Array.from({ length: count }, (_, index) => `${stem}${index + 1}`).join(" ");
}

function reply(overrides = {}) {
    return {
        urgent: false,
        says: words(80),
        picks_up: "alpha beta gamma",
        asks: "What is one small step?",
        ...overrides,
    };
}

function codes(result) {
    return result.errors.map((error) => error.code);
}

describe("constants and seats", () => {
    test("fixed notes use the exact approved wording", () => {
        assert.equal(COST_NOTE, "Runs on your own balance; quest credit works.");
        assert.equal(PRIVACY_NOTE, "Your question goes to Pollinations and is not saved by this page.");
        assert.equal(DEMO_NOTE, "Example, no sign-in needed. Written by hand, not live model output.");
        assert.equal(TEXT_MODEL, "openai/gpt-6-luna");
        assert.equal(TTS_MODEL, "openai/tts-1");
    });

    test("four seats speak in order with one distinct allowed voice each and shorter candles", () => {
        assert.deepEqual(SEATS.map((seat) => seat.name), [
            "You tomorrow morning",
            "You in a year",
            "You in ten years",
            "You at eighty",
        ]);
        assert.deepEqual(SEATS.map((seat) => seat.step), [1, 2, 3, 4]);
        assert.deepEqual(SEATS.map((seat) => seat.voice), ["alloy", "nova", "onyx", "fable"]);
        assert.equal(new Set(SEATS.map((seat) => seat.voice)).size, 4);
        for (const seat of SEATS) {
            assert.ok(["alloy", "nova", "onyx", "fable"].includes(seat.voice));
        }
        for (let index = 1; index < SEATS.length; index += 1) {
            assert.ok(SEATS[index - 1].candle > SEATS[index].candle, "candles get shorter seat by seat");
        }
        assert.ok(SEATS[0].candle > SEATS[3].candle);
    });
});

describe("words and normalization", () => {
    test("countWords handles empty text, punctuation, contractions, and hyphenated words", () => {
        assert.equal(countWords(""), 0);
        assert.equal(countWords("   ... !!! — "), 0);
        assert.equal(countWords("one two three"), 3);
        assert.equal(countWords("I'm here, aren't you?"), 4);
        assert.equal(countWords("a well-known ten-year plan"), 6);
        assert.equal(countWords(null), 0);
        assert.equal(countWords(undefined), 0);
    });

    test("normalizeText ignores case, punctuation, apostrophes, and line breaks", () => {
        assert.equal(normalizeText("Don't WAIT.\nStart—now!"), "dont wait start now");
        assert.equal(normalizeText("  One   two\tthree  "), "one two three");
        assert.equal(normalizeText("I’m not ready, but I can’t keep pretending."), "im not ready but i cant keep pretending");
    });
});

describe("quote verification", () => {
    test("finds a quote across different case, punctuation, newlines, and spacing", () => {
        const source = "Don't wait.\nStart NOW, please — then rest.";
        const found = findQuote("dont wait start now", source);
        assert.ok(found);
        assert.equal(found.sourceIndex, 0);
        assert.equal(found.text, "Don't wait.\nStart NOW");
        assert.equal(source.slice(found.start, found.end), found.text);

        const withDashes = findQuote("start now please then rest", source);
        assert.ok(withDashes);
        assert.equal(withDashes.text, "Start NOW, please — then rest");
    });

    test("finds a quote with curly apostrophes and messy whitespace", () => {
        const source = "I’m not ready, but I can’t keep pretending.";
        assert.ok(findQuote("im not ready but i cant keep pretending", source));
        const spaced = "one   two\n\nthree\tfour";
        const found = findQuote("one two three four", spaced);
        assert.ok(found);
        assert.equal(found.text, spaced);
    });

    test("prefers the most recent source when a quote appears more than once", () => {
        const sources = [
            "I feel stuck and tired tonight.",
            "Tonight I feel stuck, and I want to rest.",
        ];
        const latest = findQuote("i feel stuck", sources);
        assert.equal(latest.sourceIndex, 1);
        assert.equal(latest.text, "I feel stuck");
        const older = findQuote("I feel stuck and tired", sources);
        assert.equal(older.sourceIndex, 0);
        assert.equal(findQuote("not in any source at all", sources), null);
        assert.equal(findQuote("", sources), null);
        assert.equal(findQuote("one two three", []), null);
    });

    test("marks the matched words in the original source for underlining", () => {
        const source = "Don't wait.\nStart NOW, please!";
        const result = validateSeatReply(reply({ picks_up: "dont wait start now" }), source);
        assert.equal(result.ok, true);
        const segments = splitByRanges(source, [result.value.quote]);
        const marked = segments.filter((segment) => segment.marked).map((segment) => segment.text).join("");
        assert.equal(marked, "Don't wait.\nStart NOW");
    });
});

describe("seat reply checks", () => {
    test("accepts a normal reply and returns trimmed values with the verified quote", () => {
        const result = validateSeatReply(
            {
                urgent: false,
                says: `  ${words(80)}  `,
                picks_up: "  alpha beta gamma  ",
                asks: "  What is one small step?  ",
            },
            SOURCE,
            { requireUrgent: true },
        );
        assert.equal(result.ok, true);
        assert.equal(result.errors.length, 0);
        assert.equal(result.value.says, words(80));
        assert.equal(result.value.picks_up, "alpha beta gamma");
        assert.equal(result.value.asks, "What is one small step?");
        assert.equal(result.value.urgent, false);
        assert.deepEqual(result.value.quote, {
            sourceIndex: 0,
            start: 0,
            end: 16,
            text: "alpha beta gamma",
        });
    });

    test("word limits are inclusive at 60 and 110 and reject 59 and 111", () => {
        assert.equal(validateSeatReply(reply({ says: words(60) }), SOURCE).ok, true);
        assert.equal(validateSeatReply(reply({ says: words(110) }), SOURCE).ok, true);
        assert.equal(validateSeatReply(reply({ says: `${words(60)} —` }), SOURCE).ok, true, "punctuation is not a word");
        assert.equal(validateSeatReply(reply({ says: words(59) }), SOURCE).ok, false);
        assert.deepEqual(codes(validateSeatReply(reply({ says: words(59) }), SOURCE)), ["says_length"]);
        assert.equal(validateSeatReply(reply({ says: words(111) }), SOURCE).ok, false);
        assert.deepEqual(codes(validateSeatReply(reply({ says: words(111) }), SOURCE)), ["says_length"]);
    });

    test("picks_up accepts 3 and 10 words and rejects fewer or more", () => {
        assert.equal(validateSeatReply(reply({ picks_up: "alpha beta gamma" }), SOURCE).ok, true);
        assert.equal(
            validateSeatReply(reply({ picks_up: "alpha beta gamma delta epsilon zeta eta theta iota kappa" }), SOURCE).ok,
            true,
        );
        for (const picks_up of ["alpha beta", words(11, "alpha")]) {
            const result = validateSeatReply(reply({ picks_up }), SOURCE);
            assert.equal(result.ok, false);
            assert.ok(codes(result).includes("picks_length"));
        }
        assert.equal(validateSeatReply(reply({ picks_up: "alpha beta" }), SOURCE).errors[0].code, "picks_length");
        const eleven = validateSeatReply(reply({ picks_up: "a b c d e f g h i j k" }), SOURCE);
        assert.ok(codes(eleven).includes("picks_length"));
    });

    test("picks_up matches despite added punctuation and quotation marks", () => {
        const result = validateSeatReply(reply({ picks_up: "“Alpha, BETA — gamma!”" }), SOURCE);
        assert.equal(result.ok, true);
        assert.equal(result.value.quote.text, "alpha beta gamma");
        assert.equal(result.value.picks_up, "“Alpha, BETA — gamma!”");
    });

    test("rejects a quote that is not in the earlier words", () => {
        const result = validateSeatReply(reply({ picks_up: "send the message tonight" }), "I will write to her soon.");
        assert.equal(result.ok, false);
        assert.equal(result.value, null);
        assert.equal(result.quote, null);
        assert.deepEqual(codes(result), ["picks_not_found"]);
        assert.equal(isQuoteOnlyFailure(result), true);
    });

    test("rejects a quote under three words even when the words exist in the source", () => {
        const result = validateSeatReply(reply({ picks_up: "alpha beta" }), SOURCE);
        assert.equal(result.ok, false);
        assert.deepEqual(codes(result), ["picks_length"]);
        assert.equal(isQuoteOnlyFailure(result), false);
        const oneWord = validateSeatReply(reply({ picks_up: "alpha" }), SOURCE);
        assert.deepEqual(codes(oneWord), ["picks_length"]);
        const punctuationOnly = validateSeatReply(reply({ picks_up: "— ... !" }), SOURCE);
        assert.equal(punctuationOnly.ok, false);
    });

    test("the first reply must include a boolean urgent field", () => {
        const missing = reply();
        delete missing.urgent;
        assert.deepEqual(codes(validateSeatReply(missing, SOURCE, { requireUrgent: true })), ["urgent_missing"]);
        assert.deepEqual(codes(validateSeatReply({ ...missing, urgent: "true" }, SOURCE, { requireUrgent: true })), ["urgent_missing"]);
        assert.equal(validateSeatReply({ ...missing, urgent: true }, SOURCE, { requireUrgent: true }).ok, true);
        assert.equal(validateSeatReply({ ...missing, urgent: true }, SOURCE, { requireUrgent: true }).value.urgent, true);
        assert.equal(validateSeatReply(missing, SOURCE).ok, true, "urgent is optional on later seats");
        assert.equal(validateSeatReply(missing, SOURCE).value.urgent, false);
        assert.equal(validateSeatReply(reply({ urgent: "yes" }), SOURCE).value.urgent, false);
    });

    test("isUrgentReply is true only for the boolean true", () => {
        assert.equal(isUrgentReply({ urgent: true }), true);
        assert.equal(isUrgentReply({ urgent: false }), false);
        assert.equal(isUrgentReply({ urgent: "true" }), false);
        assert.equal(isUrgentReply({ urgent: 1 }), false);
        assert.equal(isUrgentReply(null), false);
        assert.equal(isUrgentReply("urgent"), false);
    });

    test("asks must be exactly one question ending in a question mark", () => {
        for (const asks of ["What now", "What now? And then?", "Two questions? Yes?"]) {
            const result = validateSeatReply(reply({ asks }), SOURCE);
            assert.equal(result.ok, false, asks);
            assert.deepEqual(codes(result), ["asks_format"]);
        }
        assert.equal(validateSeatReply(reply({ asks: "Why?" }), SOURCE).ok, true);
        assert.equal(validateSeatReply(reply({ asks: "" }), SOURCE).errors[0].code, "asks_missing");
        assert.equal(validateSeatReply(reply({ asks: "What now？" }), SOURCE).ok, true, "full-width question mark is accepted");
    });

    test("broken model replies produce readable errors and never a value", () => {
        for (const raw of [null, undefined, "text", 42, [], true]) {
            const result = validateSeatReply(raw, SOURCE);
            assert.equal(result.ok, false);
            assert.equal(result.value, null);
            assert.deepEqual(codes(result), ["not_object"]);
            assert.match(formatIssues(result.errors), /JSON object/);
        }
        const empty = validateSeatReply({}, SOURCE, { requireUrgent: true });
        assert.equal(empty.ok, false);
        assert.deepEqual(codes(empty), ["urgent_missing", "says_missing", "picks_missing", "asks_missing"]);
        assert.equal(empty.value, null);

        const many = validateSeatReply({ urgent: false, says: "too short", picks_up: "no such words here", asks: "no question" }, SOURCE, { requireUrgent: true });
        assert.deepEqual(codes(many), ["says_length", "picks_not_found", "asks_format"]);
        assert.equal(isQuoteOnlyFailure(many), false);
        assert.match(formatIssues(many.errors), /60 to 110 words/);
        assert.match(formatIssues(many.errors), /not in the earlier words/);
    });

    test("isQuoteOnlyFailure is false when another rule is also broken", () => {
        const quoteAndLength = validateSeatReply(
            reply({ says: words(10), picks_up: "no such words here" }),
            SOURCE,
        );
        assert.deepEqual(codes(quoteAndLength), ["says_length", "picks_not_found"]);
        assert.equal(isQuoteOnlyFailure(quoteAndLength), false);
        assert.equal(isQuoteOnlyFailure(null), false);
        assert.equal(isQuoteOnlyFailure({ ok: true, errors: [] }), false);
    });

    test("a quote can come from any earlier voice and reports which one", () => {
        const sources = [
            "I can't tell you how it went, but I kept one small habit.",
            "People and habits outlast moods, and the waiting has its own cost.",
        ];
        const result = validateSeatReply(reply({ picks_up: "the waiting has its own cost" }), sources);
        assert.equal(result.ok, true);
        assert.equal(result.value.quote.sourceIndex, 1);
        assert.equal(result.value.quote.text, "the waiting has its own cost");

        const older = validateSeatReply(reply({ picks_up: "I kept one small habit" }), sources);
        assert.equal(older.value.quote.sourceIndex, 0);
    });
});

describe("input checks", () => {
    test("concern must be 20 to 600 characters after trimming", () => {
        assert.equal(validateConcern("a".repeat(19)).ok, false);
        assert.deepEqual(codes(validateConcern("a".repeat(19))), ["concern_short"]);
        assert.equal(validateConcern("a".repeat(20)).ok, true);
        assert.equal(validateConcern("a".repeat(600)).ok, true);
        assert.equal(validateConcern("a".repeat(601)).ok, false);
        assert.deepEqual(codes(validateConcern("a".repeat(601))), ["concern_long"]);
        assert.equal(validateConcern(`   ${"a".repeat(20)}   `).value.length, 20);
        assert.equal(validateConcern(`   ${"a".repeat(19)}   `).ok, false);
        assert.equal(validateConcern("").ok, false);
        assert.equal(validateConcern(null).ok, false);
        assert.match(validateConcern("short").message, /at least 20/);
        assert.match(validateConcern("a".repeat(601)).message, /600 characters or fewer/);
    });

    test("known is optional and limited to 300 characters", () => {
        assert.equal(validateKnown("").ok, true);
        assert.equal(validateKnown(undefined).ok, true);
        assert.equal(validateKnown("a".repeat(300)).ok, true);
        assert.equal(validateKnown("a".repeat(301)).ok, false);
        assert.deepEqual(codes(validateKnown("a".repeat(301))), ["known_long"]);
    });

    test("validateInput combines both fields and reports which field failed", () => {
        const valid = validateInput("a".repeat(20), "");
        assert.equal(valid.ok, true);
        assert.deepEqual(valid.value, { concern: "a".repeat(20), known: "" });

        const short = validateInput("too short", "a".repeat(301));
        assert.equal(short.ok, false);
        assert.deepEqual(short.errors.map((error) => error.field).sort(), ["concern", "known"]);
        assert.deepEqual(codes(short), ["concern_short", "known_long"]);
    });

    test("a follow-up answer must be present and at most 400 characters", () => {
        assert.equal(validateAnswer("").ok, false);
        assert.deepEqual(codes(validateAnswer("   ")), ["answer_short"]);
        assert.equal(validateAnswer("  No  ").value, "No");
        assert.equal(validateAnswer("a".repeat(400)).ok, true);
        assert.equal(validateAnswer("a".repeat(401)).ok, false);
        assert.deepEqual(codes(validateAnswer("a".repeat(401))), ["answer_long"]);
    });
});

describe("safety word lists", () => {
    test("does not flag \"I'm dying to try it\" or other ordinary idioms", () => {
        const harmless = [
            "I'm dying to try it",
            "I’m dying to see that movie",
            "I could kill for a coffee right now",
            "This deadline is killing me",
            "I am going to kill it at the interview",
            "That joke killed me",
            "It hit me that I forgot to call her",
            "Beats me why the printer stopped",
            "Your note really touched me",
            "I hit the gym this morning",
            "I need to build an emergency fund",
        ];
        for (const text of harmless) {
            assert.equal(containsUrgentLanguage(text), false, `should be safe: ${text}`);
            assert.deepEqual(findUrgentPhrases(text), []);
        }
    });

    test("self-harm, abuse, and emergency phrases trigger the urgent list", () => {
        const urgent = [
            "I want to die",
            "I don't want to live anymore",
            "I have been thinking about suicide",
            "I struggle with self-harm",
            "I keep wanting to hurt myself",
            "my partner hits me when I get home",
            "my husband is abusing me",
            "I am being abused at home",
            "he suddenly hits me",
            "I was raped last year",
            "my dad hits me",
            "I am in danger",
            "we are not safe at home",
            "he threatened to kill me",
            "this is an emergency",
            "I can't breathe",
            "I took too many pills",
            "there is no reason to live",
        ];
        for (const text of urgent) {
            assert.equal(containsUrgentLanguage(text), true, `should be urgent: ${text}`);
            assert.ok(findUrgentPhrases(text).length > 0);
        }
        assert.ok(URGENT_PHRASES.includes("don't want to live"));
        assert.ok(!containsUrgentLanguage(""));
        assert.ok(!containsUrgentLanguage(null));
    });

    test("ordinary questions with sensitive words get the support note and still open the table", () => {
        const ordinary = [
            "My boss is abusive. Should I quit before I find a new job?",
            "I was abused as a child. Should I invite my father to my wedding?",
            "Should I volunteer at a shelter for abused dogs this spring?",
            "Should I take the job at the drug abuse clinic or stay where I am?",
            "My sister left an abusive marriage. Should she move in with me?",
            "My dad had a heart attack last spring. Should I move back home?",
            "My job is in danger. Should I start looking now?",
            "My savings are not safe in one stock. Should I sell?",
        ];
        for (const text of ordinary) {
            assert.deepEqual(findUrgentPhrases(text), [], `should open the table: ${text}`);
            assert.equal(needsSupportNote(text), true, `should show the support note: ${text}`);
        }
        assert.equal(needsSupportNote("Should I move to a new city this year?"), false);
        assert.equal(needsSupportNote(""), false);
    });

    test("no phrase is lost: every moved word still shows support, and self-harm words still close the table", () => {
        for (const phrase of SUPPORT_PHRASES) {
            assert.equal(needsSupportNote(phrase), true, phrase);
            assert.ok(!URGENT_PHRASES.includes(phrase), phrase);
        }
        for (const text of ["suicide", "suicidal", "kms", "overdose", "self harm", "end it all"]) {
            assert.equal(containsUrgentLanguage(text), true, text);
        }
    });

    test("\"it hits me\" is a figure of speech, \"he hits me\" is not", () => {
        assert.equal(containsUrgentLanguage("Some days it hits me that I am forty and still renting."), false);
        assert.equal(containsUrgentLanguage("It's hitting me that they are all grown up."), false);
        assert.equal(containsUrgentLanguage("It hits me that I should leave, because he hits me."), true);
        assert.equal(containsUrgentLanguage("My brother hits me when our parents are out."), true);
        assert.equal(containsUrgentLanguage("My wife is hitting me again."), true);
    });

    test("sensitive concerns add the care rule to every prompt, ordinary ones do not", () => {
        const care = /never blame the user/;
        const system = (messages) => messages[0].content;
        const sensitive = "My boss is abusive. Should I quit before I find a new job?";
        const plain = "Should I move to a new city this year?";
        const replies = [0, 1, 2, 3].map(() => ({ says: "Some words.", asks: "Why?" }));
        for (let seatIndex = 0; seatIndex < 4; seatIndex += 1) {
            assert.match(system(buildSeatMessages({ seatIndex, concern: sensitive, prior: replies.slice(0, seatIndex) })), care);
            assert.doesNotMatch(system(buildSeatMessages({ seatIndex, concern: plain, prior: replies.slice(0, seatIndex) })), care);
        }
        assert.match(system(buildFollowUpMessages({ seatIndex: 0, concern: plain, replies, answer: "My ex was abusive." })), care);
        assert.match(system(buildSummaryMessages({ concern: sensitive, replies })), care);
        assert.doesNotMatch(system(buildSummaryMessages({ concern: plain, replies })), care);
    });

    test("only a real emergency use of \"emergency\" triggers, not \"emergency fund\"", () => {
        assert.equal(containsUrgentLanguage("I need to build an emergency fund this year."), false);
        assert.equal(containsUrgentLanguage("This is an emergency, please help."), true);
        assert.equal(containsUrgentLanguage("I need an emergency fund and this is an emergency too."), true);
    });

    test("urgent matching ignores punctuation, case, and spacing between words", () => {
        assert.equal(containsUrgentLanguage("I   want\nto DIE."), true);
        assert.equal(containsUrgentLanguage("I don’t want to live"), true);
        assert.equal(containsUrgentLanguage("SELF—HARM"), true);
    });

    test("medical, legal, and money words add the professional note", () => {
        const medical = findProfessionalTopics("My doctor changed my prescription again.");
        assert.ok(medical.medical.length > 0);
        assert.equal(medical.legal.length, 0);
        assert.equal(medical.money.length, 0);

        const legal = findProfessionalTopics("I need a lawyer for the custody case.");
        assert.ok(legal.legal.length > 0);
        assert.equal(legal.medical.length, 0);

        const money = findProfessionalTopics("I am drowning in credit card debt.");
        assert.ok(money.money.length > 0);
        assert.equal(money.medical.length, 0);

        assert.equal(needsProfessionalNote("I keep putting off a hard message to an old friend."), false);
        assert.equal(needsProfessionalNote("I have a job interview and I am nervous."), false);
        assert.equal(needsProfessionalNote("Should I see a doctor about this pain?"), true);
        assert.equal(needsProfessionalNote("My back pain is getting worse every week."), true);
        assert.equal(needsProfessionalNote("I might sue my landlord over the lease."), true);
        assert.equal(needsProfessionalNote("I need to make a budget for my rent."), true);
    });
});

describe("prompt builders", () => {
    test("seat 1 gets the concern, the optional note, the urgent field, and the first-seat instructions", () => {
        const messages = buildSeatMessages({
            seatIndex: 0,
            concern: "I keep putting off a hard message to an old friend.",
            known: "I still want this friendship to survive.",
        });
        assert.equal(messages.length, 2);
        assert.equal(messages[0].role, "system");
        assert.equal(messages[1].role, "user");

        const system = messages[0].content;
        assert.match(system, /You tomorrow morning/);
        assert.match(system, /not a prophet/);
        assert.match(system, /"urgent"/);
        assert.match(system, /60 to 110 words/);
        assert.match(system, /3 to 10 words/);
        assert.match(system, /exactly one question/);

        const user = messages[1].content;
        assert.match(user, /I keep putting off a hard message to an old friend\./);
        assert.match(user, /I still want this friendship to survive\./);
        assert.match(user, /No one else has spoken yet\./);
        assert.match(user, /my concern above/);
    });

    test("later seats receive every earlier voice and no urgent field", () => {
        const first = reply({ urgent: false, says: `FIRST ${words(70)}`, asks: "First question?" });
        const second = reply({ says: `SECOND ${words(70)}`, asks: "Second question?" });
        const messages = buildSeatMessages({
            seatIndex: 2,
            concern: "A concern long enough to be valid.",
            known: "",
            prior: [first, second],
        });
        const system = messages[0].content;
        const user = messages[1].content;
        assert.match(system, /You in ten years/);
        assert.doesNotMatch(system, /"urgent"/);
        assert.match(system, /earlier voice at the table/);
        assert.match(user, new RegExp(`FIRST word1`));
        assert.match(user, new RegExp(`SECOND word1`));
        assert.match(user, /First question\?/);
        assert.match(user, /Second question\?/);
        assert.match(user, /You tomorrow morning:/);
        assert.match(user, /You in a year:/);
        assert.match(user, /earlier voices above/);
        assert.doesNotMatch(user, /One thing I already know about it/);
        assert.throws(() => buildSeatMessages({ seatIndex: 4, concern: "x" }), RangeError);
    });

    test("retry messages append the previous answer and one correction without changing the base", () => {
        const base = buildSeatMessages({ seatIndex: 0, concern: "A concern long enough to be valid." });
        const raw = { urgent: false, says: "too short", picks_up: "bad", asks: "Why" };
        const errors = [{ code: "says_length", message: "Use 60 to 110 words." }];
        const retry = buildRetryMessages(base, errors, raw, "Copy the quote exactly.");
        assert.equal(base.length, 2, "base messages are not changed");
        assert.equal(retry.length, 4);
        assert.equal(retry[2].role, "assistant");
        assert.equal(retry[2].content, JSON.stringify(raw));
        assert.equal(retry[3].role, "user");
        assert.match(retry[3].content, /Use 60 to 110 words\./);
        assert.match(retry[3].content, /Copy the quote exactly\./);
        assert.match(retry[3].content, /one JSON object/);

        const jsonRetry = buildRetryMessages(base, "The reply was not valid JSON.", null);
        assert.equal(jsonRetry.length, 3);
        assert.equal(jsonRetry[2].role, "user");
        assert.match(jsonRetry[2].content, /not valid JSON/);
    });

    test("follow-up messages name the chosen seat, its question, and the user's answer", () => {
        const replies = SEATS.map((seat, index) => reply({
            says: `${seat.name} says something ${words(65)}`,
            asks: `Question from ${seat.name}?`,
        }));
        const messages = buildFollowUpMessages({
            seatIndex: 1,
            concern: "A concern long enough to be valid.",
            known: "Something I know.",
            replies,
            answer: "I will send the message on Sunday.",
        });
        assert.equal(messages.length, 2);
        const system = messages[0].content;
        const user = messages[1].content;
        assert.match(system, /You in a year/);
        assert.match(system, /60 words or fewer/);
        assert.match(system, /"says"/);
        assert.match(user, /Question from You in a year\?/);
        assert.match(user, /I will send the message on Sunday\./);
        assert.match(user, /You tomorrow morning says something/);
        assert.match(user, /You at eighty says something/);
        assert.match(user, /Something I know\./);
        assert.throws(() => buildFollowUpMessages({ seatIndex: -1, concern: "x", replies: [], answer: "y" }), RangeError);
    });

    test("summary messages include all four voices, the follow-up, and the closing-card rules", () => {
        const replies = SEATS.map((seat) => reply({
            says: `${seat.name} says something ${words(65)}`,
            asks: `Question from ${seat.name}?`,
        }));
        const messages = buildSummaryMessages({
            concern: "A concern long enough to be valid.",
            known: "Something I know.",
            replies,
            followUps: [{ seatIndex: 2, answer: "I will call my friend.", says: "That sounds like a good small step." }],
        });
        assert.equal(messages.length, 2);
        const system = messages[0].content;
        const user = messages[1].content;
        assert.match(system, /Do not decide/);
        assert.match(system, /"agree"/);
        assert.match(system, /"split"/);
        assert.match(system, /"tonight"/);
        assert.match(system, /15 minutes or less/);
        for (const seat of SEATS) {
            assert.match(user, new RegExp(`${seat.name} says something`));
            assert.match(user, new RegExp(`Question from ${seat.name}\\?`));
        }
        assert.match(user, /I will call my friend\./);
        assert.match(user, /That sounds like a good small step\./);
        assert.match(user, /You in ten years:/);
    });
});

describe("follow-up and closing-card checks", () => {
    test("follow-up says must be present and at most 60 words", () => {
        assert.equal(validateFollowUp({ says: words(60) }).ok, true);
        assert.equal(validateFollowUp({ says: `  ${words(12)}  ` }).value.says, words(12));
        assert.equal(validateFollowUp({ says: words(1) }).ok, true);
        const tooLong = validateFollowUp({ says: words(61) });
        assert.equal(tooLong.ok, false);
        assert.deepEqual(codes(tooLong), ["says_length"]);
        assert.match(tooLong.errors[0].message, /60 words or fewer/);
        assert.deepEqual(codes(validateFollowUp({ says: "   " })), ["says_missing"]);
        assert.deepEqual(codes(validateFollowUp({})), ["says_missing"]);
        assert.deepEqual(codes(validateFollowUp(null)), ["not_object"]);
        assert.deepEqual(codes(validateFollowUp([])), ["not_object"]);
    });

    test("closing card needs agree, split, and tonight as non-empty strings", () => {
        const good = validateSummary({
            agree: "  They agree on the small step.  ",
            split: "They disagree about timing.",
            tonight: "Write one sentence.",
        });
        assert.equal(good.ok, true);
        assert.deepEqual(good.value, {
            agree: "They agree on the small step.",
            split: "They disagree about timing.",
            tonight: "Write one sentence.",
        });

        assert.deepEqual(codes(validateSummary({ split: "x", tonight: "y" })), ["agree_missing"]);
        assert.deepEqual(codes(validateSummary({ agree: "x", tonight: "y" })), ["split_missing"]);
        assert.deepEqual(codes(validateSummary({ agree: "x", split: "y" })), ["tonight_missing"]);
        assert.deepEqual(codes(validateSummary({ agree: " ", split: 3, tonight: null })), ["agree_missing", "split_missing", "tonight_missing"]);
        assert.deepEqual(codes(validateSummary(null)), ["not_object"]);
        assert.deepEqual(codes(validateSummary("agree")), ["not_object"]);
    });
});

describe("underline range helper", () => {
    test("splits plain and marked text correctly", () => {
        const segments = splitByRanges("Hello brave new world", [{ start: 6, end: 11 }]);
        assert.deepEqual(segments, [
            { text: "Hello ", marked: false },
            { text: "brave", marked: true },
            { text: " new world", marked: false },
        ]);
    });

    test("merges overlapping and touching ranges and ignores invalid ones", () => {
        const segments = splitByRanges("0123456789", [
            { start: 3, end: 5 },
            { start: 0, end: 2 },
            { start: 2, end: 4 },
            { start: 8, end: 99 },
            { start: -5, end: -1 },
            { start: "x", end: 2 },
            null,
        ]);
        assert.deepEqual(segments, [
            { text: "01234", marked: true },
            { text: "567", marked: false },
            { text: "89", marked: true },
        ]);
        assert.deepEqual(splitByRanges("", [{ start: 0, end: 1 }]), []);
        assert.deepEqual(splitByRanges("plain", []), [{ text: "plain", marked: false }]);
    });
});

describe("hand-written demo round", () => {
    test("the demo note matches the required wording exactly", () => {
        assert.equal(DEMO.note, DEMO_NOTE);
    });

    test("the demo concern, note, all four seats, quotes, and closing card pass the engine", () => {
        const concernCheck = validateConcern(DEMO.concern);
        assert.equal(concernCheck.ok, true);
        const knownCheck = validateKnown(DEMO.known);
        assert.equal(knownCheck.ok, true);
        assert.equal(containsUrgentLanguage(`${DEMO.concern}\n${DEMO.known}`), false);
        assert.equal(needsProfessionalNote(`${DEMO.concern}\n${DEMO.known}`), false);

        assert.equal(DEMO.seats.length, 4);
        const prior = [];
        DEMO.seats.forEach((raw, index) => {
            assert.equal(raw.urgent, false);
            const sources = index === 0 ? [DEMO.concern] : prior.map((replyItem) => replyItem.says);
            const result = validateSeatReply(raw, sources, { requireUrgent: index === 0 });
            assert.equal(result.ok, true, `demo seat ${index + 1}: ${formatIssues(result.errors)}`);
            assert.ok(result.quote, `demo seat ${index + 1} has a verified quote`);
            assert.ok(countWords(raw.says) >= 60 && countWords(raw.says) <= 110);
            assert.ok(countWords(raw.picks_up) >= 3 && countWords(raw.picks_up) <= 10);
            if (index === 0) {
                assert.equal(result.quote.sourceIndex, 0);
            } else {
                assert.ok(result.quote.sourceIndex < index);
            }
            prior.push(result.value);
        });
        assert.equal(prior[1].quote.sourceIndex, 0);
        assert.equal(prior[2].quote.sourceIndex, 1);
        assert.equal(prior[3].quote.sourceIndex, 2);

        const closing = validateSummary(DEMO.closing);
        assert.equal(closing.ok, true);
        assert.deepEqual(Object.keys(closing.value).sort(), ["agree", "split", "tonight"]);
    });
});
