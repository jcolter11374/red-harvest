// Hand-written dialogue for the five villagers and the Gosplan telegraph.
// Lines react to season, weather, time of day, quota progress, friendship and farm events.
import { CROPS } from './data.js';
import { HISTORY_TOPICS, HISTORY_BANTER, historyGreeting, historyTelegramLines } from './history.js';

const pick = (arr, seed) => arr[Math.abs(Math.floor(seed)) % arr.length];
const hour = g => Math.floor(g.time.minute / 60);
const daysLeft = g => 14 - g.time.day;
const quotaRatio = g => g.kolkhoz.delivered / g.kolkhoz.quota;
// how the plan is going: ahead / ontrack / behind / critical / done
export function planState(g) {
  if (g.kolkhoz.delivered >= g.kolkhoz.quota) return 'done';
  const expected = g.time.day / 14;
  const r = quotaRatio(g);
  if (r >= expected + 0.1) return 'ahead';
  if (r >= expected - 0.15) return 'ontrack';
  if (daysLeft(g) <= 3) return 'critical';
  return 'behind';
}
const tier = f => (f >= 7 ? 2 : f >= 3 ? 1 : 0);
const ripeCount = g => Object.values(g.soil).filter(s => s.crop?.ready).length;
const growing = g => Object.values(g.soil).filter(s => s.crop).length;

// ---------------------------------------------------------------- greetings
// Each entry: [condition(g, n) -> bool, text or [variants]]. First match wins; the
// final pools are tiered by friendship.
const GREETINGS = {
  marfa: [
    [g => g.kolkhoz.hungerDays > 0, ['The children asked me for bread this morning and I gave them a story instead. Stories do not fill bellies, Chairman. Fill the granary.', 'Hunger is a quiet thing at first. Then it is not quiet at all. The granary, child. Please.']],
    [g => g.kolkhoz.strikes >= 2, ['They took the seed grain. My grandmother lived through the famine of ninety-one, and she said the first thing they take is always the seed.']],
    [g => hour(g) < 8, ['Up with the rooster, Chairman? Good. The rooster is the only one in this village who never misses a day.', 'Morning dew on the cabbages. That is the earth saying thank you before you have even started.']],
    [g => hour(g) >= 20, ['It is late, golubchik. Even Stalin sleeps, they say. Go home to your stove.', 'The stars are out. My mother used to say each one is a soul counting the sheaves below.']],
    [g => g.weather === 'rain', ['Rain! My knees told me yesterday. Never trust the radio over an old woman\'s knees.', 'Let it rain. Every drop is one less bucket for you to carry from the well.']],
    [g => g.weather === 'snow', ['Snow on the roofs, smoke from the chimneys. Krasnopolye looks like a painted box in winter.']],
    [g => planState(g) === 'critical', ['They say Volkov has been writing letters at night. Fill that wagon, child, before his pen gets any busier.']],
    [g => planState(g) === 'done', ['The quota is met! I lit a candle for you. Do not tell the Commissar.']],
    [g => g.time.season === 'autumn' && g.time.day <= 2, ['Autumn already. Time to salt the cabbage and patch the felt boots.']],
  ],
  vasily: [
    [g => g.tractor.broken, ['She threw a rod. I told you, second gear! One part and one can of kerosene and I will have her purring again.']],
    [g => g.tractor.repaired && g.tractor.condition <= 25, ['Hear that knock? That is the sound of a tractor telling you she is tired. Ease off, or she will quit on you in the middle of a furrow.']],
    [g => !g.tractor.repaired && g.time.day >= 5, ['Still no parts? The Fordson is sulking in her bay like a jilted bride. Two sets of parts, one can of kerosene.']],
    [g => g.tractor.repaired && g.tractor.fuel < 15, ['Her tank is nearly dry, Chairman. A tractor runs on kerosene, not on slogans.']],
    [g => g.tractor.repaired, ['She runs! Every time I hear that engine I could kiss the district committee. Almost.', 'Treat her gently in the furrows. Second gear, never third, and she will plow until Judgement Day.']],
    [g => hour(g) < 8, ['Morning. Tea is stewed, the stove is lit, the wrenches are cold. Normal day at the MTS.']],
    [g => g.weather === 'rain', ['Rain gets in the magneto. I spend half of spring drying spark plugs on the stove.']],
    [g => planState(g) === 'behind', ['Three kolkhozes wait for the one tractor. If your fields are slow, mine are slow. We are chained together, you and I.']],
  ],
  volkov: [
    [g => g.kolkhoz.strikes >= 2, ['Two failed plans, Chairman. I have defended you to the district once. I will not be able to do it a second time. Do you understand me?']],
    [g => g.kolkhoz.strikes === 1 && planState(g) !== 'done', ['One failed plan is on your record. The district has a long memory and a short temper. So do I.']],
    [g => g.kolkhoz.counterPlan && planState(g) !== 'done', ['Yes, I volunteered you for the counter-plan. Do not look at me like that. Good work is rewarded with more work. That is socialism.']],
    [g => g.kolkhoz.hungerDays > 0, ['The village complains of hunger. Complaints are noted. Complaints are not an excuse to short the wagon.']],
    [g => planState(g) === 'done', ['The plan for this season is fulfilled. I will report it to the district. You have done well, Chairman. Do not let it go to your head.']],
    [g => planState(g) === 'critical', ['Chairman. There are three days left and the wagon is half empty. The district does not accept weather as an explanation. Neither do I.']],
    [g => planState(g) === 'behind', ['The figures are behind the line. Every pood we fail to deliver is a pood some worker in Stalingrad does not eat.']],
    [g => planState(g) === 'ahead', ['Ahead of schedule. Good. I will tell the district nothing yet; they would only raise the quota.']],
    [g => g.kolkhoz.resolutions.length === 0 && g.time.day > 7, ['The Assembly has passed no resolutions. A kolkhoz without resolutions is just a village that shares a barn.']],
    [g => hour(g) >= 20, ['You find me still at my papers. The district wants a report by the first post, and the first post comes at five.']],
  ],
  anya: [
    [g => g.kolkhoz.hungerDays > 0, ['The brigade will not go out on empty stomachs, Chairman. I cannot make them, and I will not try. Put food in the granary.']],
    [g => g.kolkhoz.granary < 9, ['The granary bins are nearly bare. Two more nights, maybe three. Potatoes, cabbage, grain, anything!']],
    [g => g.player.trudodni >= 6 && g.kolkhoz.brigadeDay !== g.dayIndex, ['You have workdays on the books, Chairman. Say the word at the granary and my brigade will water every row you have sown.']],
    [g => g.livestock.some(a => a.product), ['Zorka is waiting for you, Chairman! Fresh milk. Do not make her wait, she sulks worse than Vasily.']],
    [g => g.livestock.every(a => !a.fed) && hour(g) >= 14, ['The troughs are empty and the cows are mooing at me like I am the one who forgot. Please fill them, Chairman!']],
    [g => g.livestock.every(a => a.fed), ['Everyone is fed! Listen to them chewing. That is the happiest sound in the whole Soviet Union.']],
    [g => hour(g) < 8, ['Good morning! I have already milked, swept and read two pages of my primer. The primer is the hardest.']],
    [g => g.weather === 'rain', ['Rain means everyone squeezes into the barn. Ryaba has claimed the hay bale and will not share it.']],
  ],
  pyotr: [
    [g => g.kolkhoz.hungerDays > 0, ['People are coming down to the river with lines who have never fished in their lives. That is how you know a village is hungry.']],
    [g => g.weather === 'rain', ['Rain on the river. The pike rise to look at it. Good day for fishing, bad day for my bones.']],
    [g => g.weather === 'snow', ['The Volga is grey and slow now. In a few weeks you will walk across her. Do not, unless I walk first.']],
    [g => hour(g) >= 19, ['Evening is when the river talks. Sit, if you have time. You never have time, Chairman.']],
    [g => hour(g) < 8, ['Mist on the water. The fish cannot see you, and you cannot see the fish. Very fair.']],
    [g => g.time.season === 'summer', ['Summer. The boys swim off the pier and scare everything to Kazan. Patience.']],
  ],
  lidia: [
    [g => g.kolkhoz.hungerDays > 0, ['Half my class fell asleep at their desks last night. You cannot teach the alphabet to an empty stomach, Chairman. I tried.']],
    [g => hour(g) >= 18 && hour(g) < 22, ['Evening class in a moment. Sit at the back if you like. Nobody will ask you to read aloud. Probably.', 'The lamp is lit and the primers are out. Seven pupils tonight, if Anya brings her brigade.']],
    [g => hour(g) < 8, ['You are early! I am still cutting the pages. The district sent the primers uncut, as if we have nothing but time.']],
    [g => g.weather === 'snow', ['Winter is the best season for likbez. Nobody can work the fields, so everybody can read. The snow is my ally.']],
    [g => g.weather === 'rain', ['Rain, so the reading hut is full. Half of them came to read and half to keep dry. I will take either.']],
    [g => g.unlocks?.gifts?.includes('lidia') && g.time.day % 3 === 0, ['How is Pryanishnikov treating you? Do not skip the chapter on rotation. Everyone skips the chapter on rotation.']],
  ],
  ilya: [
    [g => g.time.season === 'winter', ['The bees are in the cellar under straw, asleep and dreaming of buckwheat. I envy them.', 'Winter. Nothing to do but mend frames and wait for the tax collector. He never hibernates.']],
    [g => g.kolkhoz.hungerDays > 0, ['Your granary is empty and mine has a padlock on it. Do not ask me for grain, Chairman. Ask me in a month, when they have taken it anyway.']],
    [g => hour(g) < 8, ['Early. Bees do not fly until the dew is off. Neither does a sensible man.']],
    [g => g.weather === 'rain', ['Rain. The bees stay home and sulk. So do I.']],
    [g => Object.keys(g.hives || {}).length > 0, ['I hear your hives are working. Remember, smoke, then patience, then honey. Never the other way round.', 'Your bees found my sunflowers yesterday. I recognised the look on their faces.']],
    [g => g.time.season === 'summer', ['Smell that? Buckwheat in flower over the hill. Dark honey, the best in Russia. Do not let anyone from Kuban tell you different.']],
  ],
};

const GREETING_POOLS = {
  marfa: [
    ['Ah, Chairman. Sit, sit. My knees know the weather before the radio does.', 'You are the new one from the district? You look thin. Do they not feed chairmen?'],
    ['There you are. I saved you a pirozhok. Cabbage, of course. What else is there?', 'Good to see you, golubchik. The village talks about you, mostly kindly.'],
    ['My dear Chairman! Come, the samovar is still warm. You are like a grandson to me now, a grandson who works too hard.', 'I told the women at the well: this one has a good heart. Do not prove me wrong.'],
  ],
  vasily: [
    ['Chairman. If you are here to tell me the tractor is urgent, everyone already has. Twice.', 'Mind the oil on the floor. Where are your boots from? The district? Thin soles.'],
    ['Ah, the Chairman. Come, hold this wrench. No, the other end.', 'Chairman! Good. I need someone to complain to who is not a machine.'],
    ['Comrade friend! Pour yourself tea. The good glass, not the one with the crack.', 'You know, the last chairman never came here. You come every day. I notice these things.'],
  ],
  volkov: [
    ['Chairman. How stands the quota?', 'You are at your post. Good. Report.'],
    ['Chairman. Sit. Not for long; the Plan is waiting, and so is my report.', 'Ah. You again. That is not a complaint.'],
    ['Comrade Chairman. I am glad it is you and not someone else. That will not appear in any report.', 'Sit down, please. I have had nobody to speak to all week who was not afraid of me.'],
  ],
  anya: [
    ['Oh! Chairman! Zorka gave four liters this morning. If only the new calves were half so cooperative.', 'Hello, Chairman. Mind the chickens, they bite the important people.'],
    ['Chairman! Look, I wrote my name in chalk on the barn door. Anya. A-N-Y-A. Next week, Sokolova.', 'Good day! The brigade is in good spirits. Mostly because I bribed them with pies.'],
    ['Chairman! You came! I wanted to show you, I read a whole newspaper page by myself yesterday!', 'My favourite chairman. Also my only chairman. Still my favourite.'],
  ],
  lidia: [
    ['Good day, Chairman. Have you come to enrol? The circle is free. The chalk is not, but I will not charge you.', 'Comrade Chairman. Mind the benches, I painted them myself and they are still sticky.'],
    ['Chairman! Marfa read a whole paragraph yesterday. A whole paragraph! I had to go outside for a moment.', 'Sit. Tell me something I can teach tomorrow. They learn faster when the words are about the village.'],
    ['Lidia Orlova, at your service, as my old headmistress used to say. Actually she said it about God. Do not tell anyone.', 'My favourite pupil. Yes, you. You are always welcome here, Chairman, even when you have not done your homework.'],
  ],
  ilya: [
    ['Kolkhoz chairman. You walk onto my land like it is already yours. It is not. Not yet.', 'Mind the hives. They do not care for officials either.'],
    ['Ah, it is you. Sit on the bench, not too near the hives. They are deciding about you.', 'Chairman. You may have honey. You may not have my horse.'],
    ['Come, come. The kettle is on. The bees approve of you, and they have better judgement than the district.', 'My friend the Chairman. Never thought I would say those words in that order.'],
  ],
  pyotr: [
    ['The Volga gives, the Volga takes. Today she is in a giving mood, I think.', 'Chairman. You walk like a man with a list. Put the list down for a minute.'],
    ['Ah, Chairman. The perch were asking after you.', 'Sit on the pier a while. The wood is warm.'],
    ['Old friend. Yes, you are an old friend now. On the river, a year is a long time.', 'I sang for the fish this morning. They did not applaud, but they did not leave either.'],
  ],
};

export function greeting(g, npcId) {
  const n = g.npcs[npcId];
  const seed = g.dayIndex * 7 + npcId.length * 13 + hour(g);
  const news = historyGreeting(g, npcId);
  if (news) return news;
  for (const [cond, text] of GREETINGS[npcId]) {
    if (cond(g, n)) return Array.isArray(text) ? pick(text, seed) : text;
  }
  return pick(GREETING_POOLS[npcId][tier(n.friendship)], seed);
}

// ---------------------------------------------------------------- topics
// Topics are menu choices. `minF` gates personal stories behind friendship.
// `say` is a string, an array (tiered by friendship) or a function(g).
export const TOPICS = {
  marfa: [
    { id: 'old', label: 'The old village', say: ['Before the kolkhoz, every family had its strip of land and its own quarrels. Now we quarrel together, which is at least more efficient.', 'My father had nine strips, scattered like breadcrumbs. He walked more than he plowed. Your one big field would have made him weep, from joy or anger, I never know which.', 'I will tell you a secret. I was afraid of the kolkhoz. Then the first year the barn was full, I cried. I am still a little afraid. Both things are true.'] },
    { id: 'cook', label: 'Cooking advice', say: g => g.kolkhoz.resolutions.includes('rations') ? 'Now the brigades eat properly, I only cook for you. Shchi: one cabbage, one potato. Ukha: a perch and a potato. The stove in your isba does the rest.' : 'Shchi needs a cabbage and a potato, nothing more. Ukha needs a perch and a potato. Kasha needs barley and milk. A tired chairman eats and works till dusk.' },
    { id: 'weather', label: 'What will the weather do?', say: g => ({ rain: 'Tomorrow it rains. Do not water, child, let the sky do the carrying.', snow: 'Tomorrow, snow. Bring in what you can.', overcast: 'Tomorrow, grey. Not rain, not sun. Like most of life.', clear: 'Tomorrow is clear. Water your beds tonight or first thing.' })[g.forecast] },
    { id: 'sayings', label: 'Any wisdom for me?', say: g => pick(['A spoon is dear when lunch is near. Plant before you are hungry.', 'Do not spit in the well; you may need to drink from it. Be kind to Volkov.', 'The wolf is fed by its legs. So is the chairman.', 'Without labour you cannot pull even a fish out of the pond. Ask Pyotr.', 'Measure seven times, cut once. Till only what you can water.'], g.dayIndex) },
    { id: 'family', label: 'Do you have family here?', minF: 4, say: 'Two sons. One went to the city to build tractors, one went to the Civil War and did not come back. I write to the first every month. I write to the second too, sometimes. I just do not post it.' },
    { id: 'icon', label: 'About the corner in your house', minF: 7, say: 'Yes, there is an icon behind the portrait of Lenin. Do not look at me like that. Lenin faces the room; the saint faces the wall. They have an understanding.' },
  ],
  vasily: [
    { id: 'tractor', label: 'The tractor', say: g => g.tractor.repaired ? `She is running. Fuel is at ${Math.round(g.tractor.fuel)} percent. Select your hoe while driving and you plow three by three. Refuel by clicking her with kerosene in hand.` : 'She needs two sets of tractor parts and one can of kerosene. Make parts at my workbench from six stone and four wood, or buy them at the Selpo. Then click her in the bay.' },
    { id: 'mts', label: 'The Machine-Tractor Station', say: ['One tractor for three villages. Everyone wants her in the same week. The district promised five more. The district also promised me a new coat.', 'The MTS is the future, Chairman. A hundred horses in one iron body. Of course, the hundred horses never needed spare gaskets from Leningrad.', 'Between us, the Station is the only place in the district where a man is judged by whether the engine starts, not by what his grandfather owned. I like that.'] },
    { id: 'tools', label: 'Tips for the field?', say: 'Rocks: pickaxe. Stumps: axe. Weeds: sickle or the hoe. Click and drag to work a whole row. And sleep, Chairman. A tired man drops the wrench on his own foot.' },
    { id: 'war', label: 'Were you in the war?', minF: 4, say: 'Armoured train, Tsaritsyn, 1919. I kept the engine alive for eleven days with wire and prayer. Then I swore if I lived, I would only fix things that plow.' },
    { id: 'anya', label: 'You and Anya?', minF: 7, say: 'What about me and Anya? She asks me to explain the carburettor. I explain the carburettor. For an hour. She is a very curious agronomist. That is all. Please do not tell Marfa.' },
  ],
  volkov: [
    { id: 'quota', label: 'The quota', say: g => `This season: ${g.kolkhoz.quota} poods. Delivered: ${g.kolkhoz.delivered}. Days remaining: ${daysLeft(g)}. Deliver harvests to the red wagon on your farm\'s siding. Moscow counts every sack.` },
    { id: 'assembly', label: 'The Village Assembly', say: 'Resolutions are passed at the table in this hall. They cost the treasury and they cost solidarity, which you earn by working with the people, not over them. Electrification, literacy, rations, fuel priority. Choose.' },
    { id: 'kulaks', label: 'What are you looking for here?', say: ['Kulaks. Hoarders. Wreckers. The usual list.', 'Officially, kulaks and wreckers. In practice, I am looking for a reason to write that this village is loyal, so the district leaves it alone. Help me find that reason.', 'I am looking for a way to go home. My district has quotas for villages and quotas for enemies. I fill the first so I do not have to fill the second. Do you understand me, Chairman?'] },
    { id: 'family', label: 'Where are you from?', minF: 4, say: 'Tver. My father was a railway clerk. He wanted me to be a railway clerk. Instead I am a clerk of men. He would say that is worse.' },
    { id: 'doubt', label: 'Do you believe in all this?', minF: 7, say: 'I believe in tractors and schools and electric light in every isba. I believe in them so much that I do not let myself think about the rest. That is the most honest sentence I have said this year.' },
  ],
  anya: [
    { id: 'animals', label: 'The livestock', say: 'Fill the troughs each day, both troughs, and you will find milk and eggs the next morning. Pet them too. Zorka gives more for a chairman who scratches her ears.' },
    { id: 'brigade', label: 'The shock-worker brigade', say: g => g.kolkhoz.resolutions.includes('rations') ? 'Since the Assembly passed the rations, my girls work like Stakhanov himself. Well, like Stakhanov after lunch.' : 'Give the brigades a ration bonus at the Assembly and they will work like Stakhanov himself. Hungry hands drop sheaves.' },
    { id: 'reading', label: 'How is your reading?', say: g => g.kolkhoz.resolutions.includes('literacy') ? 'The literacy circle meets every Tuesday now! I am the best in the class. Out of four. Babushka Marfa is second, but she cheats with her glasses.' : 'Slowly. I learn from the newspaper, but the newspaper only uses long words. If the Assembly made a literacy circle, I would be first in line.' },
    { id: 'dream', label: 'What do you want to be?', minF: 4, say: 'An agronomist! With a white coat and a notebook full of numbers about soil. Vasily says agronomists never get their hands dirty. Vasily has never seen me test a field.' },
    { id: 'mother', label: 'Your family?', minF: 7, say: 'Mama died in the bad winter of twenty-one. I was seven. Babushka Marfa took me in for a year. That is why I am so loud: in her house you had to be, or nobody heard you over the samovar.' },
  ],
  pyotr: [
    { id: 'fishing', label: 'How do I fish?', say: 'Make a rod at Vasily\'s workbench: four wood, three fiber. Then stand on my pier, select the rod and click the water. Perch are common, pike less so, and sterlet... sterlet are for the patient and the lucky.' },
    { id: 'forest', label: 'The forest', say: 'Birch boletes after rain, lingonberries along the bank. The axe takes two wood from a tree each day; the tree grows it back by morning. Take only what you need.' },
    { id: 'river', label: 'Tell me about the Volga', say: ['Mother Volga. She was here before the Tsar, before the Soviets, before me. She will be here after the Five-Year Plan, and after the next one.', 'I ferried merchants, soldiers, priests, then soldiers again, then commissars. The river does not ask which side. Neither did I. It was a good job for not asking.', 'In 1921 I ferried hungry families from the south. Whole villages. Some did not get off on the other side. That is why I do not like empty wagons, Chairman.'] },
    { id: 'song', label: 'Sing me something', minF: 4, say: 'Ey, ukhnem... Ey, ukhnem... One more time, ukhnem. The barge haulers\' song. My father hauled barges. I hauled a ferry. You haul a whole kolkhoz. It is the same song.' },
    { id: 'kolkhoz', label: 'What do you think of the kolkhoz?', minF: 7, say: 'I think it is a big boat with many oars and one man shouting the rhythm. Good boats like that have crossed rivers. Bad ones have sunk. It depends on the man shouting, Chairman.' },
  ],
};

TOPICS.lidia = [
  { id: 'hut', label: 'What is a reading hut?', say: 'An izba-chitalnya. Newspapers on the wall, primers on the shelf, a lamp that burns till ten. Read for an hour at the shelves and you will learn something: farming, livestock, fishing, the steppe. Once a day, Chairman. More than that and it falls out of the other ear.' },
  { id: 'primer', label: 'The words on the blackboard', say: '"My ne raby, raby ne my." We are not slaves, slaves are not we. The first sentence in the primer "Down with Illiteracy". It uses only six letters, and it means something. That is why every adult in Russia learned it first.' },
  { id: 'class', label: 'Who comes to your class?', say: g => g.history?.choices?.likbez === 0 ? 'Eleven since you backed the circle. Anya, of course, and Marfa, who pretends she only comes for the warmth, and three of the brigade. Volkov came once and stood at the back like an inspector, then asked me how to spell "fulfilment".' : 'Five, on a good night. Anya, two girls from her brigade, a widower who wants to read his son\'s letters, and Marfa, who says she is only here for the stove.' },
  { id: 'steppe', label: 'The kurgan on the steppe', say: 'Sarmatians, most likely. Horse nomads, two thousand years ago. They buried their women with bronze mirrors and their men with arrows. If you dig and find anything, bring it to me before you sell it. A village should know who lived here before the village.' },
  { id: 'why', label: 'Why did you come to Krasnopolye?', minF: 4, say: 'The Komsomol called for a cultural army, and I was twenty and from Saratov and very sure of myself. I thought I would bring the light. I found people who already knew everything about land and weather and death, and simply could not write it down. Now I think I am the one being taught.' },
  { id: 'father', label: 'Your family?', minF: 7, say: 'My father was a priest. In a village near Volsk. I put a notice in the Saratov paper when I was eighteen: "I, Lidia Orlova, renounce my father and his religion." It was the only way to be allowed to study. He wrote to me afterwards and said he understood. That was worse than if he had cursed me. You are the only person here who knows. Please let it stay that way.' },
];
TOPICS.ilya = [
  { id: 'bees', label: 'Teach me about bees', say: g => g.unlocks?.gifts?.includes('ilya') ? 'You have a hive now, so listen. Set it on the field, clear ground, near flowers. Sunflower and buckwheat are what they love. Every few days the comb fills; more if there is bloom nearby. Do not open them in winter. Collect with a calm heart.' : 'Bees are like peasants. They work for the hive, not for the beekeeper, and they know very well how much honey you take. Come back when you have earned a hive of your own, Chairman. I do not give bees to strangers.' },
  { id: 'alone', label: 'Why haven\'t you joined the kolkhoz?', say: ['Because I am sixty-one and I have farmed this land since the Count\'s steward rode a white horse. My father\'s bees, my grandfather\'s hives. I will not put them in a common shed with a number on.', 'Because if I join, my bees become everyone\'s bees, and everyone\'s bees are nobody\'s bees. You have seen the common stable. You know what I mean.', 'Because I am stubborn. There. That is the real reason. Do not tell the district; they prefer to think it is politics.'] },
  { id: 'tax', label: 'How do they treat individual farmers?', say: 'A firm assignment for grain: they decide what I can deliver, and it is always more than I can. Agricultural tax, doubled for "individuals". Fail the assignment and they fine you five times the shortfall, and sell your cow to pay it. I am not complaining, Chairman. I am reporting. You like reports.' },
  { id: 'meadow', label: 'Can I cut hay on the steppe?', say: 'The meadows belong to the selsoviet now, so yes, they are yours too. Take a sickle to the tall grass. Every few days it comes back. Feather-grass, kovyl, makes poor hay but plenty of it. The cows will not complain. Cows never read the label.' },
  { id: 'baba', label: 'The stone figure by the kurgan', say: 'A stone baba. The Polovtsy set them up, seven, eight hundred years ago, facing east. My grandmother used to leave a crust of bread at its feet for good weather. I still do, sometimes. It works about as well as the weather bureau.' },
  { id: 'son', label: 'Do you have children?', minF: 4, say: 'A son. He is a Komsomol secretary in Kamyshin and he has written in the district paper that his father is a "backward element". He sends me a postcard at New Year with no signature. I keep them all in the Bible. Both things are true, Chairman. He loves me, and he wrote it.' },
  { id: 'join', label: 'Would you ever join us?', minF: 8, say: g => g.kolkhoz.solidarity >= 50 ? 'Your kolkhoz feeds its people and does not lie to them, which is more than I expected. If I join, it will be because of you and not because of a decree. Not this year. Maybe next spring. Leave a bench for me at the Assembly.' : 'Ask me again when your Assembly is a place where people say what they think. When that happens I will hear about it, out here. The steppe carries voices a long way.' },
];

for (const [id, list] of Object.entries(HISTORY_TOPICS)) TOPICS[id].push(...list);

// `needs`: a newspaper item that must have reached the village before the topic exists at all
const topicExists = (g, t) => !t.needs || g.history?.received?.includes(t.needs);
export function availableTopics(g, npcId) {
  const f = g.npcs[npcId].friendship;
  return TOPICS[npcId].filter(t => topicExists(g, t) && (!t.minF || f >= t.minF));
}
export function topicLine(g, npcId, topicId) {
  const t = TOPICS[npcId].find(x => x.id === topicId);
  if (!t) return '';
  if (typeof t.say === 'function') return t.say(g);
  if (Array.isArray(t.say)) return t.say[Math.min(t.say.length - 1, tier(g.npcs[npcId].friendship))];
  return t.say;
}
export const lockedTopicCount = (g, npcId) => TOPICS[npcId].filter(t => topicExists(g, t)).length - availableTopics(g, npcId).length;

// ---------------------------------------------------------------- daily banter
// One question per villager per day. Each answer: [label, reply, friendship delta, solidarity delta]
export const BANTER = {
  marfa: [
    { q: 'Tell me honestly, Chairman. Is the district going to take the seed grain too?', a: [['No. I will fight for the seed grain.', 'Good. Say it to Volkov exactly that way, and look him in the eye.', 1, 1], ['I do not know.', 'An honest answer. Rarer than sterlet. Thank you.', 0.5, 0], ['That is not your concern, Babushka.', 'Everything in this village is my concern. I was here before the village had a name.', -0.5, -1]] },
    { q: 'Will you come to Anya\'s name-day? There will be pies.', a: [['Of course. I will bring something.', 'Good boy. Something sweet, if you can find it.', 1, 1], ['If the quota allows.', 'The quota, the quota. One evening, Chairman. The wagon will not run away.', 0, 0]] },
    { q: 'Do you believe in the house spirit, the domovoi?', a: [['I leave him bread every night.', 'Then your isba is safe. I knew I liked you.', 1, 0], ['A Chairman cannot believe in spirits.', 'A Chairman cannot say it out loud. That is different.', 0.5, 0]] },
  ],
  vasily: [
    { q: 'Honest question. Horses or tractors?', a: [['Tractors. The future is iron.', 'Ha! Correct answer. I will tell the horses gently.', 1, 0], ['Horses. They do not need kerosene.', 'They need oats, which is kerosene for animals. But fine, fine.', 0.5, 0]] },
    { q: 'The district wants me to work Sundays. What do you say?', a: [['I will write to them for you.', 'You would do that? Chairman, I owe you a bottle. Of oil. For the tractor.', 1.5, 1], ['The Plan needs it, Vasily.', 'The Plan does not need my back. But fine.', -0.5, 0]] },
    { q: 'If I found a part on the black market, would you want to know?', a: [['No. Do it by the book.', 'By the book. Right. The book says parts arrive in 1932.', 0, 1], ['Just make sure it fits.', 'A practical man. We will get along.', 1, -0.5]] },
  ],
  volkov: [
    { q: 'Someone in this village is hiding grain. Do you know who?', a: [['There is no hidden grain here.', 'I will write that. I hope it is true, for both our sakes.', 0.5, 2], ['I will look into it myself.', 'Good. Keep it in the village, Chairman. Things that leave the village do not come back.', 1, 0], ['Talk to Pyotr, he is strange.', 'Pyotr is seventy and talks to fish. I will pretend you did not say that.', -1, -2]] },
    { q: 'The district asks for a speech for the harvest festival. Will you give it?', a: [['Gladly. For the collective!', 'Good. Short sentences. Many numbers.', 1, 1], ['You give it, Commissar.', 'I give every speech. They are tired of my voice. So am I.', 0.5, 0]] },
    { q: 'Do you think the quotas are fair, Chairman?', a: [['The Plan is the Plan.', 'Correct. A safe answer for a dangerous question.', 0.5, 0], ['They are too high for this soil.', 'Hm. I did not hear that. But I will remember it was said honestly.', 1, 0]] },
  ],
  anya: [
    { q: 'Should we name the new calf after the Chairman?', a: [['Only if it works as hard as I do.', 'Then it will be a very tired calf! Agreed.', 1, 1], ['Name it Traktor.', 'TRAKTOR! Vasily will be so happy he will cry.', 1, 0]] },
    { q: 'Can I borrow your newspaper when you are done? I want to practise.', a: [['Take it now. I will read it later.', 'Spasibo! I will read every word, even the boring ones about steel.', 1.5, 0], ['After I read the directives.', 'Of course. I will wait. Patiently. Mostly patiently.', 0.5, 0]] },
    { q: 'Do you think a girl from Krasnopolye could study in Saratov?', a: [['Yes. I will write you a letter of recommendation.', 'You would?! Chairman, I... thank you. I will make you proud.', 2, 1], ['Someday, after the harvest.', 'After the harvest. There is always a harvest. But I will hold you to it.', 0.5, 0]] },
  ],
  pyotr: [
    { q: 'Would you rather catch a big fish once, or a small fish every day?', a: [['A small fish every day.', 'A sensible answer. That is how villages survive.', 1, 0], ['The big one.', 'A chairman\'s answer. Ambitious. Be careful, the big ones bite.', 0.5, 0]] },
    { q: 'They want to dam the river one day for electricity. What do you think?', a: [['Light for every house. It is worth it.', 'Maybe. Light is good. I will miss the old river, that is all.', 0.5, 1], ['The river should stay as she is.', 'You surprise me, Chairman. Do not say that in the Selsoviet.', 1, -0.5]] },
    { q: 'Sit with me a moment. No talking. Can you do that?', a: [['(Sit in silence.)', '...Thank you. That was the best conversation I have had all week.', 1.5, 0], ['I have too much to do.', 'Of course. Go. The river will wait. She is good at it.', -0.5, 0]] },
  ],
};

BANTER.lidia = [
  { q: 'Will you read aloud at the circle tonight? They pay attention when it is the Chairman.', a: [['Yes. Give me the page.', 'Wonderful! Something about tractors, I think. They like tractors.', 1, 1], ['I read too slowly myself.', 'Then you are exactly the right person. Think about it.', 0.5, 0]] },
  { q: 'The district wants a hundred percent literacy by spring. In this village. Is that possible?', a: [['If we work, yes.', 'If we work, and if the lamp oil arrives, and if nobody dies of the plan. Yes. I will write "yes".', 0.5, 1], ['No. But we will try.', 'Thank you for not lying. I will write "yes" anyway; they will not accept anything else.', 1, 0]] },
  { q: 'Should the circle read the newspaper, or Pushkin?', a: [['The newspaper. They need to know the decrees.', 'Sensible. A little dry. Like the bread.', 0.5, 0], ['Pushkin. Let them love reading first.', '"I loved you once..." Anya cried last time. Pushkin it is.', 1, 1]] },
];
BANTER.ilya = [
  { q: 'Have you come to take my horse, Chairman? Be honest.', a: [['No. I came to talk.', 'Hm. Then sit. Talking is free, for now.', 1, 0], ['Not today.', 'Not today. That is what the last one said, too.', 0, 0]] },
  { q: 'Taste this. Buckwheat or lime-blossom?', a: [['Buckwheat. Dark and bitter.', 'A man with a tongue! You can come again.', 1.5, 0], ['Lime-blossom?', 'Lime-blossom is pale as a city girl. This is buckwheat. Try again tomorrow.', 0.5, 0]] },
  { q: 'They say a kolkhoz man who visits a kulak gets written down. Are you worried?', a: [['You are not a kulak. You are a neighbour.', 'Say that to Volkov. No, do not. But thank you.', 1.5, 1], ['A little, yes.', 'Good. Worry keeps you alive. Come anyway.', 0.5, 0]] },
];

for (const [id, list] of Object.entries(HISTORY_BANTER)) BANTER[id].push(...list);

export function todaysBanter(g, npcId) {
  const n = g.npcs[npcId];
  if (n.banterDay === g.dayIndex) return null;
  const list = BANTER[npcId];
  return { ...list[(g.dayIndex + npcId.charCodeAt(0)) % list.length], index: (g.dayIndex + npcId.charCodeAt(0)) % list.length };
}
export function answerBanter(g, npcId, answerIdx) {
  const b = todaysBanter(g, npcId);
  if (!b) return null;
  const [, reply, df, ds] = b.a[answerIdx];
  const n = g.npcs[npcId];
  n.banterDay = g.dayIndex;
  n.friendship = Math.max(0, Math.min(10, n.friendship + df));
  g.kolkhoz.solidarity = Math.max(0, g.kolkhoz.solidarity + ds);
  return { reply, df };
}

// ---------------------------------------------------------------- friendship gifts
// What each villager says when they give their one-time gift (see actions.friendGift).
export const FRIEND_GIFT_LINES = {
  marfa: ['Wait, golubchik. Sit. I am going to tell you my mother\'s recipes, and you are going to remember them, because I am not writing them down. Blini: wheat, an egg, milk. Pirozhki: wheat and cabbage. There. Now you are family.', 'Marfa taught you blini and pirozhki (cook them at your stove).'],
  vasily: ['Chairman, I spent Sunday on her. Do not tell the district I worked Sunday. New gaskets, timing set by ear, the way my old foreman did it. She will wear half as fast now. And here, a spare part, in case.', 'Vasily tuned the tractor: it wears half as fast.'],
  volkov: ['Chairman. I will say this once. If the plan fails again, I will write to the district myself, before the brigade is sent. I can do that once. Only once. Do not make me regret it.', 'Volkov will shield the village from the next requisition.'],
  anya: ['Here! The brigade clubbed together and Vasily soldered it. A proper big can. Now you can water like a Stakhanovite. Do not say no, we already engraved it. Badly.', 'Anya gave you a bigger watering can (35).'],
  pyotr: ['Take this. My father\'s lure, a little spoon of brass. It has been in my tackle box since the Tsar. The sterlet know it. Do not lose it in the reeds.', 'Pyotr gave you his lucky lure: more bites, and more sterlet.'],
  lidia: ['I want you to have my Pryanishnikov. The agronomy textbook, the real one, from my courses. My notes are in the margins. You will learn twice as much at the shelves with it.', 'Lidia gave you her agronomy textbook: reading at the hut teaches twice as much.'],
  ilya: ['All right. All right! You have been patient. Here is a hive, a good one, with a queen I raised myself. Take care of her. And you can build more now; I will tell you how. Wood, fibre and a comb of honey to start them.', 'Ilya gave you a beehive and taught you to build them at the workbench.'],
};

// ---------------------------------------------------------------- gift reactions
export const GIFT_LINES = {
  loved: { lidia: 'For me? Oh, Chairman. I am going to put it where the whole class can see it, and tell them nothing about who gave it.', ilya: 'Now you are talking like a peasant and not a chairman. Sit. I will put the kettle on.', marfa: 'Oh! You remembered what I like. Come here, let me pinch your cheek.', vasily: 'Now THIS is a gift. Chairman, you understand a mechanic\'s heart.', volkov: 'This is... very thoughtful. I will record it as a contribution to morale. Mine.', anya: 'For me?! I am going to tell everyone. EVERYONE.', pyotr: 'Ah. You listen when an old man talks. That is the best gift, and this is the second best.' },
  liked: { lidia: 'Thank you! Everything finds a use in a schoolroom.', ilya: 'Hm. Thank you. I will not pretend I am not pleased.', marfa: 'Spasibo, golubchik.', vasily: 'Thanks. I will find a use for it. I find a use for everything.', volkov: 'Thank you, Chairman. Noted.', anya: 'Thank you, Chairman!', pyotr: 'Thank you. The river thanks you too.' },
};

// ---------------------------------------------------------------- Gosplan telegrams
const T = s => s.toUpperCase();
export function composeTelegram(g) {
  const st = planState(g);
  const left = daysLeft(g);
  const q = g.kolkhoz.quota, d = g.kolkhoz.delivered;
  const seed = g.dayIndex * 31 + g.time.day;
  const ripe = ripeCount(g);
  const lines = [];
  const open = pick(['TO CHAIRMAN KOLKHOZ DAWN OF OCTOBER', 'TO CHAIRMAN KRASNOPOLYE', 'DISTRICT COMMITTEE TO CHAIRMAN DAWN OF OCTOBER'], seed);
  lines.push(open);
  const status = {
    done: [`${g.time.season} PLAN FULFILLED ${d} OF ${q} POODS`, 'DISTRICT NOTES FULFILLMENT WITH SATISFACTION', 'YOUR KOLKHOZ IS NAMED IN THE DISTRICT BULLETIN'],
    ahead: [`DELIVERIES ${d} OF ${q} POODS AHEAD OF SCHEDULE`, 'TEMPO COMMENDED', 'MAINTAIN TEMPO DO NOT RELAX'],
    ontrack: [`DELIVERIES ${d} OF ${q} POODS`, 'TEMPO ADEQUATE', `${left} DAYS REMAIN`],
    behind: [`DELIVERIES ONLY ${d} OF ${q} POODS`, 'TEMPO UNSATISFACTORY', 'INCREASE TEMPO IMMEDIATELY'],
    critical: [`${left} DAYS REMAIN ${q - d} POODS OUTSTANDING`, 'FAILURE WILL BE EXAMINED', 'MOBILIZE ALL HANDS'],
  }[st];
  lines.push(status[0], pick(status.slice(1), seed));
  const extra = [];
  if (ripe >= 6) extra.push(`${ripe} PLOTS STAND RIPE UNHARVESTED`, 'GRAIN IN THE FIELD IS NOT GRAIN IN THE WAGON');
  if (!g.tractor.repaired) extra.push('MTS REPORTS TRACTOR IDLE', 'REPAIR TRACTOR AT ONCE PARTS AVAILABLE AT SELPO');
  else extra.push('MTS REPORTS TRACTOR OPERATIONAL GOOD');
  if (g.weather === 'rain') extra.push('RAIN IS NO EXCUSE');
  if (g.forecast === 'rain') extra.push('METEOROLOGICAL BUREAU FORECASTS RAIN TOMORROW');
  if (g.time.season === 'winter') extra.push('PREPARE SEED STOCK FOR SPRING SOWING', 'WINTER RYE IS THE ONLY CROP FOR THIS SEASON');
  if (g.time.season === 'autumn') extra.push('SOW WINTER RYE BEFORE FROST');
  if (g.time.season === 'summer') extra.push('SUGAR BEET AND SUNFLOWER ARE PRIORITY INDUSTRIAL CROPS');
  if (g.time.season === 'spring') extra.push('FLAX AND WHEAT ARE PRIORITY CROPS THIS SPRING');
  if (!g.kolkhoz.resolutions.includes('literacy')) extra.push('LITERACY CIRCLES ARE ENCOURAGED');
  if (!g.kolkhoz.resolutions.includes('electrification')) extra.push('ELECTRIFICATION PLUS SOVIET POWER EQUALS COMMUNISM');
  if (g.kolkhoz.granary < 9) extra.push('REPORTS OF FOOD SHORTAGE ARE KULAK RUMOURS DO NOT SPREAD THEM');
  if (g.kolkhoz.strikes) extra.push(`${g.kolkhoz.strikes} FAILED PLAN${g.kolkhoz.strikes > 1 ? 'S' : ''} ON RECORD`, 'DISTRICT IS WATCHING');
  if (g.kolkhoz.solidarity < 10) extra.push('REPORTS OF LOW MORALE IN KRASNOPOLYE WORK WITH THE PEOPLE');
  if (growing(g) === 0 && g.time.season !== 'winter') extra.push('NO SOWING REPORTED EXPLAIN');
  extra.push(...historyTelegramLines(g));
  extra.push(pick(['THE PLAN IS LAW', 'FIVE YEAR PLAN IN FOUR YEARS', 'FOR THE COLLECTIVE', 'GLORY TO LABOUR', 'EVERY POOD COUNTS'], seed + 3));
  lines.push(pick(extra, seed), pick(extra, seed + 1));
  const uniq = [...new Set(lines)];
  return T(uniq.join(' STOP ') + ' STOP');
}
