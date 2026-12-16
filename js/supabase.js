/* Basic Supabase connection for the static GitHub Pages site.
 * Replace the two values below with the project's URL and Publishable Key.
 * Never put a Secret Key or service_role key in browser code.
 */
window.JELAJAH_SUPABASE_CONFIG = Object.freeze({
  url: 'https://hmkifbznpicfilxmamyf.supabase.co',
  publishableKey: 'sb_publishable_hOT7MY4ke4tYRFjsONuvYQ_A48ITu_9'
});

(() => {
  // Keep one shared client; this file does not change the current local login.
  if (window.supabaseClient) return;
  window.supabaseClient = null;

  const { url, publishableKey } = window.JELAJAH_SUPABASE_CONFIG;
  const isPlaceholder = value => !value || /YOUR_|PLACEHOLDER/i.test(value);
  if (isPlaceholder(url) || isPlaceholder(publishableKey)) {
    console.info('Supabase belum dikonfigurasi. Isi URL dan Publishable Key di js/supabase.js.');
    return;
  }

  if (!window.supabase || typeof window.supabase.createClient !== 'function') {
    console.error('Supabase JS Client tidak tersedia. Periksa koneksi ke CDN.');
    return;
  }

  // Keep recovery credentials in memory, separate from the main site's login.
  if (document.currentScript.hasAttribute('data-recovery')) {
    window.supabaseClient = window.supabase.createClient(url, publishableKey, {
      auth: { persistSession: false, storageKey: 'jelajah-recovery', detectSessionInUrl: false }
    });
    return;
  }
  window.supabaseClient = window.supabase.createClient(url, publishableKey);
})();
