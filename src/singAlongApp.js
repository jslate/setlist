import './style.css'
import songs from './data/songs.json'

export function initSingAlong({ title, filter, backHref, backLabel }) {
  const app = document.getElementById('sing-along-app')
  const activeSongs = songs.filter(s => !s.holding && s.hasHtml).filter(filter || (() => true))

  function renderList() {
    app.innerHTML = ''

    const header = document.createElement('nav')
    header.className = 'sing-along-nav'

    if (backHref) {
      const back = document.createElement('a')
      back.href = backHref
      back.className = 'sing-along-parent-link'
      back.textContent = backLabel || '← Back'
      header.appendChild(back)
    }

    const h1 = document.createElement('h1')
    h1.className = 'sing-along-title'
    h1.textContent = title
    header.appendChild(h1)

    app.appendChild(header)

    const list = document.createElement('ul')
    list.className = 'sing-along-list'

    activeSongs.forEach((song, i) => {
      const li = document.createElement('li')
      const btn = document.createElement('button')
      btn.type = 'button'
      btn.className = 'sing-along-list-item'
      btn.textContent = song.title
      btn.addEventListener('click', () => renderSong(i))
      li.appendChild(btn)
      list.appendChild(li)
    })

    app.appendChild(list)
  }

  async function renderSong(index) {
    const song = activeSongs[index]
    app.innerHTML = ''

    const nav = document.createElement('div')
    nav.className = 'sing-along-song-nav'
    const backBtn = document.createElement('button')
    backBtn.type = 'button'
    backBtn.className = 'sing-along-back'
    backBtn.textContent = '← All Songs'
    backBtn.addEventListener('click', renderList)
    nav.appendChild(backBtn)
    app.appendChild(nav)

    const titleEl = document.createElement('h1')
    titleEl.className = 'sing-along-song-title'
    titleEl.textContent = song.title
    app.appendChild(titleEl)

    const lyricsContainer = document.createElement('div')
    lyricsContainer.className = 'sing-along-lyrics'
    lyricsContainer.textContent = 'Loading…'
    app.appendChild(lyricsContainer)

    try {
      const res = await fetch(`/html/${song.slug}.html`)
      const html = await res.text()
      const doc = new DOMParser().parseFromString(html, 'text/html')
      lyricsContainer.textContent = ''
      renderLyrics(doc, lyricsContainer)
    } catch {
      lyricsContainer.textContent = 'Could not load lyrics.'
    }

    const footer = document.createElement('div')
    footer.className = 'sing-along-footer'

    if (index < activeSongs.length - 1) {
      const next = activeSongs[index + 1]
      const nextBtn = document.createElement('button')
      nextBtn.type = 'button'
      nextBtn.className = 'sing-along-next'
      nextBtn.textContent = `Next: ${next.title} →`
      nextBtn.addEventListener('click', () => {
        renderSong(index + 1)
        window.scrollTo(0, 0)
      })
      footer.appendChild(nextBtn)
    } else {
      const endBtn = document.createElement('button')
      endBtn.type = 'button'
      endBtn.className = 'sing-along-next'
      endBtn.textContent = '← Back to song list'
      endBtn.addEventListener('click', renderList)
      footer.appendChild(endBtn)
    }

    app.appendChild(footer)
    window.scrollTo(0, 0)
  }

  renderList()
}

function renderLyrics(doc, container) {
  const verses = doc.querySelectorAll('.verse')

  verses.forEach(verse => {
    const verseEl = document.createElement('div')
    verseEl.className = 'sing-along-verse'

    const lines = verse.querySelectorAll('.songline')
    lines.forEach(line => {
      const lyricCells = line.querySelectorAll('.lyrics td')
      const text = Array.from(lyricCells)
        .map(td => td.textContent)
        .join('')
        .trim()
      if (!text) return

      const p = document.createElement('p')
      p.className = 'sing-along-line'
      p.textContent = text
      verseEl.appendChild(p)
    })

    if (verseEl.children.length > 0) {
      container.appendChild(verseEl)
    }
  })
}
