// Everything about the product lives here. Change a value and the whole site follows.
// Text in index.html marked data-bind="..." is filled from this file.

export const product = {
  brand: 'VYRO',
  model: 'X1 PRO',
  name: 'VYRO X1 PRO',
  shortName: 'X1 Pro',
  category: 'Premium wireless performance mouse',
  tagline: 'Precision in Every Move.',
  description: 'A premium wireless mouse engineered for speed, comfort and control.',
  price: 4499,
  currency: 'INR',
  locale: 'en-IN',
  maxQuantity: 10,
  storagePrefix: 'vyro-x1',

  // tone: page colour, ink: giant lettering, on: text on the tone, story: backdrops of the four scroll chapters,
  // stage: colour behind the mouse in the Click Lab, inside: backdrop of the exploded view.
  // shell, base, spine, side and light drive the real-time model (sRGB hex, roughness, metalness).
  finishes: [
    { id: 'obsidian', name: 'Obsidian Black', swatch: '#17191e', tone: '#1747ff', ink: '#f5f5f2', on: '#ffffff', stage: '#1747ff', inside: '#c5c8ce',
      story: ['#1747ff', '#c5c8ce', '#1747ff', '#f5f5f2'],
      shell: ['#1c1d1f', .46, 0], base: ['#17181a', .5, 0], spine: ['#0e0f11', .3, 0], side: ['#111214', .32, 0], light: '#1f6dff' },
    { id: 'electric', name: 'Electric Blue', swatch: '#1747ff', tone: '#080b12', ink: '#f5f5f2', on: '#ffffff', stage: '#c5c8ce', inside: '#080b12',
      story: ['#080b12', '#c5c8ce', '#f5f5f2', '#15171c'],
      shell: ['#0c38de', .42, 0], base: ['#0a29ac', .5, 0], spine: ['#0e0f11', .3, 0], side: ['#111214', .32, 0], light: '#dce6ff' },
    { id: 'red', name: 'Infrared Red', swatch: '#d8101f', tone: '#e6e7ea', ink: '#080b12', on: '#080b12', stage: '#e6e7ea', inside: '#c5c8ce',
      story: ['#080b12', '#c5c8ce', '#f5f5f2', '#15171c'],
      shell: ['#d00c1a', .42, 0], base: ['#980812', .5, 0], spine: ['#0e0f11', .3, 0], side: ['#111214', .32, 0], light: '#ffe2e0' },
    { id: 'white', name: 'Polar White', swatch: '#f1f2f3', tone: '#15171c', ink: '#1747ff', on: '#ffffff', stage: '#1747ff', inside: '#080b12',
      story: ['#080b12', '#9499a3', '#1747ff', '#15171c'],
      shell: ['#e8e9eb', .44, 0], base: ['#17181a', .5, 0], spine: ['#0e0f11', .3, 0], side: ['#111214', .32, 0], light: '#1f6dff', exposure: -.5 },
  ],

  // DPI steps on the button behind the wheel. "screen" is the width in pixels of the screen in the demo.
  dpi: { steps: [800, 1200, 1800], screen: 1920, playSeconds: 1.1 },

  // Glow studio. "match" follows the finish. Any other colour can be picked with the colour well.
  glow: {
    colors: [
      { id: 'match', name: 'Match finish' }, { id: '#1f6dff', name: 'Blue' }, { id: '#00e5ff', name: 'Cyan' }, { id: '#c6ff1a', name: 'Volt' },
      { id: '#ffb000', name: 'Amber' }, { id: '#ff2a3c', name: 'Red' }, { id: '#ff4fd8', name: 'Pink' }
    ],
    effects: [{ id: 'off', name: 'Off' }, { id: 'steady', name: 'Steady' }, { id: 'breathe', name: 'Breathe' }, { id: 'wave', name: 'Wave' }, { id: 'spectrum', name: 'Spectrum' }]
  },
  engraving: { max: 12 },

  // Aim test: ranks from the lowest score up.
  aim: { seconds: 15, hit: 100, miss: 40, ranks: [[0, 'Warming up'], [900, 'Steady'], [1400, 'Sharp'], [1900, 'Deadeye'], [2400, 'Precision']] },

  // Animation settings. smooth: how closely the picture follows the scroll (higher is tighter).
  motion: { storySmooth: 7, insideSmooth: 8, heroSmooth: 10, floatSeconds: 7, countSeconds: 1.3, breatheSeconds: 3.4, waveSeconds: 2.6 },

  // pitch and bite shape the sound. curve is the force drawn in the Click Lab.
  switches: [
    { id: 'soft', name: 'Soft', force: '45 g', note: 'A light, quiet press for long days.', pitch: 540, bite: .3, level: .16,
      curve: [[0, 0], [.2, .22], [.42, .4], [.55, .44], [.7, .43], [1, .62]] },
    { id: 'tactile', name: 'Tactile', force: '55 g', note: 'A clear bump you can feel before it lands.', pitch: 1080, bite: .8, level: .2,
      curve: [[0, 0], [.2, .38], [.4, .66], [.52, .46], [.66, .5], [1, .78]] },
    { id: 'crisp', name: 'Crisp', force: '65 g', note: 'Short travel, sharp snap, fast return.', pitch: 1940, bite: 1.15, level: .22,
      curve: [[0, 0], [.14, .52], [.27, .88], [.36, .42], [.5, .56], [1, .95]] }
  ],

  // Concept figures for a product that does not exist.
  specs: [
    { value: 32000, unit: 'DPI', title: 'Optical sensor', text: 'Reads fine movement on cloth, wood and glass. Three steps on the button: 800, 1200 and 1800.', art: 'grid' },
    { value: 8000, unit: 'Hz', title: 'Polling rate', text: 'Reports its position every 0.125 milliseconds.', art: 'ticks' },
    { value: 100, unit: 'hours', title: 'Battery life', text: 'Weeks of play between charges. Top up over USB-C.', art: 'cell' }
  ],
  weight: { value: 49, unit: 'g', title: 'Lightweight body', text: 'A honeycomb frame takes out the weight and keeps the stiffness.' },
  size: { length: '125 mm', height: '41 mm', width: '64 mm' },

  parts: [
    { name: 'Upper Shell', text: 'Two separate click plates sit over one matte shell, so each button moves on its own.',
      marks: [['Main button', -1.7, 3.6, 3.05], ['Side buttons', -3.05, .2, 2.0], ['Battery light', 0, .28, 3.72]] },
    { name: 'Switch Assembly', text: 'An open honeycomb frame holds the switches, the side buttons and the knurled metal wheel.',
      marks: [['Left switch', -1.55, 2.9, 2.2], ['Metal wheel', 0, 3.6, 3.16], ['Honeycomb', .4, -3.4, 1.46]] },
    { name: 'Sensor and Electronics', text: 'The optical sensor sits at the balance point. The battery rides low, behind your palm.',
      marks: [['Optical sensor', 0, .35, 1.1], ['300 mAh battery', 0, -2.7, 1.36], ['USB-C', 0, 4.8, 1.1]] },
    { name: 'Base and Feet', text: 'A ribbed floor keeps the body stiff. Smooth PTFE feet carry it across the desk.',
      marks: [['Screw post', -1.5, 4.3, .84], ['Sensor window', 0, .35, .46], ['Ribbed floor', 0, -3.4, .44]] }
  ],

  box: ['VYRO X1 PRO mouse', 'USB-C charging cable, 1.8 m', '8K wireless receiver', 'Spare PTFE feet', 'Grip tape set', 'Quick start card'],
  specTable: [
    ['Weight', '49 g'], ['Size', '125 × 64 × 41 mm'], ['Sensor', 'Optical, up to 32,000 DPI'], ['DPI button', '800, 1200 and 1800'], ['Polling rate', 'Up to 8,000 Hz'],
    ['Battery', 'Up to 100 hours at 1,000 Hz'], ['Connection', '2.4 GHz wireless, Bluetooth, USB-C'], ['Buttons', '6, all programmable'], ['Feet', 'PTFE']
  ],
  warranty: 'Two years on the mouse, one year on the battery. This is a design concept, so the warranty is part of the demonstration.',
  care: 'Hold the wheel and the button behind it for three seconds to pair over Bluetooth. Wipe the shell with a soft, slightly damp cloth.',

  assets: {
    frameCount: 60,
    frame: (finish, i) => `media/${finish}/${i}.webp`,
    profile: finish => `media/${finish}/profile.webp`,
    layer: (finish, i) => `media/${finish}/layer${i}.webp`,
    lab: (finish, state) => `media/${finish}/lab-${state}.webp`,
    story: (finish, i) => `media/${finish}/story${i}.webp`,
    model: 'media/vyro-x1-pro.glb'
  }
};

export const money = n => new Intl.NumberFormat(product.locale, { style: 'currency', currency: product.currency, maximumFractionDigits: 0 }).format(n);
export const asset = path => (window.VYRO_ASSETS && window.VYRO_ASSETS[path]) || path;
