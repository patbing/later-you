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
                "It is late, you are tired, and nobody writes a good message at midnight. Stop trying. I am the " +
                "one who has to wake up with this, so here is what I want: teeth, water, phone on the other side " +
                "of the room. The plan to send it every night is the problem, because at night you want it to be " +
                "perfect. Give it to me instead. I am duller than you and I type faster. Leave me one line on " +
                "paper and I will send it before coffee.",
            picks_up: "Every night I plan to send it",
            asks: "What is the one line you would leave me?",
        }),
        Object.freeze({
            urgent: false,
            says:
                "I would not trust you before coffee. You have been saying some version of that for weeks. Here " +
                "is the part nobody mentions: sending it is two minutes, and then there is the admin. She may " +
                "answer late, or oddly, or ask to call when you are at the shop. That is the real thing you are " +
                "dodging, not the wording. So do not plan a message. Plan the boring bit after it: when you would " +
                "pick up, and what you would say if she just writes back hello.",
            picks_up: "I will send it before coffee",
            asks: "What reply from her are you actually hoping to avoid?",
        }),
        Object.freeze({
            urgent: false,
            says:
                "You both make it sound like a task to clear. Look at the question again: she is described once, " +
                "and the waiting is described three times. You have been keeping company with the waiting instead " +
                "of with her. Do that for long enough and it becomes how you treat everyone you miss. I do not " +
                "care whether the message is good. I care whether you become a person who writes on an ordinary " +
                "day with no reason. That is a habit, and this is only the first time.",
            picks_up: "sending it is two minutes",
            asks: "Who else are you missing quietly?",
        }),
        Object.freeze({
            urgent: false,
            says:
                "Such a serious table for one text message. Nobody will tell the story of how long you waited; " +
                "that part is dull, and it can go. But all three of you walked around something. You are not only " +
                "scared it is too late. You are a little cross with her as well, because she did not write " +
                "either. Put that back on the table, look at it, and it will probably turn out to be small. Then " +
                "write to her as somebody you like, not somebody you owe.",
            picks_up: "You both make it sound like a task to clear",
            asks: "What would you say if you were not apologising?",
        }),
    ]),
    closing: Object.freeze({
        agree:
            "Nobody at the table thinks the wording is the problem. All four would rather have a plain message than a perfect one.",
        split:
            "Tomorrow wants it sent and done. A year from now is thinking about the call afterwards. Ten years cares about the habit, not this message. " +
            "Eighty thinks you are also a bit annoyed, and that it is worth admitting.",
        tonight:
            "Write one line to her on paper, by hand, and leave it next to the kettle. Do not open your phone.",
    }),
});
