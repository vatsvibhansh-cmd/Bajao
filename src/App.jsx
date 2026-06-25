import React, { useState, useEffect, useRef } from 'react';
import { 
  Play, Pause, SkipBack, SkipForward, Volume2, VolumeX, 
  Search, Home, Library, Heart, Radio, Music2, Disc, 
  FolderUp, Plus, Minus, Shuffle, X, ListMusic, History, Menu
} from 'lucide-react';
import './index.css';
import logoUrl from './assets/logo.png';
export default function App() {
  // Navigation & Queues
  const [currentView, setCurrentView] = useState('home'); // 'home', 'search', or playlistId
  const [activeQueue, setActiveQueue] = useState('recommendations'); // 'history', 'recommendations', 'search', or playlistId
  
  // Data States
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [history, setHistory] = useState([]);
  const [recommendations, setRecommendations] = useState([]);
  
  const [playlists, setPlaylists] = useState([
    { id: 'default-1', name: 'My Favorites', songs: [] }
  ]);
  
  // Player States
  const [loadingSearch, setLoadingSearch] = useState(false);
  const [currentSong, setCurrentSong] = useState(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [isShuffle, setIsShuffle] = useState(false);
  const [progress, setProgress] = useState(0);
  const [volume, setVolume] = useState(0.5);
  const [isMuted, setIsMuted] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [error, setError] = useState(null);

  // Modal State
  const [isPlaylistModalOpen, setIsPlaylistModalOpen] = useState(false);
  const [songToAdd, setSongToAdd] = useState(null);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const audioRef = useRef(new Audio());
  const progressContainerRef = useRef(null);
  const volumeContainerRef = useRef(null);
  const fileInputRef = useRef(null);

  // Helper to format API data
  const formatSaavnData = (data) => {
    if (!data || !data.success || !data.data || !data.data.results) return [];
    return data.data.results.map(song => {
      const highResImage = song.image?.find(i => i.quality === '500x500')?.url || song.image?.[song.image.length - 1]?.url;
      const bestAudio = song.downloadUrl?.find(d => d.quality === '320kbps')?.url || song.downloadUrl?.[song.downloadUrl.length - 1]?.url;
      
      let artistName = "Unknown Artist";
      if (song.artists && song.artists.primary && song.artists.primary.length > 0) {
         artistName = song.artists.primary.map(a => a.name).join(', ');
      } else if (song.primaryArtists) {
         artistName = song.primaryArtists;
      }

      return {
        id: song.id,
        title: song.name,
        artist: artistName,
        image: highResImage || 'https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&q=80',
        audioUrl: bestAudio,
        duration: song.duration
      };
    }).filter(song => song.audioUrl);
  };

  // Fetch Search Results
  const handleSearchSubmit = async (e) => {
    e?.preventDefault();
    if (!searchQuery.trim()) return;
    
    setCurrentView('search');
    setLoadingSearch(true);
    setError(null);
    try {
      const response = await fetch(`https://saavn.sumit.co/api/search/songs?query=${encodeURIComponent(searchQuery)}`);
      if (!response.ok) throw new Error("Failed to fetch");
      const data = await response.json();
      setSearchResults(formatSaavnData(data));
    } catch (err) {
      setError("Could not load search results.");
      setSearchResults([]);
    } finally {
      setLoadingSearch(false);
    }
  };

  // Fetch Recommendations based on History
  useEffect(() => {
    let query = 'top hits english'; // default fallback
    
    if (history.length > 0) {
      // Pick artist from the most recently played song
      const lastArtist = history[0].artist.split(',')[0].trim();
      if (lastArtist && lastArtist !== 'Unknown Artist' && lastArtist !== 'Local File') {
        query = lastArtist;
      }
    }

    fetch(`https://saavn.sumit.co/api/search/songs?query=${encodeURIComponent(query)}`)
      .then(res => res.json())
      .then(data => {
        let recs = formatSaavnData(data);
        // Ensure recommendations are unique and not exactly matching the history if possible
        if (history.length > 0) {
           recs = recs.filter(r => !history.find(h => h.id === r.id));
        }
        setRecommendations(recs);
      })
      .catch(err => console.error("Error fetching recommendations", err));
  }, [history]);

  const handleFileUpload = (e) => {
    const files = Array.from(e.target.files);
    if (files.length === 0) return;

    const newSongs = files.map((file, index) => ({
      id: `local-${Date.now()}-${index}`,
      title: file.name.replace(/\.[^/.]+$/, ""),
      artist: "Local File",
      image: "https://images.unsplash.com/photo-1614113489855-66422ad300a4?w=500&q=80",
      audioUrl: URL.createObjectURL(file),
      duration: 0
    }));

    // Add to a special Local Files playlist or just prepend to search
    setCurrentView('search');
    setSearchResults(prev => [...newSongs, ...prev]);
    if (!isPlaying) {
      setCurrentSong(newSongs[0]);
      setActiveQueue('search');
      setIsPlaying(true);
      addToHistory(newSongs[0]);
    }
  };

  // --- PLAYLIST LOGIC ---
  const handleCreatePlaylist = (e) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    const newPlaylist = {
      id: `pl-${Date.now()}`,
      name: newPlaylistName.trim(),
      songs: []
    };
    setPlaylists([...playlists, newPlaylist]);
    setNewPlaylistName('');
  };

  const openPlaylistModal = (e, song) => {
    e.stopPropagation();
    setSongToAdd(song);
    setIsPlaylistModalOpen(true);
  };

  const addSongToSelectedPlaylist = (playlistId) => {
    if (!songToAdd) return;
    setPlaylists(prev => prev.map(pl => {
      if (pl.id === playlistId) {
        if (!pl.songs.find(s => s.id === songToAdd.id)) {
          return { ...pl, songs: [...pl.songs, songToAdd] };
        }
      }
      return pl;
    }));
    setIsPlaylistModalOpen(false);
    setSongToAdd(null);
  };

  const removeSongFromPlaylist = (e, playlistId, songId) => {
    e.stopPropagation();
    setPlaylists(prev => prev.map(pl => {
      if (pl.id === playlistId) {
        return { ...pl, songs: pl.songs.filter(s => s.id !== songId) };
      }
      return pl;
    }));
  };

  // --- AUDIO PLAYER LOGIC ---
  const addToHistory = (song) => {
    setHistory(prev => {
      const filtered = prev.filter(s => s.id !== song.id);
      return [song, ...filtered].slice(0, 30); // Keep last 30 songs
    });
  };

  useEffect(() => {
    const audio = audioRef.current;
    
    if (currentSong && currentSong.audioUrl) {
      if (audio.src !== currentSong.audioUrl) {
        audio.src = currentSong.audioUrl;
        audio.load();
        if (isPlaying) {
          audio.play().catch(e => console.error("Playback error:", e));
        }
      }
    }

    const updateProgress = () => {
      setCurrentTime(audio.currentTime);
      setProgress((audio.currentTime / audio.duration) * 100 || 0);
    };

    const handleLoadedMetadata = () => {
      setDuration(audio.duration);
    };

    const handleEnded = () => {
      handleNext();
    };

    audio.addEventListener('timeupdate', updateProgress);
    audio.addEventListener('loadedmetadata', handleLoadedMetadata);
    audio.addEventListener('ended', handleEnded);

    return () => {
      audio.removeEventListener('timeupdate', updateProgress);
      audio.removeEventListener('loadedmetadata', handleLoadedMetadata);
      audio.removeEventListener('ended', handleEnded);
    };
  }, [currentSong]);

  useEffect(() => {
    const audio = audioRef.current;
    if (isPlaying) {
      audio.play().catch(e => console.error("Playback error:", e));
    } else {
      audio.pause();
    }
  }, [isPlaying]);

  useEffect(() => {
    audioRef.current.volume = isMuted ? 0 : volume;
  }, [volume, isMuted]);

  const togglePlay = () => {
    if (!currentSong) return;
    setIsPlaying(!isPlaying);
  };

  const toggleShuffle = () => {
    setIsShuffle(!isShuffle);
  };

  const handlePlaySong = (song, queueContext) => {
    if (currentSong?.id === song.id && activeQueue === queueContext) {
      togglePlay();
    } else {
      setCurrentSong(song);
      setActiveQueue(queueContext);
      setIsPlaying(true);
      addToHistory(song);
    }
  };

  const handlePlayAll = (playlistId, shuffleMode) => {
    const pl = playlists.find(p => p.id === playlistId);
    if (!pl || pl.songs.length === 0) return;

    setIsShuffle(shuffleMode);
    setActiveQueue(playlistId);
    
    let startingSong = pl.songs[0];
    if (shuffleMode) {
      const randomIndex = Math.floor(Math.random() * pl.songs.length);
      startingSong = pl.songs[randomIndex];
    }
    
    setCurrentSong(startingSong);
    setIsPlaying(true);
    addToHistory(startingSong);
  };

  const getCurrentQueueList = () => {
    if (activeQueue === 'history') return history;
    if (activeQueue === 'recommendations') return recommendations;
    if (activeQueue === 'search') return searchResults;
    const pl = playlists.find(p => p.id === activeQueue);
    return pl ? pl.songs : [];
  };

  const handleNext = () => {
    const currentList = getCurrentQueueList();
    if (!currentSong || currentList.length === 0) return;

    if (isShuffle) {
      let randomIndex = Math.floor(Math.random() * currentList.length);
      if (currentList.length > 1 && currentList[randomIndex].id === currentSong.id) {
        randomIndex = (randomIndex + 1) % currentList.length;
      }
      const nextSong = currentList[randomIndex];
      setCurrentSong(nextSong);
      setIsPlaying(true);
      addToHistory(nextSong);
      return;
    }

    const currentIndex = currentList.findIndex(s => s.id === currentSong.id);
    if (currentIndex !== -1 && currentIndex < currentList.length - 1) {
      const nextSong = currentList[currentIndex + 1];
      setCurrentSong(nextSong);
      setIsPlaying(true);
      addToHistory(nextSong);
    } else {
      const nextSong = currentList[0]; // loop back
      setCurrentSong(nextSong);
      setIsPlaying(true);
      addToHistory(nextSong);
    }
  };

  const handlePrev = () => {
    const currentList = getCurrentQueueList();
    if (!currentSong || currentList.length === 0) return;

    if (audioRef.current.currentTime > 3) {
      audioRef.current.currentTime = 0;
      return;
    }

    if (isShuffle) {
      let randomIndex = Math.floor(Math.random() * currentList.length);
      const prevSong = currentList[randomIndex];
      setCurrentSong(prevSong);
      setIsPlaying(true);
      addToHistory(prevSong);
      return;
    }

    const currentIndex = currentList.findIndex(s => s.id === currentSong.id);
    if (currentIndex > 0) {
      const prevSong = currentList[currentIndex - 1];
      setCurrentSong(prevSong);
      setIsPlaying(true);
      addToHistory(prevSong);
    } else {
      audioRef.current.currentTime = 0;
    }
  };

  const handleProgressClick = (e) => {
    if (!progressContainerRef.current || !currentSong) return;
    const bounds = progressContainerRef.current.getBoundingClientRect();
    const percent = (e.clientX - bounds.left) / bounds.width;
    audioRef.current.currentTime = percent * duration;
    setProgress(percent * 100);
  };

  const handleVolumeClick = (e) => {
    if (!volumeContainerRef.current) return;
    const bounds = volumeContainerRef.current.getBoundingClientRect();
    let percent = (e.clientX - bounds.left) / bounds.width;
    percent = Math.max(0, Math.min(1, percent));
    setVolume(percent);
    setIsMuted(percent === 0);
  };

  const formatTime = (timeInSeconds) => {
    if (!timeInSeconds || isNaN(timeInSeconds)) return "0:00";
    const minutes = Math.floor(timeInSeconds / 60);
    const seconds = Math.floor(timeInSeconds % 60);
    return `${minutes}:${seconds < 10 ? '0' : ''}${seconds}`;
  };

  // --- RENDER HELPERS ---
  const renderSongGrid = (songList, queueContext, emptyMsg) => {
    if (songList.length === 0) {
      return (
        <div className="empty-state" style={{ height: '200px' }}>
          <Music2 size={32} className="empty-state-icon" />
          <p>{emptyMsg}</p>
        </div>
      );
    }

    return (
      <div className="grid-container">
        {songList.map((song, index) => {
          const isViewingPlaylist = currentView !== 'home' && currentView !== 'search';
          
          return (
            <div 
              key={`${song.id}-${index}`} 
              className="song-card animate-fade-in" 
              style={{ animationDelay: `${index * 0.05}s` }}
              onClick={() => handlePlaySong(song, queueContext)}
            >
              <div className="song-image-container">
                <img 
                  src={song.image} 
                  alt={song.title} 
                  className="song-image" 
                  onError={(e) => {e.target.src="https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&q=80"}}
                />
                
                {isViewingPlaylist ? (
                  <button 
                    className="playlist-action-btn"
                    onClick={(e) => removeSongFromPlaylist(e, currentView, song.id)}
                    title="Remove from Playlist"
                  >
                    <Minus size={18} />
                  </button>
                ) : (
                  <button 
                    className="playlist-action-btn"
                    onClick={(e) => openPlaylistModal(e, song)}
                    title="Add to a Playlist"
                  >
                    <Plus size={18} />
                  </button>
                )}

                <div className="play-overlay">
                  {currentSong?.id === song.id && isPlaying && activeQueue === queueContext ? (
                    <Pause size={24} fill="currentColor" />
                  ) : (
                    <Play size={24} fill="currentColor" style={{ marginLeft: '4px' }} />
                  )}
                </div>
              </div>
              <div className="song-title" title={song.title} dangerouslySetInnerHTML={{__html: song.title}}></div>
              <div className="song-artist" title={song.artist} dangerouslySetInnerHTML={{__html: song.artist}}></div>
            </div>
          );
        })}
      </div>
    );
  };

  return (
    <div className="app-container">
      {/* Mobile Sidebar Overlay */}
      <div 
        className={`sidebar-overlay ${isMobileMenuOpen ? 'open' : ''}`}
        onClick={() => setIsMobileMenuOpen(false)}
      ></div>

      {/* Sidebar */}
      <aside className={`sidebar ${isMobileMenuOpen ? 'open' : ''}`}>
        <div className="logo-container" style={{ justifyContent: 'space-between', width: '100%' }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
            <img src={logoUrl} alt="Bajao Logo" className="logo-icon" style={{ width: 32, height: 32, objectFit: 'contain', borderRadius: '4px' }} />
            <span>Bajao</span>
          </div>
          <button className="mobile-menu-btn" onClick={() => setIsMobileMenuOpen(false)}>
            <X size={24} />
          </button>
        </div>
        
        <nav className="nav-menu">
          <div 
            className={`nav-item ${currentView === 'home' ? 'active' : ''}`}
            onClick={() => setCurrentView('home')}
          >
            <Home size={20} className="nav-icon" />
            Home
          </div>
          <div 
            className={`nav-item ${currentView === 'search' ? 'active' : ''}`}
            onClick={() => setCurrentView('search')}
          >
            <Search size={20} className="nav-icon" />
            Search
          </div>
        </nav>

        <div style={{ marginTop: '32px' }}>
          <input 
            type="file" 
            ref={fileInputRef} 
            onChange={handleFileUpload} 
            accept="audio/*" 
            multiple 
            style={{ display: 'none' }} 
          />
          <button 
            className="nav-item" 
            style={{ width: '100%', display: 'flex', background: 'var(--bg-hover)', padding: '12px', borderRadius: '8px', color: 'var(--text-main)', justifyContent: 'center' }}
            onClick={() => fileInputRef.current.click()}
          >
            <FolderUp size={20} className="nav-icon" style={{ color: 'var(--accent)' }} />
            Upload Local Songs
          </button>
        </div>

        {/* Playlists Section */}
        <div className="playlists-section">
          <div className="section-label">Your Playlists</div>
          
          <div className="playlist-list">
            {playlists.map(pl => (
              <div 
                key={pl.id}
                className={`nav-item ${currentView === pl.id ? 'active' : ''}`}
                onClick={() => setCurrentView(pl.id)}
              >
                <Library size={20} className="nav-icon" />
                {pl.name}
              </div>
            ))}
          </div>

          <form className="create-playlist-form" onSubmit={handleCreatePlaylist}>
            <input 
              type="text" 
              className="create-playlist-input" 
              placeholder="New playlist..." 
              value={newPlaylistName}
              onChange={(e) => setNewPlaylistName(e.target.value)}
            />
            <button type="submit" className="create-playlist-btn">
              <Plus size={16} />
            </button>
          </form>
        </div>
      </aside>

      {/* Main Content */}
      <main className="main-content">
        <header className="top-header">
          <button className="mobile-menu-btn" onClick={() => setIsMobileMenuOpen(true)}>
            <Menu size={24} />
          </button>
          <form className="search-bar" onSubmit={handleSearchSubmit}>
            <Search size={20} color="var(--text-secondary)" />
            <input 
              type="text" 
              className="search-input" 
              placeholder="Search for tracks, artists..." 
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
            />
          </form>
          <div className="header-actions" style={{ display: 'flex', gap: '16px', alignItems: 'center' }}>
            <div style={{ width: '32px', height: '32px', borderRadius: '50%', backgroundColor: 'var(--bg-hover)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
              <History size={16} title="Playing History Active" />
            </div>
          </div>
        </header>

        <div className="content-area">
          {currentView === 'home' && (
            <>
              {history.length > 0 && (
                <div style={{ marginBottom: '40px' }}>
                  <h2 className="section-title">Recently Played</h2>
                  {renderSongGrid(history.slice(0, 10), 'history', 'No history yet.')}
                </div>
              )}
              
              <div>
                <h2 className="section-title">
                  {history.length > 0 ? 'Recommended for You' : 'Top Trending Hits'}
                </h2>
                {renderSongGrid(recommendations, 'recommendations', 'Loading recommendations...')}
              </div>
            </>
          )}

          {currentView === 'search' && (
            <>
              <h2 className="section-title">Search Results</h2>
              {loadingSearch ? (
                <div className="loader">
                  <div className="loader-spinner"></div>
                </div>
              ) : error ? (
                <div className="empty-state">
                  <Music2 size={48} className="empty-state-icon" style={{ color: 'red' }} />
                  <p>{error}</p>
                </div>
              ) : (
                renderSongGrid(searchResults, 'search', 'Search for a song to see results here.')
              )}
            </>
          )}

          {currentView !== 'home' && currentView !== 'search' && (
            <>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '24px' }}>
                <h2 className="section-title" style={{ marginBottom: 0 }}>
                  {playlists.find(p => p.id === currentView)?.name || 'Playlist'}
                  <span style={{ fontSize: '14px', color: 'var(--text-secondary)', fontWeight: 400, marginLeft: '12px' }}>
                    {playlists.find(p => p.id === currentView)?.songs.length || 0} songs
                  </span>
                </h2>
                
                {playlists.find(p => p.id === currentView)?.songs.length > 0 && (
                  <div style={{ display: 'flex', gap: '12px' }}>
                    <button 
                      className="play-all-btn"
                      onClick={() => handlePlayAll(currentView, false)}
                    >
                      <Play fill="currentColor" size={16} style={{ marginRight: '8px' }} />
                      Play Sequence
                    </button>
                    <button 
                      className="shuffle-all-btn"
                      onClick={() => handlePlayAll(currentView, true)}
                    >
                      <Shuffle size={16} style={{ marginRight: '8px' }} />
                      Shuffle Play
                    </button>
                  </div>
                )}
              </div>
              {renderSongGrid(
                playlists.find(p => p.id === currentView)?.songs || [], 
                currentView, 
                "This playlist is empty. Search for songs and click the '+' to add them!"
              )}
            </>
          )}
        </div>
      </main>

      {/* Playlist Modal */}
      {isPlaylistModalOpen && (
        <div className="modal-overlay" onClick={() => setIsPlaylistModalOpen(false)}>
          <div className="modal-content" onClick={e => e.stopPropagation()}>
            <div className="modal-title">
              Add to Playlist
              <button className="modal-close" onClick={() => setIsPlaylistModalOpen(false)}>
                <X size={24} />
              </button>
            </div>
            
            <div className="playlist-list" style={{ maxHeight: '300px', overflowY: 'auto', gap: '8px' }}>
              {playlists.map(pl => {
                const isAlreadyAdded = pl.songs.find(s => s.id === songToAdd?.id);
                return (
                  <div 
                    key={pl.id} 
                    className="modal-playlist-item"
                    onClick={() => addSongToSelectedPlaylist(pl.id)}
                    style={{ opacity: isAlreadyAdded ? 0.5 : 1, pointerEvents: isAlreadyAdded ? 'none' : 'auto' }}
                  >
                    <div className="modal-playlist-icon">
                      <ListMusic size={20} />
                    </div>
                    <div className="modal-playlist-info">
                      <div className="modal-playlist-name">{pl.name}</div>
                      <div className="modal-playlist-count">{pl.songs.length} songs</div>
                    </div>
                    {isAlreadyAdded && (
                      <div style={{ color: 'var(--accent)', fontSize: '12px', fontWeight: 'bold' }}>
                        ADDED
                      </div>
                    )}
                  </div>
                );
              })}
              
              {playlists.length === 0 && (
                <div style={{ color: 'var(--text-secondary)', textAlign: 'center', padding: '24px 0' }}>
                  No playlists yet. Create one from the sidebar!
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Player Bar */}
      <footer className="player-bar">
        <div className="now-playing">
          {currentSong && (
            <>
              <img 
                src={currentSong.image} 
                alt="Now Playing" 
                className="now-playing-img" 
                onError={(e) => {e.target.src="https://images.unsplash.com/photo-1470225620780-dba8ba36b745?w=500&q=80"}}
              />
              <div className="now-playing-info">
                <div className="np-title" dangerouslySetInnerHTML={{__html: currentSong.title}}></div>
                <div className="np-artist" dangerouslySetInnerHTML={{__html: currentSong.artist}}></div>
              </div>
            </>
          )}
        </div>

        <div className="player-controls">
          <div className="controls-buttons">
            <button 
              className={`control-btn ${isShuffle ? 'active' : ''}`} 
              onClick={toggleShuffle}
              title={isShuffle ? "Disable Shuffle" : "Enable Shuffle"}
            >
              <Shuffle size={16} />
            </button>
            <button className="control-btn" onClick={handlePrev}>
              <SkipBack size={20} fill="currentColor" />
            </button>
            <button className="play-pause-btn" onClick={togglePlay}>
              {isPlaying ? (
                <Pause size={16} fill="currentColor" />
              ) : (
                <Play size={16} fill="currentColor" style={{ marginLeft: '2px' }} />
              )}
            </button>
            <button className="control-btn" onClick={handleNext}>
              <SkipForward size={20} fill="currentColor" />
            </button>
          </div>
          <div className="playback-bar">
            <span>{formatTime(currentTime)}</span>
            <div 
              className="progress-container" 
              ref={progressContainerRef}
              onClick={handleProgressClick}
            >
              <div className="progress-bar" style={{ width: `${progress}%` }}></div>
              <div className="progress-thumb" style={{ left: `${progress}%` }}></div>
            </div>
            <span>{formatTime(duration || currentSong?.duration || 0)}</span>
          </div>
        </div>

        <div className="volume-controls">
          <button 
            className="control-btn" 
            onClick={() => setIsMuted(!isMuted)}
            style={{ display: 'flex', alignItems: 'center' }}
          >
            {isMuted || volume === 0 ? <VolumeX size={20} /> : <Volume2 size={20} />}
          </button>
          <div 
            className="volume-slider" 
            ref={volumeContainerRef}
            onClick={handleVolumeClick}
          >
            <div className="volume-bar" style={{ width: `${isMuted ? 0 : volume * 100}%` }}></div>
            <div className="volume-thumb" style={{ left: `${isMuted ? 0 : volume * 100}%` }}></div>
          </div>
        </div>
      </footer>
    </div>
  );
}
