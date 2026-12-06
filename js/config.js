// Small switches for the whole site.
export const config = {
  // Soft date gate: before `opensAt` only the opening is shown.
  // Set enabled: true to turn it on. Time is Western Indonesia Time (UTC+7).
  // Anyone opening the link with ?preview at the end (…/12.12/?preview)
  // skips the gate, so a link can be checked before the day.
  gate: {
    enabled: false,
    opensAt: '2026-12-12T00:00:00+07:00',
    note: 'opens on 12 December',
    previewParam: 'preview',
  },

  // The 3D reconstruction of the proposal display.
  reconstruction: {
    enabled: true,
  },

  // Music: "Always" by Daniel Caesar.
  music: {
    // The site's own copy of the song. Remove this line to use Spotify instead.
    file: 'assets/audio/always.mp3',
    spotifyUri: 'spotify:track:2LlOeW5rVcvl3QcPNPcDus',
    // Start the song at the visitor's first tap, click or key press.
    // (Browsers never allow sound before the visitor has touched the page.)
    startOnFirstTouch: true,
    // At the end of the page "Always" fades out and the ending of
    // "Who Knows" (from 3:06) comes in. `lines`: when each of the four
    // lines is sung, then the credit and 12 · 12, in seconds into this file
    // (the singing starts at about 3:10.5 in the song, so 4.5 s here).
    ending: {
      file: 'assets/audio/who-knows-ending.mp3',
      lines: [4.5, 13.3, 21.3, 28.8, 33, 36],
    },
  },
};
