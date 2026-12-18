#!/usr/bin/env node

const { execSync } = require('child_process')
const fs = require('fs')
const path = require('path')

const PDF_PATH = path.resolve(__dirname, '../tmp/christmas-songs.pdf')
const CHO_DIR = path.resolve(__dirname, '../src/chordpro')
const SONGS_JSON = path.resolve(__dirname, '../src/data/songs.json')

// Extract text, split by form feed (one per page)
const raw = execSync(`pdftotext -layout "${PDF_PATH}" -`, { encoding: 'utf8' })
const pages = raw.split('\x0c').map(p => p.trim()).filter(Boolean)

console.log(`Extracted ${pages.length} pages from PDF`)

// Clean a page's text: strip leading whitespace per line, drop footer junk, collapse blanks
function cleanPage(text) {
  let lines = text.split('\n')

  // Drop "Provided By:" / "http://www.christmas-corner.com" / "Lyrics & music by..." / "Lyrics by..." / "notebynote" footers
  lines = lines.filter(l => {
    const t = l.trim()
    if (!t) return true
    if (/^Provided By:/i.test(t)) return false
    if (/^https?:\/\//i.test(t)) return false
    if (/^Lyrics\s+(&|and)\s+music\s+by/i.test(t)) return false
    if (/^Lyrics\s+by\s+/i.test(t)) return false
    if (/^notebynote$/i.test(t)) return false
    return true
  })

  // Trim leading whitespace from each line
  lines = lines.map(l => l.trim())

  // Collapse runs of blank lines into one
  const collapsed = []
  let lastBlank = false
  for (const line of lines) {
    if (line === '') {
      if (!lastBlank) collapsed.push('')
      lastBlank = true
    } else {
      collapsed.push(line)
      lastBlank = false
    }
  }

  // Trim leading/trailing blank lines
  while (collapsed.length && collapsed[0] === '') collapsed.shift()
  while (collapsed.length && collapsed[collapsed.length - 1] === '') collapsed.pop()

  return collapsed
}

// Extract title (first non-empty line) and lyrics (rest)
function parsePage(lines) {
  const title = lines[0]
  const rest = lines.slice(1)
  // Drop leading blank after title
  while (rest.length && rest[0] === '') rest.shift()
  return { title, lyrics: rest }
}

function slugify(title) {
  return title
    .toLowerCase()
    .replace(/['']/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
}

function toCho(title, lyricsLines) {
  const header = `{title: ${title}}\n`
  // Group lines by blank-line separation into verses
  const verses = []
  let current = []
  for (const line of lyricsLines) {
    if (line === '') {
      if (current.length) verses.push(current)
      current = []
    } else {
      current.push(line)
    }
  }
  if (current.length) verses.push(current)

  return header + '\n' + verses.map(v => v.join('\n')).join('\n\n') + '\n'
}

// --- Process pages ---

// Identify which pages to merge (multi-page songs)
// Page 5 is "The Twelve Days of Christmas (cont.)" — merge with page 4
// Page 9 is second Rudolph version (with echo parts) — use it, skip page 8

const songs = []
const skipPages = new Set()

for (let i = 0; i < pages.length; i++) {
  if (skipPages.has(i)) continue

  const lines = cleanPage(pages[i])
  if (!lines.length) continue

  const { title, lyrics } = parsePage(lines)

  // Detect continuation page for Twelve Days
  if (/\(cont\.\)/i.test(title)) {
    // Merge into previous song
    const prev = songs[songs.length - 1]
    if (prev) {
      prev.lyrics.push('')
      prev.lyrics.push(...lyrics)
    }
    continue
  }

  // Detect second Rudolph page (with echo parts) — replace the first one
  if (/Rudolph/i.test(title)) {
    const existing = songs.findIndex(s => /Rudolph/i.test(s.title))
    if (existing >= 0) {
      // Replace with this version (the one with parenthetical echo parts)
      songs[existing].title = title
      songs[existing].lyrics = lyrics
      continue
    }
  }

  songs.push({ title, lyrics })
}

console.log(`Found ${songs.length} songs:`)
songs.forEach(s => console.log(`  - ${s.title}`))

// --- Write .cho files ---

const existingSongs = JSON.parse(fs.readFileSync(SONGS_JSON, 'utf8'))
const newEntries = []

for (const song of songs) {
  const slug = slugify(song.title)
  const choPath = path.join(CHO_DIR, `${slug}.cho`)
  const content = toCho(song.title, song.lyrics)

  if (fs.existsSync(choPath)) {
    console.log(`  SKIP (already exists): ${choPath}`)
  } else {
    fs.writeFileSync(choPath, content, 'utf8')
    console.log(`  WROTE: ${choPath}`)
  }

  // Add to songs.json if not already present
  const alreadyInJson = existingSongs.some(s => s.slug === slug)
  if (!alreadyInJson) {
    newEntries.push({
      slug,
      title: song.title,
      instrumentation: '',
      audio: '',
      notes: '',
      tags: ['christmas'],
      hasHtml: true,
    })
  } else {
    // Make sure existing entry has the christmas tag
    const entry = existingSongs.find(s => s.slug === slug)
    if (!Array.isArray(entry.tags)) entry.tags = []
    if (!entry.tags.includes('christmas')) {
      entry.tags.push('christmas')
      console.log(`  TAGGED: ${slug} with 'christmas'`)
    }
  }
}

if (newEntries.length) {
  // Insert new entries before the halloween songs (at the end of the non-tagged block)
  const firstTaggedIdx = existingSongs.findIndex(
    s => Array.isArray(s.tags) && s.tags.includes('halloween')
  )
  const insertAt = firstTaggedIdx >= 0 ? firstTaggedIdx : existingSongs.length
  existingSongs.splice(insertAt, 0, ...newEntries)
}

fs.writeFileSync(SONGS_JSON, JSON.stringify(existingSongs, null, 2) + '\n', 'utf8')
console.log(`\nUpdated ${SONGS_JSON} (${newEntries.length} new entries added)`)
