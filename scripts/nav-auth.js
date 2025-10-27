const SUPABASE_URL = "https://tnkffpdarwvyrgtcmimb.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRua2ZmcGRhcnd2eXJndGNtaW1iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTgwNzc5NDEsImV4cCI6MjA3MzY1Mzk0MX0.Db1supuxxEEngxI0MX3IImRAS9W8ColwZDO7j0CWeLA";
const PROJECT_REF = "tnkffpdarwvyrgtcmimb";
const REMEMBER_KEY = "hh-auth-remember";
const STORAGE_KEY = `sb-${PROJECT_REF}-auth-token`;
const NOTIFICATION_LINK_SELECTOR = 'a.nav-link-icon[href$="notifications.html"]';
const MESSAGE_LINK_SELECTOR = 'a.nav-link-icon[href$="social.html"]';
const MESSAGE_STORAGE_PREFIX = 'hh-msg-unread';
const MESSAGE_LAST_READ_PREFIX = 'hh-msg-lastread';

const slot = document.getElementById("nav-auth-slot");
if (!slot) {
  console.warn('[nav-auth] nav slot not found.');
} else {
  const ensureNavAvatarStyle = () => {
    if (document.getElementById('nav-avatar-style')) return;
    const style = document.createElement('style');
    style.id = 'nav-avatar-style';
    style.textContent = `.nav-avatar {
  width:40px;
  height:40px;
  border-radius:50%;
  background:rgba(255,249,237,0.92);
  color:var(--espresso, #1c0d06);
  display:inline-flex;
  align-items:center;
  justify-content:center;
  font-weight:700;
  font-size:0.95rem;
  box-shadow:0 6px 16px rgba(0,0,0,0.25);
  text-decoration:none;
  transition:transform .2s ease, box-shadow .2s ease;
  overflow:hidden;
}
.nav-avatar:hover, .nav-avatar:focus {
  transform:translateY(-2px);
  box-shadow:0 10px 20px rgba(0,0,0,0.3);
}
.nav-avatar img {
  width:100%;
  height:100%;
  object-fit:cover;
  display:block;
}
.nav-avatar span {
  display:block;
  line-height:1;
  letter-spacing:0.04em;
}`;
    document.head.appendChild(style);
  };

  const getRememberPreference = () => {
    try {
      return localStorage.getItem(REMEMBER_KEY) !== 'false';
    } catch (_) {
      return true;
    }
  };

  const availableStorages = () => {
    const stores = [];
    try { stores.push(window.localStorage); } catch (_) {}
    try { stores.push(window.sessionStorage); } catch (_) {}
    return stores;
  };

  const readCachedUser = () => {
    const stores = availableStorages();
    for (const storage of stores) {
      try {
        const raw = storage.getItem(STORAGE_KEY);
        if (!raw) continue;
        const parsed = JSON.parse(raw);
        const user = parsed?.user || parsed?.currentUser || parsed?.currentSession?.user || parsed?.session?.user;
        if (user) return user;
      } catch (_) {
        continue;
      }
    }
    return null;
  };

  let supabaseLoaderPromise = null;
  const SUPABASE_CDN_SRC = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';

  const ensureSupabase = () => {
    if (window.supabase) {
      return Promise.resolve(window.supabase);
    }
    if (supabaseLoaderPromise) {
      return supabaseLoaderPromise;
    }

    supabaseLoaderPromise = new Promise((resolve, reject) => {
      if (window.supabase) {
        resolve(window.supabase);
        return;
      }

      const existing = Array.from(document.getElementsByTagName('script')).find(
        (el) => el.src && el.src.includes('@supabase/supabase-js')
      );
      const script = existing || document.createElement('script');

      const cleanup = () => {
        script.removeEventListener('load', handleLoad);
        script.removeEventListener('error', handleError);
      };

      const handleLoad = () => {
        if (window.supabase) {
          cleanup();
          resolve(window.supabase);
        } else {
          cleanup();
          reject(new Error('Supabase script loaded but window.supabase is missing.'));
        }
      };

      const handleError = () => {
        cleanup();
        reject(new Error('Supabase script failed to load.'));
      };

      script.addEventListener('load', handleLoad, { once: true });
      script.addEventListener('error', handleError, { once: true });

      if (!existing) {
        script.src = SUPABASE_CDN_SRC;
        script.async = true;
        script.dataset.supabaseLoader = 'true';
        document.head.appendChild(script);
      }
    })
      .then((lib) => {
        supabaseLoaderPromise = Promise.resolve(lib);
        return lib;
      })
      .catch((error) => {
        supabaseLoaderPromise = null;
        throw error;
      });

    return supabaseLoaderPromise;
  };

  const createClient = () => {
    if (!window.supabase) return null;
    const remember = getRememberPreference();
    let storage = window.sessionStorage;
    try {
      storage = remember ? window.localStorage : window.sessionStorage;
    } catch (_) {
      storage = window.sessionStorage;
    }
    return window.supabase.createClient(SUPABASE_URL, SUPABASE_ANON_KEY, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        storage,
        storageKey: STORAGE_KEY,
      },
    });
  };

  const ensureBadgeStyle = () => {
    if (document.getElementById('nav-notification-style')) return;
    const style = document.createElement('style');
    style.id = 'nav-notification-style';
    style.textContent = `.nav-notification-badge{
  position:absolute;
  top:-6px;
  right:-4px;
  min-width:18px;
  height:18px;
  padding:0 5px;
  border-radius:999px;
  background:var(--amber,#f7c440);
  color:var(--espresso,#1c0d06);
  font-size:0.7rem;
  font-weight:700;
  display:none;
  align-items:center;
  justify-content:center;
  line-height:1;
  pointer-events:none;
  box-shadow:0 2px 6px rgba(0,0,0,0.35);
  transform:translateZ(0);
}
.nav-notification-badge[data-visible="true"]{
  display:flex;
}
.nav-link-icon.has-unread{
  border-color:var(--amber,#f7c440);
  color:var(--amber,#f7c440);
}
.nav-link-icon.has-unread .nav-icon-svg{
  color:inherit;
}`;
    document.head.appendChild(style);
  };

  const updateAnchorState = (anchors, baseLabel, count) => {
    anchors.forEach((anchor) => {
      if (!anchor) return;
      const suffix = count > 0 ? ` (${count} new)` : '';
      anchor.setAttribute('aria-label', `${baseLabel}${suffix}`);
      anchor.dataset.hasUnread = count > 0 ? 'true' : 'false';
      anchor.classList.toggle('has-unread', count > 0);
    });
  };

  const replaceSlotContent = (...nodes) => {
    slot.replaceChildren(...nodes);
  };

  const notificationBadge = (() => {
    let anchors = [];
    let badges = [];
    let clientRef = null;
    let authIdRef = null;
    let useLegacyFeed = false;
    let visibilityHandler = null;
    let unreadEventHandler = null;
    let isListening = false;
    let inflight = null;

    const ensureAnchors = () => {
      anchors = Array.from(document.querySelectorAll(NOTIFICATION_LINK_SELECTOR));
      if (!anchors.length) {
        badges = [];
        return;
      }
      ensureBadgeStyle();
      badges = anchors.map((anchor) => {
        let badge = anchor.querySelector('.nav-notification-badge');
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'nav-notification-badge';
          anchor.appendChild(badge);
        }
        return badge;
      });
    };

    const renderCount = (count) => {
      ensureAnchors();
      const safeCount = Number.isFinite(count) ? count : 0;
      const display = safeCount > 99 ? '99+' : String(safeCount);
      badges.forEach((badge) => {
        if (!badge) return;
        if (safeCount > 0) {
          badge.textContent = display;
          badge.dataset.visible = 'true';
          badge.dataset.count = String(safeCount);
        } else {
          badge.textContent = '';
          badge.dataset.visible = 'false';
          badge.removeAttribute('data-count');
        }
      });
      updateAnchorState(anchors, 'Notifications', safeCount);
    };

    const fetchCount = async () => {
      if (!clientRef || !authIdRef) {
        renderCount(0);
        return;
      }
      try {
        const source = useLegacyFeed ? 'notifications' : 'notification_feed';
        let query = clientRef
          .from(source)
          .select('id', { head: true, count: 'exact' })
          .eq('user_id', authIdRef);
        query = useLegacyFeed ? query.is('read_at', null) : query.eq('is_unread', true);
        const { count, error } = await query;
        if (error) {
          if (error.code === '42P01' && !useLegacyFeed) {
            useLegacyFeed = true;
            await fetchCount();
            return;
          }
          console.warn('[nav-auth] notification count failed', error);
          return;
        }
        renderCount(count || 0);
      } catch (error) {
        console.warn('[nav-auth] notification count error', error);
      }
    };

    const refresh = () => {
      if (inflight) return inflight;
      inflight = fetchCount().finally(() => {
        inflight = null;
      });
      return inflight;
    };

    const handleVisibility = () => {
      if (!document.hidden) {
        refresh();
      }
    };

    const handleUnreadEvent = (event) => {
      const value = Number(event?.detail?.count);
      if (Number.isFinite(value)) {
        renderCount(value);
      }
    };

    return {
      attach(client, authUser) {
        clientRef = client || null;
        authIdRef = authUser?.id || null;
        useLegacyFeed = false;
        ensureAnchors();
        renderCount(0);
        if (clientRef && authIdRef) {
          refresh();
          if (!isListening) {
            visibilityHandler = handleVisibility;
            unreadEventHandler = handleUnreadEvent;
            document.addEventListener('visibilitychange', visibilityHandler);
            document.addEventListener('happi:notifications-unread', unreadEventHandler);
            isListening = true;
          }
        }
      },
      detach() {
        renderCount(0);
        clientRef = null;
        authIdRef = null;
        useLegacyFeed = false;
        if (isListening) {
          if (visibilityHandler) {
            document.removeEventListener('visibilitychange', visibilityHandler);
          }
          if (unreadEventHandler) {
            document.removeEventListener('happi:notifications-unread', unreadEventHandler);
          }
          visibilityHandler = null;
          unreadEventHandler = null;
          isListening = false;
        }
      },
      refresh,
    };
  })();

  const messageBadge = (() => {
    let anchors = [];
    let badges = [];
    let clientRef = null;
    let authIdRef = null;
    let userIdRef = null;
    let currentCount = 0;
    let eventHandler = null;
    let channel = null;

    const ensureAnchors = () => {
      anchors = Array.from(document.querySelectorAll(MESSAGE_LINK_SELECTOR));
      if (!anchors.length) {
        badges = [];
        return;
      }
      ensureBadgeStyle();
      badges = anchors.map((anchor) => {
        let badge = anchor.querySelector('.nav-notification-badge');
        if (!badge) {
          badge = document.createElement('span');
          badge.className = 'nav-notification-badge';
          anchor.appendChild(badge);
        }
        return badge;
      });
    };

    const countStorageKey = () => (authIdRef ? `${MESSAGE_STORAGE_PREFIX}-${authIdRef}` : null);
    const lastReadStorageKey = () => (authIdRef ? `${MESSAGE_LAST_READ_PREFIX}-${authIdRef}` : null);

    const readStoredCount = () => {
      const key = countStorageKey();
      if (!key) return 0;
      try {
        const raw = localStorage.getItem(key);
        const parsed = Number(raw);
        return Number.isFinite(parsed) ? Math.max(0, parsed) : 0;
      } catch (_) {
        return 0;
      }
    };

    const writeStoredCount = (value) => {
      const key = countStorageKey();
      if (!key) return;
      try {
        localStorage.setItem(key, String(Math.max(0, value)));
      } catch (_) {}
    };

    const ensureLastRead = () => {
      const key = lastReadStorageKey();
      const now = Date.now();
      if (!key) return now;
      try {
        const raw = localStorage.getItem(key);
        if (!raw) {
          localStorage.setItem(key, String(now));
          return now;
        }
        const parsed = Number(raw);
        if (Number.isFinite(parsed) && parsed > 0) return parsed;
        localStorage.setItem(key, String(now));
        return now;
      } catch (_) {
        return now;
      }
    };

    const writeLastRead = (ms) => {
      const key = lastReadStorageKey();
      if (!key || !Number.isFinite(ms)) return;
      try {
        localStorage.setItem(key, String(ms));
      } catch (_) {}
    };

    const resolveUserId = async () => {
      if (userIdRef || !clientRef || !authIdRef) return userIdRef;
      try {
        const { data, error } = await clientRef
          .from('users')
          .select('user_id')
          .eq('auth_id', authIdRef)
          .maybeSingle();
        if (!error && data?.user_id) {
          userIdRef = Number(data.user_id);
        }
      } catch (error) {
        console.warn('[nav-auth] unable to resolve user id for messages', error);
      }
      return userIdRef;
    };

    const renderCount = (count) => {
      ensureAnchors();
      currentCount = Math.max(0, Number.isFinite(count) ? count : 0);
      const display = currentCount > 99 ? '99+' : String(currentCount);
      badges.forEach((badge) => {
        if (!badge) return;
        if (currentCount > 0) {
          badge.textContent = display;
          badge.dataset.visible = 'true';
          badge.dataset.count = String(currentCount);
        } else {
          badge.textContent = '';
          badge.dataset.visible = 'false';
          badge.removeAttribute('data-count');
        }
      });
      updateAnchorState(anchors, 'Messages', currentCount);
    };

    const handleEvent = (event) => {
      const detail = event?.detail || {};
      if (typeof detail.lastReadMs === 'number') {
        writeLastRead(detail.lastReadMs);
      }
      if (typeof detail.count === 'number') {
        renderCount(detail.count);
        if (detail.persist !== false) {
          writeStoredCount(currentCount);
        }
      } else if (typeof detail.delta === 'number') {
        renderCount(currentCount + detail.delta);
        if (detail.persist !== false) {
          writeStoredCount(currentCount);
        }
      }
    };

    const cleanupChannel = () => {
      if (!channel) return;
      try {
        if (clientRef && typeof clientRef.removeChannel === 'function') {
          clientRef.removeChannel(channel);
        } else if (channel.unsubscribe) {
          channel.unsubscribe();
        }
      } catch (error) {
        console.warn('[nav-auth] message channel cleanup failed', error);
      } finally {
        channel = null;
      }
    };

    const subscribeRealtime = async () => {
      cleanupChannel();
      if (!clientRef || !authIdRef) return;
      const userId = await resolveUserId();
      if (!userId) return;
      try {
        channel = clientRef
          .channel(`messages-indicator:${authIdRef}`)
          .on('postgres_changes', {
            event: 'INSERT',
            schema: 'public',
            table: 'messages',
            filter: `recipient_id=eq.${userId}`,
          }, () => {
            renderCount(currentCount + 1);
            writeStoredCount(currentCount);
          })
          .subscribe();
      } catch (error) {
        console.warn('[nav-auth] unable to subscribe for messages', error);
      }
    };

    const fetchInitial = async () => {
      if (!clientRef || !authIdRef) {
        renderCount(readStoredCount());
        return;
      }
      const lastRead = ensureLastRead();
      const userId = await resolveUserId();
      if (!userId) {
        renderCount(readStoredCount());
        return;
      }
      try {
        const { count, error } = await clientRef
          .from('messages')
          .select('id', { head: true, count: 'exact' })
          .eq('recipient_id', userId)
          .gt('created_at', new Date(lastRead).toISOString());
        if (error) {
          console.warn('[nav-auth] message count fetch failed', error);
          renderCount(readStoredCount());
          return;
        }
        renderCount(count || 0);
        writeStoredCount(currentCount);
      } catch (error) {
        console.warn('[nav-auth] message count error', error);
        renderCount(readStoredCount());
      }
    };

    return {
      attach(client, authUser) {
        clientRef = client || null;
        authIdRef = authUser?.id || null;
        ensureAnchors();
        renderCount(readStoredCount());
        if (!eventHandler) {
          eventHandler = handleEvent;
          document.addEventListener('happi:messages-unread', eventHandler);
        }
        if (clientRef && authIdRef) {
          ensureLastRead();
          fetchInitial();
          subscribeRealtime();
        }
      },
      detach() {
        cleanupChannel();
        renderCount(0);
        writeStoredCount(0);
        authIdRef = null;
        userIdRef = null;
        clientRef = null;
        if (eventHandler) {
          document.removeEventListener('happi:messages-unread', eventHandler);
          eventHandler = null;
        }
      },
    };
  })();

  const renderSignedOut = () => {
    const link = document.createElement('a');
    link.className = 'btn btn-primary';
    link.href = 'auth.html';
    link.textContent = 'Sign In';
    replaceSlotContent(link);
    notificationBadge.detach();
    messageBadge.detach();
  };

  const initialsFrom = (input) => {
    if (!input) return 'HH';
    const parts = String(input).trim().split(/\s+/).filter(Boolean);
    if (!parts.length) return 'HH';
    return parts.slice(0, 2).map((part) => part[0].toUpperCase()).join('') || 'HH';
  };

  const sanitizeAvatarUrl = (raw) => {
    if (typeof raw !== 'string') return '';
    const trimmed = raw.trim();
    if (!trimmed) return '';
    if (/^https?:\/\//i.test(trimmed)) return trimmed;
    if (trimmed.startsWith('data:image/')) return trimmed;
    if (trimmed.startsWith('//')) return `${window.location.protocol}${trimmed}`;
    if (trimmed.startsWith('/')) return trimmed;
    return '';
  };

  const extractAvatarUrl = (user) => {
    if (!user) return '';
    const sources = [];
    if (user.user_metadata) sources.push(user.user_metadata);
    if (Array.isArray(user.identities)) {
      user.identities.forEach((identity) => {
        if (identity?.identity_data) sources.push(identity.identity_data);
      });
    }
    const keys = ['avatar_url', 'avatar', 'picture', 'profile_image_url', 'image', 'photo_url', 'photoURL', 'picture_url'];
    for (const source of sources) {
      if (!source) continue;
      for (const key of keys) {
        const sanitized = sanitizeAvatarUrl(source[key]);
        if (sanitized) return sanitized;
      }
    }
    return '';
  };

  const renderSignedIn = (user) => {
    ensureNavAvatarStyle();
    const name = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'You';
    const initials = initialsFrom(name);
    const avatarUrl = extractAvatarUrl(user);
    const label = name ? `Open profile for ${name}` : 'Open profile';

    const anchor = document.createElement('a');
    anchor.className = 'nav-avatar';
    anchor.href = 'profile.html';
    anchor.setAttribute('aria-label', label);
    anchor.title = label;

    if (avatarUrl) {
      const img = document.createElement('img');
      img.src = avatarUrl;
      img.alt = '';
      img.loading = 'lazy';
      anchor.appendChild(img);
    } else {
      const span = document.createElement('span');
      span.textContent = initials;
      anchor.appendChild(span);
    }

    replaceSlotContent(anchor);
  };

  const cachedUser = readCachedUser();
  if (cachedUser) {
    renderSignedIn(cachedUser);
  } else {
    renderSignedOut();
  }

  const bootstrap = async () => {
    try {
      await ensureSupabase();
    } catch (error) {
      console.warn('[nav-auth] Supabase library unavailable', error);
      renderSignedOut();
      return;
    }

    const client = createClient();
    if (!client) {
      renderSignedOut();
      return;
    }

    const refresh = async () => {
      try {
        const { data: { session } } = await client.auth.getSession();
        if (session?.user) {
          renderSignedIn(session.user);
          notificationBadge.attach(client, session.user);
          messageBadge.attach(client, session.user);
        } else {
          renderSignedOut();
        }
      } catch (error) {
        console.warn('[nav-auth] Unable to determine session', error);
        renderSignedOut();
      }
    };

    client.auth.onAuthStateChange((_event, session) => {
      if (session?.user) {
        renderSignedIn(session.user);
        notificationBadge.attach(client, session.user);
        messageBadge.attach(client, session.user);
      } else {
        renderSignedOut();
      }
    });

    refresh();
  };

  bootstrap();
}




