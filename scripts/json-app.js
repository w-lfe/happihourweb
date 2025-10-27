// scripts/json-app.js
const dayNames = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const todayName = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', weekday: 'long' }).format(new Date());
const tomorrowName = dayNames[(dayNames.indexOf(todayName) + 1) % dayNames.length];

const normalize = (v='') => (v ?? '').toString().trim();
const parseTimeToMinutes = (v='') => {
  const s = normalize(v);
  if (!s) return null;
  if (/open/i.test(s)) return 0;
  if (/close|midnight/i.test(s)) return 24*60;
  const m = s.match(/(\d{1,2}):(\d{2})\s*(am|pm)?/i);
  if (!m) return null;
  let h = parseInt(m[1],10); const mi = parseInt(m[2],10); const ampm=(m[3]||'').toLowerCase();
  if (ampm==='pm' && h!==12) h+=12; if (ampm==='am' && h===12) h=0; return h*60+mi;
};
const formatTime = (v) => {
  const s = normalize(v); if(!s) return 'All night';
  if (/open/i.test(s)) return 'Open'; if (/close/i.test(s)) return 'Close'; if (/midnight/i.test(s)) return 'Midnight';
  return s.replace(/\s+/g,' ');
};
const formatWindow = (a,b)=>`${formatTime(a)} - ${formatTime(b)}`;
const slugify = (v)=>normalize(v).toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');

const listContainer = document.getElementById('venue-list');
const listLabel = document.getElementById('list-day-label');
const feedGrid = document.getElementById('deals-grid');
const feedLabel = document.getElementById('feed-day-label');
const feedTabs = document.querySelectorAll('.feed-tab');

let map, mapLoaded=false;
const mapEl = document.getElementById('map');

const toFeatureCollection = (rows)=>({
  type:'FeatureCollection',
  features: rows.filter(r=>Number.isFinite(r.longitude)&&Number.isFinite(r.latitude)).map(r=>({
    type:'Feature',
    properties:{ name:r.name, slug:`venue-${slugify(r.name)}`, description:`<strong>${r.name}</strong>${r.info?`<p>${r.info}</p>`:''}` },
    geometry:{ type:'Point', coordinates:[r.longitude, r.latitude] }
  }))
});

const groupByDay = (rows)=>rows.reduce((acc,r)=>{const k=normalize(r.day).toLowerCase();(acc[k]=acc[k]||[]).push(r);return acc;},{});
const aggregateByVenue=(rows)=>{
  const m = new Map();
  rows.forEach(r=>{const k=normalize(r.name).toLowerCase();const start=parseTimeToMinutes(r.start);
    if(!m.has(k)) m.set(k,{name:r.name,day:r.day,start:r.start,end:r.end,startMinutes:start,specials:[r.special],info:r.info? [r.info]:[], latitude:r.latitude, longitude:r.longitude});
    else {const e=m.get(k); e.specials.push(r.special); if(r.info) e.info.push(r.info); if(start!==null && (e.startMinutes===null||start<e.startMinutes)){e.start=r.start;e.end=r.end;e.startMinutes=start;}}
  });
  return Array.from(m.values());
};
const sortEntries=(rows)=>rows.slice().sort((a,b)=>{const dn=dayNames.indexOf(a.day)-dayNames.indexOf(b.day); if(dn!==0) return dn; const am=parseTimeToMinutes(a.start)??1440; const bm=parseTimeToMinutes(b.start)??1440; return am-bm || a.name.localeCompare(b.name);});

const initMap=()=>{
  if(!mapEl || typeof maplibregl==='undefined') return;
  map = new maplibregl.Map({ container:'map', style:'https://api.maptiler.com/maps/019954ef-b6ac-7522-9c44-1ca026355953/style.json?key=qmpLRgbVB7SB75WJCahw', center:[-77.8605,40.7944], zoom:15.5, pitch:35, attributionControl:false });
  map.addControl(new maplibregl.NavigationControl({visualizePitch:true}), 'top-right');
  map.on('load',()=>{ mapLoaded=true; map.addSource('venues',{type:'geojson', data:{type:'FeatureCollection',features:[]}}); map.addLayer({id:'venues-layer', type:'symbol', source:'venues', layout:{'icon-image':'marker-15','icon-size':1.2,'icon-allow-overlap':true}});
    const popup = new maplibregl.Popup({closeButton:false, closeOnClick:false, offset:18});
    map.on('mousemove','venues-layer', (e)=>{ map.getCanvas().style.cursor='pointer'; const f=e.features?.[0]; if(!f) return; popup.setLngLat(f.geometry.coordinates).setHTML(f.properties.description).addTo(map);});
    map.on('mouseleave','venues-layer', ()=>{ map.getCanvas().style.cursor=''; popup.remove();});
    map.on('click','venues-layer',(e)=>{ const f=e.features?.[0]; if(!f) return; const slug=f.properties.slug; const card=document.getElementById(slug); if(card){ card.classList.add('highlight'); card.scrollIntoView({behavior:'smooth', block:'center'}); setTimeout(()=>card.classList.remove('highlight'),1200);} });
  });
};

const updateMap=(rows)=>{ if(!map || !mapLoaded) return; const src = map.getSource('venues'); if(src) src.setData(toFeatureCollection(rows)); };

const renderList=(rows,label)=>{
  listLabel.textContent = label ? `- ${label}` : '';
  listContainer.innerHTML='';
  if(!rows.length){ listContainer.innerHTML = '<p class="empty-state">No specials for this view yet.</p>'; updateMap([]); return; }
  const aggregated = aggregateByVenue(rows);
  updateMap(aggregated);
  aggregated.slice(0,5).forEach(item=>{
    const slug = `venue-${slugify(item.name)}`;
    const tags = [`<span class="tag">${item.day}</span>`,`<span class="tag">${formatWindow(item.start,item.end)}</span>`];
    if(item.specials.length>1) tags.push(`<span class="tag">${item.specials.length} specials</span>`);
    const infoText = item.info && item.info.length ? Array.from(new Set(item.info)).join(' • ') : '';
    const el = document.createElement('article'); el.className='venue-card'; el.id=slug;
    el.innerHTML = `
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
        <span>${formatWindow(item.start,item.end)}</span>
        <span>${item.day}</span>
      </div>`;
    listContainer.appendChild(el);
  });
};

const renderFeed=(rows,label)=>{
  feedLabel.textContent = label ? `- ${label}` : '';
  feedGrid.innerHTML='';
  if(!rows.length){ feedGrid.innerHTML='<p class="empty-state">No specials for this view yet.</p>'; return; }
  const sorted = sortEntries(rows);
  sorted.slice(0,9).forEach(r=>{
    const card=document.createElement('article'); card.className='deal-card';
    card.innerHTML=`<h4>${r.special}</h4><div class="deal-highlight">${r.name}</div><div class="deal-time"><span>${formatWindow(r.start,r.end)}</span><span>${r.day}</span></div>${r.info?`<div class=\"info-line\">${r.info}</div>`:''}`;
    feedGrid.appendChild(card);
  });
};

const main = async () => {
  initMap();
  // Load JSON database
  const res = await fetch('data/venues.json', { cache: 'no-store' });
  const data = await res.json();
  // Normalize
  const rows = (data||[]).map(r=>({
    name: normalize(r.name),
    day: normalize(r.day),
    special: normalize(r.special),
    start: normalize(r.start),
    end: normalize(r.end),
    info: normalize(r.info),
    latitude: r.latitude, longitude: r.longitude
  })).filter(r=>r.name && r.day && r.special);

  const grouped = rows.reduce((acc,r)=>{(acc[r.day]=acc[r.day]||[]).push(r); return acc;},{});

  // initial: today
  const todays = grouped[todayName] || [];
  renderList(todays, todayName);
  renderFeed(todays, `Today (${todayName})`);

  // tabs
  feedTabs.forEach(tab=>{
    tab.addEventListener('click', ()=>{
      feedTabs.forEach(t=>t.classList.remove('active'));
      tab.classList.add('active');
      const key = tab.dataset.day;
      if(key==='tomorrow'){
        const r = grouped[tomorrowName] || [];
        renderFeed(r, `Tomorrow (${tomorrowName})`);
        renderList(r, tomorrowName);
      } else if(key==='week'){
        renderFeed(rows, 'This Week');
        renderList(rows, 'This Week');
      } else {
        const r = grouped[todayName] || [];
        renderFeed(r, `Today (${todayName})`);
        renderList(r, todayName);
      }
    });
  });
};

main().catch(err=>{
  console.error(err);
  listContainer.innerHTML='<p class="empty-state">Unable to load venue data right now.</p>';
});
