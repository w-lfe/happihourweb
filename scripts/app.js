import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm';

const SUPABASE_URL = 'https://tnkffpdarwvyrgtcmimb.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRua2ZmcGRhcnd2eXJndGNtaW1iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTgwNzc5NDEsImV4cCI6MjA3MzY1Mzk0MX0.Db1supuxxEEngxI0MX3IImRAS9W8ColwZDO7j0CWeLA';

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const dayNames = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const dayNameEST = (d) => new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'long' }).format(d);
const todayName = dayNameEST(new Date());
const tomorrowName = dayNames[(dayNames.indexOf(todayName) + 1) % dayNames.length];

const listContainer = document.getElementById('venue-list');
const listLabel = document.getElementById('list-day-label');
const feedGrid = document.getElementById('deals-grid');
const feedLabel = document.getElementById('feed-day-label');
const feedTabs = document.querySelectorAll('.feed-tab');
const mapContainer = document.getElementById('map');
const mapFallback = document.getElementById('map-fallback');
const profileSection = document.querySelector('.profile-section');

const state = { rows: [], grouped: {} };

const normalize = (value = '') => value === null || value === undefined ? '' : `${value}`.trim();
const slugify = (value) => normalize(value).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const parseCoordinate = (value) => {
    const num = Number(value);
    return Number.isFinite(num) ? num : null;
};
const parseTimeToMinutes = (value) => {
    const str = normalize(value);
    if (!str) return null;
    if (/open/i.test(str)) return 0;
    if (/close/i.test(str) || /midnight/i.test(str)) return 24 * 60;
    const match = str.match(/(\d{1,2}):(\d{2})\s*(am|pm)?/i);
    if (!match) return null;
    let hour = parseInt(match[1], 10);
    const minute = parseInt(match[2], 10);
    const meridiem = match[3] ? match[3].toLowerCase() : '';
    if (meridiem === 'pm' && hour !== 12) hour += 12;
    if (meridiem === 'am' && hour === 12) hour = 0;
    return hour * 60 + minute;
};
const formatTimeLabel = (value) => {
    const str = normalize(value);
    if (!str) return 'All night';
    if (/open/i.test(str)) return 'Open';
    if (/close/i.test(str)) return 'Close';
    if (/midnight/i.test(str)) return 'Midnight';
    return str.replace(/\s+/g, ' ');
};
const formatWindow = (start, end) => `${formatTimeLabel(start)} - ${formatTimeLabel(end)}`;
const dayKey = (name) => normalize(name).toLowerCase();
const dayOffsetFromToday = (name) => {
    const idx = dayNames.findIndex((day) => day.toLowerCase() === dayKey(name));
    if (idx === -1) return 7;
    return (idx - todayIndex + 7) % 7;
};
const groupByDay = (rows) => rows.reduce((acc, row) => {
    const key = dayKey(row.day);
    if (!acc[key]) acc[key] = [];
    acc[key].push(row);
    return acc;
}, {});

const aggregateByVenue = (rows) => {
    const map = new Map();
    rows.forEach((row) => {
        const key = row.name.toLowerCase();
        if (!map.has(key)) {
            map.set(key, {
                name: row.name,
                day: row.day,
                start: row.start,
                end: row.end,
                startMinutes: parseTimeToMinutes(row.start),
                specials: [row.special],
                info: row.info ? [row.info] : [],
                coordinates: row.coordinates || null
            });
        } else {
            const entry = map.get(key);
            entry.specials.push(row.special);
            if (row.info) entry.info.push(row.info);
            const startMinutes = parseTimeToMinutes(row.start);
            if (startMinutes !== null && (entry.startMinutes === null || startMinutes < entry.startMinutes)) {
                entry.start = row.start;
                entry.end = row.end;
                entry.startMinutes = startMinutes;
            }
            if (!entry.coordinates && row.coordinates) {
                entry.coordinates = row.coordinates;
            }
        }
    });
    return Array.from(map.values());
};

const sortEntries = (rows) => rows.slice().sort((a, b) => {
    const dayDiff = dayOffsetFromToday(a.day) - dayOffsetFromToday(b.day);
    if (dayDiff !== 0) return dayDiff;
    const aMinutes = parseTimeToMinutes(a.start) ?? 24 * 60;
    const bMinutes = parseTimeToMinutes(b.start) ?? 24 * 60;
    if (aMinutes !== bMinutes) return aMinutes - bMinutes;
    return a.name.localeCompare(b.name);
});

const toggleProfileSection = (session) => {
    if (!profileSection) return;
    profileSection.hidden = !session;
};

toggleProfileSection(null);

let map;
let mapLoaded = false;
let pendingFeatureCollection = { type: 'FeatureCollection', features: [] };

const toFeatureCollection = (rows) => ({
    type: 'FeatureCollection',
    features: rows
        .filter((row) => Array.isArray(row.coordinates) && Number.isFinite(row.coordinates[0]) && Number.isFinite(row.coordinates[1]))
        .map((row) => ({
            type: 'Feature',
            properties: {
                name: row.name,
                slug: `venue-${slugify(row.name)}`,
                description: `<strong>${row.name}</strong>${row.info && row.info.length ? `<p>${row.info.join(' • ')}</p>` : ''}`
            },
            geometry: { type: 'Point', coordinates: row.coordinates }
        }))
});

const toggleMapFallback = (visible, message = 'Loading the nightlife map...') => {
    if (!mapFallback) return;
    mapFallback.hidden = !visible;
    if (visible) {
        mapFallback.textContent = message;
    }
};

const updateMapFeatures = (rows) => {
    const collection = toFeatureCollection(rows);
    pendingFeatureCollection = collection;
    if (!map || !mapLoaded) {
        toggleMapFallback(!collection.features.length, collection.features.length ? '' : 'Waiting for mapped venues...');
        return;
    }
    const source = map.getSource('nightlife-venues');
    if (!source) return;
    source.setData(collection);
    toggleMapFallback(!collection.features.length, 'No mapped venues yet. Check back soon.');
};

const initializeMap = () => {
    if (!mapContainer || typeof maplibregl === 'undefined') {
        toggleMapFallback(true, 'Interactive map requires an internet connection.');
        return;
    }

    map = new maplibregl.Map({
        container: mapContainer,
        style: 'https://api.maptiler.com/maps/019954ef-b6ac-7522-9c44-1ca026355953/style.json?key=qmpLRgbVB7SB75WJCahw',
        center: [-77.8605, 40.7944],
        zoom: 15.5,
        pitch: 35,
        attributionControl: false
    });

    map.addControl(new maplibregl.NavigationControl({ visualizePitch: true }), 'top-right');

    map.on('load', () => {
        mapLoaded = true;
        toggleMapFallback(false);
        map.addSource('nightlife-venues', {
            type: 'geojson',
            data: pendingFeatureCollection
        });

        map.addLayer({
            id: 'nightlife-venues-layer',
            type: 'symbol',
            source: 'nightlife-venues',
            layout: {
                'icon-image': 'marker-15',
                'icon-size': 1.2,
                'icon-allow-overlap': true
            }
        });

        const popup = new maplibregl.Popup({ closeButton: false, closeOnClick: false, offset: 18 });

        map.on('mousemove', 'nightlife-venues-layer', (event) => {
            map.getCanvas().style.cursor = 'pointer';
            const feature = event.features?.[0];
            if (!feature) return;
            popup.setLngLat(feature.geometry.coordinates).setHTML(feature.properties.description).addTo(map);
        });

        map.on('mouseleave', 'nightlife-venues-layer', () => {
            map.getCanvas().style.cursor = '';
            popup.remove();
        });

        map.on('click', 'nightlife-venues-layer', (event) => {
            const feature = event.features?.[0];
            if (!feature) return;
            highlightCard(feature.properties.slug);
        });

        updateMapFeatures(state.rows);
    });
};

const highlightCard = (slug) => {
    if (!slug) return;
    const card = document.getElementById(slug);
    if (!card) return;
    listContainer.querySelectorAll('.venue-card.highlight').forEach((node) => {
        if (node !== card) node.classList.remove('highlight');
    });
    card.classList.add('highlight');
    card.scrollIntoView({ behavior: 'smooth', block: 'center' });
    window.setTimeout(() => card.classList.remove('highlight'), 1500);
};

const renderList = (rows, label) => {
    listLabel.textContent = label ? `- ${label}` : '';
    listContainer.innerHTML = '';
    if (!rows.length) {
        listContainer.innerHTML = `<p class="empty-state">No specials loaded for ${label || 'today'} yet. Check back later.</p>`;
        updateMapFeatures([]);
        return;
    }
    const aggregated = aggregateByVenue(rows).sort((a, b) => {
        const aMinutes = a.startMinutes === null ? 24 * 60 : a.startMinutes;
        const bMinutes = b.startMinutes === null ? 24 * 60 : b.startMinutes;
        if (aMinutes !== bMinutes) return aMinutes - bMinutes;
        return a.name.localeCompare(b.name);
    });

    updateMapFeatures(aggregated);

    aggregated.slice(0, 5).forEach((item) => {
        const slug = `venue-${slugify(item.name)}`;
        const tags = [
            `<span class="tag">${item.day}</span>`,
            `<span class="tag">${formatWindow(item.start, item.end)}</span>`
        ];
        if (item.specials.length > 1) {
            tags.push(`<span class="tag">${item.specials.length} specials</span>`);
        }
        const infoText = item.info && item.info.length ? Array.from(new Set(item.info)).join(' • ') : '';
        const card = document.createElement('article');
        card.className = 'venue-card';
        card.id = slug;
        card.innerHTML = `
            <div class="venue-header">
                <div>
                    <div class="venue-name">${item.name}</div>
                    <div class="tags">${tags.join('')}</div>
                </div>
                <button class="favorite-btn" aria-label="Save ${item.name}">&#9734;</button>
            </div>
            <div class="deal">${item.specials.join(' • ')}</div>
            ${infoText ? `<div class="info-line">${infoText}</div>` : ''}
            <div class="meta">
                <span>${formatWindow(item.start, item.end)}</span>
                <span>${item.day}</span>
            </div>
        `;
        listContainer.appendChild(card);
    });
};

const renderFeed = (rows, label) => {
    feedLabel.textContent = label ? `- ${label}` : '';
    feedGrid.innerHTML = '';
    if (!rows.length) {
        feedGrid.innerHTML = `<p class="empty-state">No specials for ${label || 'this view'} yet.</p>`;
        return;
    }
    const sorted = sortEntries(rows);
    sorted.slice(0, 9).forEach((row) => {
        const infoLine = normalize(row.info);
        const card = document.createElement('article');
        card.className = 'deal-card';
        card.innerHTML = `
            <h4>${row.special}</h4>
            <div class="deal-highlight">${row.name}</div>
            <div class="deal-time"><span>${formatWindow(row.start, row.end)}</span><span>${row.day}</span></div>
            ${infoLine && infoLine.toLowerCase() !== 'n/a' ? `<div class="info-line">${infoLine}</div>` : ''}
        `;
        feedGrid.appendChild(card);
    });
};

const setFeed = (key) => {
    if (key === 'tomorrow') {
        const rows = state.grouped[dayKey(tomorrowName)] || [];
        renderFeed(rows, `Tomorrow (${tomorrowName})`);
        updateMapFeatures(aggregateByVenue(rows));
    } else if (key === 'week') {
        renderFeed(state.rows, 'This Week');
        updateMapFeatures(aggregateByVenue(state.rows));
    } else {
        const rows = state.grouped[dayKey(todayName)] || [];
        renderFeed(rows, `Today (${todayName})`);
        updateMapFeatures(aggregateByVenue(rows));
    }
};

const loadSupabaseVenues = async () => {
    const { data, error } = await supabase
        .from('v_specials')
        .select('name, weekday, special, info, start_time, end_time, latitude, longitude');

    if (error) throw error;
    if (!data || !data.length) return [];

    return data.map((row) => {
        const name = normalize(row.name);
        const day = normalize(row.weekday);
        const special = normalize(row.special);
        const start = normalize(row.start_time);
        const end = normalize(row.end_time);
        const info = normalize(row.info);
        const latitude = parseCoordinate(row.latitude);
        const longitude = parseCoordinate(row.longitude);
        return {
            name,
            day,
            special,
            start,
            end,
            info,
            coordinates: Number.isFinite(longitude) && Number.isFinite(latitude) ? [longitude, latitude] : null
        };
    }).filter((row) => row.name && row.day && row.special);
};    }).filter((row) => row.name && row.day && row.special);
};

const hydrate = async () => {
    try {
        const supabaseRows = await loadSupabaseVenues();
        state.rows = supabaseRows;
        state.grouped = groupByDay(supabaseRows);
        if (!supabaseRows.length) {
            toggleMapFallback(true, 'No venues loaded yet. Check back soon.');
        }
    } catch (error) {
        console.warn('Supabase venue fetch failed', error);
        state.rows = [];
        state.grouped = {};
        toggleMapFallback(true, 'We could not load venue data right now. Try refreshing in a bit.');
    }
};

const attachFavoriteHandlers = () => {\n    document.addEventListener('click', (event) => {
        const btn = event.target.closest('.favorite-btn');
        if (!btn) return;
        event.preventDefault();
        const isActive = btn.classList.toggle('active');
        btn.innerHTML = isActive ? '&#9733;' : '&#9734;';
        btn.setAttribute('aria-label', isActive ? 'Favorited' : 'Save this spot');
    });
};

const attachFilterHandlers = () => {
    document.querySelectorAll('.filter-pill').forEach((pill) => {
        pill.addEventListener('click', () => {
            pill.classList.toggle('active');
        });
    });

    document.querySelectorAll('.preference-card').forEach((card) => {
        card.addEventListener('click', () => {
            card.classList.toggle('active');
        });
    });
};

const ensureProfileVisibility = async () => {
    try {
        const { data: { session } } = await supabase.auth.getSession();
        toggleProfileSection(session);
        supabase.auth.onAuthStateChange((_event, session) => toggleProfileSection(session));
    } catch (authError) {
        console.warn('Unable to determine auth session', authError);
        toggleProfileSection(null);
    }
};

const main = async () => {
    listContainer.innerHTML = '<p class="info-line">Loading tonight\'s specials...</p>';
    feedGrid.innerHTML = '<p class="info-line">Loading daily deals...</p>';

    await hydrate();

    const todaysRows = state.grouped[dayKey(todayName)] || [];
    renderList(todaysRows, todayName);
    setFeed('today');

    feedTabs.forEach((tab) => {
        tab.addEventListener('click', () => {
            feedTabs.forEach((other) => other.classList.remove('active'));
            tab.classList.add('active');
            setFeed(tab.dataset.day);
        });
    });

    attachFavoriteHandlers();
    attachFilterHandlers();
};

initializeMap();
ensureProfileVisibility();
main();

