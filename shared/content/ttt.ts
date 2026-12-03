import type { Gen } from '../types.ts';

// Tell Me True prompts. {name} is replaced by the subject's name.
// Codes: E = Elder, P = Parent, G = Grown-up, Y = Young one.
// Each prompt carries one "Moon's lie": a decoy the Moon adds when the table is small.
// Rules: warm, specific, all ages. Never money, health, death or anything painful.

type Row = [codes: string, text: string, lie: string];

const ROWS: Row[] = [
  // ——— childhood & school
  ['EPG', "What did {name} get in trouble for at school?", 'Drawing a moustache on the headteacher’s portrait'],
  ['EPG', "What was {name}'s nickname as a child?", 'Little Pepper'],
  ['EPG', "What was {name}'s favourite subject at school?", 'Geography, because of the maps'],
  ['EPG', "Which school subject did {name} secretly dread?", 'Needlework'],
  ['EP', "How did {name} get to school every morning?", 'On the back of an uncle’s bicycle'],
  ['EP', "What did {name} carry in their school bag that wasn’t for school?", 'A pet lizard in a tin'],
  ['EPG', "What did {name} want to be when they grew up?", 'A pilot for a cargo airline'],
  ['EPG', "Which teacher does {name} still remember, and why?", 'The one who sang the register every morning'],
  ['EP', "What game did {name} play in the playground every single day?", 'Hopscotch with chalk stolen from class'],
  ['EPG', "What was {name}'s first ever school prize for?", 'Neatest handwriting'],
  ['EP', "What did {name} eat for break time at school?", 'Bread and a boiled egg wrapped in newspaper'],
  ['EPG', "What excuse did {name} once give for being late to school?", 'A goat was blocking the gate'],
  ['EP', "What did {name}'s school uniform look like?", 'Green check dress with a straw hat'],
  ['EPG', "Who was {name}'s best friend at primary school?", 'A girl called Bisi who lived behind the market'],
  ['EPG', "What was the naughtiest thing {name} did as a child?", 'Hid in the wardrobe during a family party for three hours'],
  ['EPG', "What did {name} collect as a child?", 'Bottle tops'],
  ['EPG', "Where did {name} hide when they didn’t want to do chores?", 'Up the mango tree'],
  ['EPG', "Which chore did {name} hate most growing up?", 'Washing the big cooking pots'],
  ['EP', "What did {name} do on the last day of every school term?", 'Burned their exercise books in a little bonfire'],
  ['EPG', "What was {name}'s favourite toy?", 'A wooden car with bottle-top wheels'],

  // ——— firsts
  ['EP', "What was {name}'s first job?", 'Delivering bread on a bicycle'],
  ['EPG', "What was {name}'s first phone?", 'A Nokia 3310 with a cracked cover'],
  ['EP', "What was the first record {name} ever bought?", 'A Boney M. album'],
  ['EPG', "What was the first film {name} saw at a cinema?", 'A Bruce Lee film'],
  ['EP', "What was {name}'s first car?", 'A rusty white Peugeot 504'],
  ['EPG', "What was the first meal {name} ever cooked by themselves?", 'Fried plantain, burnt on one side'],
  ['EPG', "Where did {name} go on their first trip without their parents?", 'A church camp by the lagoon'],
  ['EP', "What did {name} do on their first date?", 'Walked to the beach and shared roasted corn'],
  ['EPG', "What was {name}'s first pet?", 'A tortoise named Professor'],
  ['EPG', "What did {name} do the first time they saw snow, or the sea?", 'Tried to take some home in a bottle'],
  ['EP', "What was the first thing {name} did when they got their first pay?", 'Bought a radio for their mother'],
  ['EPG', "What was {name}'s first email address about?", 'Their favourite football club'],
  ['EPG', "What was the first concert {name} went to?", 'A brass band in the town square'],
  ['EPG', "What was the first thing {name} learned to cook from their parents?", 'Pepper stew'],
  ['EPG', "What was {name}'s first ever haircut disaster?", 'A fringe cut with kitchen scissors'],

  // ——— love & friendship (kept sweet)
  ['EP', "How did {name} meet their partner?", 'At a friend’s wedding, fighting over the last piece of cake'],
  ['EPG', "Who was {name}'s childhood celebrity crush?", 'A newsreader on the evening news'],
  ['EP', "What song was playing when {name} fell in love?", 'Something by Sade'],
  ['EP', "What was the most romantic thing {name} ever did?", 'Wrote a poem on the back of a bus ticket'],
  ['EP', "What did {name} wear on their wedding day that nobody expected?", 'Trainers under the gown'],
  ['EPG', "What is the silliest thing {name} has done to impress someone?", 'Pretended to know how to swim'],
  ['EPG', "Who is the friend {name} has known the longest?", 'A neighbour from when they were six'],
  ['EP', "What did {name}'s parents think of their partner at first?", 'They thought he talked too much'],
  ['EP', "What was {name}'s idea of a perfect date when they were young?", 'Suya and a walk under the street lights'],

  // ——— food
  ['EPGY', "What's the strangest food {name} has ever eaten?", 'Fried grasshoppers at a market'],
  ['EPGY', "What dish could {name} eat every day forever?", 'Jollof rice with fried plantain'],
  ['EPGY', "What food does {name} refuse to eat?", 'Okra'],
  ['EPG', "What was {name}'s favourite sweet as a child?", 'Tom-Tom mints'],
  ['EPG', "What is {name}'s secret ingredient?", 'A pinch of nutmeg in everything'],
  ['EPG', "What is the biggest kitchen disaster {name} ever caused?", 'Exploded a pot of beans on the ceiling'],
  ['EPGY', "What does {name} always order at a restaurant?", 'Grilled fish and chips'],
  ['EPGY', "What snack does {name} hide from the rest of the family?", 'Chin chin in a biscuit tin'],
  ['EPG', "What food reminds {name} of their childhood home?", 'Moin moin in leaves'],
  ['EPGY', "What's the weirdest food combination {name} actually enjoys?", 'Bread with sugar and margarine'],
  ['EPG', "What did {name} eat at every birthday party growing up?", 'Meat pie and a bottle of Fanta'],
  ['EPGY', "What does {name} cook when guests come over?", 'A huge pot of pepper soup'],
  ['EPG', "What food did {name} miss most when they were away from home?", 'Proper bread from the corner bakery'],
  ['EPGY', "What's {name}'s favourite Christmas or holiday dish?", 'Fried rice with chicken'],
  ['EPG', "What did {name} once eat on a dare?", 'A whole raw pepper'],

  // ——— music, dancing & fun
  ['EPG', "What song makes {name} get up and dance no matter what?", 'Sweet Mother by Prince Nico Mbarga'],
  ['EPGY', "What is {name}'s signature dance move?", 'The shoulder shake'],
  ['EP', "Which singer did {name} have posters of on their wall?", 'Michael Jackson'],
  ['EPG', "What song does {name} sing in the shower?", 'A gospel song, very loudly'],
  ['EPG', "What instrument did {name} try to learn?", 'The recorder, badly'],
  ['EPG', "What is {name}'s karaoke song?", 'I Will Always Love You'],
  ['EP', "Where did {name} go dancing when they were young?", 'A club with one disco ball and a generator'],
  ['EPG', "Which TV show did {name} never miss as a child?", 'A Saturday cartoon at 8am'],
  ['EPG', "What was {name}'s favourite radio programme?", 'The Sunday request show'],
  ['EPGY', "What board game or card game is {name} secretly brilliant at?", 'Ludo'],
  ['EPGY', "Which game does {name} always cheat at?", 'Monopoly'],

  // ——— places & travel
  ['EPG', "Where was {name}'s favourite place to go as a child?", 'Their grandmother’s village'],
  ['EPG', "What's the furthest {name} has ever travelled?", 'All the way to Brazil'],
  ['EPG', "What is {name}'s funniest travel story?", 'Got on the right bus going the wrong way for two hours'],
  ['EPG', "What did {name} pack that they didn’t need on a big trip?", 'An iron'],
  ['EPG', "Where would {name} live if they could live anywhere?", 'A little house by the sea in Ghana'],
  ['EPG', "What city did {name} get lost in?", 'Paris'],
  ['EP', "What did {name}'s childhood home look like?", 'A bungalow with a blue gate and a guava tree'],
  ['EPG', "What was the view from {name}'s bedroom window growing up?", 'The neighbour’s chickens'],
  ['EPG', "What's the best holiday {name} ever had?", 'A week at the beach with all the cousins'],
  ['EPG', "Which country has {name} always dreamed of visiting?", 'Japan'],

  // ——— habits & quirks
  ['EPGY', "What does {name} always say when they answer the phone?", '“Who is this?”'],
  ['EPGY', "What is {name}'s favourite saying?", '“Slowly, slowly, the bird builds its nest”'],
  ['EPGY', "What does {name} always lose?", 'Their reading glasses, usually on their head'],
  ['EPGY', "What does {name} do when they can’t sleep?", 'Rearranges the kitchen'],
  ['EPGY', "What is {name} secretly scared of?", 'Butterflies'],
  ['EPGY', "What is {name}'s hidden talent?", 'They can whistle with two fingers'],
  ['EPGY', "What's the most {name} thing {name} has ever done?", 'Brought their own pepper to a restaurant'],
  ['EPG', "What does {name} keep in their handbag or pockets at all times?", 'A small torch'],
  ['EPGY', "What does {name} shout at the TV?", 'Advice for the footballers'],
  ['EPGY', "What makes {name} laugh until they cry?", 'Old family videos'],
  ['EPG', "What's {name}'s morning routine, in one word?", 'Radio'],
  ['EPGY', "What does {name} do that drives everyone else mad?", 'Turns off every light in the house'],
  ['EPG', "What's the one thing {name} would save from the house?", 'The old photo albums'],
  ['EPGY', "What's {name}'s favourite word?", '“Fantastic”'],
  ['EPGY', "What would {name} name a boat if they had one?", 'The Jollof Queen'],

  // ——— elders specially
  ['E', "What did {name} do for fun before television?", 'Told stories by the lamp with the neighbours'],
  ['E', "What did {name} and their friends do on Sunday afternoons?", 'Walked to the river to watch the boats'],
  ['E', "What household job did {name} do as a child that kids don’t do now?", 'Fetching water from the well'],
  ['E', "What was the first time {name} used a telephone like?", 'They shouted because they thought it had to travel far'],
  ['E', "What did {name}'s mother always cook on special days?", 'Rice and stew with goat meat'],
  ['E', "What was the most exciting thing in {name}'s town when they were young?", 'The first cinema opening'],
  ['E', "What advice did {name}'s grandmother give that they still follow?", 'Never go to bed angry'],
  ['E', "What did {name} wear to dances when they were young?", 'Bell-bottom trousers'],
  ['E', "Which old proverb does {name} use most?", '“The child who is not embraced by the village will burn it down to feel its warmth”'],
  ['E', "What did a phone call cost {name} in effort back then?", 'A two-hour wait at the post office'],
  ['E', "What game did {name} play under the moonlight as a child?", 'Hide and seek behind the cassava farm'],
  ['E', "What did {name} do on the day they first saw an aeroplane?", 'Ran after it waving'],
  ['E', "What was {name}'s job in the family when guests came?", 'Serving the drinks and staying quiet'],
  ['E', "Which neighbour from {name}'s childhood would they love to see again?", 'The tailor who gave them sweets'],
  ['E', "What did {name} write letters about?", 'Everything that happened in the town, to a cousin abroad'],

  // ——— parents specially
  ['P', "What did {name} swear they would never do as a parent?", 'Say “because I said so”'],
  ['P', "What's the most embarrassing thing {name} did in front of their kids' friends?", 'Danced at the school gate'],
  ['P', "What was {name}'s favourite thing to do before they had kids?", 'Sleep until noon on Saturdays'],
  ['P', "What did {name} do at university that their kids don’t know about?", 'Ran the campus radio for a term'],
  ['P', "Which of {name}'s childhood toys would they love to have back?", 'A red tricycle'],
  ['P', "What was {name}'s worst ever hairstyle?", 'A high-top fade in 1991'],
  ['P', "What fashion trend did {name} love that they now regret?", 'Shoulder pads'],
  ['P', "What did {name}'s parents do that {name} now does too?", 'Hums while cooking'],
  ['P', "What was {name}'s go-to dance at parties in their twenties?", 'The Running Man'],
  ['P', "What's the bravest thing {name} ever did?", 'Moved to a new country alone'],

  // ——— grown-ups
  ['G', "What job did {name} do for one day and quit?", 'Selling ice cream at a festival'],
  ['G', "What was {name}'s first flat or room like?", 'Tiny, with a sink next to the bed'],
  ['G', "What's the most chaotic group chat {name} is in?", 'The cousins’ chat'],
  ['G', "What hobby did {name} start and abandon?", 'Pottery'],
  ['G', "What's the last thing {name} cried at in a film?", 'An animated film about a robot'],
  ['G', "Which app does {name} spend too long on?", 'The recipe app, without cooking anything'],
  ['G', "What is {name}'s go-to party trick?", 'Can name every capital city in Africa'],
  ['G', "What was {name}'s most dramatic phase as a teenager?", 'Only wore black for a year'],

  // ——— young ones
  ['Y', "What is {name}'s favourite animal?", 'An axolotl'],
  ['Y', "What would {name} do with a superpower for one day?", 'Fly to school'],
  ['Y', "What is {name}'s favourite thing to do on a Saturday?", 'Build a den out of sofa cushions'],
  ['Y', "What does {name} want to be when they grow up?", 'A vet for big cats'],
  ['Y', "What is {name}'s favourite cartoon or show?", 'Bluey'],
  ['Y', "What is the funniest joke {name} knows?", 'Why did the banana go to the doctor? It wasn’t peeling well'],
  ['Y', "What would {name} name a pet dragon?", 'Pepper'],
  ['Y', "What's the best present {name} has ever got?", 'A bike with streamers'],
  ['Y', "What is {name}'s favourite song right now?", 'A song from a dance video'],
  ['Y', "If {name} could have any pet, what would it be?", 'A penguin'],
  ['Y', "What is {name}'s favourite game in the playground?", 'Tag, but with special rules they made up'],
  ['Y', "What is {name} best at in the whole family?", 'Finding the TV remote'],
  ['Y', "What does {name} want to invent?", 'Shoes that tie themselves'],
  ['Y', "What is {name}'s favourite thing about Grandma or Grandpa?", 'Their stories'],
  ['Y', "What would {name} cook for the whole family?", 'Pancakes with sprinkles'],
  ['Y', "Where would {name} go on a magic carpet?", 'To the moon'],
  ['Y', "What is the scariest thing {name} has ever done?", 'Jumped off the high diving board'],
  ['Y', "What is {name}'s favourite word right now?", '“Actually”'],

  // ——— family & holidays (everyone)
  ['EPGY', "What is {name}'s favourite family tradition?", 'Watching the same old film every Christmas Eve'],
  ['EPGY', "What's the best gift {name} has ever been given?", 'A handwritten recipe book'],
  ['EPGY', "What does {name} love most about family gatherings?", 'The arguments about whose jollof is best'],
  ['EPG', "Who in the family does {name} call when they need a laugh?", 'Their youngest cousin'],
  ['EPGY', "What's {name}'s favourite memory of a holiday at home?", 'Everyone cooking together at midnight'],
  ['EPG', "Which family recipe is {name} the keeper of?", 'Grandma’s chin chin'],
  ['EPGY', "What job does {name} always end up doing at family parties?", 'Making sure everyone has a plate'],
  ['EPGY', "What would {name}'s theme music be?", 'A talking drum solo'],
  ['EPGY', "If {name} wrote a book, what would it be called?", 'Slowly, Slowly'],
  ['EPG', "What did {name} name their first ever pet or plant?", 'Mr. Green'],
  ['EPGY', "What does {name} do on New Year’s Eve?", 'Falls asleep before midnight every year'],
  ['EPGY', "What's {name}'s favourite smell?", 'Rain on hot ground'],
  ['EPGY', "What would {name} do with a free afternoon tomorrow?", 'Sit outside with a cold drink and the radio'],
  ['EPGY', "Which family member is {name} most like?", 'Their grandfather'],
  ['EPG', "What was the best thing about the street {name} grew up on?", 'The football games that lasted until dark'],
];

const CODE: Record<string, Gen> = { E: 'elder', P: 'parent', G: 'grownup', Y: 'young' };

export interface TTTPrompt {
  id: string;
  text: string;
  gens: Gen[];
  lie: string;
}

export const TTT_PROMPTS: TTTPrompt[] = ROWS.map(([codes, text, lie], i) => ({
  id: 't' + i,
  text,
  gens: codes.split('').map((c) => CODE[c]),
  lie,
}));

export function fillName(text: string, name: string): string {
  return text.replace(/\{name\}'s/g, possessive(name)).replace(/\{name\}/g, name);
}

export function possessive(name: string): string {
  return /s$/i.test(name) ? `${name}’` : `${name}’s`;
}
