// Then vs Now, The Hum and the Àlọ́ riddles.

export interface TvnPrompt {
  id: string;
  text: string; // uses {elder} and {young}
  rated: 'elder' | 'young';
}

const TVN: [string, 'elder' | 'young'][] = [
  ['How would {elder} rate TikTok out of 10?', 'elder'],
  ['How would {elder} rate today’s Afrobeats and pop out of 10?', 'elder'],
  ['How would {elder} rate video calls out of 10?', 'elder'],
  ['How would {elder} rate pineapple on pizza out of 10?', 'elder'],
  ['How would {elder} rate {young}’s dance moves out of 10?', 'elder'],
  ['How good does {elder} think they’d be at a video game, out of 10?', 'elder'],
  ['How would {elder} rate emojis as a way to talk, out of 10?', 'elder'],
  ['How would {elder} rate a fast-food burger out of 10?', 'elder'],
  ['How confident is {elder} at sending a voice note, out of 10?', 'elder'],
  ['How much would {elder} enjoy a roller coaster, out of 10?', 'elder'],
  ['How would {elder} rate selfies out of 10?', 'elder'],
  ['How would {elder} rate shopping online out of 10?', 'elder'],
  ['How likely is {elder} to try sushi, out of 10?', 'elder'],
  ['How would {elder} rate {young}’s favourite song out of 10?', 'elder'],
  ['How would {elder} rate a speaker that talks back to you, out of 10?', 'elder'],
  ['How much does {elder} still love dancing at parties, out of 10?', 'elder'],
  ['How would {elder} rate wearing trainers with a suit, out of 10?', 'elder'],
  ['How would {elder} rate a cartoon {young} loves, out of 10?', 'elder'],
  ['How easy does {elder} think school is today compared to theirs? (10 = much easier)', 'elder'],
  ['How would {young} rate {elder}’s cooking out of 10?', 'young'],
  ['How would {young} rate a whole week without the internet, out of 10?', 'young'],
  ['How would {young} rate {elder}’s dance moves out of 10?', 'young'],
  ['How cool does {young} think {elder} was at their age, out of 10?', 'young'],
  ['How would {young} rate writing a letter by hand, out of 10?', 'young'],
  ['How much would {young} enjoy a week in {elder}’s childhood town, out of 10?', 'young'],
  ['How would {young} rate {elder}’s favourite old song, out of 10?', 'young'],
  ['How would {young} rate a phone with no camera, out of 10?', 'young'],
  ['How would {young} rate playing outside until the street lights come on, out of 10?', 'young'],
  ['How strict does {young} think {elder}’s school was, out of 10?', 'young'],
  ['How would {young} rate an evening of stories with no screens, out of 10?', 'young'],
  ['How would {young} rate {elder}’s fashion when they were twenty, out of 10?', 'young'],
  ['How good would {young} be at {elder}’s first job, out of 10?', 'young'],
  ['How would {young} rate a radio with no screen, out of 10?', 'young'],
];

export const TVN_PROMPTS: TvnPrompt[] = TVN.map(([text, rated], i) => ({ id: 'v' + i, text, rated }));

export const HUM_PROMPTS: string[] = [
  'Hum a song you loved when you were twenty.',
  'Hum the song that played at a wedding or big celebration you remember.',
  'Hum a lullaby you sang, or that was sung to you.',
  'Hum a song from school assembly.',
  'Hum a song your mother or father sang while cooking.',
  'Hum the theme tune of a TV show you loved.',
  'Hum a song you danced to at your first party.',
  'Hum a church, mosque or choir song you remember.',
  'Hum a song from a film you saw at the cinema.',
  'Hum a song that reminds you of your hometown.',
  'Hum the song you’d play on a long drive.',
  'Hum a song that was everywhere the year you finished school.',
  'Hum a song you used to sing with your best friend.',
  'Hum the song you’d want at your hundredth birthday.',
  'Hum a song from the radio on Sunday mornings.',
  'Hum a holiday song from your childhood.',
];

export interface Riddle {
  id: string;
  q: string;
  options: [string, string, string, string];
  answer: number;
  explain: string;
  /** 'spirit' = written for Moonlight in the àlọ́ spirit; 'widely' = told in many cultures. */
  kind: 'spirit' | 'widely';
}

const R: [string, [string, string, string, string], number, string, 'spirit' | 'widely'][] = [
  ['I have a neck but no head, and I wear a cap.', ['A bottle', 'A tortoise', 'A shirt', 'A drum'], 0, 'A bottle has a neck and a cap, but never a head.', 'widely'],
  ['I have keys, but I can’t open a single door.', ['A piano', 'A gatekeeper', 'A map', 'A lock'], 0, 'A piano’s keys open songs, not doors.', 'widely'],
  ['The more I dry, the wetter I get.', ['A towel', 'The sun', 'A sponge', 'Sand'], 0, 'A towel dries you and soaks itself.', 'widely'],
  ['I have one eye, but I cannot see.', ['A needle', 'A storm', 'A potato', 'A camera'], 0, 'The eye of a needle carries thread, not sight.', 'widely'],
  ['I have hands, but I never clap.', ['A clock', 'A glove', 'A scarecrow', 'A tree'], 0, 'A clock’s hands only point at the time.', 'widely'],
  ['The more you take, the more you leave behind.', ['Footsteps', 'Photographs', 'Breaths', 'Seeds'], 0, 'Every step you take leaves a footprint behind.', 'widely'],
  ['I go up and up, and never come down.', ['Your age', 'Smoke', 'A kite', 'A bird'], 0, 'Your age only ever climbs — happily.', 'widely'],
  ['It belongs to you, but other people use it more than you do.', ['Your name', 'Your chair', 'Your phone', 'Your umbrella'], 0, 'Everyone else calls your name far more than you do.', 'widely'],
  ['I have many teeth, but I never bite.', ['A comb', 'A crocodile', 'A zip', 'A saw'], 0, 'A comb’s teeth are only for your hair.', 'widely'],
  ['I run but never walk, I have a mouth but never talk, and I have a bed but never sleep.', ['A river', 'A road', 'A clock', 'A dog'], 0, 'A river runs, has a mouth at the sea and a riverbed.', 'widely'],
  ['A little house full of food, with no door at all.', ['An egg', 'A coconut', 'A pot', 'A seed'], 0, 'An egg keeps its treasure sealed until it’s cracked.', 'widely'],
  ['The more of me there is, the less you see.', ['Darkness', 'Fog', 'Sleep', 'Smoke'], 0, 'More darkness, less sight.', 'widely'],
  ['I am full of holes, yet I still hold water.', ['A sponge', 'A net', 'A basket', 'A cloud'], 0, 'A sponge is all holes, and still it holds water.', 'widely'],
  ['I wear a green crown and armour, but my heart is sweet and golden.', ['A pineapple', 'A king', 'A tortoise', 'A mango'], 0, 'The pineapple: spiky outside, sweet inside.', 'spirit'],
  ['My mother is the sky. I fall every season and never break, and farmers dance when I arrive.', ['Rain', 'A star', 'A leaf', 'A bird'], 0, 'Rain falls without breaking — and the harvest follows.', 'spirit'],
  ['Wherever you go I follow, but at midday I hide under your feet.', ['Your shadow', 'Your dog', 'Your sandals', 'Your brother'], 0, 'Your shadow shrinks to nothing when the sun is high.', 'spirit'],
  ['They beat me every evening, and I answer them with a song.', ['A talking drum', 'A gong', 'A rug', 'A pot'], 0, 'The talking drum speaks when it is struck — it can even copy the tones of Yoruba speech.', 'spirit'],
  ['I have no mouth, yet I carry Grandma’s voice across the sea.', ['A phone', 'The wind', 'A letter', 'A bird'], 0, 'A phone carries a voice anywhere — even to the far-away seat at this table.', 'spirit'],
  ['Every night I lose a little of my face, and then I grow it all back.', ['The moon', 'A candle', 'A cloud', 'A mirror'], 0, 'The moon wanes and waxes again — just like tonight’s moon.', 'spirit'],
  ['Cooked in a leaf, served in a leaf, and akara is my cousin.', ['Moin moin', 'Jollof rice', 'Puff-puff', 'Suya'], 0, 'Moin moin and akara are both made from beans — one steamed, one fried.', 'spirit'],
  ['I hide in the Christmas pudding. Find me and you win a prize.', ['The almond', 'A coin', 'A raisin', 'A cherry'], 0, 'In Danish homes, one whole almond hides in the risalamande.', 'spirit'],
  ['I have a thousand eyes at night and not one at noon.', ['The night sky', 'An owl', 'A city', 'A peacock'], 0, 'The stars come out at night and vanish by day.', 'spirit'],
  ['I am small, but I can carry a whole family’s laughter in my pocket.', ['A photograph', 'A coin', 'A sweet', 'A key'], 0, 'One photograph holds a whole evening of laughter.', 'spirit'],
  ['The old tell me, the young keep me, and I live longer than both.', ['A story', 'A house', 'A tree', 'A song'], 0, 'A story outlives everyone who tells it — that is why we keep them.', 'spirit'],
];

// Options are shuffled at play time; the answer index above is always 0 in source.
export const RIDDLES: Riddle[] = R.map(([q, options, answer, explain, kind], i) => ({
  id: 'r' + i,
  q,
  options,
  answer,
  explain,
  kind,
}));
