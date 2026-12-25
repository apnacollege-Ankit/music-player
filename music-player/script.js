// ---------- Data ----------
// To add your own song: put the audio file in songs/, the picture in images/,
// and add an object here with a new unique id.
const songs = [
  { id: 1, name: "Paper Lanterns", artist: "Mira Vale",      img: "images/cover1.svg", genre: "Pop",        source: "songs/song1.mp3" },
  { id: 2, name: "Gravel Road",    artist: "The Tin Foxes",  img: "images/cover2.svg", genre: "Rock",       source: "songs/song2.mp3" },
  { id: 3, name: "Blue Umbrella",  artist: "Otis Fenn Trio", img: "images/cover3.svg", genre: "Jazz",       source: "songs/song3.mp3" },
  { id: 4, name: "Night Circuit",  artist: "Kilo Arcade",    img: "images/cover4.svg", genre: "Electronic", source: "songs/song4.mp3" },
  { id: 5, name: "Sugar Weather",  artist: "Mira Vale",      img: "images/cover5.svg", genre: "Pop",        source: "songs/song5.mp3" },
  { id: 6, name: "Static Hearts",  artist: "The Tin Foxes",  img: "images/cover6.svg", genre: "Rock",       source: "songs/song6.mp3" },
  { id: 7, name: "Last Tram Home", artist: "Otis Fenn Trio", img: "images/cover7.svg", genre: "Jazz",       source: "songs/song7.mp3" },
  { id: 8, name: "Glass Orbit",    artist: "Kilo Arcade",    img: "images/cover8.svg", genre: "Electronic", source: "songs/song8.mp3" }
];

// ---------- State ----------
let playlists = load("playlists", []);   // [{ id, name, songIds: [] }]
let currentSong = songs[0];
let selectedPlaylistId = null;           // the playlist that is open
let playingFrom = "all";                 // "all" or a playlist id; decides what next/previous use

// ---------- Elements ----------
const $ = (id) => document.getElementById(id);

const themeToggle = $("theme-toggle");
const genreFilter = $("genre-filter");
const songSearch = $("song-search");
const songList = $("song-list");
const audio = $("audio");
const playBtn = $("play-btn");
const playlistSelect = $("playlist-select");
const playlistName = $("playlist-name");
const playlistSearch = $("playlist-search");
const playlistList = $("playlist-list");
const playlistSongs = $("playlist-songs");
const message = $("message");

// ---------- Helpers ----------
// localStorage can be blocked in some browsers, so failures are ignored.
function load(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}

function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch { /* the app still works, it just won't remember */ }
}

const findSong = (id) => songs.find((song) => song.id === id);
const findPlaylist = (id) => playlists.find((playlist) => playlist.id === id);

function matches(text, query) {
  return text.toLowerCase().includes(query.trim().toLowerCase());
}

// Builds one <li>. onRemove is optional.
// textContent is used (not innerHTML) so a playlist name can't inject HTML.
function createItem({ text, active, onClick, removeText, removeLabel, onRemove }) {
  const li = document.createElement("li");
  li.classList.toggle("active", active);

  const main = document.createElement("button");
  main.type = "button";
  main.className = "item-main";
  main.textContent = text;
  if (active) main.setAttribute("aria-current", "true");
  main.addEventListener("click", onClick);
  li.append(main);

  if (onRemove) {
    const remove = document.createElement("button");
    remove.type = "button";
    remove.className = "item-remove";
    remove.textContent = removeText;
    remove.setAttribute("aria-label", removeLabel);
    remove.addEventListener("click", onRemove);
    li.append(remove);
  }
  return li;
}

function createEmptyItem(text) {
  const li = document.createElement("li");
  li.className = "empty";
  li.textContent = text;
  return li;
}

// ---------- Theme ----------
function setTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  themeToggle.textContent = theme === "dark" ? "Light mode" : "Dark mode";
  save("theme", theme);
}

function toggleTheme() {
  const previous = document.documentElement.getAttribute("data-theme");
  setTheme(previous === "dark" ? "light" : "dark");
}

// ---------- All songs ----------
function renderGenres() {
  const genres = ["All", ...new Set(songs.map((song) => song.genre))];
  genreFilter.replaceChildren(...genres.map((genre) => new Option(genre, genre)));
}

function getFilteredSongs() {
  const genre = genreFilter.value;
  return songs.filter((song) =>
    (genre === "All" || song.genre === genre) &&
    matches(`${song.name} ${song.artist}`, songSearch.value)
  );
}

function showSongs() {
  const items = getFilteredSongs().map((song) => createItem({
    text: `${song.name} - ${song.artist}`,
    active: song.id === currentSong.id,
    onClick: () => {
      playingFrom = "all";
      renderCurrentSong(song);
    }
  }));
  songList.replaceChildren(...(items.length ? items : [createEmptyItem("No songs found.")]));
}

// ---------- Song card ----------
function renderCurrentSong(song, autoplay = true) {
  currentSong = song;
  $("song-img").src = song.img;
  $("song-img").alt = `Cover art for ${song.name}`;
  $("song-name").textContent = song.name;
  $("song-artist").textContent = song.artist;
  message.textContent = "";
  audio.src = song.source;
  if (autoplay) playAudio();

  // Refresh the highlighted row in both lists
  showSongs();
  renderPlaylistSong(selectedPlaylistId);
}

function playAudio() {
  audio.play().catch((error) => {
    // AbortError only means another song was chosen before this one loaded
    if (error.name !== "AbortError") {
      message.textContent = `Could not play "${currentSong.name}".`;
    }
  });
}

function togglePlay() {
  if (audio.paused) playAudio();
  else audio.pause();
}

// The songs that next/previous move through
function getQueue() {
  const playlist = findPlaylist(playingFrom);
  const queue = playlist ? playlist.songIds.map(findSong) : getFilteredSongs();
  return queue.length ? queue : songs;
}

// Edge cases: next on the last song goes to the first, previous on the first
// goes to the last. If the current song is no longer in the queue (index -1),
// next starts at the beginning and previous at the end.
function nextSong() {
  const queue = getQueue();
  const index = queue.indexOf(currentSong);
  renderCurrentSong(queue[(index + 1) % queue.length]);
}

function previousSong() {
  const queue = getQueue();
  const index = queue.indexOf(currentSong);
  renderCurrentSong(queue[index <= 0 ? queue.length - 1 : index - 1]);
}

function addtoPlaylist() {
  const playlist = findPlaylist(selectedPlaylistId);
  if (!playlist) {
    message.textContent = playlists.length ? "Choose a playlist first." : "Create a playlist first.";
    return;
  }
  if (playlist.songIds.includes(currentSong.id)) {
    message.textContent = `"${currentSong.name}" is already in ${playlist.name}.`;
    return;
  }
  playlist.songIds.push(currentSong.id);
  save("playlists", playlists);
  renderPlaylistSong(playlist.id);
  message.textContent = `Added "${currentSong.name}" to ${playlist.name}.`;
}

// ---------- Playlists ----------
function createPlaylist(event) {
  event.preventDefault();   // stop the form from reloading the page
  const name = playlistName.value.trim();
  const isDuplicate = playlists.some((p) => p.name.toLowerCase() === name.toLowerCase());

  playlistName.setCustomValidity(
    !name ? "Enter a playlist name." : isDuplicate ? "That playlist already exists." : ""
  );
  if (!playlistName.reportValidity()) return;

  const playlist = { id: Date.now(), name, songIds: [] };
  playlists.push(playlist);
  save("playlists", playlists);
  playlistName.value = "";
  playlistSearch.value = "";
  renderPlaylistSong(playlist.id);
}

function deletePlaylist(playlist) {
  if (!confirm(`Delete the playlist "${playlist.name}"?`)) return;
  playlists = playlists.filter((p) => p.id !== playlist.id);
  save("playlists", playlists);
  if (playingFrom === playlist.id) playingFrom = "all";
  renderPlaylistSong(selectedPlaylistId === playlist.id ? null : selectedPlaylistId);
}

function removeFromPlaylist(playlist, songId) {
  playlist.songIds = playlist.songIds.filter((id) => id !== songId);
  save("playlists", playlists);
  renderPlaylistSong(playlist.id);
}

function renderPlaylists() {
  const items = playlists
    .filter((playlist) => matches(playlist.name, playlistSearch.value))
    .map((playlist) => createItem({
      text: playlist.name,
      active: playlist.id === selectedPlaylistId,
      onClick: () => renderPlaylistSong(playlist.id),
      removeText: "Delete",
      removeLabel: `Delete playlist ${playlist.name}`,
      onRemove: () => deletePlaylist(playlist)
    }));
  const emptyText = playlists.length ? "No playlists found." : "No playlists yet.";
  playlistList.replaceChildren(...(items.length ? items : [createEmptyItem(emptyText)]));

  // Keep the dropdown in the song card in step with the list
  playlistSelect.replaceChildren(
    new Option("Choose a playlist", ""),
    ...playlists.map((playlist) => new Option(playlist.name, playlist.id))
  );
  playlistSelect.value = selectedPlaylistId ?? "";
}

// Opens a playlist and lists its songs
function renderPlaylistSong(playlistId) {
  const playlist = findPlaylist(playlistId);
  selectedPlaylistId = playlist ? playlist.id : null;
  renderPlaylists();

  $("current-playlist-title").textContent =
    playlist ? `Current Playlist: ${playlist.name}` : "Current Playlist";

  if (!playlist) {
    playlistSongs.replaceChildren(createEmptyItem("Click a playlist to see its songs."));
    return;
  }

  const items = playlist.songIds.map(findSong).map((song) => createItem({
    text: `${song.name} - ${song.artist}`,
    active: song.id === currentSong.id,
    onClick: () => {
      playingFrom = playlist.id;
      renderCurrentSong(song);
    },
    removeText: "Remove",
    removeLabel: `Remove ${song.name} from ${playlist.name}`,
    onRemove: () => removeFromPlaylist(playlist, song.id)
  }));
  playlistSongs.replaceChildren(...(items.length ? items : [createEmptyItem("This playlist is empty.")]));
}

// ---------- Events ----------
themeToggle.addEventListener("click", toggleTheme);
genreFilter.addEventListener("change", showSongs);
songSearch.addEventListener("input", showSongs);

playBtn.addEventListener("click", togglePlay);
$("next-btn").addEventListener("click", nextSong);
$("prev-btn").addEventListener("click", previousSong);
$("add-btn").addEventListener("click", addtoPlaylist);
playlistSelect.addEventListener("change", () => renderPlaylistSong(Number(playlistSelect.value)));

$("playlist-form").addEventListener("submit", createPlaylist);
playlistName.addEventListener("input", () => playlistName.setCustomValidity(""));
playlistSearch.addEventListener("input", renderPlaylists);

audio.addEventListener("play", () => { playBtn.textContent = "Pause"; });
audio.addEventListener("pause", () => { playBtn.textContent = "Play"; });
audio.addEventListener("ended", nextSong);

// ---------- Start ----------
// Drop saved ids of songs that have since been deleted from the array
playlists.forEach((playlist) => {
  playlist.songIds = playlist.songIds.filter(findSong);
});

setTheme(load("theme", "light"));
renderGenres();
renderCurrentSong(currentSong, false);
