// Small switches for the whole site.
export const config = {
  // Soft date gate: before this moment only the opening is shown.
  // Set enabled: true to turn it on. Time is Western Indonesia Time (UTC+7).
  gate: {
    enabled: false,
    opensAt: '2026-12-12T00:00:00+07:00',
    note: 'opens on 12 December',
  },

  // The 3D reconstruction of the proposal display. Stays off until the
  // reference photograph and the exact board wording are in.
  reconstruction: {
    enabled: false,
  },
};
