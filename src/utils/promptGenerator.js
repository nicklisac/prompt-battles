/**
 * PROMPT GENERATOR FOR PROMPT BATTLE
 * 
 * DESIGN PRINCIPLE: THE POWER OF VAGUENESS
 * The prompts generated here MUST remain vague, high-level, and abstract. 
 * Instead of generating specific details (e.g., "a raccoon riding a unicycle"), 
 * we define categories of things (e.g., "a forest creature piloting a vehicle").
 * 
 * Why? This forces players to interpret the challenge creatively. One player might 
 * prompt for "a squirrel in a fighter jet" and another for "a bear on roller skates".
 * It makes the prompt battle a test of creative promptcraft rather than just viewing 
 * identical model outputs.
 * 
 * GUIDELINES FOR EXPANDING CONSTANTS:
 * 
 * 1. svgCharacters (SVG Art Characters)
 *    - What goes here: Vague classifications of animals, organisms, or objects.
 *    - Examples: "nocturnal bird", "common domestic pet", "prehistoric reptile", "household pest".
 *    - Avoid: "pigeon wearing sneakers", "wizard cat" (too specific).
 * 
 * 2. svgScenarios (SVG Art Scenarios)
 *    - What goes here: High-level human actions, emotions, or social scenarios.
 *    - Examples: "performing a menial chore", "having a professional crisis", "cooking a complex dish".
 *    - Avoid: "doing taxes", "stretching at a yoga class" (too specific).
 * 
 * 3. poemGroups (Silly Poetry Target Groups)
 *    - What goes here: Abstract descriptions of modern personalities, quirks, or behaviors.
 *    - Examples: "people who are chronically late", "professionals who secretly dislike their work".
 *    - Avoid: "accountants", "baristas" (too specific).
 * 
 * 4. poemTopics (Silly Poetry Topics)
 *    - What goes here: Vague, slightly tragic or mundane daily occurrences/problems.
 *    - Examples: "the dread of mandatory social talk", "the tragedy of dropping an item of food".
 *    - Avoid: "losing a left AirPod", "a microwave beeping" (too specific).
 * 
 * 5. webappAdjectives (Web App Adjectives)
 *    - What goes here: Tonal descriptions or personality qualities of the app.
 *    - Examples: "passive-aggressive", "suspiciously specific", "unnecessarily dramatic".
 * 
 * 6. webappConcepts (Web App Core Concepts)
 *    - What goes here: Abstract, funny, or unhelpful software functions.
 *    - Examples: "app that judges your daily choices", "system that calculates useless personal statistics".
 *    - Avoid: "app that tells you when to stop scrolling" (too specific).
 */

const svgCharacters = [
"common forest creature",
"marine creature",
"prehistoric reptile",
"domesticated animal",
"mythological beast",
"small household pest",
"high-tech mechanical device",
"exotic jungle animal",
"nocturnal bird",
"common city bird",
"extinct megafauna",
"subterranean insect",
"deep sea creature",
"flightless bird",
"desert-dwelling mammal",
"microscopic organism",
"sentient piece of furniture",
"primordial slime mold",
"Arctic predator",
"tropical primate",
"ancient cryptid",
"pollinating insect",
"armored land animal",
"scavenging mammal",
"deep-woods predator",
"aquatic mammal",
"amphibious reptile",
"intergalactic entity",
"domesticated livestock",
"small rodent",
"large feline",
"canine companion",
"wingless insect",
"aerial invertebrate",
"prehistoric fish",
"mythical hybrid creature",
"mechanical humanoid",
"common garden inhabitant",
"high-altitude mammal",
"marshland dweller",
"savannah herbivore",
"underwater crustacean",
"nocturnal mammal",
"diurnal bird of prey",
"ancient sea monster",
"small primate",
"large ungulate",
"household pet",
"wild carnivore",
"sentient plant-based lifeform",
"industrial robot",
"imaginary companion",
"deep-earth dweller",
"migratory bird",
"reef-dwelling fish",
"prehistoric insect",
"urban wildlife",
"temperate forest mammal",
"cold-blooded reptile",
"small aquatic vertebrate",
"large flying creature",
"domesticated fowl",
"rare mountain animal",
"swamp predator",
"microscopic parasite",
"ancient mammalian ancestor",
"mythological guardian",
"common pond dweller"
];

const svgScenarios = [
"piloting a human vehicle",
"performing a menial human task",
"having a professional identity crisis",
"attending a loud musical gathering",
"trying to cook a complex meal",
"participating in an intense athletic competition",
"doing a tedious administrative task",
"trying to assemble a complicated object",
"giving a presentation in a formal business setting",
"trying to hide in plain sight",
"experiencing a minor mechanical failure",
"practicing a relaxing physical exercise",
"attempting a difficult artistic endeavor",
"navigating a crowded public space",
"undergoing a rigorous beauty routine",
"trying to operate modern technology",
"attending a high-society gala",
"managing a chaotic retail environment",
"participating in a competitive sport",
"conducting a scientific experiment",
"attempting to maintain a disguise",
"engaging in a heated diplomatic debate",
"trying to read a complex manual",
"performing a clumsy dance routine",
"experiencing an existential epiphany",
"cleaning up a massive mess",
"waiting in a long, slow queue",
"attempting to sleep in an uncomfortable place",
"organizing a cluttered storage space",
"trying to win a game of chance",
"performing a dramatic stage play",
"navigating a confusing map",
"attending a boring lecture",
"trying to fix a leaking pipe",
"practicing a musical instrument poorly",
"attempting to bake a cake from scratch",
"engaging in a formal greeting ritual",
"trying to stay awake during a meeting",
"performing a daring heist",
"taking a very stressful exam",
"attempting to flirt awkwardly",
"doing an intense workout",
"exploring an abandoned building",
"trying to use a vending machine",
"attending a chaotic family reunion",
"practicing mindfulness in a noisy area",
"trying to fold a fitted sheet",
"conducting a formal interview",
"attempting to paint a self-portrait",
"navigating an obstacle course",
"trying to assemble IKEA furniture",
"managing a very small budget",
"performing a magic trick that fails",
"waiting for a delayed flight",
"trying to use a touch screen with gloves",
"participating in a blind taste test",
"attempting to wake up early",
"cleaning a very dirty window",
"trying to find a lost key",
"giving a toast at a wedding",
"attending a virtual meeting with the mic on",
"trying to walk against strong wind",
"performing a rhythmic gymnastics routine",
"attempting to solve a Rubik's cube",
"managing a very stubborn pet"
];

const poemGroups = [
"professionals who secretly hate their jobs",
"people who are chronically bad at tracking time",
"hobbyists who keep failing at their hobby",
"people who overanalyze minor social interactions",
"people who make overly complex plans",
"household objects that are disappointed in humans",
"service workers secretly judging their customers",
"people who set multiple reminders and ignore all of them",
"people who say they are fine but clearly are not",
"people who spend too much time making trivial decisions",
"domesticated pets that are unimpressed by human technology",
"people trying to avoid eye contact in public spaces",
"individuals who treat their skincare routine like a religion",
"people who pretend to enjoy high-brow art",
"chronic procrastinators with a deadline in two hours",
"people who insist on following the instructions exactly",
"those who take far too long to order at a restaurant",
"people who maintain an impossibly optimistic outlook",
"individuals who are obsessed with their own productivity",
"people who apologize to inanimate objects they bump into",
"those who believe they could survive a wilderness scenario",
"people who read the ending of the book first",
"individuals who over-prepare for events that never happen",
"people who keep plants alive through sheer willpower",
"those who are perpetually confused by basic slang",
"people who organize their digital files obsessively",
"individuals who think they are the main character in a movie",
"people who send emails that could have been a text",
"those who take 'gentle reminders' as personal attacks",
"people who love things specifically because they are unpopular",
"individuals who pretend to understand wine",
"people who argue with strangers on the internet for sport",
"those who possess an alarming number of half-finished notebooks",
"people who try to optimize every second of their day",
"individuals who forget why they entered a room",
"people who are overly confident in their singing ability",
"those who take the 'scenic route' and get completely lost",
"people who treat their coffee order like a legal contract",
"individuals who remember every mistake they made in 2014",
"people who buy gym memberships they never use",
"those who believe they are an expert after one YouTube video",
"people who cannot handle the silence in an elevator",
"individuals who over-explain things that are already clear",
"people who have a very specific way of loading the dishwasher",
"those who pretend to be busy to avoid social invitations",
"people who take too many photos of their food",
"individuals who struggle with basic adulting tasks",
"people who believe in conspiracy theories about mundane things",
"those who always bring the wrong gift to a party",
"people who are deeply emotionally attached to their pens",
"individuals who try to find a pattern in everything",
"people who laugh at their own jokes before finishing them",
"those who think they can fix electronics by hitting them",
"people who overdress for every single occasion",
"individuals who treat a minor cold like a terminal illness",
"people who are terrified of making a phone call",
"those who always take the longest possible route home",
"people who buy books they never actually read",
"individuals who think their pet is judging them",
"people who try to be 'the cool one' in the group",
"those who are perpetually five minutes late to everything",
"people who treat a trip to the grocery store like an expedition",
"individuals who believe they can communicate with animals"
];

const poemTopics = [
"the absolute dread of mandatory social conversations",
"a minor domestic misfortune",
"pretending to understand a highly technical concept",
"the existential crisis of making a simple decision",
"acquiring items you have no intention of using",
"the emotional journey of a lost personal possession",
"trying to remember a basic piece of information",
"making a public typo in a formal communication",
"the fleeting joy of cancelled social plans",
"the tragedy of the last bite of food",
"the awkwardness of a greeting that isn't returned",
"the internal panic of forgetting someone's name",
"the struggle of waking up for no apparent reason",
"the quiet horror of an empty refrigerator",
"the frustration of a slow-loading webpage",
"the irony of buying a productivity planner",
"the sadness of a dead houseplant",
"the tension of waiting for a text response",
"the mystery of where the second sock goes",
"the agony of a sneeze that disappears",
"the social risk of a joke that doesn't land",
"the struggle to find the 'perfect' word",
"the absurdity of modern fashion trends",
"the grief of a broken charging cable",
"the confusion of reading your own old journals",
"the bravery required to send a risky text",
"the mundane horror of a lukewarm beverage",
"the struggle of assembling a flat-pack shelf",
"the feeling of being slightly out of place everywhere",
"the tragedy of a dropped ice cream cone",
"the absurdity of corporate jargon",
"the panic of realizing your mic is on",
"the effort of maintaining a social media persona",
"the quiet despair of a Sunday afternoon",
"the struggle to stay focused during a long story",
"the mystery of the 'check engine' light",
"the awkwardness of walking in the wrong direction",
"the frustration of a tangled pair of earphones",
"the joy of finding money in an old jacket",
"the absurdity of baby talk for animals",
"the tension of a shared silence",
"the struggle to fold a fitted sheet",
"the tragedy of a misplaced password",
"the feeling of pretending to be an adult",
"the annoyance of a repetitive noise",
"the internal debate over whether to go out",
"the sadness of a finished TV series",
"the struggle of choosing a movie for two hours",
"the absurdity of 'meaningful' networking",
"the panic of an accidental 'like' on an old photo",
"the frustration of a door that pushes when it pulls",
"the tragedy of the wrong order arriving at a table",
"the struggle to be perceived as 'normal'",
"the irony of a self-help book causing stress",
"the quiet battle with a stubborn jar lid",
"the absurdity of an automatic hand dryer",
"the feeling of being interrupted mid-sentence",
"the tragedy of a forgotten umbrella in the rain",
"the struggle to remember if you locked the door",
"the tension of a long pause in a conversation",
"the irony of wanting to be alone but fearing loneliness",
"the absurdity of 'smart' home devices",
"the grief of a discontinued favorite snack",
"the internal conflict of an alarm clock"
];

const webappAdjectives = [
"terrible",
"suspiciously specific",
"deeply unsettling",
"aggressively minimal",
"wildly overconfident",
"passive-aggressive",
"suspiciously cheerful",
"unnecessarily dramatic",
"deeply philosophical",
"unhelpful",
"condescending",
"existentially dread-filled",
"manically energetic",
"pretentiously sophisticated",
"confusingly intuitive",
"chaotically organized",
"emotionally volatile",
"suspiciously efficient",
"mildly insulting",
"overwhelmingly detailed",
"absurdly optimistic",
"deeply melancholic",
"aggressively corporate",
"uncomfortably intimate",
"vaguely threatening",
"hilariously inefficient",
"suspiciously vague",
"excessively formal",
"borderline illegal",
"weirdly nostalgic",
"coldly logical",
"dangerously enthusiastic",
"shamefully honest",
"clumsily designed",
"overbearingly helpful",
"suspiciously quiet",
"wildly inaccurate",
"unnecessarily complex",
"deeply judgmental",
"aggressive-neutral",
"chaotically optimistic",
"stubbornly archaic",
"disturbingly accurate",
"pointlessly high-tech",
"awkwardly paced",
"suspiciously affordable",
"overly dramatic",
"weirdly specific",
"deeply cynical",
"unnecessarily loud",
"mildly inconvenient",
"absurdly niche",
"dangerously vague",
"excessively polite",
"suspiciously fast",
"emotionally distant",
"aggressively friendly",
"pretend-intellectual",
"wildly speculative",
"deeply confused",
"uncomfortably honest",
"manically precise",
"clumsily intuitive",
"borderline sentient",
"suspiciously generic"
];

const webappConcepts = [
"app that judges your daily life decisions",
"tool that generates poor excuses for avoiding obligations",
"app that predicts tiny daily inconveniences",
"system that tells you things you already know",
"app that generates awkward conversational topics",
"dashboard for tracking completely useless data points",
"tool that decides trivial choices by starting an argument",
"generator for overly specific and ominous forecasts",
"translator that turns friendly emails into passive-aggressive ones",
"app for people who take way too many photos of mundane things",
"timer that aggressively tells you when to stop doing something",
"tool that drafts text messages you will definitely delete",
"soundboard for making boring tasks feel like epic conflicts",
"system that ranks your friends by how likely they are to survive a zombie apocalypse",
"app that reminds you of things you've already forgotten",
"generator for fake hobbies to make you sound interesting",
"tool that calculates the exact amount of time you're wasting",
"app that converts positive news into mild disappointments",
"dashboard that tracks your 'adulting' progress in percentages",
"system that assigns a dramatic theme song to your commute",
"app that tells you if your outfit is too much for the occasion",
"generator for highly specific apologies you don't mean",
"tool that translates corporate speak into plain English",
"app that warns you when you're about to say something awkward",
"system that ranks different types of clouds by personality",
"dashboard for tracking how many times you check your phone",
"generator for excuses why you can't attend a party",
"app that tells you what animal your current mood is",
"tool that converts your productivity into 'imaginary coins'",
"system that suggests the worst possible response to any text",
"app that narrates your life in the style of a nature documentary",
"generator for ridiculously complex ways to say 'hello'",
"tool that calculates the probability of a social interaction failing",
"dashboard for tracking how many tabs you have open",
"app that tells you when it's socially acceptable to leave a party",
"system that pairs your current mood with a useless fact",
"generator for overly dramatic emails about minor issues",
"tool that predicts which household object you will lose next",
"app that turns your daily chores into an RPG quest",
"dashboard for measuring the level of awkwardness in a room",
"system that suggests things to buy that you definitely don't need",
"app that generates 'deep' quotes based on random words",
"tool that calculates how much sleep you've lost overthinking",
"generator for fake personas for social situations",
"app that tells you the exact temperature of your lukewarm coffee",
"system that ranks your life decisions by a chaotic AI",
"dashboard for tracking your 'almost' achievements",
"tool that translates baby talk into formal legal documents",
"app that warns you when you are being too optimistic",
"generator for incredibly niche and useless certifications",
"system that assigns an aura color to your emails",
"app that suggests the most inconvenient time to do a task",
"tool that converts your stress levels into a weather report",
"dashboard for tracking how many times you've said 'sorry'",
"generator for excuses to avoid a phone call",
"app that tells you if your joke was actually funny",
"system that ranks different brands of water by prestige",
"tool that creates a schedule you will never follow",
"app that suggests the most awkward place to start a conversation",
"generator for overly detailed descriptions of boring meals",
"dashboard for tracking your procrastination milestones",
"system that tells you how many people are currently thinking about you",
"app that translates your dreams into corporate slide decks",
"tool that calculates the cost of your bad habits in 'hours worked'",
"generator for fake reasons why you're late to a meeting",
"app that tells you which historical figure would dislike you most",
"system that rates the quality of your sighs",
"dashboard for tracking the lifespan of your electronics",
"tool that predicts the exact moment you will give up on a task"
];

const svgTemplates = [
"A {character} {scenario}",
"A vector art illustration of a {character} {scenario}",
"A colorful SVG of a {character} who is {scenario}",
"A detailed drawing of a {character} currently {scenario}",
"A funny illustration of a {character} while {scenario}"
];

const poemTemplates = [
"A poem for {group}",
"A funny poem dedicated to {group}",
"A short poem about {topic} written for {group}",
"A silly poem reflecting on {topic}",
"A dramatic poem about the tragedy of {topic}"
];

const webappTemplates = [
"Create a {adjective} {concept}",
"Build a {adjective} {concept}",
"Design a {adjective} {concept}",
"A {adjective} {concept} page",
"A prototype of a {adjective} {concept}"
];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export async function generateChallenge(modeId, endpoint, modelName, apiKey) {
  // Keep signature params to maintain 100% compatibility with App.jsx
  let words = [];
  let challenge = "";

  if (modeId === 'svg') {
    const character = pick(svgCharacters);
    const scenario = pick(svgScenarios);
    const template = pick(svgTemplates);
    
    challenge = template
      .replace("{character}", character)
      .replace("{scenario}", scenario);
    words = [character, scenario];
  } else if (modeId === 'poem') {
    const group = pick(poemGroups);
    const topic = pick(poemTopics);
    const template = pick(poemTemplates);
    
    challenge = template
      .replace("{group}", group)
      .replace("{topic}", topic);
    words = [group, topic];
  } else {
    // webapp
    const adjective = pick(webappAdjectives);
    const concept = pick(webappConcepts);
    const template = pick(webappTemplates);
    
    challenge = template
      .replace("{adjective}", adjective)
      .replace("{concept}", concept);
    words = [adjective, concept];
  }

  // Strip any leading/trailing quotes
  const cleaned = challenge.replace(/^["']|["']$/g, '').trim();

  return { words, challenge: cleaned };
}
