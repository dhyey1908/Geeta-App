// "Geeta for every life situation" — topic -> verse mapping.
//
// This file is pure configuration: add a topic here and both apps pick it up
// without UI changes (unknown `icon` names fall back to a default icon).
//
// Editorial note: the verse references were curated by hand from the content of
// each verse and verified against the API text (see __tests__/topics.test.ts and
// scripts/verify-topics.mjs). The `note` on each reference is a short practical
// reflection written for this app; it is NOT scripture or a translation and is
// always labelled as such in the UI. Have a scholar review before wide release.

export interface TopicVerse {
  chapter: number;
  verse: number;
  /** One-line practical reflection (editorial, not scripture). */
  note: string;
}

export interface Topic {
  id: string;
  title: string;
  /** Hindi title. */
  titleHi: string;
  /** Lucide icon name (kebab-case); unknown names use a default icon. */
  icon: string;
  summary: string;
  /** Extra search keywords (English, Hindi, transliterated). */
  keywords: string[];
  verses: TopicVerse[];
}

export const TOPICS: Topic[] = [
  {
    id: 'anger',
    title: 'Anger',
    titleHi: 'क्रोध',
    icon: 'flame',
    summary: 'How anger arises from desire and attachment, and how to cool it.',
    keywords: ['krodh', 'rage', 'irritation', 'temper', 'frustration'],
    verses: [
      { chapter: 2, verse: 62, note: 'Anger begins upstream: dwelling on what we crave builds attachment, then desire, then anger. Notice the first thought.' },
      { chapter: 2, verse: 63, note: 'Anger clouds memory and judgment. Pause before acting; a clear mind decides better.' },
      { chapter: 3, verse: 37, note: 'Craving and anger are the inner enemy. Name the feeling instead of obeying it.' },
      { chapter: 16, verse: 21, note: 'Lust, anger and greed are called gates to self-destruction. Guard them like doors.' },
      { chapter: 5, verse: 26, note: 'Those who master the mind and are free of desire and anger are close to liberation.' },
    ],
  },
  {
    id: 'fear',
    title: 'Fear',
    titleHi: 'भय',
    icon: 'shield',
    summary: 'Steadiness in the face of fear, loss and uncertainty.',
    keywords: ['bhay', 'afraid', 'courage', 'anxiety', 'worry', 'insecurity'],
    verses: [
      { chapter: 2, verse: 40, note: 'Even a small step on the right path protects from great fear. Start small and keep going.' },
      { chapter: 4, verse: 10, note: 'Freed from attachment, fear and anger, many have found refuge. Fear loosens as clinging does.' },
      { chapter: 12, verse: 15, note: 'The person who is not shaken by the world, and does not shake it, is dear. Steadiness is a strength.' },
      { chapter: 18, verse: 30, note: 'Wisdom knows what to do, what to avoid, what is to be feared and not. Clarity reduces fear.' },
      { chapter: 18, verse: 66, note: 'The Gita’s closing assurance: surrender with trust, and do not be anxious.' },
    ],
  },
  {
    id: 'stress-anxiety',
    title: 'Stress & Anxiety',
    titleHi: 'चिंता',
    icon: 'wind',
    summary: 'Calming a restless mind and learning to endure what passes.',
    keywords: ['chinta', 'stress', 'anxiety', 'worry', 'tension', 'overthinking', 'restless'],
    verses: [
      { chapter: 2, verse: 14, note: 'Heat and cold, pleasure and pain come and go. Endure them; they are not permanent.' },
      { chapter: 2, verse: 56, note: 'One whose mind is not shaken in sorrow nor eager in joy is steady. Aim for balance, not numbness.' },
      { chapter: 6, verse: 35, note: 'The mind is restless, yet it can be trained through practice and detachment. Be patient with it.' },
      { chapter: 9, verse: 22, note: 'To those who think of the Divine with steady devotion, support is promised. Trust lightens the load.' },
      { chapter: 18, verse: 66, note: 'Surrender to the Divine; the verse ends with the reassurance not to grieve or be anxious.' },
    ],
  },
  {
    id: 'karma',
    title: 'Karma',
    titleHi: 'कर्म',
    icon: 'sprout',
    summary: 'Right action without obsessing over results.',
    keywords: ['action', 'work', 'karma yoga', 'results', 'fruits', 'nishkam'],
    verses: [
      { chapter: 2, verse: 47, note: 'Give your full effort to the task; you do not control the outcome. Release the grip on results.' },
      { chapter: 3, verse: 5, note: 'No one can stay without acting even for a moment, so act wisely rather than avoid action.' },
      { chapter: 3, verse: 19, note: 'Do what must be done without attachment; this is how work becomes freedom.' },
      { chapter: 4, verse: 18, note: 'Seeing inaction in action and action in inaction: examine your motive, not just the deed.' },
      { chapter: 18, verse: 46, note: 'Worshipping through your own work makes ordinary work sacred.' },
    ],
  },
  {
    id: 'dharma',
    title: 'Dharma',
    titleHi: 'धर्म',
    icon: 'scale',
    summary: 'Living by one’s own duty and values.',
    keywords: ['righteousness', 'duty', 'values', 'ethics', 'svadharma', 'morality'],
    verses: [
      { chapter: 2, verse: 31, note: 'Look at your own duty; hesitating before it is not worthy of you.' },
      { chapter: 3, verse: 35, note: 'Your own dharma, imperfectly done, beats another’s done well. Do not copy someone else’s path.' },
      { chapter: 4, verse: 7, note: 'Whenever dharma declines, the Divine manifests to restore it: a reminder that righteousness is worth upholding.' },
      { chapter: 18, verse: 47, note: 'Better one’s own duty, even if flawed. Authenticity is the aim.' },
      { chapter: 18, verse: 66, note: 'The Gita’s final instruction: take refuge in the Divine alone and do not grieve.' },
    ],
  },
  {
    id: 'attachment',
    title: 'Attachment',
    titleHi: 'आसक्ति',
    icon: 'link',
    summary: 'Engaging fully with life without being bound by it.',
    keywords: ['asakti', 'detachment', 'letting go', 'craving', 'clinging', 'vairagya'],
    verses: [
      { chapter: 2, verse: 48, note: 'Act while established in yoga, letting go of attachment; evenness of mind is yoga.' },
      { chapter: 2, verse: 62, note: 'Brooding on objects of desire strengthens attachment. What we feed grows.' },
      { chapter: 3, verse: 19, note: 'Work without attachment and you reach the highest. Care deeply, hold lightly.' },
      { chapter: 5, verse: 10, note: 'Like a lotus leaf untouched by water, act without clinging and stay unstained.' },
      { chapter: 6, verse: 35, note: 'Practice and detachment together tame the mind; both are needed.' },
    ],
  },
  {
    id: 'self-confidence',
    title: 'Self-confidence',
    titleHi: 'आत्मविश्वास',
    icon: 'sun',
    summary: 'Lifting yourself up and rising above weakness.',
    keywords: ['atmavishwas', 'confidence', 'courage', 'self belief', 'motivation', 'self-esteem'],
    verses: [
      { chapter: 2, verse: 3, note: 'Shake off petty weakness of heart and stand up. Begin from where you are.' },
      { chapter: 6, verse: 5, note: 'Lift yourself by yourself; the mind can be your friend or your enemy.' },
      { chapter: 6, verse: 6, note: 'A mind you have mastered is your best friend. Train it with kindness and firmness.' },
      { chapter: 17, verse: 3, note: 'A person is shaped by their faith. What you trust in yourself shapes who you become.' },
    ],
  },
  {
    id: 'peace',
    title: 'Peace',
    titleHi: 'शांति',
    icon: 'leaf',
    summary: 'Where lasting inner peace comes from.',
    keywords: ['shanti', 'calm', 'tranquility', 'serenity', 'equanimity', 'contentment'],
    verses: [
      { chapter: 2, verse: 66, note: 'Without a steady mind there is no peace, and without peace no happiness.' },
      { chapter: 2, verse: 70, note: 'Like an ocean filled by rivers yet unmoved, the wise stay calm amid desires.' },
      { chapter: 2, verse: 71, note: 'Giving up craving and possessiveness leads to peace.' },
      { chapter: 4, verse: 39, note: 'Faith, dedication and mastery of the senses lead to knowledge and swift peace.' },
      { chapter: 5, verse: 29, note: 'Knowing the Divine as friend of all beings, one attains peace.' },
      { chapter: 12, verse: 12, note: 'Letting go of the fruits of action brings peace right away.' },
    ],
  },
  {
    id: 'knowledge',
    title: 'Knowledge',
    titleHi: 'ज्ञान',
    icon: 'book-open',
    summary: 'The value of wisdom, learning and self-knowledge.',
    keywords: ['gyan', 'jnana', 'wisdom', 'learning', 'study', 'understanding', 'self knowledge'],
    verses: [
      { chapter: 4, verse: 34, note: 'Learn by humble inquiry and service to a teacher. Ask sincerely.' },
      { chapter: 4, verse: 38, note: 'Nothing purifies like knowledge, and it ripens within in time.' },
      { chapter: 4, verse: 39, note: 'Faith and discipline lead to knowledge, and knowledge to peace.' },
      { chapter: 13, verse: 2, note: 'Knowing the field (body) and the knower (the self within) is true knowledge.' },
      { chapter: 18, verse: 20, note: 'Real knowledge sees one imperishable reality in all beings.' },
    ],
  },
  {
    id: 'devotion',
    title: 'Devotion',
    titleHi: 'भक्ति',
    icon: 'heart',
    summary: 'Loving surrender and a simple, sincere offering.',
    keywords: ['bhakti', 'love', 'surrender', 'faith', 'prayer', 'worship'],
    verses: [
      { chapter: 9, verse: 26, note: 'A leaf, flower, fruit or water offered with love is accepted. Sincerity matters more than scale.' },
      { chapter: 9, verse: 34, note: 'Fix your mind, devotion and actions on the Divine; make daily life an offering.' },
      { chapter: 11, verse: 54, note: 'Undivided devotion is the way to know the Divine as it truly is.' },
      { chapter: 12, verse: 13, note: 'The devotee who is friendly and compassionate to all is dear.' },
      { chapter: 18, verse: 65, note: 'Be devoted, offer, bow: a simple practice of remembering.' },
    ],
  },
  {
    id: 'discipline',
    title: 'Discipline',
    titleHi: 'अनुशासन',
    icon: 'calendar-check',
    summary: 'Steady habits, moderation and training of body, speech and mind.',
    keywords: ['anushasan', 'habits', 'routine', 'consistency', 'moderation', 'practice', 'tapas'],
    verses: [
      { chapter: 6, verse: 16, note: 'Yoga is not for those who eat or sleep too much or too little. Avoid extremes.' },
      { chapter: 6, verse: 17, note: 'Moderate food, recreation, effort and rest make for steady practice.' },
      { chapter: 6, verse: 35, note: 'Constant practice and detachment tame a restless mind.' },
      { chapter: 17, verse: 15, note: 'Speech that is truthful, kind and beneficial is discipline of speech.' },
      { chapter: 17, verse: 16, note: 'Serenity, gentleness, silence and purity of mind are discipline of the mind.' },
    ],
  },
  {
    id: 'success-failure',
    title: 'Success & Failure',
    titleHi: 'सफलता और असफलता',
    icon: 'trophy',
    summary: 'Staying balanced through wins and losses.',
    keywords: ['safalta', 'asafalta', 'win', 'lose', 'defeat', 'victory', 'setback', 'failure'],
    verses: [
      { chapter: 2, verse: 38, note: 'Treat pleasure and pain, gain and loss, victory and defeat alike, then act.' },
      { chapter: 2, verse: 48, note: 'Evenness in success and failure is called yoga.' },
      { chapter: 4, verse: 22, note: 'Content with what comes and steady in success and failure, you are not bound.' },
      { chapter: 18, verse: 26, note: 'A steady worker is enthusiastic, free of ego, and unmoved by success or failure.' },
    ],
  },
  {
    id: 'decision-making',
    title: 'Decision-making',
    titleHi: 'निर्णय',
    icon: 'git-branch',
    summary: 'Confusion, clarity and choosing well.',
    keywords: ['nirnay', 'choice', 'dilemma', 'confusion', 'judgment', 'clarity'],
    verses: [
      { chapter: 2, verse: 7, note: 'Arjuna admits confusion and asks for guidance. Seeking counsel is a strength.' },
      { chapter: 3, verse: 35, note: 'Weigh your own nature and duty; do not just copy others.' },
      { chapter: 16, verse: 24, note: 'When in doubt about what to do or avoid, the Gita points to the scriptures as the guide.' },
      { chapter: 18, verse: 30, note: 'Wisdom knows what to do, what not to do, what to fear and what not to.' },
      { chapter: 18, verse: 63, note: 'Reflect fully on the teaching, then choose as you wish: the decision is yours.' },
    ],
  },
  {
    id: 'relationships',
    title: 'Relationships',
    titleHi: 'संबंध',
    icon: 'users',
    summary: 'Equality, compassion and seeing others as yourself.',
    keywords: ['sambandh', 'family', 'friends', 'compassion', 'kindness', 'empathy', 'conflict'],
    verses: [
      { chapter: 5, verse: 18, note: 'The wise see everyone with an equal eye, whether scholar, outcast or animal.' },
      { chapter: 6, verse: 9, note: 'Being even-minded toward friends, enemies and strangers marks a mature mind.' },
      { chapter: 6, verse: 32, note: 'Feel others’ joy and pain as your own; empathy is the highest view.' },
      { chapter: 12, verse: 13, note: 'No hatred toward any being; be friendly and compassionate.' },
      { chapter: 16, verse: 2, note: 'Non-violence, truth and freedom from anger are listed as divine qualities.' },
    ],
  },
  {
    id: 'duty-responsibility',
    title: 'Duty & Responsibility',
    titleHi: 'कर्तव्य',
    icon: 'briefcase',
    summary: 'Doing what is yours to do, reliably and without complaint.',
    keywords: ['kartavya', 'responsibility', 'obligation', 'commitment', 'work ethic', 'job'],
    verses: [
      { chapter: 2, verse: 47, note: 'Your claim is to the action, not its results. Do your part fully.' },
      { chapter: 3, verse: 8, note: 'Do your allotted duty: action is better than inaction.' },
      { chapter: 3, verse: 19, note: 'Perform duty without attachment and you attain the highest.' },
      { chapter: 3, verse: 20, note: 'Even great persons attained perfection through action, keeping the welfare of the world in view.' },
      { chapter: 18, verse: 47, note: 'Your own duty, even imperfect, is better than another’s well done.' },
    ],
  },
  {
    id: 'leadership',
    title: 'Leadership',
    titleHi: 'नेतृत्व',
    icon: 'compass',
    summary: 'Leading by example and acting for the welfare of others.',
    keywords: ['netritva', 'leader', 'manager', 'example', 'influence', 'team'],
    verses: [
      { chapter: 3, verse: 20, note: 'Leaders act with the welfare of the world in mind.' },
      { chapter: 3, verse: 21, note: 'Whatever a leader does, others follow. Your conduct sets the standard.' },
      { chapter: 3, verse: 25, note: 'The wise act as diligently as the attached, but for the good of all.' },
      { chapter: 3, verse: 26, note: 'Do not unsettle those who are still learning; lead them by doing well yourself.' },
      { chapter: 18, verse: 43, note: 'Courage, firmness, skill and not fleeing a challenge are listed as qualities of a leader.' },
    ],
  },
  {
    id: 'self-control',
    title: 'Self-control',
    titleHi: 'संयम',
    icon: 'anchor',
    summary: 'Mastering senses, impulses and wandering thoughts.',
    keywords: ['sanyam', 'willpower', 'restraint', 'senses', 'impulse', 'temptation', 'mind control'],
    verses: [
      { chapter: 2, verse: 58, note: 'Like a tortoise drawing in its limbs, withdraw the senses when you choose.' },
      { chapter: 2, verse: 61, note: 'Steady the senses and fix the mind on a higher aim.' },
      { chapter: 3, verse: 43, note: 'Know the self as higher than the mind; steady the self by the self and subdue desire.' },
      { chapter: 6, verse: 26, note: 'Whenever the mind wanders, gently bring it back.' },
      { chapter: 6, verse: 35, note: 'Practice and detachment tame the restless mind.' },
    ],
  },
  {
    id: 'happiness',
    title: 'Happiness',
    titleHi: 'सुख',
    icon: 'smile',
    summary: 'Lasting contentment versus fleeting pleasure.',
    keywords: ['sukh', 'joy', 'contentment', 'satisfaction', 'bliss', 'wellbeing'],
    verses: [
      { chapter: 2, verse: 66, note: 'No peace without a steady mind, and no happiness without peace.' },
      { chapter: 5, verse: 21, note: 'Not attached to outer contacts, one finds happiness within.' },
      { chapter: 6, verse: 27, note: 'Supreme happiness comes to the yogi whose mind is peaceful.' },
      { chapter: 18, verse: 36, note: 'The Gita describes three kinds of happiness. Notice which kind you chase.' },
      { chapter: 18, verse: 37, note: 'The best happiness feels hard at first and sweet in the end, born of clarity.' },
    ],
  },
];

export function getTopic(id: string): Topic | undefined {
  return TOPICS.find((t) => t.id === id);
}

export const TOPIC_NOTE_LABEL = 'Practical reflection (editorial note, not scripture)';
