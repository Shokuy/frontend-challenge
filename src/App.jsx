import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import './App.css'

const CAT_API_URL = 'https://api.thecatapi.com/v1/images/search'
const CAT_PAGE_SIZE = 15
const FAVORITES_STORAGE_KEY = 'favorite-cats'

function App() {
  const [activeTab, setActiveTab] = useState('all')
  const [allCats, setAllCats] = useState([])
  const [favoriteCats, setFavoriteCats] = useState([])
  const [page, setPage] = useState(0)
  const [isLoading, setIsLoading] = useState(false)
  const [error, setError] = useState('')
  const initializedRef = useRef(false)
  const loadingRef = useRef(false)
  const loadMoreAnchorRef = useRef(null)

  const favoriteIds = useMemo(
    () => new Set(favoriteCats.map((cat) => cat.id)),
    [favoriteCats],
  )

  const loadCats = useCallback(async (pageToLoad) => {
    if (loadingRef.current) {
      return
    }

    loadingRef.current = true
    setIsLoading(true)
    setError('')

    try {
      const params = new URLSearchParams({
        limit: String(CAT_PAGE_SIZE),
        page: String(pageToLoad),
        order: 'DESC',
      })

      const response = await fetch(`${CAT_API_URL}?${params}`)
      if (!response.ok) {
        throw new Error('Не удалось загрузить котиков')
      }

      const data = await response.json()
      setAllCats((prevCats) => {
        const knownIds = new Set(prevCats.map((cat) => cat.id))
        const uniqueCats = data.filter((cat) => !knownIds.has(cat.id))
        return [...prevCats, ...uniqueCats]
      })
      setPage(pageToLoad + 1)
    } catch (loadError) {
      setError(loadError instanceof Error ? loadError.message : 'Произошла ошибка')
    } finally {
      loadingRef.current = false
      setIsLoading(false)
    }
  }, [])

  const toggleFavorite = useCallback((cat) => {
    setFavoriteCats((prevFavorites) => {
      const isFavorite = prevFavorites.some((favoriteCat) => favoriteCat.id === cat.id)
      if (isFavorite) {
        return prevFavorites.filter((favoriteCat) => favoriteCat.id !== cat.id)
      }

      return [
        ...prevFavorites,
        {
          id: cat.id,
          url: cat.url,
          width: cat.width,
          height: cat.height,
        },
      ]
    })
  }, [])

  useEffect(() => {
    const storedFavorites = localStorage.getItem(FAVORITES_STORAGE_KEY)
    if (!storedFavorites) {
      return
    }

    try {
      const parsedFavorites = JSON.parse(storedFavorites)
      if (Array.isArray(parsedFavorites)) {
        setFavoriteCats(
          parsedFavorites.filter(
            (cat) => cat && typeof cat.id === 'string' && typeof cat.url === 'string',
          ),
        )
      }
    } catch {
      localStorage.removeItem(FAVORITES_STORAGE_KEY)
    }
  }, [])

  useEffect(() => {
    localStorage.setItem(FAVORITES_STORAGE_KEY, JSON.stringify(favoriteCats))
  }, [favoriteCats])

  useEffect(() => {
    if (initializedRef.current) {
      return
    }

    initializedRef.current = true
    loadCats(0)
  }, [loadCats])

  useEffect(() => {
    if (activeTab !== 'all' || !loadMoreAnchorRef.current) {
      return
    }

    const observer = new IntersectionObserver(
      (entries) => {
        if (!entries[0].isIntersecting || loadingRef.current) {
          return
        }

        loadCats(page)
      },
      { rootMargin: '300px 0px 300px 0px' },
    )

    observer.observe(loadMoreAnchorRef.current)
    return () => observer.disconnect()
  }, [activeTab, loadCats, page])

  return (
    <main className="app">
      <header className="topbar">
        <nav className="tabs" aria-label="Переключение разделов">
          <button
            type="button"
            className={`tabs__button ${activeTab === 'all' ? 'tabs__button--active' : ''}`}
            onClick={() => setActiveTab('all')}
          >
            Все котики
          </button>
          <button
            type="button"
            className={`tabs__button ${activeTab === 'favorites' ? 'tabs__button--active' : ''}`}
            onClick={() => setActiveTab('favorites')}
          >
            Любимые котики
          </button>
        </nav>
      </header>

      <section className="content">
        {error && <p className="status status--error">{error}</p>}

        {activeTab === 'favorites' && favoriteCats.length === 0 && (
          <p className="status">Пока нет любимых котиков.</p>
        )}

        <section className="cats-grid" aria-live="polite">
          {(activeTab === 'all' ? allCats : favoriteCats).map((cat) => {
            const isFavorite = favoriteIds.has(cat.id)

            return (
              <article className="cat-card" key={cat.id}>
                <img
                  className="cat-card__image"
                  src={cat.url}
                  alt={activeTab === 'all' ? 'Котик' : 'Любимый котик'}
                  loading="lazy"
                />
                <button
                  type="button"
                  className={`favorite-button ${isFavorite ? 'favorite-button--active' : ''}`}
                  onClick={() => toggleFavorite(cat)}
                  aria-label={
                    isFavorite ? 'Убрать из любимых котиков' : 'Добавить в любимые котики'
                  }
                >
                  <span className="favorite-button__icon favorite-button__icon--outline">♡</span>
                  <span className="favorite-button__icon favorite-button__icon--filled">❤</span>
                </button>
              </article>
            )
          })}
        </section>

        {activeTab === 'all' && (
          <>
            <div ref={loadMoreAnchorRef} className="load-more-anchor" />
            <p className="status status--loading">
              {isLoading ? '... загружаем еще котиков ...' : 'Прокрутите ниже для загрузки'}
            </p>
          </>
        )}
      </section>
    </main>
  )
}

export default App
