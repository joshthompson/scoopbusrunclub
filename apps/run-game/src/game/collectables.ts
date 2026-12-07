import type { Course } from '../courses/types'
import { rideLook } from '../draw/rideLook'
import { BOARDS } from './boards'
import type { FikaItem } from './fika'
import { HAT_RULES, type Hat, type HatKind, WORN_FIKA } from './hats'
import type { PickupHat } from './hats'

/**
 * Everything that can be collected: each fika there is, each ride there is,
 * a Pumpkin, each hat, and a parkrun's barcode token. Counted each time it's had, and
 * kept (see `saved/collected`).
 */
export type RideKind =
	| NonNullable<Course['ride']>
	| NonNullable<Course['flyer']>
	| 'corgi'
	| 'goose'
	/** The Pyramids' rarer camel, with two humps, occasionally. */
	| 'bactrian'
	/** On The Cliff, Fish Beard's pirate glider, that he throws you back up on. */
	| 'pirateGlider'
	/** On The Slopes, a snowboard, rather than skis, out of the rack. */
	| 'snowboard'
	/** In The Caves, a mine cart, along its rails. */
	| 'minecart'
	/** On Scoop Cruises, the lifeboat, out of the engine rooms. */
	| 'lifeboat'
	/** In Halloween Town, the coffin, down the hill into the vampire's crypt. */
	| 'coffin'
	/** Pogo Sticks' pogo stick, in the minigame: everyone's on one. */
	| 'pogoStick'
	/** Fika Defence's sneaky seagull: it rides you, rather, carrying you off. */
	| 'seagull'
	/** Sheep Herder's sheep; its rare black sheep; and its pigs and cows, ridden by mistake. */
	| 'sheep'
	| 'blackSheep'
	| 'pig'
	| 'cow'

/**
 * Bomb Hat's bombs, one for each papier-mache creature, in `BOMB_KINDS`'
 * order (see `minigames/bombHat`), so the bomb a game lights is kept by
 * its place. Each is had by wearing it: lit on you, or passed to you.
 */
export const BOMB_HATS = [
	'frogBomb',
	'owlBomb',
	'pigBomb',
	'foxBomb',
	'ladybirdBomb',
	'hedgehogBomb',
	'catBomb',
	'octopusBomb',
	'llamaBomb',
	'mountainGoatBomb',
	'axolotlBomb',
] as const
export type BombHat = (typeof BOMB_HATS)[number]

/** Whether `id` is one of Bomb Hat's bombs. */
export const isBombHat = (id: Collectable): id is `hat:${BombHat}` =>
	id.startsWith('hat:') &&
	(BOMB_HATS as readonly string[]).includes(id.slice('hat:'.length))

/**
 * Minigames' own hats, worn a while playing them, not hats of `HatKind`'s:
 * Scoop Slam's hammer hat, metal helmet, bucket and sword hat, picked up
 * in the ring, and Jughead's glass jug, on everyone's head.
 */
export const MINIGAME_HATS = [
	'hammerHat',
	'metalHelmet',
	'slamBucket',
	'slamSword',
	'jug',
] as const
export type MinigameHat = (typeof MINIGAME_HATS)[number]

/** Whether `id` is one of the minigames' own hats. */
export const isMinigameHat = (id: Collectable): id is `hat:${MinigameHat}` =>
	id.startsWith('hat:') &&
	(MINIGAME_HATS as readonly string[]).includes(id.slice('hat:'.length))

/**
 * Minigames' own things to pick up that aren't fika or hats: Scoop Slam's
 * power-ups, thrown into the ring (a boxing glove, spring shoes, an energy
 * drink, a shield and the wooden chair), and Potato Rain's tulips.
 */
export const MINIGAME_ITEMS = [
	'boxingGlove',
	'springShoes',
	'turboDrink',
	'bubbleShield',
	'woodenChair',
	'tulip',
] as const
export type MinigameItem = (typeof MINIGAME_ITEMS)[number]

export type Collectable =
	| `fika:${FikaItem}`
	/** A minigame's own thing to pick up: see `MINIGAME_ITEMS`. */
	| `item:${MinigameItem}`
	/** A minigame's own hat: see `MINIGAME_HATS`. */
	| `hat:${MinigameHat}`
	| `ride:${RideKind}`
	| 'pumpkin'
	| `hat:${PickupHat}`
	/** Bomb Hat's bombs, worn over the head: the minigame's own, not hats of `HatKind`'s. */
	| `hat:${BombHat}`
	| 'barcode'

/**
 * Each one's name, in the order they're shown. A `Record` of
 * them all, so a new fika or a new ride won't build until it's named here.
 */
export const COLLECTABLE_NAMES = {
	'fika:coffee': 'Kaffe',
	'fika:kanelbulle': 'Kanelbulle',
	'fika:kardemummabulle': 'Kardemummabulle',
	'fika:chokladboll': 'Chokladboll',
	'fika:prinsesstarta': 'Prinsesstårta',
	'fika:semla': 'Semla',
	'fika:dammsugare': 'Dammsugare',
	'fika:incaCola': 'Inca Kola',
	'fika:falafel': 'Falafel',
	'fika:knafeh': 'Knafeh',
	'fika:koshary': 'Koshary cup',
	'fika:dumplings': 'Dumplings',
	'fika:bubbleTea': 'Bubble tea',
	'fika:mooncake': 'Mooncake',
	'fika:candyfloss': 'Candyfloss',
	'fika:toffeeApple': 'Toffee apple',
	'fika:spiderCupcake': 'Spider cupcake',
	'fika:tinyFurby': 'Tiny furby',
	'fika:lollipop': 'Lollipop',
	'fika:rainbowCake': 'Rainbow cake',
	'fika:rubberDuck': 'Rubber duck',
	'fika:goldRing': 'Gold ring',
	'fika:oldCoin': 'Old coin',
	'fika:lostPhone': 'Lost phone',
	'fika:kladdkaka': 'Kladdkaka',
	'fika:lingondricka': 'Lingondricka',
	'fika:pickAndMix': 'Lösgodis',
	'fika:salmiakki': 'Salmiakki',
	'fika:karelianPie': 'Karjalanpiirakka',
	'fika:mintCake': 'Kendal Mint Cake',
	'fika:butterTea': 'Butter tea',
	'fika:waffle': 'Våffla',
	'fika:hotChocolate': 'Varm choklad',
	'fika:lussekatt': 'Lussekatt',
	'fika:pepparkaka': 'Pepparkaka',
	'fika:waffleTower': 'Våffeltorn',
	'fika:tomatoSoup': 'Tomatsoppa',
	'fika:energyDrink': 'Energy drink',
	'fika:sportsGel': 'Sports gel',
	'fika:banana': 'Banana',
	'fika:grapes': 'Grapes',
	'fika:oxygen': 'Oxygen',
	'fika:vitamin': 'Vitamins',
	'fika:waterCup': 'Water',
	'fika:blueberrySoup': 'Blåbärssoppa',
	'fika:pizzaSlice': 'Pizza slice',
	'fika:ale': 'Ale',
	'fika:cakeInACan': 'Cake in a can',
	'fika:berries': 'Wild berries',
	'fika:mushroom': 'Kantareller',
	'fika:badMushroom': 'Bad mushroom',
	'fika:sandwich': 'Sandwich',
	'fika:coolRock': 'Cool rock',
	'fika:cavePickles': 'Cave pickles',
	'fika:popcorn': 'Popcorn',
	'fika:mojito': 'Mojito',
	'fika:dobryCola': 'Dobry Cola',
	'fika:flyingStrawberry': 'Flying strawberry',
	'fika:bubbleGum': 'Bubble gum',
	'fika:cloudberries': 'Hjortron',
	'fika:fossilPops': 'Fossil pops',
	'fika:lavaCake': 'Lava cake',
	'fika:coconut': 'Coconut',
	'fika:astronautIceCream': 'Astronaut ice cream',
	'fika:spaceTube': 'Space food tube',
	'fika:starfruit': 'Starfruit',
	'fika:alienJelly': 'Alien jelly',
	'item:boxingGlove': 'Boxing glove',
	'item:springShoes': 'Spring shoes',
	'item:turboDrink': 'Turbo drink',
	'item:bubbleShield': 'Shield',
	'item:woodenChair': 'Wooden chair',
	'item:tulip': 'Tulip',
	'ride:corgi': 'Corgi',
	'ride:llama': 'Llama',
	'ride:camel': 'Camel',
	'ride:bactrian': 'Bactrian camel',
	'ride:deer': 'Deer',
	'ride:unicorn': 'Unicorn',
	'ride:horse': 'Royal Guard horse',
	'ride:glider': 'Glider',
	'ride:pirateGlider': 'Pirate glider',
	'ride:goat': 'Mountain goat',
	'ride:skis': 'Skis',
	'ride:snowboard': 'Snowboard',
	'ride:goose': 'Goose',
	'ride:dragon': 'Dragon',
	'ride:condor': 'Condor',
	'ride:pterodactyl': 'Pterodactyl',
	'ride:mole': 'Mole',
	'ride:minecart': 'Mine cart',
	'ride:lifeboat': 'Lifeboat',
	'ride:coffin': 'Coffin',
	'ride:bloodCell': 'Red blood cell',
	'ride:skateboard': 'Skateboard',
	'ride:spaceBuggy': 'Space buggy',
	'ride:toilet': 'Toilet on wheels',
	'ride:pogoStick': 'Pogo stick',
	'ride:seagull': 'Sneaky seagull',
	'ride:sheep': 'Mountain sheep',
	'ride:blackSheep': 'Black sheep',
	'ride:pig': 'Welsh pig',
	'ride:cow': 'Welsh Black cow',
	pumpkin: 'Pumpkin',
	'hat:miner': "Miner's helmet",
	'hat:captain': "Captain's hat",
	'hat:skiHelmet': 'Ski helmet',
	'hat:pharaoh': "Pharaoh's headdress",
	'hat:bambooHat': 'Bamboo hat',
	'hat:flowerCrown': 'Flower crown',
	'hat:sweatband': 'Sweatband',
	'hat:guardHelmet': "Royal Guard's helmet",
	'hat:antlers': 'Antlers',
	'hat:propeller': 'Propeller beanie',
	'hat:chullo': 'Chullo',
	'hat:tentacle': 'Tentacle hat',
	'hat:topHat': 'Top hat',
	'hat:flyingHelmet': 'Flying helmet',
	'hat:bobbleHat': 'Bobble hat',
	'hat:headMirror': 'Head mirror',
	'hat:discoBall': 'Disco ball',
	'hat:jazzHat': 'Flaming top hat',
	'hat:snorkel': 'Snorkel mask',
	'hat:antennae': 'Alien antennae',
	'hat:swordHat': 'Sword hat',
	'hat:paintbrush': 'Paintbrush',
	'hat:crabHat': 'Crab Hat',
	'hat:punkCap': 'Punk cap',
	'hat:chefHat': 'Chef’s hat',
	'hat:crown': 'Crown',
	'hat:frogBomb': 'Frog bomb',
	'hat:owlBomb': 'Owl bomb',
	'hat:pigBomb': 'Pig bomb',
	'hat:foxBomb': 'Fox bomb',
	'hat:ladybirdBomb': 'Ladybird bomb',
	'hat:hedgehogBomb': 'Hedgehog bomb',
	'hat:catBomb': 'Cat bomb',
	'hat:octopusBomb': 'Octopus bomb',
	'hat:llamaBomb': 'Llama bomb',
	'hat:mountainGoatBomb': 'Mountain goat bomb',
	'hat:axolotlBomb': 'Axolotl bomb',
	'hat:hammerHat': 'Hammer hat',
	'hat:metalHelmet': 'Metal helmet',
	'hat:slamBucket': 'Bucket',
	'hat:slamSword': 'Short sword hat',
	'hat:jug': 'Glass jug',
	barcode: 'parkrun barcode',
} satisfies Record<Collectable, string>

/**
 * What's said, picking each one up, popping up over whoever got it: its
 * own, for every one there is, so a new fika or ride won't build till it
 * has one. The same word for more than one is fine: most fika is "Fika!".
 */
export const PICKUP_WORD = {
	'fika:coffee': 'Fika!',
	'fika:kanelbulle': 'Fika!',
	'fika:kardemummabulle': 'Fika!',
	'fika:chokladboll': 'Fika!',
	'fika:prinsesstarta': 'Fika!',
	'fika:semla': 'Fika!',
	'fika:dammsugare': 'Fika!',
	'fika:incaCola': 'Inca Cola!',
	'fika:falafel': 'Falafel!',
	'fika:knafeh': 'Knafeh!',
	'fika:koshary': 'Koshary!',
	'fika:dumplings': 'Dumplings!',
	'fika:bubbleTea': 'Bubble tea!',
	'fika:mooncake': 'Mooncake!',
	'fika:candyfloss': 'Candyfloss!',
	'fika:toffeeApple': 'Toffee apple!',
	'fika:spiderCupcake': 'Spider cupcake!',
	'fika:tinyFurby': 'A tiny furby!',
	'fika:lollipop': 'Lollipop!',
	'fika:rainbowCake': 'Rainbow cake!',
	'fika:rubberDuck': 'Rubber duck!',
	'fika:goldRing': 'A gold ring!',
	'fika:oldCoin': 'An old coin!',
	'fika:lostPhone': 'A lost phone!',
	'fika:kladdkaka': 'Kladdkaka!',
	'fika:lingondricka': 'Lingondricka!',
	'fika:pickAndMix': 'Lösgodis!',
	'fika:salmiakki': 'Salmiakki!',
	'fika:karelianPie': 'Karjalanpiirakka!',
	'fika:mintCake': 'Mint cake!',
	'fika:butterTea': 'Butter tea!',
	'fika:waffle': 'Våffla!',
	'fika:hotChocolate': 'Varm choklad!',
	'fika:lussekatt': 'Lussekatt!',
	'fika:pepparkaka': 'Pepparkaka!',
	'fika:waffleTower': 'Våffeltorn!',
	'fika:tomatoSoup': 'Tomatsoppa!',
	'fika:energyDrink': 'Energy!',
	'fika:sportsGel': 'Gel!',
	'fika:banana': 'Banana!',
	'fika:grapes': 'Get well soon!',
	'fika:oxygen': 'Oxygen!',
	'fika:vitamin': 'Vitamins!',
	'fika:waterCup': 'Vatten!',
	'fika:blueberrySoup': 'Blåbär!',
	'fika:pizzaSlice': 'Pizza!',
	'fika:ale': 'Skål!',
	'fika:cakeInACan': 'Cake in a can!',
	'fika:berries': 'Berries!',
	'fika:mushroom': 'Kantareller!',
	'fika:badMushroom': 'Bad mushroom!',
	'fika:sandwich': 'Sandwich!',
	'fika:coolRock': 'Cool rock!',
	'fika:cavePickles': 'Pickles!',
	'fika:popcorn': 'Popcorn!',
	'fika:mojito': 'Mojito!',
	'fika:dobryCola': 'Dobry Cola!',
	'fika:flyingStrawberry': 'Flying strawberry!',
	'fika:bubbleGum': 'Bubble gum!',
	'fika:cloudberries': 'Hjortron!',
	'fika:fossilPops': 'Fossil pops!',
	'fika:lavaCake': 'Molten!',
	'fika:coconut': 'Coconut!',
	'fika:astronautIceCream': 'Freeze-dried!',
	'fika:spaceTube': 'Squeeze!',
	'fika:starfruit': 'Starfruit!',
	'fika:alienJelly': 'Wobble!',
	'item:boxingGlove': 'Boxing glove!',
	'item:springShoes': 'Spring shoes!',
	'item:turboDrink': 'Turbo!',
	'item:bubbleShield': 'Shield up!',
	'item:woodenChair': 'Wooden chair!',
	'item:tulip': 'Tulip!',
	'ride:corgi': 'Giddy up!',
	'ride:llama': 'Giddy up!',
	'ride:camel': 'Giddy up!',
	'ride:bactrian': 'Two humps!',
	'ride:deer': 'Giddy up!',
	'ride:unicorn': 'Giddy up!',
	'ride:horse': 'Giddy up!',
	'ride:glider': 'Wheee!',
	'ride:pirateGlider': 'Yo ho ho!',
	'ride:goose': 'Honk honk!',
	'ride:dragon': 'Dragon ride!',
	'ride:condor': 'Caught by a condor!',
	'ride:pterodactyl': 'Pterodactyl ride!',
	'ride:mole': 'Dig dig!',
	'ride:minecart': 'All aboard!',
	'ride:lifeboat': 'Abandon ship!',
	'ride:coffin': 'Rest in peace!',
	'ride:bloodCell': 'Go with the flow!',
	'ride:skateboard': 'Skate!',
	'ride:spaceBuggy': 'Blast off!',
	'ride:toilet': 'Flush!',
	'ride:pogoStick': 'Boing!',
	'ride:seagull': 'Squawk!',
	'ride:sheep': 'Baa!',
	'ride:blackSheep': 'Baa baa black sheep!',
	'ride:pig': 'Oink!',
	'ride:cow': 'Moo!',
	'ride:goat': 'G.O.A.T.!',
	'ride:skis': 'Skis on!',
	'ride:snowboard': 'Shred!',
	pumpkin: 'This is halloween!',
	'hat:miner': "A miner's helmet!",
	'hat:captain': 'Aye aye, Captain!',
	'hat:skiHelmet': 'Safety first!',
	'hat:pharaoh': 'Walk like an Egyptian!',
	'hat:bambooHat': 'Bamboo hat!',
	'hat:flowerCrown': 'Glad midsommar!',
	'hat:sweatband': 'Feel the burn!',
	'hat:guardHelmet': 'Attention!',
	'hat:antlers': 'Oh deer!',
	'hat:propeller': 'Wheee!',
	'hat:chullo': 'Toasty!',
	'hat:tentacle': 'Tentacle!',
	'hat:topHat': 'Chim chim cher-ee!',
	'hat:flyingHelmet': 'Chocks away!',
	'hat:bobbleHat': 'Toppluva!',
	'hat:headMirror': 'Say aah!',
	'hat:discoBall': 'Disco!',
	'hat:jazzHat': 'Hot hat!',
	'hat:snorkel': 'Snorkel!',
	'hat:antennae': 'Bzzt!',
	'hat:swordHat': 'En garde!',
	'hat:paintbrush': 'Splosh!',
	'hat:crabHat': 'Snip snip!',
	'hat:punkCap': 'Oi oi!',
	'hat:chefHat': 'Feed me!',
	'hat:crown': 'Long live the king!',
	'hat:frogBomb': 'Frog bomb!',
	'hat:owlBomb': 'Owl bomb!',
	'hat:pigBomb': 'Pig bomb!',
	'hat:foxBomb': 'Fox bomb!',
	'hat:ladybirdBomb': 'Ladybird bomb!',
	'hat:hedgehogBomb': 'Hedgehog bomb!',
	'hat:catBomb': 'Cat bomb!',
	'hat:octopusBomb': 'Octopus bomb!',
	'hat:llamaBomb': 'Llama bomb!',
	'hat:mountainGoatBomb': 'Mountain goat bomb!',
	'hat:axolotlBomb': 'Axolotl bomb!',
	'hat:hammerHat': 'Hammer time!',
	'hat:metalHelmet': 'Metal helmet!',
	'hat:slamBucket': 'Bucket head!',
	'hat:slamSword': 'En garde!',
	'hat:jug': 'Fill it up!',
	barcode: 'Scanned!',
} satisfies Record<Collectable, string>

/**
 * What each one is, for the Collectables screen once it's been had: a line
 * of flavour. What it does is kept apart (see `collectableBehaviour`). A
 * `Record`, so a new one won't build till it's described.
 */
export const COLLECTABLE_ABOUT = {
	'fika:coffee': 'A cup of black coffee: half of any fika.',
	'fika:kanelbulle': 'A cinnamon bun: the king of Swedish fika.',
	'fika:kardemummabulle': 'A knotted cardamom bun, from an old café.',
	'fika:chokladboll': 'A chocolate oat ball, rolled in coconut.',
	'fika:prinsesstarta':
		'A slice of green princess cake: sponge, cream and marzipan.',
	'fika:semla': 'A cream bun filled with almond paste.',
	'fika:dammsugare': 'A "vacuum cleaner": a punsch roll in green marzipan.',
	'fika:incaCola':
		"A can of Peru's golden fizzy drink. It tastes of bubblegum.",
	'fika:falafel': 'Egyptian falafel, hot from a street stall.',
	'fika:knafeh': 'A cheese pastry soaked in syrup, from a Cairo sweet shop.',
	'fika:koshary': "Egypt's street food: rice, lentils and pasta, in a cup.",
	'fika:dumplings': 'A basket of steamed dim sum.',
	'fika:bubbleTea': 'Milk tea with chewy tapioca pearls at the bottom.',
	'fika:mooncake': 'A rich pastry, for the Mid-Autumn Festival.',
	'fika:candyfloss': 'Spun sugar on a stick.',
	'fika:toffeeApple': 'An apple in a hard red toffee shell.',
	'fika:spiderCupcake':
		'A chocolate cupcake with a spider on top. Edible, hopefully.',
	'fika:tinyFurby': 'A tiny furby, of your very own. It talks. A lot.',
	'fika:lollipop': 'A big swirly lollipop.',
	'fika:rainbowCake':
		'Layer upon layer of sponge, every colour of the rainbow.',
	'fika:rubberDuck':
		'Lost down the drains, and found again, a bit worse for it.',
	'fika:goldRing': 'Dropped down a drain. Someone will be looking for that.',
	'fika:oldCoin': 'A coin so old the king on it is long gone.',
	'fika:lostPhone': 'Dropped down a drain. Still on 3% battery.',
	'fika:kladdkaka': 'Sticky Swedish chocolate cake, off the ferry buffet.',
	'fika:lingondricka': 'Lingonberry squash, off the ferry buffet.',
	'fika:pickAndMix': 'A bag of pick-and-mix, from the tax-free shop.',
	'fika:salmiakki': 'Finnish salty liquorice. An acquired taste.',
	'fika:karelianPie':
		'A rye crust filled with rice porridge, from a Turku bakery.',
	'fika:mintCake': 'Kendal Mint Cake, as went up Everest on the first ascent.',
	'fika:butterTea':
		'Sherpa tea, with salt and yak butter. Warming, at altitude.',
	'fika:waffle': 'A waffle with cream and cloudberry jam, from the waffle hut.',
	'fika:hotChocolate': 'A hot chocolate from the waffle hut, for the cold.',
	'fika:lussekatt': 'A saffron bun, for Lucia.',
	'fika:pepparkaka': 'A gingerbread heart.',
	'fika:waffleTower':
		'Hidden inside the waffle hut, for whoever skis through it.',
	'fika:tomatoSoup': "On the waffle hut's roof, for the first one up there.",
	'fika:energyDrink': 'A can of energy drink, from the side of the track.',
	'fika:sportsGel': 'A sachet of sports gel. Best had with water.',
	'fika:banana': "A runner's favourite. Potassium!",
	'fika:grapes': 'Grapes, as brought to anyone in hospital.',
	'fika:oxygen': 'A bubble of oxygen, in the bloodstream.',
	'fika:vitamin': 'Vitamins, inside someone. Good for them.',
	'fika:waterCup':
		'A paper cup of water, from the drinks station. Drink it on the run.',
	'fika:blueberrySoup': 'Warm blueberry soup, as every Swedish race hands out.',
	'fika:pizzaSlice':
		'A slice of pizza, from a kiosk on Södermalm, still open at midnight.',
	'fika:ale':
		'A tankard of ale, in a tavern under the old town. Mind the wells.',
	'fika:cakeInACan': 'A whole cake, in a tin: a picnic for deep in the forest.',
	'fika:berries':
		'Blueberries and a lingonberry, picked off the bushes along the path.',
	'fika:mushroom':
		"Chanterelles: the forest's gold, for whoever knows where to look.",
	'fika:badMushroom': 'A fly agaric. Red with white spots means no. Too late.',
	'fika:sandwich': "A miner's packed lunch: ham, cheese and lettuce.",
	'fika:coolRock': 'A geode, cracked open, crystals inside. Very cool.',
	'fika:cavePickles': 'A jar of pickles, left to pickle in the dark. Crunchy.',
	'fika:popcorn':
		'A striped box of popcorn, for watching the sunset from the roofs.',
	'fika:mojito': 'Lime, mint and ice, at a rooftop bar.',
	'fika:dobryCola': 'A bottle of Dobry Cola, ice cold.',
	'fika:flyingStrawberry':
		'A strawberry with wings, out over the sea. Catch it if you can.',
	'fika:bubbleGum': 'A piece of bubble gum, blowing about in the sky.',
	'fika:cloudberries':
		'Cloudberries: golden, rare, and the best berry there is.',
	'fika:fossilPops':
		'Fossil pops: lollipops curled up like ammonites. Only found on Dino Island.',
	'fika:lavaCake':
		'A lava cake, on the way up the volcano. Molten in the middle.',
	'fika:coconut': 'A coconut, a straw in it, on the island’s beach.',
	'fika:astronautIceCream':
		'Freeze-dried ice cream, in its foil packet: what astronauts take into space.',
	'fika:spaceTube': 'Dinner in a tube, squeezed out in zero gravity.',
	'fika:starfruit':
		'A starfruit, growing wild on an alien planet. Probably safe.',
	'fika:alienJelly':
		'A jelly, glowing green, from the aliens’ canteen. It wobbles on its own.',
	'item:boxingGlove': 'A big red boxing glove, thrown into the ring.',
	'item:springShoes': 'A coiled spring under each foot. Mind the lights.',
	'item:turboDrink':
		'A can of something fizzy and very, very strong. Not for children.',
	'item:bubbleShield':
		'A gold-rimmed shield, and a bubble all round you while it lasts.',
	'item:woodenChair':
		'A wooden chair, thrown into the ring. That is not allowed. Probably.',
	'item:tulip':
		'A tulip, picked in flower, before a giant potato could squash it.',
	'ride:corgi': 'A corgi, sat on the track, barking for a rider.',
	'ride:llama': 'A llama, humming for a rider.',
	'ride:camel': 'A camel, grumbling for a rider.',
	'ride:bactrian': 'A rare two-humped camel: one race in ten.',
	'ride:deer': 'A deer, barking for a rider. They really do.',
	'ride:unicorn': 'A unicorn, sparkling.',
	'ride:horse': "A Royal Guard's horse, saddled, in the old town.",
	'ride:glider': 'A hang glider, parked along the top of the cliff.',
	'ride:pirateGlider':
		"Fish Beard's own, black-sailed under the skull and crossbones.",
	'ride:goat': 'A mountain goat, sure-footed, for the climb.',
	'ride:skis': 'A pair of skis, stood up in the snow at the top.',
	'ride:snowboard': 'A snowboard, stood up in the snow at the top.',
	'ride:goose': 'A goose, flying over, honking.',
	'ride:dragon': 'A dragon, rippling along the Wall.',
	'ride:condor': 'A giant condor, patrolling the skies around Machu Picchu.',
	'ride:pterodactyl': 'A pterodactyl, soaring over the forests of Dino Island.',
	'ride:mole': 'A mole, squeaking for a rider.',
	'ride:minecart': 'A mine cart, heaped with ore, waiting on the rails.',
	'ride:lifeboat': 'A lifeboat, bobbing under the engine rooms.',
	'ride:coffin':
		'A coffin, lying open on the brow of a hill, waiting for its next occupant.',
	'ride:bloodCell': 'A red blood cell, bobbing in the bloodstream.',
	'ride:skateboard': 'A skateboard, left on the road on Södermalm.',
	'ride:spaceBuggy':
		'A little moon buggy, bounding about a low-gravity planet.',
	'ride:toilet': 'A toilet bolted to a go-kart, down in the sewers.',
	pumpkin: 'A carved pumpkin, worn on your head.',
	'ride:pogoStick': 'A red pogo stick, harder to stay on than it looks.',
	'ride:seagull': 'A big herring gull. It wants you, not your fika.',
	'ride:sheep':
		'A Welsh Mountain sheep, on the green under the castle. Catch it if you can.',
	'ride:blackSheep':
		'The black sheep of the flock. One in ten, and just as hard to catch.',
	'ride:pig': 'A Welsh pig, lop ears over its eyes. Not a sheep.',
	'ride:cow': 'A Welsh Black, big and horned, and in the way. Not a sheep.',
	'hat:miner': 'Its lamp lit, in a secret gallery reached by mine cart.',
	'hat:captain': "Up on the ferry's roof. Put it on: you're the captain now.",
	'hat:skiHelmet': 'Safety first, on the slopes.',
	'hat:pharaoh': 'From the tomb under the Sphinx.',
	'hat:bambooHat': 'A conical straw hat, along the Wall.',
	'hat:flowerCrown':
		'A midsummer crown of flowers, high up: get there on a goose.',
	'hat:sweatband': 'Over a hurdle, for a jump timed just right.',
	'hat:guardHelmet': "A Royal Guard's plumed helmet, high over a steam vent.",
	'hat:antlers': 'Up on a ledge by the second deer.',
	'hat:propeller': 'Over the highest platform.',
	'hat:chullo': 'An Andean knitted hat, with ear flaps, over the top terrace.',
	'hat:tentacle': 'A purple tentacle, high on a shelf in the sewers.',
	'hat:topHat': "A chimney sweep's top hat, high over a vent.",
	'hat:flyingHelmet': 'A leather flying helmet, high in the sky off the cliff.',
	'hat:bobbleHat': 'Up the mountain: get to it on a goat.',
	'hat:headMirror': "A doctor's head mirror, high in the lungs.",
	'hat:discoBall':
		'A disco ball over your whole head, off the rock band’s speakers.',
	'hat:jazzHat':
		'The Spirit of Jazz’s own top hat, on fire. Find him again, once he’s yours, and take it.',
	'hat:snorkel':
		'A snorkel mask, lost on the seabed off Dino Island. Dive deep for it.',
	'hat:antennae':
		'Alien antennae, on a headband, high up in the aliens’ base. Climb for them.',
	'hat:swordHat':
		'A skullcap with a long sword sticking straight up out of it. Mind the ceiling.',
	'hat:paintbrush':
		'The top of a paintbrush, loaded with paint in your own colour, for painting a warehouse wall.',
	'hat:crabHat': 'A crab on your head, a claw out each side, for Mr Claws.',
	'hat:punkCap': "A punk's spiked leather cap, for playing the Anthem.",
	'hat:crown':
		'A gold crown, brought down by the seagull to the last one left in Sheep Herder.',
	'hat:chefHat':
		'A tall white chef’s toque, a band round it in your own colour, for cooking for a hungry mountain.',
	'hat:frogBomb':
		'A papier-mache frog, over your whole head, its fuse lit. Ribbit, then boom.',
	'hat:owlBomb':
		'A papier-mache owl, wide-eyed, as well it might be: its fuse is lit.',
	'hat:pigBomb': 'A papier-mache pig, its fuse lit. Not a piggy bank.',
	'hat:foxBomb':
		'A papier-mache fox, its fuse lit. Pass it on before it outfoxes you.',
	'hat:ladybirdBomb':
		'A papier-mache ladybird, spots and all, its fuse lit. Fly away home!',
	'hat:hedgehogBomb': 'A papier-mache hedgehog, its fuse lit. Prickly.',
	'hat:catBomb':
		'A papier-mache cat, its fuse lit. It has nine lives; you have one.',
	'hat:octopusBomb':
		'A papier-mache octopus, its fuse lit. Eight arms, and none of them will take it.',
	'hat:llamaBomb': 'A papier-mache llama, its fuse lit. It hums as it burns.',
	'hat:mountainGoatBomb': 'A papier-mache mountain goat, its fuse lit.',
	'hat:axolotlBomb': 'A papier-mache axolotl, its fuse lit. Still grinning.',
	'hat:hammerHat':
		'A mallet on a pivot, on a headband, swinging over your head, front to back.',
	'hat:metalHelmet': 'A steel dome, riveted round its rim. Dented already.',
	'hat:slamBucket':
		'A galvanised pail, over your whole head. It was meant for the mop.',
	'hat:slamSword':
		'Fruit Kebab’s sword hat, cut down to size. Look, but don’t land.',
	'hat:jug':
		'A big glass jug, on your head, mouth up, strapped on in your team’s colour.',
	barcode: "Floating just before every parkrun's finish. Don't forget it!",
} satisfies Record<Collectable, string>

/** How each Ride goes, once you're on: see `collectableBehaviour`. */
const RIDE_BEHAVIOUR = {
	corgi: 'Jump on and ride. Jump to leap; duck to get off.',
	llama: 'Jump on and ride. Jump to leap; duck to get off.',
	camel: 'Jump on and ride. Jump to leap; duck to get off.',
	bactrian: 'Jump on and ride. Jump to leap; duck to get off.',
	deer: 'Jump on and ride. Jump to leap; duck to get off.',
	unicorn: 'Jump on and ride. Jump to leap; duck to get off.',
	goat: 'Jump on and ride. Jump to leap; duck to get off.',
	horse: 'Jump on and ride. Jump to leap; duck to get off.',
	glider:
		"Run into it to fly out to sea. Steer up and down; don't touch the water.",
	pirateGlider:
		"Flown just like a glider. Steer up and down; don't touch the water.",
	skis: 'Yours all the way down. Tuck to speed up, do tricks off kickers, grind rails.',
	snowboard: 'Ridden just like skis, tricks and all.',
	goose: 'Jump into it to be carried over everything for a while.',
	dragon: 'Jump onto its neck to fly over everything for a while.',
	condor: 'Catches you when you fall off the Leap.',
	pterodactyl: 'Jump into it to be carried over everything for a while.',
	mole: 'Run into it. It hops along by itself, digging through rock.',
	minecart: 'Run into it and hold on to the end of the line.',
	lifeboat:
		'Drop into it through the hole and hold → to go. Jump to hop the waves.',
	coffin: 'Jump into it and slide down the hill. Where does it go?',
	bloodCell:
		'Jump on and go with the flow, faster than running. Duck to get off.',
	skateboard: 'Run onto it. Jump to kickflip; duck to get off.',
	spaceBuggy: 'Jump on and bound along. Duck to get off.',
	toilet: 'Jump on and roll. Jump to hop; duck to get off.',
	pogoStick: 'Lean to stay on; hold jump on landing to go high.',
	seagull:
		'Carries you off. Jump into it to send it after someone else. Jump to get out.',
	sheep: 'Jump onto its back and ride. Run and jump on it.',
	blackSheep: 'Jump onto its back and ride. Run and jump on it.',
	pig: 'Jump onto its back and ride. Run and jump on it; duck to get off.',
	cow: 'Jump onto its back and ride. Run and jump on it; duck to get off.',
} satisfies Record<RideKind, string>

/** What each of the minigames' own hats and things does, for a while, once had: see `collectableBehaviour`. */
const MINIGAME_BEHAVIOUR = {
	'hat:hammerHat': 'Bonks anyone near, either side, as it swings down.',
	'hat:metalHelmet': 'Hits hurt less, and throw you less far.',
	'hat:slamBucket': 'You can’t see a thing: slow, plodding about.',
	'hat:slamSword': 'Anyone who bounces on your head is hurt instead of you.',
	'item:boxingGlove': 'Run into someone to punch them a long way off.',
	'item:springShoes': 'Jump much higher.',
	'item:turboDrink': 'Run faster, and clothesline harder.',
	'item:bubbleShield': 'Takes the next hit for you, then pops.',
	'item:woodenChair': 'Smack the first person you get near with it.',
	'item:tulip': 'Pick the most to win.',
} satisfies Record<
	Exclude<`hat:${MinigameHat}` | `item:${MinigameItem}`, 'hat:jug'>,
	string
>

/** What a hat does while it's on, from its rules: nothing, if it just looks good. */
function hatPowers(kind: HatKind): string[] {
	const rules = HAT_RULES[kind]
	const powers: string[] = []
	if (rules.speed > 0) powers.push("Keeps you faster while it's on.")
	if (rules.shield)
		powers.push('Takes the next knock for you, coming off doing it.')
	else if (rules.fallsOff) powers.push('Knocked off by a stumble.')
	if (rules.floats)
		powers.push('Hold jump on the way down to float. Only in Furby Fields.')
	if (rules.splatProof) powers.push('Sewage slides right off it.')
	if (rules.germProof) powers.push('Germs bounce right off it.')
	return powers.length ? powers : ['Just for looks.']
}

/**
 * What having `id` does for you, as opposed to what it is (its
 * `COLLECTABLE_ABOUT`): fika's speed, a hat's powers, how a Ride goes.
 */
export function collectableBehaviour(id: Collectable): string[] {
	if (id.startsWith('ride:'))
		return [RIDE_BEHAVIOUR[id.slice('ride:'.length) as RideKind]]
	if (id.startsWith('fika:')) {
		const worn = WORN_FIKA[id.slice('fika:'.length) as FikaItem]
		return worn
			? ['A burst of speed.', ...hatPowers(worn)]
			: ['A burst of speed.']
	}
	if (id === 'hat:swordHat') return ['Catch fruit on its point.']
	if (id === 'hat:paintbrush') return ['Paints the wall behind you.']
	if (isBombHat(id))
		return ['Heavy, so a bit slower.', 'Tag someone to pass it on!']
	if (id === 'hat:crabHat')
		return ['Just for show: Mr Claws does the pinching.']
	if (id === 'hat:jug')
		return ['Catch water in it.', 'Jump into someone else’s to steal theirs!']
	if (isMinigameHat(id) || id.startsWith('item:'))
		return [MINIGAME_BEHAVIOUR[id as keyof typeof MINIGAME_BEHAVIOUR]]
	if (id === 'hat:crown') return ['Just for show: long may you reign.']
	if (id.startsWith('hat:'))
		return hatPowers(id.slice('hat:'.length) as HatKind)
	if (id === 'pumpkin') return hatPowers('pumpkin')
	if (id === 'barcode') return ['The biggest burst of speed there is.']
	return []
}

/** What kind of thing `id` is. */
export const collectableKind = (id: Collectable) =>
	id === 'item:tulip'
		? 'Flower'
		: id.startsWith('item:')
			? 'Power-up'
			: id.startsWith('fika:')
				? 'Fika'
				: id.startsWith('ride:')
					? 'Ride'
					: id === 'barcode'
						? 'Token'
						: 'Hat'

/** Every one, in order. */
export const COLLECTABLES = Object.keys(COLLECTABLE_NAMES) as Collectable[]

/**
 * The collectables there are on a course, in the order they're shown: its
 * fika, hats, Pumpkins and barcode, its Rides (a rarer one too, if it has
 * one; skis and a snowboard, on a ski slope), the flyers over it, and a
 * condor, off a Leap, or a mine cart, in a mine.
 */
export function courseCollectables(course: Course): Collectable[] {
	const there = new Set<Collectable>()
	for (const b of course.boosts) {
		if (b.kind === 'fika') there.add(`fika:${b.item}`)
		else if (b.kind === 'pumpkin') there.add('pumpkin')
		else if (b.kind === 'hat') there.add(`hat:${b.hat}`)
		else if (b.kind === 'barcode') there.add('barcode')
	}
	const rides = course.corgis?.length ?? 0
	if (rides && course.ride === 'skis')
		for (const board of BOARDS.slice(0, rides)) there.add(`ride:${board.kind}`)
	else if (rides) {
		there.add(`ride:${course.ride ?? 'corgi'}`)
		const rare = rideLook(course).rare
		if (rare) there.add(`ride:${rare.kind}`)
	}
	// A hidden bonus runner's own hat, to steal off them.
	if (course.found?.hat) there.add(`hat:${course.found.hat}`)
	if (course.flyovers?.length) there.add(`ride:${course.flyer ?? 'goose'}`)
	if (course.leap) there.add('ride:condor')
	if (course.mine) there.add('ride:minecart')
	if (course.secret?.lifeboat) there.add('ride:lifeboat')
	if (course.secret?.coffin) there.add('ride:coffin')
	return COLLECTABLES.filter((c) => there.has(c))
}

/**
 * A course's own hat, for its collectables goal: its hat to find, its
 * Pumpkin, or a fika it wears; none, if it's none.
 */
export function courseHat(course: Course): Hat | undefined {
	for (const b of course.boosts) {
		if (b.kind === 'hat') return { kind: b.hat }
		if (b.kind === 'pumpkin') return { kind: 'pumpkin', carving: 1 }
		if (b.kind === 'fika' && WORN_FIKA[b.item])
			return { kind: WORN_FIKA[b.item] as Hat['kind'] }
	}
	return undefined
}
