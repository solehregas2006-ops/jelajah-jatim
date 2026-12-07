/* Supabase persistence for user-owned ratings, favorites, and preferences. */
(() => {
  const TABLES = Object.freeze({
    ratings: 'user_ratings',
    favorites: 'user_favorites',
    preferences: 'user_preferences'
  });

  function client() {
    if (!window.supabaseClient) throw new Error('Supabase belum siap. Muat ulang halaman lalu coba lagi.');
    return window.supabaseClient;
  }

  function checked(result, operation) {
    if (result.error) throw new Error(`${operation}: ${result.error.message || 'operasi database gagal'}`);
    return result.data || [];
  }

  function normalizeRatingRows(rows) {
    const ratings = {};
    rows.forEach(row => {
      const id = Number(row.destination_id), rating = Number(row.rating);
      if (!Number.isInteger(id) || id < 1 || id > 179 || !Number.isInteger(rating) || rating < 1 || rating > 5) return;
      ratings[String(id)] = {
        rating,
        reason: row.reason || '',
        comment: row.comment || '',
        updatedAt: row.updated_at || row.created_at || new Date(0).toISOString()
      };
    });
    return ratings;
  }

  function mergeRatings(remote, local) {
    const merged = { ...remote };
    Object.entries(local || {}).forEach(([id, value]) => {
      const old = merged[id];
      const localTime = Date.parse(value?.updatedAt || '') || 0;
      const remoteTime = Date.parse(old?.updatedAt || '') || 0;
      if (!old || localTime >= remoteTime) merged[id] = value;
    });
    return merged;
  }

  function mergeData(remote, local) {
    return {
      preferences: [...new Set([...(remote.preferences || []), ...(local.preferences || [])].filter(Boolean))],
      favorites: [...new Set([...(remote.favorites || []), ...(local.favorites || [])].map(String))],
      ratings: mergeRatings(remote.ratings || {}, local.ratings || {})
    };
  }

  async function readUserData(userId) {
    const db = client();
    const [ratingsResult, favoritesResult, preferencesResult] = await Promise.all([
      db.from(TABLES.ratings).select('destination_id, rating, reason, comment, created_at, updated_at').eq('user_id', userId),
      db.from(TABLES.favorites).select('destination_id').eq('user_id', userId),
      db.from(TABLES.preferences).select('preference').eq('user_id', userId)
    ]);
    const ratings = checked(ratingsResult, 'Membaca rating');
    const favorites = checked(favoritesResult, 'Membaca favorit');
    const preferences = checked(preferencesResult, 'Membaca preferensi');
    return {
      ratings: normalizeRatingRows(ratings),
      favorites: [...new Set(favorites.map(row => String(row.destination_id)))],
      preferences: [...new Set(preferences.map(row => row.preference).filter(Boolean))]
    };
  }

  async function writeMergedData(userId, data) {
    const db = client();
    const ratingRows = Object.entries(data.ratings || {}).flatMap(([id, value]) => {
      const destinationId = Number(id), rating = Number(value?.rating);
      if (!Number.isInteger(destinationId) || destinationId < 1 || destinationId > 179 || !Number.isInteger(rating) || rating < 1 || rating > 5) return [];
      return [{
        user_id: userId,
        destination_id: destinationId,
        rating,
        reason: value.reason || null,
        comment: value.comment || null,
        updated_at: value.updatedAt || new Date().toISOString()
      }];
    });
    const favoriteRows = [...new Set((data.favorites || []).map(Number))]
      .filter(id => Number.isInteger(id) && id >= 1 && id <= 179)
      .map(destination_id => ({ user_id: userId, destination_id }));
    const preferenceRows = [...new Set((data.preferences || []).filter(value => typeof value === 'string' && value.trim()))]
      .map(preference => ({ user_id: userId, preference: preference.trim() }));

    if (ratingRows.length) checked(await db.from(TABLES.ratings).upsert(ratingRows, { onConflict: 'user_id,destination_id' }), 'Menyinkronkan rating');
    if (favoriteRows.length) checked(await db.from(TABLES.favorites).upsert(favoriteRows, { onConflict: 'user_id,destination_id', ignoreDuplicates: true }), 'Menyinkronkan favorit');
    if (preferenceRows.length) checked(await db.from(TABLES.preferences).upsert(preferenceRows, { onConflict: 'user_id,preference', ignoreDuplicates: true }), 'Menyinkronkan preferensi');
  }

  async function syncUserData(userId, localData) {
    const remoteData = await readUserData(userId);
    const merged = mergeData(remoteData, localData || {});
    await writeMergedData(userId, merged);
    return readUserData(userId);
  }

  async function saveRating(userId, destinationId, record) {
    const id = Number(destinationId), rating = Number(record?.rating);
    if (!Number.isInteger(id) || id < 1 || id > 179) throw new Error('ID destinasi tidak valid.');
    if (!Number.isInteger(rating) || rating < 1 || rating > 5) throw new Error('Rating harus bernilai 1 sampai 5.');
    const result = await client().from(TABLES.ratings).upsert({
      user_id: userId,
      destination_id: id,
      rating,
      reason: record.reason || null,
      comment: record.comment || null,
      updated_at: record.updatedAt || new Date().toISOString()
    }, { onConflict: 'user_id,destination_id' });
    checked(result, 'Menyimpan rating');
    return { rating, reason: record.reason || '', comment: record.comment || '', updatedAt: record.updatedAt || new Date().toISOString() };
  }

  async function deleteRating(userId, destinationId) {
    const result = await client().from(TABLES.ratings).delete().eq('user_id', userId).eq('destination_id', Number(destinationId));
    checked(result, 'Menghapus rating');
  }

  async function setFavorite(userId, destinationId, isFavorite) {
    const id = Number(destinationId);
    if (!Number.isInteger(id) || id < 1 || id > 179) throw new Error('ID destinasi tidak valid.');
    if (isFavorite) {
      const result = await client().from(TABLES.favorites).upsert({ user_id: userId, destination_id: id }, { onConflict: 'user_id,destination_id', ignoreDuplicates: true });
      checked(result, 'Menyimpan favorit');
    } else {
      const result = await client().from(TABLES.favorites).delete().eq('user_id', userId).eq('destination_id', id);
      checked(result, 'Menghapus favorit');
    }
  }

  async function setPreferences(userId, values) {
    const db = client(), preferences = [...new Set((values || []).filter(value => typeof value === 'string' && value.trim()).map(value => value.trim()))];
    const existing = checked(await db.from(TABLES.preferences).select('preference').eq('user_id', userId), 'Membaca preferensi');
    const existingValues = [...new Set(existing.map(row => row.preference).filter(Boolean))];
    const add = preferences.filter(value => !existingValues.includes(value));
    const remove = existingValues.filter(value => !preferences.includes(value));
    if (add.length) checked(await db.from(TABLES.preferences).upsert(add.map(preference => ({ user_id: userId, preference })), { onConflict: 'user_id,preference', ignoreDuplicates: true }), 'Menyimpan preferensi');
    if (remove.length) checked(await db.from(TABLES.preferences).delete().eq('user_id', userId).in('preference', remove), 'Memperbarui preferensi');
    return checked(await db.from(TABLES.preferences).select('preference').eq('user_id', userId), 'Memastikan preferensi tersimpan').map(row => row.preference);
  }

  window.JelajahUserData = Object.freeze({ readUserData, syncUserData, saveRating, deleteRating, setFavorite, setPreferences });
})();
