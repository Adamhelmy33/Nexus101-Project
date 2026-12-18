/**
 * Extra content for one level of the store.
 * Key = "<subject>/<level>", the same as the store URL /store/uh/<subject>/<level>.
 *
 * freeRevisions: free YouTube revisions, shown as "Free" cards in the same style
 *   as the Free Revision Session card on a module page. They sit above the
 *   modules, or take the place of "Modules coming soon" when the level has none.
 *   A card whose link isn't a real https link yet is not shown.
 * hideWhatsAppPopup: true for a level that has no WhatsApp group.
 */
export const LEVEL_EXTRAS = {
  'physiotherapy/level-5': {
    hideWhatsAppPopup: true,
    freeRevisions: [
      {
        title: "Parkinson's Disease Revision | Neurosciences 2 Physiotherapy OSCE (3 Stations) | Nexus 101",
        subtitle: 'Free OSCE revision on our YouTube channel',
        href: 'https://youtu.be/f_XctoHPlWg',
      },
      // To add Cardiorespiratory later, copy the block above and paste its title and link.
    ],
  },
}

/** True once a real https link has been pasted in. */
export const isRealLink = (href) => typeof href === 'string' && /^https:\/\//.test(href)
