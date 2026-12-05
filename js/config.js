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

  // Music: "Always" by Daniel Caesar, through Spotify's own player.
  music: {
    spotifyUri: 'spotify:track:2LlOeW5rVcvl3QcPNPcDus',
    // Try to start the song at the visitor's first tap or click.
    // Browsers only allow sound after a tap, and some (iPhone Safari
    // especially) may still ask for the play button to be pressed.
    startOnFirstTouch: true,
  },
};
