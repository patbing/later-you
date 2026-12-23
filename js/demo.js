// A hand-written example round for Later You.
// This is not model output. It exists so anyone can see the table before signing in.

export const DEMO = Object.freeze({
    note: "Example, no sign-in needed. Written by hand, not live model output.",
    concern:
        "I keep putting off a hard message to an old friend. Every night I plan to send it, " +
        "and every morning I find a reason to wait. I miss her, and I am scared that the longer " +
        "I wait, the less right it feels to reach out.",
    known: "I still want this friendship to survive.",
    seats: Object.freeze([
        Object.freeze({
            urgent: false,
            says:
                "It is late, and I know how that message has been sitting on your chest all day. " +
                "Tonight you do not have to solve the friendship or write the perfect words. Just notice " +
                "that you are tired, drink some water, and put your phone on the charger before you lie down. " +
                "Every morning I find a reason to wait, and most of those reasons are fear wearing a practical coat. " +
                "You do not have to sound brave to be kind. Tomorrow, before you open anything else, " +
                "decide the first small thing: reread her last message without answering it yet. That is enough for tonight.",
            picks_up: "every morning I find a reason to wait",
            asks: "What would make tomorrow morning feel a little less heavy?",
        }),
        Object.freeze({
            urgent: false,
            says:
                "I can't tell you how it went with her, and I will not pretend I know. What I can say is " +
                "that the waiting has its own cost, and it is usually paid in small, boring moments. What changed, " +
                "when anything changed, was rarely a dramatic conversation. It was the annoying part: deciding to stop " +
                "rehearsing, sending something plain, and then going back to ordinary life. You do not have to sound " +
                "brave to be kind. I remember being tired of my own excuses more than I remember being tired of her. " +
                "Start smaller than your pride wants, and do not make the first message carry the whole friendship.",
            picks_up: "You do not have to sound brave to be kind",
            asks: "Which part of the waiting has been most tiring for you?",
        }),
        Object.freeze({
            urgent: false,
            says:
                "People and habits outlast moods, I think. I can't tell you how it went, but I notice " +
                "that the friendships people kept were the ones someone kept showing up for, awkwardly and without " +
                "a good script. The habit is smaller than you imagine: a short message, a walk, a call on a Sunday. " +
                "The waiting has its own cost, and ten years is mostly made of ordinary evenings. Who do you want to be " +
                "in the room with? What do you do when you are nervous? Those two questions say more than a perfect " +
                "apology ever could. Send the plain message, then let small contact do the quiet work.",
            picks_up: "The waiting has its own cost",
            asks: "Who is one person you want to keep choosing, even when it feels awkward?",
        }),
        Object.freeze({
            urgent: false,
            says:
                "I can't tell you how it went, and at this age I am suspicious of anyone who says they can. " +
                "What stayed with me was not the clever wording. It was the afternoon someone finally wrote, and how " +
                "ordinary the light looked through the window. The waiting has its own cost, but so does never saying " +
                "the plain thing. You will not remember whether the message was graceful. You will remember that you " +
                "stopped making her earn your honesty first. Send something true and small. Then put the phone down " +
                "and let yourself sleep without asking the night for a verdict.",
            picks_up: "The waiting has its own cost",
            asks: "What is the smallest true thing you could say to her?",
        }),
    ]),
    closing: Object.freeze({
        agree:
            "All four voices agree that the waiting is heavier than the message. They also agree that a plain, " +
            "small step matters more than perfect words, and that you do not have to sound brave to be kind.",
        split:
            "Tomorrow morning wants you to rest tonight and wait until the morning. The later voices want you to " +
            "stop rehearsing and send something soon. They disagree about timing more than about the message itself.",
        tonight:
            "Set a ten-minute timer and write one plain sentence to her in your notes app. Do not send it yet, " +
            "and do not edit it more than once.",
    }),
});
