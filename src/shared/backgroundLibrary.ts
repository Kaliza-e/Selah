/**
 * Curated Built-in Backgrounds & Public-Domain Bible Verse Collection for Selah 2.0.
 * All built-in artwork is local, offline-ready, calm, and cohesive with Midnight Lavender.
 * All Bible verses use verified public-domain translations (KJV / WEB) with accurate attribution.
 */

export type BackgroundCategory =
  | 'None'
  | 'Mountains'
  | 'Sunrise'
  | 'Sunsets'
  | 'Skies'
  | 'Nature'
  | 'Quiet Landscapes'
  | 'Minimal Textures'
  | 'Scripture'
  | 'Calm Abstract'

export interface BuiltInBackground {
  id: string
  name: string
  category: BackgroundCategory
  description: string
  /** Encoded SVG data URI for crisp offline rendering at any resolution */
  svgDataUri: string
  /** Recommended text contrast mode */
  recommendedTheme: 'dark' | 'light'
}

export interface BibleVerseBackdrop {
  id: string
  book: string
  chapter: number
  verse: string
  reference: string
  translation: 'KJV' | 'WEB'
  text: string
  theme: string
}

function encodeSvg(svg: string): string {
  return `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg.trim())}`
}

export const BUILT_IN_BACKGROUNDS: BuiltInBackground[] = [
  {
    id: 'none',
    name: 'Clean Surface',
    category: 'None',
    description: 'Solid calm theme background without artwork',
    svgDataUri: '',
    recommendedTheme: 'dark'
  },
  {
    id: 'still-mountains',
    name: 'Still Mountains',
    category: 'Mountains',
    description: 'Layered dusk mountain ridges under a quiet lavender sky',
    recommendedTheme: 'dark',
    svgDataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <rect width="1600" height="900" fill="#171126"/>
        <circle cx="1180" cy="240" r="78" fill="#d4af63" opacity="0.22"/>
        <path d="M0 620 L280 410 L560 540 L880 350 L1220 510 L1460 390 L1600 470 L1600 900 L0 900 Z" fill="#241a3a"/>
        <path d="M0 710 L360 520 L700 650 L1060 470 L1380 610 L1600 540 L1600 900 L0 900 Z" fill="#1d1530"/>
        <path d="M0 800 L440 660 L920 750 L1320 640 L1600 720 L1600 900 L0 900 Z" fill="#140f22"/>
      </svg>
    `)
  },
  {
    id: 'morning-sunrise',
    name: 'Morning Mercies',
    category: 'Sunrise',
    description: 'Warm gold dawn rising behind quiet hills',
    recommendedTheme: 'dark',
    svgDataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <rect width="1600" height="900" fill="#211832"/>
        <circle cx="800" cy="540" r="190" fill="#d4af63" opacity="0.34"/>
        <circle cx="800" cy="540" r="120" fill="#e6c884" opacity="0.48"/>
        <path d="M0 580 Q400 510 800 560 T1600 550 L1600 900 L0 900 Z" fill="#2c2044"/>
        <path d="M0 690 Q460 630 920 680 T1600 660 L1600 900 L0 900 Z" fill="#1b142b"/>
      </svg>
    `)
  },
  {
    id: 'evening-sunset',
    name: 'Evening Rest',
    category: 'Sunsets',
    description: 'Deep plum horizon with soft twilight bands',
    recommendedTheme: 'dark',
    svgDataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <rect width="1600" height="900" fill="#1d142b"/>
        <rect y="360" width="1600" height="140" fill="#322146" opacity="0.55"/>
        <rect y="500" width="1600" height="120" fill="#4b325c" opacity="0.45"/>
        <circle cx="460" cy="560" r="96" fill="#d4af63" opacity="0.4"/>
        <path d="M0 630 Q400 600 800 630 T1600 620 L1600 900 L0 900 Z" fill="#140e1f"/>
      </svg>
    `)
  },
  {
    id: 'starlit-sky',
    name: 'Quiet Night Sky',
    category: 'Skies',
    description: 'Calm midnight heavens with restrained stars',
    recommendedTheme: 'dark',
    svgDataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <rect width="1600" height="900" fill="#130f20"/>
        <circle cx="240" cy="180" r="2.2" fill="#f7f3eb" opacity="0.7"/>
        <circle cx="480" cy="120" r="1.8" fill="#d4af63" opacity="0.75"/>
        <circle cx="720" cy="240" r="2" fill="#f7f3eb" opacity="0.6"/>
        <circle cx="980" cy="150" r="2.4" fill="#b89cf8" opacity="0.7"/>
        <circle cx="1280" cy="210" r="1.8" fill="#f7f3eb" opacity="0.65"/>
        <circle cx="1410" cy="130" r="2.5" fill="#d4af63" opacity="0.8"/>
        <circle cx="360" cy="340" r="1.6" fill="#b89cf8" opacity="0.5"/>
        <circle cx="1120" cy="330" r="1.8" fill="#f7f3eb" opacity="0.55"/>
        <path d="M1260 150 A52 52 0 1 0 1320 220 A40 40 0 1 1 1260 150 Z" fill="#f7f3eb" opacity="0.32"/>
      </svg>
    `)
  },
  {
    id: 'still-waters',
    name: 'Beside Still Waters',
    category: 'Quiet Landscapes',
    description: 'Peaceful lake reflections inspired by Psalm 23',
    recommendedTheme: 'dark',
    svgDataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <rect width="1600" height="900" fill="#181326"/>
        <path d="M0 520 L340 450 L740 500 L1180 430 L1600 490 L1600 560 L0 560 Z" fill="#261e3c"/>
        <rect y="560" width="1600" height="340" fill="#141022"/>
        <line x1="220" y1="620" x2="540" y2="620" stroke="#b89cf8" stroke-width="2" opacity="0.18"/>
        <line x1="680" y1="670" x2="1080" y2="670" stroke="#d4af63" stroke-width="2" opacity="0.22"/>
        <line x1="380" y1="740" x2="820" y2="740" stroke="#b89cf8" stroke-width="2" opacity="0.14"/>
      </svg>
    `)
  },
  {
    id: 'meadow-calm',
    name: 'Quiet Meadow',
    category: 'Nature',
    description: 'Soft botanical silhouettes on warm ivory',
    recommendedTheme: 'light',
    svgDataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <rect width="1600" height="900" fill="#f5f0e6"/>
        <path d="M0 680 Q450 610 900 670 T1600 650 L1600 900 L0 900 Z" fill="#e9e2d3"/>
        <path d="M0 760 Q520 710 1040 760 T1600 740 L1600 900 L0 900 Z" fill="#dfd7c6"/>
        <circle cx="1280" cy="210" r="88" fill="#d4af63" opacity="0.2"/>
      </svg>
    `)
  },
  {
    id: 'linen-ivory',
    name: 'Warm Linen',
    category: 'Minimal Textures',
    description: 'Subtle woven paper feel in gentle cream',
    recommendedTheme: 'light',
    svgDataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <rect width="1600" height="900" fill="#f7f3eb"/>
        <rect x="64" y="64" width="1472" height="772" fill="none" stroke="#e2d9c8" stroke-width="2"/>
        <rect x="88" y="88" width="1424" height="724" fill="none" stroke="#ebe3d5" stroke-width="1"/>
      </svg>
    `)
  },
  {
    id: 'lavender-geometry',
    name: 'Sanctuary Arches',
    category: 'Calm Abstract',
    description: 'Minimal architectural arches in muted violet and plum',
    recommendedTheme: 'dark',
    svgDataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <rect width="1600" height="900" fill="#151022"/>
        <path d="M300 900 L300 420 A500 420 0 0 1 1300 420 L1300 900 Z" fill="#1d1630"/>
        <path d="M460 900 L460 470 A340 300 0 0 1 1140 470 L1140 900 Z" fill="#251c3d"/>
        <line x1="800" y1="220" x2="800" y2="340" stroke="#d4af63" stroke-width="3" opacity="0.35"/>
        <line x1="760" y1="265" x2="840" y2="265" stroke="#d4af63" stroke-width="3" opacity="0.35"/>
      </svg>
    `)
  },
  {
    id: 'scripture-sanctuary',
    name: 'Open Word',
    category: 'Scripture',
    description: 'Restrained gold frame designed for daily Scripture reflection',
    recommendedTheme: 'dark',
    svgDataUri: encodeSvg(`
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 900" preserveAspectRatio="xMidYMid slice">
        <rect width="1600" height="900" fill="#181226"/>
        <rect x="72" y="72" width="1456" height="756" rx="16" fill="none" stroke="#d4af63" stroke-width="1.5" opacity="0.28"/>
        <rect x="92" y="92" width="1416" height="716" rx="12" fill="none" stroke="#b89cf8" stroke-width="1" opacity="0.18"/>
      </svg>
    `)
  }
]

/**
 * Verified public-domain Bible verses (King James Version & World English Bible).
 */
export const BIBLE_VERSE_BACKDROPS: BibleVerseBackdrop[] = [
  {
    id: 'psalm-118-24',
    book: 'Psalm',
    chapter: 118,
    verse: '24',
    reference: 'Psalm 118:24',
    translation: 'KJV',
    text: 'This is the day which the LORD hath made; we will rejoice and be glad in it.',
    theme: 'Gratitude & Joy'
  },
  {
    id: 'psalm-46-10',
    book: 'Psalm',
    chapter: 46,
    verse: '10',
    reference: 'Psalm 46:10',
    translation: 'KJV',
    text: 'Be still, and know that I am God: I will be exalted among the heathen, I will be exalted in the earth.',
    theme: 'Peace & Stillness'
  },
  {
    id: 'lamentations-3-22-23',
    book: 'Lamentations',
    chapter: 3,
    verse: '22-23',
    reference: 'Lamentations 3:22-23',
    translation: 'WEB',
    text: 'It is because of Yahweh’s loving kindnesses that we are not consumed, because his compassion doesn’t fail. They are new every morning. Great is your faithfulness.',
    theme: 'New Beginnings'
  },
  {
    id: 'matthew-11-28',
    book: 'Matthew',
    chapter: 11,
    verse: '28',
    reference: 'Matthew 11:28',
    translation: 'KJV',
    text: 'Come unto me, all ye that labour and are heavy laden, and I will give you rest.',
    theme: 'Rest'
  },
  {
    id: 'proverbs-16-3',
    book: 'Proverbs',
    chapter: 16,
    verse: '3',
    reference: 'Proverbs 16:3',
    translation: 'WEB',
    text: 'Commit your deeds to Yahweh, and your plans shall succeed.',
    theme: 'Intentional Work'
  },
  {
    id: 'philippians-4-6-7',
    book: 'Philippians',
    chapter: 4,
    verse: '6-7',
    reference: 'Philippians 4:6-7',
    translation: 'WEB',
    text: 'In nothing be anxious, but in everything, by prayer and petition with thanksgiving, let your requests be made known to God. And the peace of God, which surpasses all understanding, will guard your hearts and your thoughts in Christ Jesus.',
    theme: 'Peace'
  },
  {
    id: 'isaiah-40-31',
    book: 'Isaiah',
    chapter: 40,
    verse: '31',
    reference: 'Isaiah 40:31',
    translation: 'KJV',
    text: 'But they that wait upon the LORD shall renew their strength; they shall mount up with wings as eagles; they shall run, and not be weary; and they shall walk, and not faint.',
    theme: 'Strength'
  },
  {
    id: 'psalm-23-1-3',
    book: 'Psalm',
    chapter: 23,
    verse: '1-3',
    reference: 'Psalm 23:1-3',
    translation: 'KJV',
    text: 'The LORD is my shepherd; I shall not want. He maketh me to lie down in green pastures: he leadeth me beside the still waters. He restoreth my soul.',
    theme: 'Restoration'
  }
]
