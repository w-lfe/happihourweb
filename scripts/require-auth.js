const SUPABASE_URL = "https://tnkffpdarwvyrgtcmimb.supabase.co";
const SUPABASE_ANON_KEY = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InRua2ZmcGRhcnd2eXJndGNtaW1iIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NTgwNzc5NDEsImV4cCI6MjA3MzY1Mzk0MX0.Db1supuxxEEngxI0MX3IImRAS9W8ColwZDO7j0CWeLA";
const PROJECT_REF = "tnkffpdarwvyrgtcmimb";
const REMEMBER_KEY = "hh-auth-remember";
const STORAGE_KEY = `sb-${PROJECT_REF}-auth-token`;
const SUPABASE_CDN_SRC = 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2';

const getRememberPreference = () => {
  try {
    return localStorage.getItem(REMEMBER_KEY) !== 'false';
  } catch (_) {
    return true;
  }
};

let supabaseLoaderPromise = null;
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

const redirectToAuth = () => {
  const authUrl = new URL('auth.html', window.location.origin);
  const next = window.location.pathname + window.location.search + window.location.hash;
  if (next && next !== 'auth.html') {
    authUrl.searchParams.set('next', next);
  }
  window.location.href = authUrl.toString();
};

const guard = async () => {
  try {
    await ensureSupabase();
  } catch (error) {
    console.warn('[require-auth] Failed to load Supabase', error);
    redirectToAuth();
    return;
  }

  const client = createClient();
  if (!client) {
    redirectToAuth();
    return;
  }

  const enforce = async () => {
    try {
      const { data: { session } } = await client.auth.getSession();
      if (!session?.user) {
        redirectToAuth();
      }
    } catch (error) {
      console.warn('[require-auth] Unable to verify session', error);
      redirectToAuth();
    }
  };

  client.auth.onAuthStateChange((_event, session) => {
    if (!session?.user) {
      redirectToAuth();
    }
  });

  enforce();
};

guard();
