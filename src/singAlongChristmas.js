import { initSingAlong } from './singAlongApp.js'

initSingAlong({
  title: '🎄 Christmas Sing Along',
  filter: song => Array.isArray(song.tags) && song.tags.includes('christmas'),
  backHref: '/christmas.html',
  backLabel: '← Christmas setlist',
})
