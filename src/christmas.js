import './style.css'
import songs from './data/songs.json'
import { createSongItem } from './songItem.js'

const container = document.getElementById('songs')

if (container) {
  const christmasSongs = songs
    .filter(song => !song.holding)
    .filter(song => Array.isArray(song.tags) && song.tags.includes('christmas'))

  if (christmasSongs.length) {
    const list = document.createElement('ul')
    list.className = 'space-y-4'
    christmasSongs.forEach(song => {
      list.appendChild(createSongItem(song))
    })
    container.appendChild(list)
  } else {
    const empty = document.createElement('p')
    empty.className = 'text-gray-600'
    empty.textContent = 'No Christmas songs yet.'
    container.appendChild(empty)
  }
}
