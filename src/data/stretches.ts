// The content of the 12 pancake stretches, texts included, in our own words. Based on the pancake
// training by Matt Smith. An Exercise names the stretch it is by `id`, so an id never changes.
import type { Exercise, MeasureType } from './exercises.ts'
import type { Prescription, Range } from './routines.ts'

/** The parts of one pancake workout, in the order in which they are done. */
type Part = 'loosenUp' | 'legs' | 'mainStretch' | 'finish'

export interface Stretch {
  id: string
  name: string
  part: Part
  measureType: MeasureType
  /** The range of Sets, and of reps or seconds, that a Prescription of it starts with. */
  sets: Range
  amount: Range
  tempo?: string
  tensing?: NonNullable<Prescription['tensing']>
  /** What the tensing is called. */
  tenseWord?: 'pull' | 'lift'
  /** In seconds. */
  rest?: Range
  /** In kg, planned. That of one side or one hand where there are two weights. */
  addedWeight?: Range
  weightPer?: 'side' | 'hand'
  /** One Set is both legs, and the number is per leg. */
  perLeg?: boolean
  /** "Uses added weight" starts off. */
  noAddedWeight?: boolean
  /** The names of the Progression steps, easiest first, and the one to start on. */
  ladder?: string[]
  startStep?: string
  progressHint: 'deeperFirst' | 'everySet'
  /** In kg, where the usual one is far too much. */
  weightIncrement?: number
  sentence: string
  /** The parts of the body that are stretched, and those that are working. */
  stretched: string
  working: string
  need: string
  steps: string[]
  goodToKnow: string
  /** When the athlete is ready for the next version or stretch. */
  whenReady: string
}

export const stretches: Stretch[] = [
  {
    id: 'calf-stretch',
    name: 'Standing calf stretch',
    part: 'loosenUp',
    measureType: 'seconds',
    sets: { min: 3, max: 3 },
    amount: { min: 60, max: 90 },
    perLeg: true,
    noAddedWeight: true,
    progressHint: 'deeperFirst',
    sentence: 'Stand on a step and let one heel sink.',
    stretched: 'the calf of the leg you stand on',
    working: 'the front of its shin, which pulls your toes up',
    need: 'a step, something to hold on to, and shoes.',
    steps: [
      'Stand with the ball of one foot on the edge of the step and hold on. Keep that leg straight and the other foot out of the way.',
      'Let your heel sink as far as it goes, and pull your toes up towards you. Stay there.',
      'Do the other leg the same way. Start with the weaker side.',
      'Point your toes forward in the first set, outward in the second and inward in the third.',
    ],
    goodToKnow:
      'The time is per leg. One of the three ways of pointing your foot may do more for you than the others.',
    whenReady: 'Does your pancake no longer get deeper right after it? Then you can leave it out.',
  },
  {
    id: 'tailors-pose',
    name: "Tailor's pose",
    part: 'legs',
    measureType: 'reps',
    sets: { min: 3, max: 4 },
    amount: { min: 8, max: 16 },
    tempo: '2310',
    rest: { min: 60, max: 60 },
    addedWeight: { min: 5, max: 10 },
    weightPer: 'side',
    progressHint: 'deeperFirst',
    sentence: 'Sit against a wall, soles together, and let your knees drop.',
    stretched: 'the inside of your legs',
    working: 'your back, lightly, to sit up against the wall',
    need: 'a wall, and two weights. Or no weights at first.',
    steps: [
      'Sit with your back against a wall. Put the soles of your feet together and pull them close.',
      'Stand a weight upright on each knee and hold it there.',
      'Let your knees sink slowly, as far as they go. Stay there for a moment.',
      'Bring your knees up again.',
    ],
    goodToKnow:
      'Keep your heels together. Take just enough weight to go a little deeper. The weight you log is that of one side.',
    whenReady:
      'Do your knees touch the floor with the weights? Then sit on something higher and raise your feet as much. Do your lower legs touch the floor without any help? Then the standing pike good morning fits better.',
  },
  {
    id: 'pike-good-morning',
    name: 'Standing pike good morning',
    part: 'legs',
    measureType: 'reps',
    sets: { min: 3, max: 4 },
    amount: { min: 8, max: 16 },
    tempo: '2310',
    rest: { min: 60, max: 90 },
    addedWeight: { min: 5, max: 10 },
    progressHint: 'deeperFirst',
    sentence: 'Stand with straight legs and bend forward.',
    stretched: 'the back of your legs, and your back when you round it',
    working: 'your hips and back, which bring you up again',
    need: 'a light weight, or none at first.',
    steps: [
      'Stand with your feet under your hips and your legs straight. Hold the weight behind your neck.',
      'Push your hips back and lean forward with a straight back, as far as it stays straight.',
      'Then let your back round and your head drop. Stay there for a moment.',
      'Come up the same way.',
    ],
    goodToKnow:
      'Keep your weight on the front of your feet. Does holding it behind your neck hurt? Hold it in front of you.',
    whenReady:
      'Does your head reach your legs? Then stand on something low and sturdy and hold the weight in your hands, so that it can go past your feet.',
  },
  {
    id: 'adductor-flyes',
    name: 'Adductor flyes',
    part: 'legs',
    measureType: 'reps',
    sets: { min: 3, max: 3 },
    amount: { min: 8, max: 16 },
    rest: { min: 60, max: 90 },
    noAddedWeight: true,
    weightPer: 'side',
    progressHint: 'deeperFirst',
    sentence: 'Lie on your back and open your legs.',
    stretched: 'the inside of your legs',
    working:
      'your buttocks, which pull your legs apart, and the inside of your legs, which holds them',
    need: 'a floor, and a wall to lie against if you like.',
    steps: [
      'Lie on your back with your legs straight up above your hips.',
      'Open your legs slowly, as wide as they go.',
      'At the bottom, pull them further apart with your buttocks. You will hardly see them move.',
      'Bring your feet together again.',
    ],
    goodToKnow:
      'Keep your legs in line with your hips, not towards your head or away from it. Need a breather? Take it with your legs open and relaxed, not closed.',
    whenReady:
      'Is it easy? Turn on added weight and put a light weight on each ankle. Keep pulling your legs apart yourself. The weight you log is that of one ankle.',
  },
  {
    id: 'drop-stance-squat',
    name: 'Drop stance squat',
    part: 'legs',
    measureType: 'reps',
    sets: { min: 3, max: 3 },
    amount: { min: 5, max: 10 },
    rest: { min: 60, max: 90 },
    perLeg: true,
    noAddedWeight: true,
    progressHint: 'deeperFirst',
    sentence: 'Stand wide and sink down over one leg.',
    stretched: 'the inside of the leg that stays straight',
    working: 'the leg you sink on, from your buttock to your knee',
    need: 'room to stand wide.',
    steps: [
      'Stand with your feet far apart, turned out a little.',
      'Put your weight on one leg and sink down over it. Keep the other leg straight and turn its foot to point forward, flat on the floor.',
      'Push yourself up again.',
      'Do all reps on your weaker side, then as many on the other.',
    ],
    goodToKnow:
      'The number is per leg. Too hard? Put the foot of the leg you sink on on a step. It may take a few tries to find how wide to stand.',
    whenReady:
      'Easy with both feet on the floor? Turn on added weight and hold a weight at your chest.',
  },
  {
    id: 'jefferson-curl',
    name: 'Straddle Jefferson curl',
    part: 'mainStretch',
    measureType: 'reps',
    sets: { min: 3, max: 4 },
    amount: { min: 5, max: 10 },
    tempo: '6240',
    rest: { min: 90, max: 90 },
    addedWeight: { min: 5, max: 10 },
    progressHint: 'deeperFirst',
    sentence: 'Stand with your legs wide and slowly roll down.',
    stretched: 'your back and the back of your legs',
    working: 'your back and hips, which roll you up again',
    need: 'something low and sturdy to stand on, and a light weight.',
    steps: [
      'Stand tall on the low thing, your legs straight and your feet a bit wider than your shoulders. Let the weight hang from straight arms.',
      'Tuck your chin and roll down slowly, from your neck to your low back.',
      'Hang at the bottom for a moment and pull yourself a little deeper.',
      'Roll up again slowly, your head last.',
    ],
    goodToKnow:
      'In this one a round back is the idea. Keep your legs straight and your toes on what you stand on.',
    whenReady:
      'Can you lean forward when you sit with your legs wide? Then the pancake good morning fits better.',
  },
  {
    id: 'pancake-good-morning',
    name: 'Pancake good morning',
    part: 'mainStretch',
    measureType: 'reps',
    sets: { min: 3, max: 4 },
    amount: { min: 6, max: 12 },
    tempo: '3220',
    rest: { min: 60, max: 90 },
    addedWeight: { min: 5, max: 10 },
    ladder: ['Hips raised', 'On the floor'],
    startStep: 'On the floor',
    progressHint: 'deeperFirst',
    sentence: 'Sit with your legs wide and lean forward.',
    stretched: 'the inside and back of your legs',
    working: 'your back and hips, which bring you up again',
    need: 'a light weight, or none at first.',
    steps: [
      'Sit with your legs wide and straight. Hold the weight behind your neck.',
      'Lean forward with a straight back, as far as you can.',
      'Only then let your back round and your head drop, to get a little deeper. Stay there for a moment.',
      'Straighten your back and come up.',
    ],
    goodToKnow:
      'Reach forward, not down. The goal is a flat back with your chest and belly on the floor: the deeper you get, the less you round. Too hard? Sit on something higher, the step “Hips raised”.',
    whenReady:
      'Can you lean forward with a straight back on something higher? Then sit on the floor, the step “On the floor”. Does your head touch the floor? Then straight arm lifts fit better.',
  },
  {
    id: 'straight-arm-lifts',
    name: 'Pancake straight arm lifts',
    part: 'mainStretch',
    measureType: 'reps',
    sets: { min: 3, max: 4 },
    amount: { min: 3, max: 6 },
    tensing: { tense: 5, relax: 5 },
    tenseWord: 'lift',
    rest: { min: 60, max: 90 },
    addedWeight: { min: 0.5, max: 1 },
    weightPer: 'hand',
    ladder: ['On the floor', 'Feet raised'],
    startStep: 'On the floor',
    progressHint: 'everySet',
    weightIncrement: 0.5,
    sentence: 'Fold forward and lift small weights just off the floor.',
    stretched: 'the inside and back of your legs',
    working: 'your shoulders and upper back',
    need: 'two very light weights, such as half a kilo each.',
    steps: [
      'Sit with your legs wide and fold forward as far as you can. Stretch your arms out in front of you, the weights on the floor.',
      'Lift the weights just off the floor with straight arms. Hold for 5 seconds.',
      'Put them down and relax for 5 seconds, still folded forward.',
    ],
    goodToKnow:
      'Reach forward, not up: a hand’s width off the floor is enough. The weight you log is that of one hand. Put your phone on the floor in front of you and turn the sound on.',
    whenReady:
      'Does your chest or belly touch the floor? Then raise your feet on something low, the step “Feet raised”.',
  },
  {
    id: 'over-pancake-isometrics',
    name: 'Over pancake isometrics',
    part: 'mainStretch',
    measureType: 'seconds',
    sets: { min: 2, max: 3 },
    amount: { min: 20, max: 30 },
    rest: { min: 90, max: 90 },
    progressHint: 'deeperFirst',
    sentence: 'Raise your feet and hold yourself just off the floor.',
    stretched: 'the inside and back of your legs',
    working: 'your buttocks and the back of your legs, which press your feet down',
    need: 'two blocks of the same height for your feet. A light weight is possible.',
    steps: [
      'Sit with your legs wide and your heels on the blocks. Fold forward.',
      'Lift your chest just off the floor, by pressing your feet down into the blocks.',
      'Reach forward with the top of your head and hold.',
      'Lower yourself and relax.',
    ],
    goodToKnow:
      'Only for those who already get their belly on the floor. A light weight can go on your upper back or against your chest. Legs a little less wide is easier.',
    whenReady: 'Can you hold 30 seconds in every set? Then raise your feet a little higher.',
  },
  {
    id: 'pancake-hang',
    name: 'Standing pancake hang',
    part: 'finish',
    measureType: 'reps',
    sets: { min: 2, max: 3 },
    amount: { min: 3, max: 6 },
    tensing: { tense: 5, relax: 5 },
    tenseWord: 'pull',
    rest: { min: 90, max: 90 },
    progressHint: 'deeperFirst',
    sentence: 'Hang forward with your legs wide and pull yourself deeper.',
    stretched: 'the inside and back of your legs',
    working: 'the front of your hips, which pulls you down',
    need: 'two sturdy things to stand on that cannot slide or tip. A light weight is possible.',
    steps: [
      'Stand with one foot on each, your legs wide and straight, your toes turned out a little.',
      'Bend forward from your hips and hang.',
      'Pull yourself towards the floor for 5 seconds, with your hips, not your arms.',
      'Relax for 5 seconds and just hang. Then pull again.',
    ],
    goodToKnow:
      'You hardly see it move, but you feel the front of your hips work. With a light weight, hold it in both hands. Come up slowly, or you may get dizzy. Put your phone on the floor in front of you and turn the sound on.',
    whenReady:
      'Does your head touch the floor when you sit with your legs wide? Then the pancake lifts fit better.',
  },
  {
    id: 'pancake-lifts',
    name: 'Pancake lifts',
    part: 'finish',
    measureType: 'reps',
    sets: { min: 2, max: 3 },
    amount: { min: 6, max: 12 },
    tempo: '1013',
    rest: { min: 60, max: 60 },
    noAddedWeight: true,
    progressHint: 'deeperFirst',
    sentence: 'Sit with your legs wide and lift them.',
    stretched: 'the inside and back of your legs',
    working: 'the front of your hips and thighs',
    need: 'nothing.',
    steps: [
      'Sit with your legs wide and straight. Put your hands on the floor in front of you, between your legs.',
      'Press your hands down and lift both legs. Hold for 3 seconds.',
      'Lower them slowly.',
    ],
    goodToKnow:
      'Hands closer to you is easier, further away is harder. Cramp is normal: put your legs down for a moment.',
    whenReady:
      'Can you lift both legs? Then move your hands a little further forward. Is one leg clearly weaker? The single-leg pancake lifts fit better.',
  },
  {
    id: 'single-leg-pancake-lifts',
    name: 'Single-leg pancake lifts',
    part: 'finish',
    measureType: 'reps',
    sets: { min: 2, max: 3 },
    amount: { min: 6, max: 12 },
    rest: { min: 60, max: 60 },
    perLeg: true,
    noAddedWeight: true,
    progressHint: 'deeperFirst',
    sentence: 'Turn to one leg and lift it.',
    stretched: 'the inside and back of your legs',
    working: 'the front of the hip and thigh of the leg you lift',
    need: 'nothing.',
    steps: [
      'Sit with your legs wide and straight. Turn to one leg and put a hand on each side of it.',
      'Press your hands down, lock your knee and lift that leg. Then lower it.',
      'Do all reps on your weaker side, then as many on the other, with your hands as far forward.',
    ],
    goodToKnow:
      'The number is per leg. Leaning far forward counts more than lifting high. Cramp is normal: put your leg down for a moment.',
    whenReady:
      'Is it easy? Then put your hands further forward. Are both sides even? Then you can lift both legs at once, with the pancake lifts.',
  },
]

/** The stretch that an Exercise is, if it is one of the app's. */
export const stretchOf = ({ stretch }: Pick<Exercise, 'stretch'>) =>
  stretches.find((each) => each.id === stretch)

/** What the tensing of an Exercise is called. */
export const tenseWordOf = (exercise: Pick<Exercise, 'stretch'>) =>
  stretchOf(exercise)?.tenseWord ?? 'tense'
