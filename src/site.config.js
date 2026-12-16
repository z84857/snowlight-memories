// ─────────────────────────────────────────────────────────────────────────────
//  Snowlight Memories — owner settings
//
//  This is the only file you need to edit. Visitors cannot change anything on
//  the page; everything they see comes from here, public/my-photos and
//  public/my-music. Save the file and the dev server reloads.
// ─────────────────────────────────────────────────────────────────────────────

export default {
  // Shown on the intro screen and under "Merry Christmas".
  // Leave `name` empty ('') to show only the greeting.
  name: '',
  greeting: 'May the starlight of this night find its way to you.',

  // 'tree' = the decorated tree, 'float' = the tree dissolves into drifting stars.
  mode: 'tree',

  // Particles, ornaments and gifts. Lower these for slower phones.
  // ?lite in the address still forces a light version on any device.
  particles: 6000, // 1000 to 10000
  ornaments: 220, // 0 to 600
  gifts: 220, // 0 to 600

  colors: {
    sparkle: '#ffd98a', // main star-dust color
    accent: '#ff5964', // accent sparkles
    giftWrap: '#a02a41', // main gift wrap
    giftWrapAlt: '#2d7561', // second gift wrap
    ornament: '#f2c14e', // main ornament color
  },

  // Effect strengths: 0 turns an effect off, 1 is the default, up to 2 for more.
  // Slower devices and ?lite scale them down automatically.
  effects: {
    starRays: 1, // soft light rays around the star, with a slow pulse
    twinkle: 1, // fairy lights gently swelling on their own rhythm
    bokeh: 0, // distant out-of-focus lights behind the tree (off by default: can read as lens dust)
    frost: 1, // snow resting on the branches, with crystals that catch the light
    embers: 1, // warm sparks drifting up from the gifts
    auroraReflections: 1, // the aurora's green reflected in ornaments and ribbons
    musicGlow: 1, // the whole scene glows a little brighter when the music swells
    bloom: 1, // how much bright lights bleed into a glow
  },

  // Photos live in public/my-photos (jpg, png, webp or heic).
  // List them here to choose the order and write captions:
  //   { file: 'skating.jpg', title: 'First snow', text: 'A longer note shown in the viewer.' }
  // `title` is engraved on the plaque under the 3D frame; `text` shows in the
  // large viewer. Both are optional.
  // If this list is empty, every photo in the folder is shown in filename order.
  photos: [],

  // Songs live in public/my-music (mp3 or m4a). They play in this order and loop.
  // If this list is empty, every track in the folder plays in filename order;
  // if the folder is empty too, a built-in Christmas tune plays.
  //   { file: 'jingle.mp3', title: 'Jingle Bells' }
  music: [{ file: 'lonely-christmas.mp3', title: 'Lonely Christmas · Piano Cover by Hugo Wong' }],
}
