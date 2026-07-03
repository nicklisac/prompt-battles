const animalCategories = [
  'bird', 'mammal', 'reptile', 'fish', 'dinosaur', 'megafauna',
  'insect', 'amphibian', 'marine creature', 'arachnid',
  'extinct animal', 'nocturnal animal', 'endangered species', 'farm animal',
  'jungle animal', 'arctic animal', 'desert creature', 'deep sea creature',
  'prehistoric creature', 'mythical creature', 'pet', 'wild cat',
  'rodent', 'primate', 'carnivore', 'herbivore', 'aquatic mammal',
];

const svgScenarios = [
  'having a crisis', 'at a job interview', 'doing taxes', 'at the gym',
  'running a business', 'in therapy', 'playing poker', 'at a concert',
  'doing yoga', 'on a first date', 'in a courtroom', 'at a food truck',
  'playing chess', 'at the DMV', 'hosting a podcast', 'in a boardroom',
  'doing standup comedy', 'at a rave', 'filming a movie', 'in a heist',
  'cooking a meal', 'at a protest', 'on a road trip', 'at a science fair',
  'doing home renovation', 'in a talent show', 'at a wedding', 'playing video games',
];

const peopleTypes = [
  'accountants', 'dentists', 'software engineers', 'librarians',
  'firefighters', 'astronauts', 'nurses', 'teachers',
  'plumbers', 'chefs', 'pilots', 'veterinarians',
  'lawyers', 'musicians', 'athletes', 'real estate agents',
  'baristas', 'mechanics', 'photographers', 'journalists',
  'retired people', 'new parents', 'college students', 'gamers',
  'cat people', 'plant parents', 'early birds', 'night owls',
  'people who are always late', 'people who love spreadsheets',
  'people who talk to their pets', 'people who collect random stuff',
  'people who are afraid of commitment', 'people who overthink everything',
];

const webAppConcepts = [
  'a terrible', 'a suspiciously specific', 'a deeply emotional',
  'a aggressively minimal', 'a wildly overconfident', 'a deeply unsettling',
  'a chaotically enthusiastic', 'a passive-aggressive', 'a deeply philosophical',
  'a unnecessarily dramatic', 'a suspiciously cheerful', 'a deeply confused',
];

const webAppTargets = [
  'app for people who are bad at directions',
  'app that rates your life choices',
  'app for deciding what to eat when you hate everything',
  'app that generates excuses for being late',
  'app for people who talk to themselves',
  'app that tells you things you already know',
  'app for organizing stuff you dont care about',
  'app that judges your music taste',
  'app for people who overthink text messages',
  'app that gives you advice you wont follow',
  'app for tracking things that dont matter',
  'app that generates awkward small talk',
  'app for people who are afraid of silence',
  'app that tells you what you should have said',
  'app for ranking your friends worst habits',
  'app that predicts how your day will go wrong',
  'app for people who take 47 photos of their food',
  'app that generates overly specific horoscopes',
  'app for deciding who does the dishes',
  'app that tells you when to stop scrolling',
];

function pick(arr) {
  return arr[Math.floor(Math.random() * arr.length)];
}

export function generateSeedWords(modeId) {
  if (modeId === 'svg') {
    return {
      words: [pick(animalCategories), pick(svgScenarios)],
      seed: `${pick(animalCategories)} + ${pick(svgScenarios)}`,
    };
  }

  if (modeId === 'poem') {
    return {
      words: [pick(peopleTypes)],
      seed: pick(peopleTypes),
    };
  }

  // webapp
  return {
    words: [pick(webAppConcepts), pick(webAppTargets)],
    seed: `${pick(webAppConcepts)} ${pick(webAppTargets)}`,
  };
}

const modePromptInstructions = {
  svg: (seed) =>
    `You are a game master for a party game. Create a vague, funny one-line SVG art challenge.
The challenge MUST involve: "${seed}".
Keep it open-ended — players will then write their own prompts to an AI to create the art.
Do NOT describe specific poses, outfits, or scenes. Just a funny concept.
One line only. Under 15 words. No quotes.

Examples:
- "A very professional animal"
- "An animal having an identity crisis"
- "The most dramatic animal ever"`,

  poem: (seed) =>
    `You are a game master for a party game. Create a vague, funny one-line poetry challenge.
The challenge is: "A poem for ${seed}".
Make it slightly twisted or unexpected. One line only. Under 15 words. No quotes.

Examples:
- "A poem for people who are deeply committed to being wrong"
- "A poem for accountants who dream in color"
- "A poem for people who say theyre fine but are not"`,

  webapp: (seed) =>
    `You are a game master for a party game. Create a vague, funny one-line web app challenge.
The concept is: "${seed}".
Keep it open-ended — players will then write their own prompts to an AI to build the app.
Do NOT describe specific features, buttons, or layouts. Just a funny concept.
One line only. Under 20 words. No quotes.

Examples:
- "Make a terrible app for an accountant"
- "Build something a lost tourist would desperately need"
- "An app that makes a mundane problem way more dramatic"`,
};

export async function generateChallenge(modeId, endpoint, modelName, apiKey) {
  const { words, seed } = generateSeedWords(modeId);
  const instruction = modePromptInstructions[modeId](seed);

  try {
    const response = await fetch(`${endpoint}/chat/completions`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        ...(apiKey ? { Authorization: `Bearer ${apiKey}` } : {}),
      },
      body: JSON.stringify({
        model: modelName,
        messages: [
          { role: 'system', content: 'You are a creative game master. Do not reason or think step by step. Just answer immediately with the final output. Be funny and concise.' },
          { role: 'user', content: instruction },
        ],
        reasoning_effort: 'none',
        max_tokens: 1024,
      }),
      signal: AbortSignal.timeout(60000),
    });

    if (!response.ok) throw new Error(`LLM returned ${response.status}`);

    const data = await response.json();
    const challenge = data.choices?.[0]?.message?.content?.trim();
    if (!challenge) throw new Error('Empty response');

    // Strip any quotes or markdown
    const cleaned = challenge.replace(/^["']|["']$/g, '').trim();
    return { words, challenge: cleaned };
  } catch (err) {
    console.error('Challenge generation failed:', err);
    throw err;
  }
}
