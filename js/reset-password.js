(async () => {
  const auth = window.supabaseClient?.auth;
  const byId = id => document.getElementById(id);
  const request = byId('requestForm');
  const reset = byId('resetForm');
  const message = byId('message');
  const redirectTo = 'https://solehregas2006-ops.github.io/jelajah-jatim/reset-password.html';
  const params = new URLSearchParams(location.hash.slice(1));
  const requesting = location.search === '?request' && !location.hash;
  if (location.hash || !requesting) history.replaceState(null, '', location.pathname);

  function notify(text, success = false) {
    message.textContent = text;
    message.classList.toggle('success', success);
  }

  function showRequest() {
    reset.reset();
    reset.classList.add('hidden');
    request.classList.remove('hidden');
    byId('intro').textContent = 'Masukkan email akunmu untuk menerima tautan reset.';
  }

  function expired() {
    showRequest();
    notify('Tautan tidak valid atau sudah kedaluwarsa. Minta tautan baru.');
  }

  if (!auth) {
    byId('intro').textContent = '';
    notify('Layanan akun belum tersedia. Periksa koneksi lalu muat ulang halaman.');
    return;
  }

  function onSubmit(form, action) {
    const button = form.querySelector('button');
    form.addEventListener('submit', async event => {
      event.preventDefault();
      if (button.disabled || form.classList.contains('hidden')) return;
      button.disabled = true;
      notify('Sedang memproses…', true);
      try {
        await action();
      } catch (error) {
        if (error.status === 429) notify('Terlalu banyak permintaan. Tunggu beberapa saat lalu coba lagi.');
        else if (error.code === 'same_password') notify('Gunakan kata sandi yang berbeda dari sebelumnya.');
        else if (error.code === 'weak_password') notify('Kata sandi terlalu lemah. Coba kombinasi huruf, angka, dan simbol.');
        else if (form === reset && [401, 403].includes(error.status)) expired();
        else notify(form === request ? 'Gagal mengirim tautan. Periksa email dan koneksi lalu coba lagi.' : 'Gagal menyimpan kata sandi. Coba lagi atau minta tautan baru.');
      } finally {
        button.disabled = false;
      }
    });
  }

  onSubmit(request, async () => {
    const email = byId('email').value.trim().toLowerCase();
    if (!byId('email').validity.valid || !email) return notify('Masukkan alamat email yang valid.');
    const { error } = await auth.resetPasswordForEmail(email, { redirectTo });
    if (error) throw error;
    notify('Permintaan berhasil. Jika email terdaftar, periksa kotak masuk dan folder spam untuk tautan reset.', true);
  });

  if (requesting) return showRequest();

  // The main client uses Supabase's implicit flow. Only accept recovery fragments.
  const access_token = params.get('access_token');
  const refresh_token = params.get('refresh_token');
  if (params.get('type') !== 'recovery' || !access_token || !refresh_token) return expired();
  try {
    const { data, error } = await auth.setSession({ access_token, refresh_token });
    if (error || !data.session) return expired();
  } catch {
    showRequest();
    return notify('Gagal memeriksa tautan. Periksa koneksi lalu buka kembali tautan dari email.');
  }

  byId('heading').textContent = 'Buat kata sandi baru';
  byId('intro').textContent = 'Gunakan minimal 8 karakter.';
  reset.classList.remove('hidden');
  onSubmit(reset, async () => {
    const password = byId('password').value;
    if (password.length < 8) return notify('Kata sandi minimal 8 karakter.');
    if (password !== byId('confirmation').value) return notify('Konfirmasi kata sandi tidak sama.');
    const { error } = await auth.updateUser({ password });
    if (error) throw error;
    reset.reset();
    reset.classList.add('hidden');
    byId('heading').textContent = 'Kata sandi diperbarui';
    byId('intro').textContent = '';
    notify('Kata sandi berhasil disimpan. Kembali ke Jelajah Jatim dan masuk dengan kata sandi baru.', true);
    await auth.signOut({ scope: 'local' }).catch(() => {});
  });
})();
