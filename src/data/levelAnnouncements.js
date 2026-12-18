/**
 * Announcements shown at the top of a level's module list in the store.
 *
 * ─── PASTE YOUTUBE LINKS HERE ───
 * Replace the placeholder below with the real YouTube link (keep the quotes).
 * Buttons whose link is still a placeholder show as "Coming soon" instead of a broken link.
 */
export const NEURO_LINK = 'NEURO_LINK'
// To add Cardiorespiratory later, uncomment this line, paste its link,
// and add a second button to the list further down.
// export const CARDIO_LINK = 'CARDIO_LINK'

export const LEVEL_ANNOUNCEMENTS = {
  // key = "<subject>/<level>", the same as the store URL /store/uh/<subject>/<level>
  'physiotherapy/level-5': {
    title: 'For Level 5 students',
    text: "Having trouble with Neuroscience? We made you a free OSCE revision, and it's on our YouTube channel now.",
    buttons: [
      { label: 'Neuroscience OSCE Revision', href: NEURO_LINK },
      // { label: 'Cardiorespiratory OSCE Revision', href: CARDIO_LINK },
    ],
  },
}

/** True once a real https link has been pasted in. */
export const isRealLink = (href) => typeof href === 'string' && /^https:\/\//.test(href)
