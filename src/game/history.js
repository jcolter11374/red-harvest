// Historical layer: newspaper items and village decisions dated to the real calendar of
// collectivization on the Lower Volga, 1930-31, plus handbook notes and history-aware dialogue.
//
// Each game season stands for roughly a quarter of the real year, so the paper runs a little
// ahead of the in-game calendar. The datelines are real; Krasnopolye and its people are not.
//
// Event shape:
//   id, at: [year, season, day]  when it reaches the village (game calendar)
//   paper, date                  masthead and real dateline
//   headline, body: [paragraphs]
//   choices?: [{ label, outcome, fx }]   a decision for the Chairman (answer any time)
//   requires?(g)                 skip the item if false when it comes due
//   notes?: [handbook note ids]  notes it unlocks
// fx: { solidarity, rubles, friendship: { npc: delta }, items: { id: qty }, granary }
import { SEASONS, DAYS_PER_SEASON } from './data.js';
import { addItem, removeItem, countItem } from './actions.js';

const YEAR_DAYS = DAYS_PER_SEASON * SEASONS.length;
export const calendarDay = (year, season, day) => (year - 1930) * YEAR_DAYS + SEASONS.indexOf(season) * DAYS_PER_SEASON + day;
const today = g => calendarDay(g.time.year, g.time.season, g.time.day);

// Choices made earlier shape later items. `chose(g, 'kulak_list', 1)`
export const chose = (g, id, idx) => g.history?.choices?.[id] === idx;
const seen = (g, id) => !!g.history?.received?.includes(id);

export const HISTORY_EVENTS = [
  // ------------------------------------------------------------------ spring 1930
  {
    id: 'tempo', at: [1930, 'spring', 1], paper: 'Pravda', date: '6 January 1930',
    headline: 'On the Tempo of Collectivization',
    body: [
      'The Central Committee resolves that the Lower Volga, the Middle Volga and the North Caucasus shall complete the collectivization of their farms "in the main" by the autumn of 1930, or at the latest by the spring of 1931.',
      'The First Five-Year Plan, adopted only last year, had expected a fifth of the sown land to be collective by 1933. District committees are now competing to report the highest percentage first.',
      'In Krasnopolye the kolkhoz was formed on paper in a single evening meeting. Nobody you have spoken to remembers voting.',
    ],
    notes: ['fyp', 'kolkhoz'],
  },
  {
    id: 'twentyfive', at: [1930, 'spring', 2], paper: 'Bednota', date: 'February 1930',
    headline: 'Twenty-Five Thousand Workers to the Countryside',
    body: [
      'The November Plenum called for 25,000 experienced industrial workers to go to the villages and lead the new collective farms. More than 27,000 were chosen from the factories of Leningrad, Moscow, the Donbass and the Urals. Most of them arrived this winter.',
      'Many have never sown a field. They know lathes, shifts and production meetings. The peasants call them "the ones from the city", and the district calls them the best sons of the working class.',
      'Some villages greet them with bread and salt. Some greet them with silence. A few have been beaten.',
    ],
    notes: ['twentyfive'],
  },
  {
    id: 'kulak_list', at: [1930, 'spring', 4], paper: 'Selsoviet', date: 'February 1930',
    headline: 'A List for the District',
    body: [
      'Volkov comes to you with a sheet of paper and does not sit down. The decree of 30 January divides kulaks into three categories: the first to be arrested, the second deported to the North, the Urals or Siberia, the third resettled on poor land at the edge of their own district. The district has given Krasnopolye a figure: one household.',
      'The name written at the top is Zhukov. Two horses, a tin roof, a seasonal hired hand at harvest time. Old Zhukov fought the Whites in 1919. His wife is Marfa\'s goddaughter. They have four children.',
      '"I need a name or I need an argument," Volkov says. "By tomorrow."',
    ],
    choices: [
      { label: 'Sign the list.', outcome: 'The carts came before dawn. The Zhukovs were allowed one sack each. Nobody in the village came out to watch, and nobody looked at you at the well that afternoon. Their horses are in the kolkhoz stable now.', fx: { solidarity: -8, friendship: { volkov: 1, marfa: -2 } } },
      { label: 'Argue they are middle peasants, not kulaks.', outcome: 'You and Volkov write it together: hired labour seasonal only, horses used for the common sowing, a veteran of the Red Army. The district accepts it, for now, with a note in the margin. Volkov hands you the file and says nothing. He looks older.', fx: { solidarity: 4, friendship: { volkov: -1, marfa: 1 } } },
      { label: 'Warn the Zhukovs tonight.', outcome: 'By morning the Zhukov house is empty except for the icon in the corner. Word comes that they took the night ferry and are making for the construction sites at Stalingrad, where a man with strong arms is not asked many questions. Volkov knows what happened. He writes "fled" and does not ask you anything.', fx: { solidarity: 2, friendship: { volkov: -2, pyotr: 1 } } },
    ],
    notes: ['kulak'],
  },
  {
    id: 'slaughter', at: [1930, 'spring', 6], paper: 'Village talk', date: 'February 1930',
    headline: 'Knives in the Cowsheds',
    body: [
      'A rumour has gone round the Volga villages: every cow, sheep and hen will be taken into the kolkhoz. In the next village over, families killed their calves and pigs overnight rather than hand them in. "Eat it now, or the kolkhoz eats it later."',
      'Across the Union the herds are shrinking fast. Stalin will tell the Party Congress this summer that a third of the cattle and a fifth of the horses have been lost. Without horses, the fields will need tractors that do not yet exist.',
      'Two Krasnopolye families have their knives out. They are waiting to hear what you say.',
    ],
    choices: [
      { label: 'Promise that a family cow stays with its family.', outcome: 'You stand on the well cover and say it plainly. A household keeps its own cow and its hens. The knives go back in the drawer. Volkov asks, later, on whose authority you said it. On the Party\'s, you hope, if the Party has not changed its mind again.', fx: { solidarity: 4, friendship: { anya: 1, volkov: -0.5 } } },
      { label: 'Order every animal brought to the kolkhoz barn.', outcome: 'The animals come in, thinner than they should be, and one fewer than the list. That night a calf is found with its throat cut in a ditch. Anya cries over it in the barn and will not tell you who did it.', fx: { solidarity: -5, friendship: { anya: -1, volkov: 0.5 } } },
    ],
    notes: ['resistance'],
  },
  {
    id: 'dizzy', at: [1930, 'spring', 8], paper: 'Pravda', date: '2 March 1930',
    headline: 'Dizzy with Success',
    body: [
      'An article by Comrade Stalin. Collective farms "must not be established by force". Local officials have "become dizzy with success", have run ahead, have socialized dwellings, small livestock and poultry, have taken the bells down from churches without asking the people. All of this is condemned as a distortion of the Party line.',
      'Printed the same day: the Model Charter of the Agricultural Artel. Land, draught animals and implements are held in common. A household may keep its cottage garden, a cow, small livestock and poultry.',
      'Volkov read it twice in the Selsoviet and then went outside for a long time. In January the district was pressing for one hundred percent. Now the people who pressed hardest are being called dizzy.',
    ],
    notes: ['dizzy', 'kolkhoz'],
  },
  {
    id: 'leaving', at: [1930, 'spring', 9], paper: 'Selsoviet', date: 'March 1930',
    headline: 'Applications to Leave the Kolkhoz',
    body: [
      'Within days of the article, three families come to the Selsoviet with written applications to leave the kolkhoz. Across the Union, more than half the households counted as "collectivized" in March will have left by summer.',
      'The charter says they may go. It does not say which land they get, or whether their horse comes back with them.',
    ],
    choices: [
      { label: 'Let them go, with their horse and seed.', outcome: 'You shake hands with each of them. The fields are smaller tonight and so is the kolkhoz seed fund. Marfa says it is the first time in her life she has seen anyone leave anything with permission.', fx: { solidarity: 5, items: { seed_wheat: -4 }, friendship: { marfa: 1, volkov: -1 } } },
      { label: 'Let them go, to the land by the far ravine.', outcome: 'They get the stony strips at the far end of the district, two hours\' walk from the village, as many leavers did that spring. The families go. Their neighbours notice what they were given.', fx: { solidarity: -3, friendship: { volkov: 1 } } },
      { label: 'Ask them to stay until the harvest.', outcome: null, fx: {} },
    ],
    notes: ['dizzy'],
  },
  {
    id: 'bell', at: [1930, 'spring', 11], paper: 'District order', date: 'March 1930',
    headline: 'The Church Bell for the Industrialization Fund',
    body: [
      'The district orders the bell of Krasnopolye\'s Church of the Intercession taken down and sent for scrap. Bronze is needed for the factories. Across the country churches are being closed and their bells melted down, usually by a vote of a "general meeting" that few people attended.',
      'On 14 March the Central Committee condemned closing churches "by administrative means", against the will of the villagers. The order on your desk is dated a week before that.',
      'Marfa has been at the church door since morning. So have a dozen other women.',
    ],
    choices: [
      { label: 'Take the bell down as ordered.', outcome: 'It takes six men and the tractor chain. The bell cracks when it hits the ground, and the women watching make a sound you will not forget. The district thanks the kolkhoz for its contribution to industry.', fx: { solidarity: -5, rubles: 40, friendship: { marfa: -2, volkov: 1 } } },
      { label: 'Cite the March resolution and put it to the village.', outcome: 'The Assembly votes. The bell stays. Volkov sends a carefully worded report quoting the resolution back at the district. Marfa brings you a pirozhok without saying why.', fx: { solidarity: 4, friendship: { marfa: 2, volkov: -0.5 } } },
    ],
    notes: ['church'],
  },
  {
    id: 'babi_bunt', at: [1930, 'spring', 13], paper: 'Village talk', date: 'March 1930',
    headline: 'The Women Stop the Seed Cart',
    body: [
      'In a village downriver the women formed a line across the road when the brigade came to take the seed grain to the central store. They had children on their hips and pitchforks behind their backs. The men stood back: a man who raised his hand would be a kulak, but the women, the officials said, were only "backward".',
      'These women\'s riots, the bab\'i bunty, are happening all over the countryside this spring. Some end with seed grain returned. Some end with arrests.',
    ],
    notes: ['resistance'],
  },

  // ------------------------------------------------------------------ summer 1930
  {
    id: 'stz', at: [1930, 'summer', 1], paper: 'Pravda', date: '17 June 1930',
    headline: 'First Tractor off the Line at Stalingrad',
    body: [
      'The Stalingrad Tractor Plant, on the bank of the Volga downriver from you, has opened and turned out its first wheeled tractor. The design is the American McCormick-Deering 15-30; the factory buildings were designed by an American firm and much of the machinery came from abroad.',
      'Stalin sends a telegram of congratulation. The plant is meant to turn out well over a hundred tractors a day. For now it makes them slowly, and many come back broken.',
      'Vasily has pinned the photograph from the newspaper above his workbench.',
    ],
    notes: ['mts'],
  },
  {
    id: 'congress', at: [1930, 'summer', 3], paper: 'Pravda', date: 'July 1930',
    headline: 'Sixteenth Party Congress: the Offensive Along the Whole Front',
    body: [
      'The Congress, sitting from 26 June to 13 July, declares a "full-scale offensive of socialism along the whole front". The Five-Year Plan is to be fulfilled in four years.',
      'In his report Comrade Stalin admits the losses of livestock in the countryside and promises that the kolkhozes and state farms will make them good within two or three years.',
    ],
    notes: ['fyp'],
  },
  {
    id: 'chayanov', at: [1930, 'summer', 5], paper: 'Pravda', date: 'Summer 1930',
    headline: 'Arrests of the "Labouring Peasant Party"',
    body: [
      'The OGPU announces the arrest of the economists Nikolai Kondratiev and Alexander Chayanov, among others, as leaders of a counter-revolutionary "Labouring Peasant Party". No such party existed. Chayanov had spent his life studying how peasant families farm and had argued for small cooperatives built up gradually.',
      'Anya comes to you holding a thin grey book with Chayanov\'s name on the cover. She bought it in Saratov with her own money.',
      '"Do I have to burn it?" she asks.',
    ],
    choices: [
      { label: 'Keep it. Hide it in the hayloft.', outcome: 'She hugs the book, then you, then remembers you are the Chairman and stands up straight. "For after," she says. You do not ask after what.', fx: { friendship: { anya: 2 } } },
      { label: 'Burn it. It is not worth the risk.', outcome: 'She burns it in the barn stove, page by page, reading the last lines of each before it goes in. She does not argue. That is worse than if she had.', fx: { friendship: { anya: -1 }, solidarity: -1 } },
      { label: 'Give it to me. I will keep it safe.', outcome: 'You put it in your own trunk, under your spare shirt. If anyone finds it, it is the Chairman\'s book. Anya understands exactly what that means.', fx: { friendship: { anya: 1.5, volkov: 0 }, solidarity: 1 } },
    ],
    notes: ['trials'],
  },
  {
    id: 'likbez', at: [1930, 'summer', 8], paper: 'Izvestia', date: '14 August 1930',
    headline: 'Universal Compulsory Primary Education',
    body: [
      'A decree makes four years of primary schooling compulsory for every child in the Union. Alongside it, the campaign for the liquidation of illiteracy, likbez, is sending teachers and primers into the villages for adults too.',
      'The 1926 census found that most village women could not read at all. In Krasnopolye, the number who can read a newspaper is smaller than the number who can recite the liturgy.',
      'Krasnopolye\'s reading hut, the izba-chital\'nya, runs on Lidia Orlova\'s goodwill and one smoking lamp. The Selsoviet could fund it properly: a stove, a second lamp, the newspapers and a shelf of books. It would cost 60 rubles.',
    ],
    choices: [
      { label: 'Fund the reading hut. (60 ₽)', outcome: 'You whitewash the walls, hang a second lamp and a portrait, and put the newspapers on a nail. Lidia cries a little and pretends it is the whitewash. On the first evening eleven people come. Most of them came for the warmth. Four stay to read.', fx: { rubles: -60, solidarity: 4, friendship: { anya: 1, marfa: 0.5, pyotr: 0.5, vasily: 0.5, volkov: 0.5 } }, cost: 60 },
      { label: 'Not this year.', outcome: 'Anya says nothing, but she reads the decree aloud in the barn to the cows, slowly, twice.', fx: { friendship: { anya: -0.5 } } },
    ],
    notes: ['likbez'],
  },
  {
    id: 'good_harvest', at: [1930, 'summer', 12], paper: 'Bednota', date: 'August 1930',
    headline: 'A Bumper Year on the Volga',
    body: [
      'The weather has been kind. Across the Union the 1930 grain harvest will be the best for years, and the State means to take a much larger share of it: procurement plans for the autumn are being raised again.',
      'A good harvest is a dangerous thing. It sets the figure that next year\'s plan will be measured against.',
    ],
  },

  // ------------------------------------------------------------------ autumn 1930
  {
    id: 'procurement', at: [1930, 'autumn', 1], paper: 'Pravda', date: 'September 1930',
    headline: 'Grain Procurement Is the First Duty of Every Kolkhoz',
    body: [
      'Brigades of procurement agents, Komsomol members and workers from the towns are spreading through the grain regions. Kolkhozes are urged to adopt "counter-plans", promising more than the figure they were given.',
      'The kolkhoz delivers first. What is left is divided among members by the workdays they have earned, the trudodni. If little is left, little is divided.',
    ],
    notes: ['procurement', 'trudoden'],
  },
  {
    id: 'search', at: [1930, 'autumn', 4], paper: 'Selsoviet', date: 'October 1930',
    headline: 'The Brigade with the Iron Rods',
    body: [
      'A procurement brigade from the district arrives with long iron probes for searching floors, haystacks and gardens for hidden grain. Their leader is nineteen and has a list of every household that has ever been called a kulak.',
      'They want you to lead them from house to house.',
    ],
    choices: [
      { label: 'Let them search.', outcome: 'They find two buried sacks under Fedotov\'s floor and a crock of millet in a widow\'s stove. The grain goes to the district. The brigade leader writes your name in his report with the word "cooperative" beside it. The village writes it somewhere else.', fx: { solidarity: -6, rubles: 30, friendship: { volkov: 1, marfa: -1 } } },
      { label: 'Vouch for the village and hand over kolkhoz stock instead.', outcome: 'You open the kolkhoz store and let them fill their cart from it, so they do not go into people\'s homes. They leave with a full cart and a short report. The store is lighter for it.', fx: { solidarity: 4, granary: -8, friendship: { volkov: -0.5, marfa: 1 } } },
      { label: 'Lead the search yourself, gently.', outcome: 'You knock before every door and you probe the haystacks yourself, carefully, and you miss things you are not looking very hard for. The brigade leader suspects you. He cannot prove anything.', fx: { solidarity: 1, friendship: { volkov: 0.5 } } },
    ],
    notes: ['procurement'],
  },
  {
    id: 'second_wave', at: [1930, 'autumn', 7], paper: 'Bednota', date: 'Autumn 1930',
    headline: 'The Second Drive into the Kolkhozes',
    body: [
      'With the harvest in, the campaign begins again, more carefully this time. Individual farmers, the edinolichniki, face higher taxes and higher delivery quotas. The kolkhoz gets the best land and the tractor.',
      'The families who left Krasnopolye in the spring are watching to see what happens to them.',
    ],
  },
  {
    id: 'returners', at: [1930, 'autumn', 8], paper: 'Selsoviet', date: 'November 1930',
    headline: 'Two Families Ask to Rejoin',
    requires: g => g.history.choices.leaving === 0 || g.history.choices.leaving === 1,
    body: [
      'Two of the households that left in the spring come back to the Selsoviet with new applications. Their tax this autumn was more than their harvest could pay.',
    ],
    choices: [
      { label: 'Welcome them back.', outcome: null, fx: { solidarity: 3, items: { seed_wheat: 2 } } },
    ],
  },
  {
    id: 'prompartiya', at: [1930, 'autumn', 10], paper: 'Pravda', date: '25 November to 7 December 1930',
    headline: 'The Trial of the "Industrial Party"',
    body: [
      'In the Hall of Columns in Moscow, eight engineers and planners, among them the heat engineer Leonid Ramzin, confess to wrecking Soviet industry on the orders of foreign powers. Crowds march outside demanding death. The sentences are later commuted.',
      'The lesson is printed in every paper: when a machine breaks, look for the wrecker.',
      'Vasily has started writing down the date and cause of every breakdown at the MTS in a notebook, and keeping the notebook in his coat.',
    ],
    notes: ['trials'],
  },
  {
    id: 'trudoden', at: [1930, 'autumn', 13], paper: 'Kolkhoz bulletin', date: 'Late 1930',
    headline: 'Paying by the Workday',
    body: [
      'Kolkhozes are told to keep accounts in trudodni, workdays. A day of ploughing may count as one and a half; a day minding geese as half. After the State has had its deliveries and the seed fund is set aside, the rest of the harvest and any money are shared out in proportion.',
      'Your own book shows what you have earned. In most kolkhozes this year the share-out will be small.',
    ],
    notes: ['trudoden'],
  },

  // ------------------------------------------------------------------ winter 1930-31
  {
    id: 'mts_contract', at: [1930, 'winter', 2], paper: 'Bednota', date: 'January 1931',
    headline: 'More Machine-Tractor Stations',
    body: [
      'The Machine-Tractor Stations will be expanded across the grain regions. Kolkhozes sign contracts with their MTS and pay for ploughing and threshing in kind, out of the harvest.',
      'Whoever owns the tractor knows how much grain there is. That is not an accident.',
    ],
    notes: ['mts'],
  },
  {
    id: 'deportations', at: [1930, 'winter', 5], paper: 'Village talk', date: 'February 1931',
    headline: 'Trains to the East',
    body: [
      'A second, larger wave of deportations is being prepared for the spring. Pyotr has seen the trains at the junction: cattle cars, with a stovepipe through the roof and faces at the slats. By the end of 1931 nearly two million people will have been sent to "special settlements" in the North, the Urals, Siberia and Kazakhstan.',
    ],
    notes: ['kulak'],
  },
  {
    id: 'zhukov_again', at: [1930, 'winter', 6], paper: 'Selsoviet', date: 'February 1931',
    headline: 'The Same Name, Again',
    requires: g => chose(g, 'kulak_list', 1),
    body: [
      'Volkov brings the new list. The district has crossed out "middle peasant" next to Zhukov and written "sub-kulak" in red pencil. The word means anyone who helps a kulak. It can mean anyone at all.',
      '"I defended them once," Volkov says. "If I do it twice, my name goes on a list too."',
    ],
    choices: [
      { label: 'Defend them yourself, in writing.', outcome: 'You write the letter and sign it alone, so Volkov does not have to. Three weeks later the district replies: the Zhukovs are to be resettled within the district, category three, on land beyond the ravine. Not the trains. You are told your letter has been "noted".', fx: { solidarity: 5, friendship: { volkov: 1.5, marfa: 2 } } },
      { label: 'Let the list stand.', outcome: 'You do not sign it. You do not stop it. The cart comes at four in the morning. Marfa walks beside it to the edge of the village and then stands in the road until it is out of sight.', fx: { solidarity: -6, friendship: { marfa: -2 } } },
    ],
  },
  {
    id: 'zhukov_letter', at: [1930, 'winter', 6], paper: 'A letter', date: 'February 1931',
    headline: 'A Letter from the Urals',
    requires: g => chose(g, 'kulak_list', 0),
    body: [
      'A letter for Marfa, in a child\'s handwriting, has come the long way round. The Zhukovs are in a special settlement near a timber camp in the northern Urals. They live in a dugout. The youngest died in the autumn. The others are cutting trees. "Please tell the Chairman we are alive."',
      'Marfa reads it to you without being asked, and then puts it inside her icon case.',
    ],
  },
  {
    id: 'zhukov_stalingrad', at: [1930, 'winter', 6], paper: 'A letter', date: 'February 1931',
    headline: 'A Letter from Stalingrad',
    requires: g => chose(g, 'kulak_list', 2),
    body: [
      'A postcard with a picture of the tractor plant on it. No signature, no return address. "Working on the line. Assembly shop three. Children at school. The tractors are terrible but improving. Thank you for the ferry."',
      'You burn it in the stove, which is what the sender would want.',
    ],
  },
  {
    id: 'year_two', at: [1930, 'winter', 12], paper: 'Pravda', date: 'March 1931',
    headline: 'The Decisive Year',
    body: [
      'The papers call 1931 the decisive third year of the Five-Year Plan. The Lower Volga reports that the great majority of its households are now in kolkhozes. Next season\'s quota will be higher. It always is.',
    ],
    notes: ['fyp'],
  },

  // ------------------------------------------------------------------ 1931
  {
    id: 'six_conditions', at: [1931, 'summer', 2], paper: 'Pravda', date: '23 June 1931',
    headline: 'Stalin: New Conditions, New Tasks',
    body: [
      'In a speech to business managers Comrade Stalin attacks "equality-mongering" in wages. Skilled and diligent work must be paid more than careless work. In the kolkhozes, the trudoden is to be the measure of everything.',
    ],
    notes: ['trudoden'],
  },
  {
    id: 'drought', at: [1931, 'summer', 6], paper: 'Village talk', date: 'Summer 1931',
    headline: 'Dry Wind from the East',
    body: [
      'A hot, dry wind out of Kazakhstan, the sukhovei, has burned the Volga fields. The harvest will be much smaller than last year\'s. The procurement plan, set against last year\'s bumper crop, has not been lowered.',
      'Pyotr says the river is lower than he has seen it since 1921. He does not say what else happened in 1921.',
    ],
    notes: ['procurement'],
  },
  {
    id: 'seed_taken', at: [1931, 'autumn', 6], paper: 'Selsoviet', date: 'Autumn 1931',
    headline: 'Even the Seed Fund',
    body: [
      'In the villages around you, procurement brigades are taking seed grain to make up the plan. Families are eating next spring\'s sowing. People are already leaving for the towns.',
      'What happened next, in 1932 and 1933, is in your handbook.',
    ],
    notes: ['famine'],
  },
];

// ------------------------------------------------------------------ handbook notes
// Short, factual background. Unlocked by the events that mention them.
export const HISTORY_NOTES = {
  fyp: { title: 'The First Five-Year Plan', ru: 'Пятилетка', text: 'Adopted in 1929 to run from October 1928 to 1933 (it was declared fulfilled early, at the end of 1932). It set enormous targets for steel, coal, tractors and power stations. The countryside was to pay for much of it with grain, which the State bought cheaply and sold abroad to buy machinery.' },
  kolkhoz: { title: 'Kolkhoz and artel', ru: 'Колхоз', text: 'A kolkhoz (collective farm) pooled its members\' land, draught animals and tools. The Model Charter of March 1930 made the "agricultural artel" the standard form: land and work were in common, but a household kept its cottage garden, a cow, small animals and poultry. A sovkhoz, by contrast, was a state farm with paid workers.' },
  twentyfive: { title: 'The Twenty-Five Thousanders', ru: 'Двадцатипятитысячники', text: 'In November 1929 the Party called for 25,000 industrial workers to go and lead the new collective farms. About 27,000 were selected and most arrived in the villages in early 1930. Historian Lynne Viola\'s "The Best Sons of the Fatherland" tells their story: many were sincere, many knew nothing of farming, and their reception ranged from welcome to violence.' },
  kulak: { title: 'Kulaks and dekulakization', ru: 'Раскулачивание', text: 'Kulak ("fist") meant a better-off peasant, but in practice the label stretched to anyone who resisted. A Politburo resolution of 30 January 1930 set three categories: arrest and the camps or execution; deportation to remote regions; resettlement on poor land within the district. Districts were given figures to fill. In 1930-31 around 1.8 million people were deported as "special settlers", and many died in transit or in the settlements. Peasants were also sorted into bednyaki (poor), serednyaki (middle) and kulaks; arguing a family was "middle" could save it.' },
  resistance: { title: 'Peasant resistance', ru: 'Бабьи бунты', text: 'Peasants resisted in many ways: slaughtering livestock rather than surrendering it, hiding grain, working slowly, leaving for the towns, and in 1930 thousands of protests and riots, many led by women (bab\'i bunty), whom officials were often reluctant to treat as "kulaks". Herds fell drastically between 1929 and 1933, which crippled ploughing and transport for years.' },
  dizzy: { title: '"Dizzy with Success"', ru: 'Головокружение от успехов', text: 'Stalin\'s Pravda article of 2 March 1930 blamed local officials for forcing peasants into kolkhozes and declared that collectivization must be voluntary. A Central Committee resolution of 14 March condemned the "distortions", including the closing of churches by decree. Peasants left the kolkhozes in huge numbers that spring; the drive resumed, with heavier pressure on individual farmers, from autumn 1930.' },
  church: { title: 'Churches and bells', ru: 'Колокола', text: 'The campaign against religion intensified alongside collectivization. Churches were closed, priests arrested and bells removed for their metal, often through hastily called meetings. The March 1930 resolution criticized closing churches against the will of believers, but closures continued through the 1930s.' },
  mts: { title: 'Machine-Tractor Stations', ru: 'МТС', text: 'MTS held the tractors and machinery and served several kolkhozes, which paid in kind from the harvest. They were also political centres that knew exactly what each farm had grown. Early Soviet tractors included the Fordson-Putilovets, built in Leningrad from 1924, and the STZ-1 from the Stalingrad Tractor Plant, which opened in June 1930.' },
  trials: { title: 'Show trials of specialists', ru: 'Процессы', text: 'From 1928 (the Shakhty trial) through 1930-31, engineers, economists and planners were accused of "wrecking". The Industrial Party trial of late 1930 was staged in Moscow. The agrarian economists Kondratiev and Chayanov were arrested in 1930 for a "Labouring Peasant Party" that did not exist; both were shot in the Great Terror of the late 1930s.' },
  likbez: { title: 'Likbez: the literacy campaign', ru: 'Ликбез', text: 'The "liquidation of illiteracy" ran through the 1920s and 1930s, with reading huts, evening classes and primers for adults. A 1930 decree made primary schooling compulsory. Literacy rose steeply over the decade, and the newspapers people learned to read from were also the Party\'s main voice in the village.' },
  procurement: { title: 'Grain procurement', ru: 'Хлебозаготовки', text: 'The State set delivery quotas for every district and kolkhoz at low fixed prices. Brigades enforced them, sometimes searching homes. Kolkhozes were pressed to adopt "counter-plans" above their quota. In 1931 a drought cut the Volga harvest but quotas, based on the good year of 1930, stayed high.' },
  trudoden: { title: 'The trudoden (workday)', ru: 'Трудодень', text: 'From 1930-31 kolkhoz work was measured in trudodni. Each task was rated at a fraction or multiple of a workday. After deliveries to the State, payments to the MTS and the seed fund, what remained was shared out by trudodni. Often very little remained, and families relied on their private plots.' },
  famine: { title: 'What came next: 1932-33', ru: 'Голод', text: 'The procurements of 1931 and 1932 left many grain regions without food or seed. In 1932-33 famine struck Ukraine, Kazakhstan, the North Caucasus and the Volga. Millions died: most estimates for the whole Union fall between five and eight million. The law of 7 August 1932 punished the theft of even a few ears of grain from kolkhoz fields with years in the camps. The famine was officially denied for decades.' },
};
export const ALWAYS_NOTES = ['fyp', 'kolkhoz'];
export const FURTHER_READING = [
  'Sheila Fitzpatrick, Stalin\'s Peasants (1994)',
  'Lynne Viola, Peasant Rebels Under Stalin (1996)',
  'Lynne Viola, The Best Sons of the Fatherland (1987)',
  'R. W. Davies, The Socialist Offensive: The Collectivisation of Soviet Agriculture, 1929-1930 (1980)',
  'Seventeen Moments in Soviet History (online), entries for 1929-1933',
];

// ------------------------------------------------------------------ state
export function ensureHistory(g) {
  if (!g.history) g.history = { received: [], read: [], choices: {}, outcomes: {}, lastDay: 0 };
  return g.history;
}
const byId = Object.fromEntries(HISTORY_EVENTS.map(e => [e.id, e]));
export const historyEvent = id => byId[id];

// Deliver at most one due item per morning (older missed news is filed quietly as read,
// and older missed decisions are still left open in the paper).
export function queueHistory(g) {
  const h = ensureHistory(g);
  const now = today(g);
  const due = HISTORY_EVENTS.filter(e => !h.received.includes(e.id) && !h.skipped?.includes(e.id) && calendarDay(...e.at) <= now);
  let delivered = null;
  for (const e of due) {
    if (e.requires && !e.requires(g)) { (h.skipped ||= []).push(e.id); continue; }
    const age = now - calendarDay(...e.at);
    if (delivered) {
      if (age > 3 && !e.choices) { h.received.push(e.id); h.read.push(e.id); }
      continue;
    }
    h.received.push(e.id);
    delivered = e;
  }
  return delivered ? { id: delivered.id, headline: delivered.headline, paper: delivered.paper, decision: !!delivered.choices } : null;
}

export const unreadHistory = g => (g.history ? g.history.received.filter(id => !g.history.read.includes(id)).length : 0);
export const openDecisions = g => (g.history ? g.history.received.filter(id => byId[id]?.choices && !(id in g.history.choices)).length : 0);
export function markRead(g, id) { const h = ensureHistory(g); if (!h.read.includes(id)) h.read.push(id); }

function applyFx(g, fx = {}) {
  const kz = g.kolkhoz;
  if (fx.solidarity) kz.solidarity = Math.max(0, Math.min(100, kz.solidarity + fx.solidarity));
  if (fx.rubles) g.player.rubles = Math.max(0, g.player.rubles + fx.rubles);
  if (fx.granary && typeof kz.granary === 'number') kz.granary = Math.max(0, kz.granary + fx.granary);
  for (const [id, q] of Object.entries(fx.items || {})) {
    if (q > 0) addItem(g, id, q); else removeItem(g, id, Math.min(-q, countItem(g, id)));
  }
  for (const [npc, d] of Object.entries(fx.friendship || {})) {
    const n = g.npcs[npc]; if (n) n.friendship = Math.max(0, Math.min(10, n.friendship + d));
  }
  return fx;
}

// Outcomes that depend on the state of the village when you choose.
function dynamicOutcome(g, e, idx) {
  if (e.id === 'leaving' && idx === 2) {
    if (g.kolkhoz.solidarity >= 25) {
      applyFx(g, { solidarity: 2, friendship: { marfa: 0.5 } });
      return 'You go house to house in the evening. The kolkhoz has fed people this winter, and they know you. Two families tear up their applications. The third goes anyway, and you let them, with their horse.';
    }
    applyFx(g, { solidarity: -2 });
    return 'You go house to house in the evening, but the kolkhoz has given them little reason to trust it. All three families leave. One of the men tells you he is sorry, and seems to mean it.';
  }
  if (e.id === 'returners') {
    return chose(g, 'leaving', 0)
      ? 'You let them go fairly in the spring, and they remember. They bring back their horse and two sacks of seed, and Marfa organizes a supper.'
      : 'They have not forgotten the land by the ravine, and they come back because they have no choice. They work, and they do not talk to you.';
  }
  return null;
}

export function chooseHistory(g, id, idx) {
  const h = ensureHistory(g);
  const e = byId[id];
  if (!e?.choices || id in h.choices) return { ok: false, msg: 'Already decided' };
  const c = e.choices[idx];
  if (c.cost && g.player.rubles < c.cost) return { ok: false, msg: 'The treasury is short', sfx: 'deny' };
  applyFx(g, c.fx);
  h.choices[id] = idx;
  h.outcomes[id] = c.outcome || dynamicOutcome(g, e, idx) || '';
  markRead(g, id);
  return { ok: true, sfx: 'telegraph', msg: 'Decision recorded' };
}

// ------------------------------------------------------------------ voices
// Extra Gosplan telegram lines once the matching news has reached the village.
export function historyTelegramLines(g) {
  const lines = [];
  if (seen(g, 'dizzy') && g.time.year === 1930 && g.time.season === 'spring') lines.push('VOLUNTARY PRINCIPLE OF COLLECTIVIZATION TO BE OBSERVED', 'CORRECT DISTORTIONS OF PARTY LINE');
  if (seen(g, 'congress')) lines.push('FULL SCALE OFFENSIVE OF SOCIALISM ALONG WHOLE FRONT');
  if (seen(g, 'stz')) lines.push('STALINGRAD TRACTOR PLANT IN PRODUCTION');
  if (seen(g, 'procurement')) lines.push('GRAIN PROCUREMENT IS FIRST DUTY OF KOLKHOZ');
  if (seen(g, 'prompartiya')) lines.push('BE VIGILANT AGAINST WRECKERS');
  if (seen(g, 'trudoden')) lines.push('KEEP ACCOUNTS IN TRUDODNI');
  if (seen(g, 'likbez')) lines.push('EVERY KOLKHOZNIK TO LEARN TO READ');
  for (const id of g.history?.received || []) { const s = OFFICIAL[id]?.slogan; if (s) lines.push(s[1].replace(/[!,]/g, '')); }
  return lines;
}

// A villager remarks on fresh news for two days after it arrives.
const fresh = (g, id) => {
  const e = byId[id];
  if (!e || !seen(g, id)) return false;
  const age = today(g) - calendarDay(...e.at);
  return age >= 0 && age <= 2;
};
export const HISTORY_GREETINGS = {
  marfa: [
    [g => fresh(g, 'kulak_list') && chose(g, 'kulak_list', 0), 'I was at the christening of Zhukov\'s eldest. I held her. Do not speak to me today, Chairman.'],
    [g => fresh(g, 'kulak_list') && chose(g, 'kulak_list', 1), 'You stood up for the Zhukovs. I will not say it in the street. I am saying it here.'],
    [g => fresh(g, 'bell') && chose(g, 'bell', 0), 'Forty years that bell rang for weddings, for funerals, for fires. Now it will be a ball-bearing. I hope it is a very good ball-bearing.'],
    [g => fresh(g, 'bell') && chose(g, 'bell', 1), 'The bell rang this morning. Only once, for the vote. It was enough.'],
    [g => fresh(g, 'dizzy'), 'So the officials were dizzy. And who will be dizzy when the cows are already eaten?'],
  ],
  vasily: [
    [g => fresh(g, 'stz'), 'Stalingrad! A tractor factory on our own river, Chairman! More than a hundred a day, they say. I will believe it when one of them comes up the road without a man walking in front of it.'],
    [g => fresh(g, 'prompartiya'), 'Engineers on trial for wrecking. When the Fordson throws a rod now, I have to ask myself who will be blamed. Not the rod, I think.'],
  ],
  volkov: [
    [g => fresh(g, 'dizzy'), 'Have you read it? We are dizzy. In January the district wanted one hundred percent by spring and I gave them ninety. Now I am a distortion of the Party line. Sit down, Chairman. I need to tell somebody.'],
    [g => fresh(g, 'kulak_list') && chose(g, 'kulak_list', 2), 'An empty house and an open window. I wrote "fled". I am not a fool, Chairman, and I hope you are not one either.'],
    [g => fresh(g, 'search') && chose(g, 'search', 0), 'The brigade praised you in their report. I would not repeat that at the well if I were you.'],
  ],
  anya: [
    [g => fresh(g, 'chayanov'), 'They say he was a spy. He wrote about how much hay a family needs for one cow through one winter. What kind of spy writes that?'],
    [g => fresh(g, 'likbez') && chose(g, 'likbez', 0), 'Eleven people at the reading hut last night! Babushka Marfa read the weather out loud and pretended she was only holding the paper for somebody else.'],
    [g => fresh(g, 'babi_bunt'), 'The women downriver stood in the road and the brigade went home. Nobody would ever say so in the newspaper. Everyone is saying so at the well.'],
  ],
  pyotr: [
    [g => fresh(g, 'deportations'), 'I took the cart to the junction yesterday. There was a train. I will not tell you about it, Chairman. I will only say that I did not like the sound of the children.'],
    [g => fresh(g, 'drought'), 'Look at the water line on the pier. She is low. The last time she was this low was the year I do not talk about.'],
  ],
};
export function historyGreeting(g, npcId) {
  for (const [cond, text] of HISTORY_GREETINGS[npcId] || []) if (cond(g)) return text;
  return null;
}

// Topics that open up once the news (and the Chairman's decisions) have reached the village.
// `needs` is the event id that unlocks them; `minF` still applies.
export const HISTORY_TOPICS = {
  marfa: [
    { id: 'h_zhukovs', needs: 'kulak_list', label: 'About the Zhukovs', say: g =>
      chose(g, 'kulak_list', 0) ? 'They were not rich, Chairman. Old Zhukov worked harder than anyone and had two horses because he raised them from foals himself. The tin roof was his wife\'s dowry. The district needed one name and his was the easiest to write.'
      : chose(g, 'kulak_list', 1) ? 'Zhukov is ploughing with the brigade like everyone else. He does not say thank you. He would not know how. But his wife lit a candle for you, and so did I.'
      : chose(g, 'kulak_list', 2) ? 'Gone in the night with four children and a feather bed. Better a ferry than a cattle car. I pray for them twice: once that they arrive, and once that nobody asks where.'
      : 'Volkov carries a list. Every district has one now. Do not let them put our people on it, golubchik.' },
    { id: 'h_church', needs: 'bell', label: 'The church', say: g => chose(g, 'bell', 0)
      ? 'The priest left for his sister in Saratov. The church is a grain store now. It is a good dry building; the old men built it well. I still cross myself when I pass, and I do not care who sees.'
      : 'The bell stays and the doors stay open, for now. Father Mikhail has stopped preaching about anything but the weather. A sensible man. He has a family.' },
    { id: 'h_before', minF: 3, label: 'Before the Revolution', say: 'Before, the land belonged to the Count\'s steward, and we paid rent in labour three days a week. After 1917 we took it, every strip of it, and for ten years it was ours. Ten years, Chairman. Now it is everyone\'s again. Do you see why the old ones are quiet?' },
  ],
  vasily: [
    { id: 'h_stz', needs: 'stz', label: 'The Stalingrad tractors', say: 'A copy of the American McCormick-Deering. Fifteen horsepower at the drawbar, thirty at the belt. The first ones out of the gate broke down in a week, they say, because the boys on the line learned assembly last spring. It does not matter. Next year they will be better. A factory is a school too.' },
    { id: 'h_wreckers', needs: 'prompartiya', label: 'Are you worried about the trials?', say: 'I keep a notebook now. Date, hour, what broke, why. Gasket perished: age. Rod thrown: driven in third gear by a Komsomol boy who did not listen. If anyone ever asks who wrecked the tractor, I want to have the answer in ink.' },
    { id: 'h_horses', needs: 'slaughter', label: 'Where did the horses go?', say: 'Eaten, sold, worked to death in the common stable where nobody felt they were his. A horse belongs to someone, Chairman, it looks after itself. A horse that belongs to everyone stands in the rain. That is why they need me and the Fordson. There are not enough horses left to plough.' },
  ],
  volkov: [
    { id: 'h_dizzy', needs: 'dizzy', label: 'What do you make of "Dizzy with Success"?', say: ['The Party has corrected the excesses of local officials. That is all there is to say.', 'In January I was told a district with less than seventy percent would be examined. In March I was told the seventy percent were dizzy. The officials who are examined will be the ones who believed the first order. I believed it.', 'I will tell you what I have learned, Chairman. The order that comes down is never the order that will be judged. Write down everything. Keep the copies.'] },
    { id: 'h_list', needs: 'kulak_list', label: 'The list', say: g => chose(g, 'kulak_list', 0)
      ? 'You signed. I did not make you; I would have signed it myself if you had not. That is what I tell myself. You may tell yourself whatever you need.'
      : 'The district does not want kulaks, Chairman. It wants a number. A number can sometimes be argued with. A man in a cattle car cannot.' },
    { id: 'h_upolnomochennyi', minF: 3, label: 'What exactly is your job?', say: 'Upolnomochennyi. Plenipotentiary of the district. I am sent to make sure the plans are carried out: sowing, procurement, collectivization, whatever the campaign is this month. I am not from here, I do not stay, and when something goes wrong I am the one who explains it. Like a lightning rod. Lightning rods do not get to choose where the storm is.' },
  ],
  anya: [
    { id: 'h_chayanov', needs: 'chayanov', label: 'Chayanov\'s book', say: g => chose(g, 'chayanov', 0) ? 'It is safe. I read it with a candle in the hayloft, which Vasily says is the most dangerous thing anyone in Krasnopolye does, and he does not mean the book.' : chose(g, 'chayanov', 2) ? 'You still have it? Good. One day I will ask for it back, and you will give it to me, and nobody will mind. I am sure of that. Mostly sure.' : 'I remember most of it. The part about how families farm. You cannot burn what someone remembers.' },
    { id: 'h_women', needs: 'babi_bunt', label: 'The women downriver', say: 'They say "backward women". They were not backward. They knew exactly which grain would be their children\'s bread in April. I am a Komsomol girl and I believe in the kolkhoz, Chairman. I also would have stood in that road.' },
    { id: 'h_komsomol', minF: 3, label: 'Are you in the Komsomol?', say: 'Since I was sixteen. We read newspapers aloud, we sing, we went round the houses last winter collecting signatures for the kolkhoz. Some people slammed doors. Some cried. I thought I was bringing them the future. I still think so, most days.' },
  ],
  pyotr: [
    { id: 'h_trains', needs: 'deportations', label: 'The trains at the junction', minF: 2, say: 'Cattle cars, Chairman. With a stovepipe through the roof, so you know they mean them to live a while. A man from Ivanovka gave me a letter through the slats to post. I posted it. Then I went home and did not sleep.' },
    { id: 'h_1921', needs: 'drought', label: 'What happened in 1921?', say: 'Drought, then war requisitions on top of the drought. The Volga starved. Millions, from here to Samara and beyond. The Americans sent maize; I ferried their sacks. I ferried other things too. I am telling you because you are the one who decides what leaves this village in a sack, and you should know what it looks like when too much does.' },
    { id: 'h_ferry', needs: 'kulak_list', label: 'Did you see the Zhukovs leave?', say: g => chose(g, 'kulak_list', 2) ? 'I did not see anything. I was asleep. My ferry crossed the river by itself that night, with four children and a feather bed in it. Very strange ferry.' : 'I saw. The river does not ask which side, I told you once. I was wrong. Sometimes it does ask, and you have to answer.' },
  ],
};

// Background banter questions with a historical edge, mixed into each villager's daily pool.
export const HISTORY_BANTER = {
  volkov: [
    { q: 'Tell me, Chairman. Were you one of the Twenty-Five Thousand?', a: [['Yes. From the Red Putilov works.', 'A metalworker. Then you understand plans. Try to understand the village too. It does not run on a shift whistle.', 1, 0], ['No. I am from these parts.', 'Then they trust you more than me. Use that. Carefully.', 0.5, 1]] },
  ],
  marfa: [
    { q: 'They want to take the icons out of the reading hut. Do you mind?', a: [['A reading hut is for reading.', 'Hm. Then I will read my prayers at home, where nobody counts them.', 0, 0], ['Leave them. They harm no one.', 'Thank you, child. Saint Nicholas has watched over this village through three Tsars. He can watch over a newspaper.', 1, 0.5]] },
  ],
  vasily: [
    { q: 'The MTS wants paying in grain, not rubles. Fair?', a: [['The tractor earns its share.', 'Spoken like a mechanic. I will put it on the contract.', 1, 0], ['Grain should feed the village first.', 'It should. Write that to the district, not to me. I just turn the wrenches.', 0.5, 1]] },
  ],
};

// ------------------------------------------------------------------ the official voice
// What the paper, the district or the Party actually said, in the language of the time.
// Shown above the village's own view of each item. Quotation marks mark words that were
// really published; the rest is written in the period's official style.
export const OFFICIAL = {
  tempo: {
    headline: 'FOR THE WHOLESALE COLLECTIVIZATION OF THE GRAIN REGIONS!',
    text: [
      'The year 1929 has gone down in history as the Year of the Great Breakthrough. The middle peasant has turned towards the kolkhoz, not in single households but in whole villages, whole districts, whole okrugs!',
      'Comrade Stalin has proclaimed the turn "from the policy of restricting the exploiting tendencies of the kulaks to the policy of eliminating the kulaks as a class". The Central Committee resolves that the Lower Volga, the Middle Volga and the North Caucasus shall complete collectivization in the main by the autumn of 1930, or by the spring of 1931 at the latest.',
      'There is no place for hesitation. Every Party member, every Komsomol member, every class-conscious poor peasant to the front of collectivization!',
    ],
    slogan: ['Ликвидируем кулачество как класс!', 'We shall liquidate the kulaks as a class!'],
  },
  twentyfive: {
    headline: 'THE BEST SONS OF THE WORKING CLASS GO TO THE VILLAGE',
    text: [
      'At the call of the Party, twenty-five thousand advanced workers of the socialist factories have left their benches for the collective-farm front. The proletariat extends a hand of help to its ally, the toiling peasant!',
      'The worker brings to the village the discipline of the factory, the organization of the shock brigade and an iron will to build socialism. Under his leadership the backward, scattered small farm becomes a large mechanized enterprise.',
      'Kulaks and their hangers-on spread lies and slander about the worker-organizers. The village poor and the middle peasants will answer them by joining the kolkhoz.',
    ],
    slogan: ['Рабочий класс — на помощь колхозам!', 'The working class to the aid of the kolkhozes!'],
  },
  kulak_list: {
    headline: 'DISTRICT EXECUTIVE COMMITTEE · TOP PRIORITY · NOT FOR PUBLICATION',
    text: [
      'In fulfilment of the resolution of the Central Committee of 30 January 1930 on measures for the liquidation of kulak households in districts of wholesale collectivization, the Krasnopolye Selsoviet is to submit within 24 hours a list of kulak households, broken down by category.',
      'The kulak is the sworn enemy of the kolkhoz. He hoards grain, slaughters cattle, spreads rumours and incites backward elements. Leniency towards the kulak is betrayal of the poor peasant.',
      'Chairmen who fail to show Bolshevik firmness will answer for it personally.',
    ],
    slogan: ['Кулака — вон из колхоза!', 'Throw the kulak out of the kolkhoz!'],
  },
  slaughter: {
    headline: 'THE KULAK TAKES THE KNIFE TO THE KOLKHOZ HERD',
    text: [
      'Kulak agitators whisper to the middle peasant: "Slaughter your cow, it will be taken anyway." The class enemy wants to meet the kolkhoz with empty barns and to undermine the spring sowing.',
      'The predatory slaughter of livestock is a crime against the State. Those who incite it are to be dealt with by the full force of Soviet law. The middle peasant must not take the kulak\'s bait!',
      'The kolkhoz herd is the common wealth of the working peasantry. Guard it as the apple of your eye!',
    ],
    slogan: ['Защитим колхозное стадо от кулацкого ножа!', 'Defend the kolkhoz herd from the kulak\'s knife!'],
  },
  dizzy: {
    headline: 'DIZZY WITH SUCCESS · On Questions of the Collective-Farm Movement · J. Stalin',
    text: [
      'The Soviet government\'s successes in the collective-farm movement are now being spoken of by everyone. Already, by 20 February, fifty percent of the peasant farms throughout the USSR had been collectivized. That is a fact.',
      'But successes have their seamy side. People not infrequently become intoxicated by them; they become dizzy with success, lose all sense of proportion. In some districts the voluntary principle has been replaced by compulsion, by threats and by administrative pressure.',
      'Collective farms "must not be set up by force. That would be foolish and reactionary." The artel is the main link of the collective-farm movement. Whom do these distortions benefit? Only our enemies!',
    ],
    slogan: ['Колхозы создаются только на добровольной основе!', 'Kolkhozes are built on a voluntary basis only!'],
  },
  leaving: {
    headline: 'SELSOVIET RESOLUTION · On Applications to Withdraw',
    text: [
      'Withdrawal from the artel is permitted in accordance with the Model Charter. Departing households shall receive land outside the kolkhoz\'s consolidated fields, so as not to break up the collective tract.',
      'The Selsoviet notes that applications to withdraw have been inspired by kulak agitation. Members are reminded that only the kolkhoz will receive tractors, credit and the best land.',
    ],
    slogan: ['Колхоз — путь к новой жизни!', 'The kolkhoz is the road to a new life!'],
  },
  bell: {
    headline: 'DISTRICT EXECUTIVE COMMITTEE · ORDER',
    text: [
      'At the demand of the working masses, and in view of the acute need of industry for non-ferrous metal, the bell of the Church of the Intercession in the village of Krasnopolye is to be removed and delivered to the district metal-collection point.',
      'Bells serve only to keep the toilers in darkness. Their bronze will serve the building of socialism. Let us turn the ringing of bells into the roar of tractors!',
    ],
    slogan: ['Религия — опиум народа', 'Religion is the opium of the people'],
  },
  babi_bunt: {
    headline: 'KULAKS HIDE BEHIND WOMEN\'S SKIRTS',
    text: [
      'In several villages kulaks and priests have provoked backward and politically illiterate women into "disturbances" against the collection of the seed fund. The kulak has not dared to come out openly. He sends the women ahead of him.',
      'The task of the Party and the Komsomol is patient explanatory work among the women of the village. The kolkhoz frees the peasant woman from the drudgery of the individual household. The ringleaders, however, will be found.',
    ],
    slogan: ['Колхозница — активный строитель социализма!', 'The kolkhoz woman is an active builder of socialism!'],
  },
  stz: {
    headline: 'THE FIRST TRACTOR OF THE STALINGRAD GIANT!',
    text: [
      'On 17 June, to the thunder of an orchestra and the cheers of thousands of builders, the first tractor came off the conveyor of the Stalingrad Tractor Plant, built on the empty steppe in record time.',
      'Comrade Stalin has greeted the workers, engineers and leaders of the plant. Tens of thousands of tractors a year for the fields of the Soviet country is a blow to capitalism and a mighty lever for the transformation of agriculture.',
      'Yesterday the wooden plough. Today the tractor. Tomorrow, communism!',
    ],
    slogan: ['Даёшь трактор!', 'Give us the tractor!'],
  },
  congress: {
    headline: 'THE CONGRESS OF THE FULL-SCALE OFFENSIVE OF SOCIALISM',
    text: [
      'The XVI Congress of the VKP(b) has approved the general line of the Party. The opportunists of the right deviation, who wished to slow the tempo and conciliate the kulak, have been routed.',
      'The Congress has resolved to unfold the "full-scale offensive of socialism along the whole front". The Five-Year Plan in four years! In the key branches, in three!',
    ],
    slogan: ['Пятилетку — в четыре года!', 'The Five-Year Plan in four years!'],
  },
  chayanov: {
    headline: 'COUNTER-REVOLUTIONARY ORGANIZATION OF KULAK PROFESSORS UNMASKED',
    text: [
      'The organs of the OGPU have uncovered a counter-revolutionary "Labouring Peasant Party", led by the bourgeois professors Kondratiev and Chayanov. Hiding behind learned words about the "peasant family farm", these gentlemen defended the kulak and plotted the restoration of capitalism in the countryside.',
      'The working class demands that the wreckers in the scientific institutions be rooted out without mercy!',
    ],
    slogan: ['Выше классовую бдительность!', 'Raise class vigilance higher!'],
  },
  likbez: {
    headline: 'FOR UNIVERSAL LITERACY!',
    text: [
      'The Soviet government has introduced universal compulsory primary education. Not one child outside the school! Not one illiterate in the kolkhoz!',
      'The illiterate person stands outside politics. He cannot read the decree, the newspaper, the instruction of the agronomist. Every literate kolkhoznik must teach one who cannot read. Let every village have its reading hut!',
    ],
    slogan: ['Долой неграмотность!', 'Down with illiteracy!'],
  },
  good_harvest: {
    headline: 'A RECORD HARVEST, THE FRUIT OF COLLECTIVIZATION',
    text: [
      'The kolkhozes and state farms have gathered a harvest unseen in the history of our country. This is the answer of the socialist countryside to the doubters and whiners who prophesied the collapse of agriculture.',
      'Now it falls to every kolkhoz to take the grain to the State in full and on time. The harvest of 1930 will feed the cities and the builders of the Five-Year Plan!',
    ],
    slogan: ['Хлеб — государству!', 'Grain to the State!'],
  },
  procurement: {
    headline: 'THE BOLSHEVIK GRAIN PROCUREMENT CAMPAIGN',
    text: [
      'Grain procurement is the first commandment of the kolkhoz. Every pood delivered is a blow against the kulak and a brick in the building of socialist industry.',
      'Forward-looking kolkhozes answer the plan with a counter-plan! Red wagon trains, decorated with banners and portraits, carry the first grain to the procurement points. Shame on the laggards! The kulak hides grain in pits: find it!',
    ],
    slogan: ['Красный обоз — государству!', 'Red wagon trains for the State!'],
  },
  search: {
    headline: 'PROCUREMENT BRIGADE MANDATE',
    text: [
      'The bearer is a member of the district procurement brigade, authorized to inspect premises, barns and grounds for concealed grain and to remove any surplus above the established norm.',
      'Assistance to the brigade is the duty of every Selsoviet and kolkhoz official. Concealment of grain is sabotage of the procurement plan.',
    ],
    slogan: ['Ни одного пуда хлеба кулаку!', 'Not one pood of grain for the kulak!'],
  },
  second_wave: {
    headline: 'THE NEW UPSURGE OF THE KOLKHOZ MOVEMENT',
    text: [
      'Having seen with their own eyes the harvest of the kolkhoz, the toiling individual peasants are streaming back into the collective farms. The kulak\'s rumours have been exposed by life itself.',
      'The individual farmer must understand: there is no road for him but the kolkhoz road. The one who stands aside stands with the kulak.',
    ],
    slogan: ['Все в колхоз!', 'Everyone into the kolkhoz!'],
  },
  prompartiya: {
    headline: 'DEATH TO THE WRECKERS!',
    text: [
      'Before the Supreme Court of the USSR stand the leaders of the counter-revolutionary "Industrial Party": Ramzin and his accomplices, who on the orders of French imperialists and Russian émigré capitalists organized wrecking in industry and prepared an armed intervention against the land of the Soviets.',
      'The accused have confessed. Hundreds of thousands of workers march through the streets of Moscow demanding the supreme penalty. The working class will crush every wrecker!',
    ],
    slogan: ['Смерть вредителям!', 'Death to the wreckers!'],
  },
  trudoden: {
    headline: 'PAY BY THE WORK, NOT BY THE MOUTH',
    text: [
      'The leveller distributes the harvest "by eaters", by the number of mouths in the household, and so rewards the idler at the expense of the honest worker. Such distribution is kulak and opportunist in nature.',
      'The kolkhoz pays by the trudoden. He who works more receives more. He who shirks receives nothing.',
    ],
    slogan: ['Кто не работает, тот не ест', 'He who does not work, neither shall he eat'],
  },
  mts_contract: {
    headline: 'THE MTS IS THE STRONGHOLD OF SOCIALISM IN THE VILLAGE',
    text: [
      'The Machine-Tractor Station brings to the countryside the tractor, the combine and the proletarian organization of labour. It is the lever by which the working class leads the peasantry.',
      'Every kolkhoz must sign its contract with the MTS and pay in full and on time for the work of the machines.',
    ],
    slogan: ['Техника в период реконструкции решает всё!', 'In the period of reconstruction, technology decides everything!'],
  },
  deportations: {
    headline: 'THE KULAK IS BEING SWEPT FROM THE SOVIET LAND',
    text: [
      'The policy of liquidating the kulaks as a class is being carried out successfully. The kulak, who sucked the blood of the toiling peasantry for decades, is losing his land and his means of exploitation.',
      'In the remote regions of the country the former kulak will have the chance to atone for his crimes by honest labour and to become a useful member of society.',
    ],
    slogan: ['Ликвидируем кулачество как класс!', 'We shall liquidate the kulaks as a class!'],
  },
  year_two: {
    headline: '1931: THE DECISIVE YEAR OF THE FIVE-YEAR PLAN',
    text: [
      'Comrade Stalin to the industrial managers: "We are fifty or a hundred years behind the advanced countries. We must make good this distance in ten years. Either we do it, or they crush us."',
      'There are no fortresses Bolsheviks cannot storm! To the spring sowing, organized and on time!',
    ],
    slogan: ['Нет таких крепостей, которых большевики не могли бы взять!', 'There are no fortresses the Bolsheviks cannot take!'],
  },
  six_conditions: {
    headline: 'NEW CONDITIONS, NEW TASKS',
    text: [
      'Comrade Stalin has exposed the harm of uravnilovka, petty-bourgeois wage levelling. The skilled worker and the unskilled, the shock worker and the shirker cannot be paid alike!',
      'In the kolkhoz, the trudoden is the measure of labour. Every hour is to be counted, every task rated. Let the best workers of the kolkhoz live best!',
    ],
    slogan: ['Долой уравниловку!', 'Down with levelling!'],
  },
  drought: {
    headline: 'THE STRUGGLE FOR THE HARVEST IN THE DROUGHT DISTRICTS',
    text: [
      'In some districts of the Volga the hot winds have damaged the crops. The kolkhozes have answered the elements with Bolshevik organization: early reaping, careful threshing, a struggle for every ear.',
      'The kulak and his agents will use the drought to spread panic and to sabotage procurement. The plan stands. The kolkhoz that delivers first is the kolkhoz that loves its country.',
    ],
    slogan: ['Боремся за каждый колос!', 'We fight for every ear of grain!'],
  },
  seed_taken: {
    headline: 'FINISH THE PROCUREMENT PLAN!',
    text: [
      'Several districts of the Lower Volga are lagging shamefully behind in grain procurement. Behind every lag stands the hand of the kulak and the softness of local leaders.',
      'Hidden grain must be found. Kolkhozes that have not fulfilled the plan will deliver from all available stocks. There will be no "rotten liberalism" towards those who wreck the procurement.',
    ],
    slogan: ['Хлеб — государству!', 'Grain to the State!'],
  },
  returners: {
    headline: 'SELSOVIET RESOLUTION · On Readmission to the Artel',
    text: ['Former members who withdrew under kulak influence and have now recognized their error may be readmitted by decision of the general meeting, on condition of the return of their draught animals and seed to the common fund.'],
    slogan: ['Колхоз — путь к новой жизни!', 'The kolkhoz is the road to a new life!'],
  },
  zhukov_again: {
    headline: 'DISTRICT EXECUTIVE COMMITTEE · SUPPLEMENTARY LIST',
    text: ['Review of the previous list has revealed instances of rotten liberalism towards kulak and sub-kulak elements. The households indicated are to be re-examined and the results reported within three days. Officials who shield the kulak will be held answerable.'],
    slogan: ['Выше классовую бдительность!', 'Raise class vigilance higher!'],
  },
};
for (const [id, o] of Object.entries(OFFICIAL)) if (byId[id]) byId[id].official = o;

// Real slogans of 1929-31, for posters, telegrams and the speeches of the keen.
export const SLOGANS = [
  ['Пятилетку — в четыре года!', 'The Five-Year Plan in four years!'],
  ['Все в колхоз!', 'Everyone into the kolkhoz!'],
  ['Хлеб — государству!', 'Grain to the State!'],
  ['Ликвидируем кулачество как класс!', 'We shall liquidate the kulaks as a class!'],
  ['Даёшь трактор!', 'Give us the tractor!'],
  ['Долой неграмотность!', 'Down with illiteracy!'],
  ['Кто не работает, тот не ест', 'He who does not work, neither shall he eat'],
  ['Смерть вредителям!', 'Death to the wreckers!'],
  ['Религия — опиум народа', 'Religion is the opium of the people'],
  ['Год великого перелома', 'The Year of the Great Breakthrough'],
];
