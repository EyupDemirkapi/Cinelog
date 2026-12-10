// Cinelog – tek sayfalık arayüz (framework yok, saf JavaScript)
const $app = document.getElementById('app');
let ben = null;

// ---------- yardımcılar ----------
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tarih = (d) => (d ? new Date(d).toLocaleDateString('tr-TR') : '');
const bugun = () => new Date().toISOString().slice(0, 10);
const yildiz = (p) => (p == null ? '–' : `★ ${Number(p).toFixed(1)}`);
const bas = (s) => esc((s || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase());

async function api(url, opts = {}) {
  const res = await fetch(url, {
    method: opts.method || 'GET',
    headers: opts.body ? { 'Content-Type': 'application/json' } : {},
    body: opts.body ? JSON.stringify(opts.body) : undefined,
  });
  const veri = await res.json().catch(() => ({}));
  if (!res.ok) {
    const err = new Error(veri.hata || `İstek başarısız (${res.status})`);
    err.durum = res.status; err.veri = veri;
    throw err;
  }
  return veri;
}

let bildirimZamani;
function bildir(mesaj, hata = false) {
  const el = document.getElementById('bildirim');
  el.textContent = mesaj; el.className = 'bildirim' + (hata ? ' hata' : ''); el.hidden = false;
  clearTimeout(bildirimZamani); bildirimZamani = setTimeout(() => { el.hidden = true; }, 3500);
}
const hataGoster = (e) => bildir(e.veri?.ayrinti ? `${e.message} (${e.veri.ayrinti})` : e.message, true);

function girisIste() {
  if (ben) return true;
  bildir('Bu işlem için önce giriş yapın.', true);
  location.hash = '#/giris';
  return false;
}

function afis(f) {
  return `<div class="afis">${bas(f.Baslik)}</div>`;
}

// ---------- oturum çubuğu ----------
function oturumCiz() {
  const el = document.getElementById('oturum');
  el.innerHTML = ben
    ? `<span>👤 ${esc(ben.KullaniciAdi)}${ben.Rol === 'Admin' ? ' (Yönetici)' : ''}</span><button class="ikincil" id="cikis">Çıkış</button>`
    : `<a href="#/giris">Giriş yap</a><a href="#/kayit"><button>Kayıt ol</button></a>`;
  document.querySelector('[data-admin]').hidden = ben?.Rol !== 'Admin';
  document.querySelector('[data-giris]').hidden = !ben;
  document.getElementById('cikis')?.addEventListener('click', async () => {
    await api('/api/cikis', { method: 'POST' }); ben = null; oturumCiz(); location.hash = '#/filmler';
  });
}

// ---------- sayfalar ----------
const sayfalar = {
  async filmler(_, params) {
    const ara = params.get('ara') || ''; const tur = params.get('tur') || '';
    const [turler, filmler] = await Promise.all([
      api('/api/turler'),
      api(`/api/filmler?ara=${encodeURIComponent(ara)}&tur=${encodeURIComponent(tur)}`),
    ]);
    $app.innerHTML = `
      <h1>Filmler</h1>
      <form class="arac" id="filtre">
        <input name="ara" placeholder="Film ara…" value="${esc(ara)}">
        <select name="tur"><option value="">Tüm türler</option>
          ${turler.map((t) => `<option value="${t.TurID}" ${String(t.TurID) === tur ? 'selected' : ''}>${esc(t.TurAdi)}</option>`).join('')}
        </select>
        <button>Filtrele</button>
        ${ben?.Rol === 'Admin' ? '<a href="#/film-ekle"><button type="button" class="ikincil">+ Film ekle</button></a>' : ''}
      </form>
      ${filmler.length ? '' : '<p class="soluk">Sonuç bulunamadı.</p>'}
      <div class="izgara">
        ${filmler.map((f) => `
          <a class="kart" href="#/film/${f.FilmID}">
            ${afis(f)}
            <h3>${esc(f.Baslik)}</h3>
            <div class="soluk">${f.VizyonYili}${f.SureDakika ? ` · ${f.SureDakika} dk` : ''}</div>
            <div><span class="puan">${yildiz(f.OrtalamaPuan)}</span> <span class="soluk">(${f.KayitSayisi})</span></div>
            <div class="soluk" style="font-size:.85rem">${esc(f.Turler || '')}</div>
          </a>`).join('')}
      </div>`;
    document.getElementById('filtre').addEventListener('submit', (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      location.hash = `#/filmler?ara=${encodeURIComponent(fd.get('ara'))}&tur=${fd.get('tur')}`;
    });
  },

  async film([id]) {
    const f = await api(`/api/filmler/${id}`);
    const listelerim = ben ? (await api('/api/profil')).listeler : [];
    $app.innerHTML = `
      <div class="film-ust">
        ${afis(f)}
        <div>
          <h1>${esc(f.Baslik)}</h1>
          <p class="soluk">${esc(f.OrijinalBaslik || '')} · ${f.VizyonYili}${f.SureDakika ? ` · ${f.SureDakika} dk` : ''}</p>
          <p>${f.turler.map((t) => `<a class="etiket" href="#/filmler?tur=${t.TurID}">${esc(t.TurAdi)}</a>`).join('')}</p>
          <p><span class="puan" style="font-size:1.3rem">${yildiz(f.OrtalamaPuan)}</span> <span class="soluk">${f.KayitSayisi} kayıt</span></p>
          <p>${esc(f.Ozet || '')}</p>
          <div class="satir">
            <button id="izlenecek" class="ikincil">${f.izlenecekteMi ? '✓ İzlenecekler listemde' : '+ İzleneceklere ekle'}</button>
            ${listelerim.length ? `<select id="listeSec"><option value="">Listeye ekle…</option>
              ${listelerim.map((l) => `<option value="${l.ListeID}">${esc(l.ListeAdi)}</option>`).join('')}</select>` : ''}
          </div>
        </div>
      </div>

      <h2>Kadro</h2>
      <table class="liste-tablo"><tbody>
        ${f.kadro.map((k) => `<tr><td>${esc(k.AdSoyad)}</td><td class="soluk">${k.RolTipi === 'Yonetmen' ? 'Yönetmen' : 'Oyuncu'}</td><td>${esc(k.KarakterAdi || '')}</td></tr>`).join('') || '<tr><td class="soluk">Kadro bilgisi yok.</td></tr>'}
      </tbody></table>

      <h2>Günlüğe ekle</h2>
      ${ben ? `
      <form class="form" id="gunlukForm">
        <div class="satir">
          <label>İzlenme tarihi <input type="date" name="izlenmeTarihi" value="${bugun()}" max="${bugun()}"></label>
          <label>Puan <select name="puan"><option value="">Puansız</option>
            ${[5, 4.5, 4, 3.5, 3, 2.5, 2, 1.5, 1, 0.5].map((p) => `<option>${p.toFixed(1)}</option>`).join('')}</select></label>
        </div>
        <label>İnceleme <textarea name="inceleme" placeholder="Film hakkında düşünceleriniz (isteğe bağlı)"></textarea></label>
        <div><button>Kaydet</button></div>
      </form>` : '<p class="soluk"><a href="#/giris">Giriş yapın</a>, izlediğiniz filmi kaydedin ve inceleme yazın.</p>'}

      <h2>İncelemeler (${f.incelemeler.length})</h2>
      <div class="kart">
        ${f.incelemeler.map((i) => `
          <div class="inceleme">
            <div class="satir"><strong>${esc(i.KullaniciAdi)}</strong>
              <span class="puan">${yildiz(i.Puan)}</span><span class="soluk">${tarih(i.IzlenmeTarihi)}</span></div>
            ${i.IncelemeMetni ? `<p>${esc(i.IncelemeMetni)}</p>` : ''}
            <div class="satir">
              <button class="begen ${i.BegendimMi ? 'aktif' : ''}" data-begen="${i.GunlukID}">♥ ${i.BegeniSayisi}</button>
              ${ben && ben.KullaniciID === i.KullaniciID ? `<button class="ikincil" data-sil="${i.GunlukID}">Sil</button>` : ''}
            </div>
          </div>`).join('') || '<p class="soluk">Henüz inceleme yok.</p>'}
      </div>`;

    document.getElementById('izlenecek').onclick = async () => {
      if (!girisIste()) return;
      try { const r = await api(`/api/filmler/${id}/izlenecek`, { method: 'POST' });
        bildir(r.Listede ? 'İzleneceklere eklendi.' : 'İzleneceklerden çıkarıldı.'); yonlendir(); } catch (e) { hataGoster(e); }
    };
    document.getElementById('listeSec')?.addEventListener('change', async (e) => {
      if (!e.target.value) return;
      try { await api(`/api/listeler/${e.target.value}/filmler`, { method: 'POST', body: { filmId: Number(id) } });
        bildir('Film listeye eklendi.'); } catch (err) { hataGoster(err); }
      e.target.value = '';
    });
    document.getElementById('gunlukForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await api(`/api/filmler/${id}/gunluk`, { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
        bildir('Günlüğe kaydedildi.'); yonlendir(); } catch (err) { hataGoster(err); }
    });
    $app.querySelectorAll('[data-begen]').forEach((b) => { b.onclick = async () => {
      if (!girisIste()) return;
      try { await api(`/api/gunluk/${b.dataset.begen}/begeni`, { method: 'POST' }); yonlendir(); } catch (e) { hataGoster(e); }
    }; });
    $app.querySelectorAll('[data-sil]').forEach((b) => { b.onclick = async () => {
      if (!confirm('Bu kayıt silinsin mi?')) return;
      try { await api(`/api/gunluk/${b.dataset.sil}`, { method: 'DELETE' }); bildir('Kayıt silindi.'); yonlendir(); } catch (e) { hataGoster(e); }
    }; });
  },

  async listeler() {
    const listeler = await api('/api/listeler');
    $app.innerHTML = `
      <h1>Film listeleri</h1>
      ${ben ? `
      <details class="kart" style="margin-bottom:1rem"><summary>+ Yeni liste oluştur</summary>
        <form class="form" id="listeForm" style="margin-top:.8rem">
          <label>Liste adı <input name="listeAdi" required maxlength="100"></label>
          <label>Açıklama <textarea name="aciklama" maxlength="500"></textarea></label>
          <label class="yan"><input type="checkbox" name="herkeseAcik" checked> Herkese açık</label>
          <div><button>Oluştur</button></div>
        </form></details>` : ''}
      <div class="izgara">
        ${listeler.map((l) => `
          <a class="kart" href="#/liste/${l.ListeID}">
            <h3>${esc(l.ListeAdi)} ${l.HerkeseAcikMi ? '' : '🔒'}</h3>
            <div class="soluk">${esc(l.KullaniciAdi)} · ${l.FilmSayisi} film</div>
            <p style="margin:.4rem 0 0">${esc(l.Aciklama || '')}</p>
          </a>`).join('') || '<p class="soluk">Henüz liste yok.</p>'}
      </div>`;
    document.getElementById('listeForm')?.addEventListener('submit', async (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      try { const l = await api('/api/listeler', { method: 'POST',
        body: { listeAdi: fd.get('listeAdi'), aciklama: fd.get('aciklama'), herkeseAcik: fd.get('herkeseAcik') === 'on' } });
      location.hash = `#/liste/${l.ListeID}`; } catch (err) { hataGoster(err); }
    });
  },

  async liste([id]) {
    const l = await api(`/api/listeler/${id}`);
    const sahibim = ben && ben.KullaniciID === l.KullaniciID;
    $app.innerHTML = `
      <h1>${esc(l.ListeAdi)} ${l.HerkeseAcikMi ? '' : '🔒'}</h1>
      <p class="soluk">${esc(l.KullaniciAdi)} tarafından · ${tarih(l.OlusturmaTarihi)}</p>
      <p>${esc(l.Aciklama || '')}</p>
      <table class="liste-tablo"><thead><tr><th>#</th><th>Film</th><th>Yıl</th><th></th></tr></thead><tbody>
        ${l.filmler.map((f) => `<tr><td>${f.SiraNo ?? ''}</td><td><a href="#/film/${f.FilmID}">${esc(f.Baslik)}</a></td>
          <td>${f.VizyonYili}</td><td>${sahibim ? `<button class="ikincil" data-cikar="${f.FilmID}">Çıkar</button>` : ''}</td></tr>`).join('')
          || '<tr><td colspan="4" class="soluk">Liste boş. Film sayfasından “Listeye ekle” ile film ekleyebilirsiniz.</td></tr>'}
      </tbody></table>
      ${sahibim ? '<p><button class="tehlike" id="listeSil">Listeyi sil</button></p>' : ''}`;
    $app.querySelectorAll('[data-cikar]').forEach((b) => { b.onclick = async () => {
      try { await api(`/api/listeler/${id}/filmler/${b.dataset.cikar}`, { method: 'DELETE' }); yonlendir(); } catch (e) { hataGoster(e); }
    }; });
    document.getElementById('listeSil')?.addEventListener('click', async () => {
      if (!confirm('Liste kalıcı olarak silinsin mi?')) return;
      try { await api(`/api/listeler/${id}`, { method: 'DELETE' }); location.hash = '#/listeler'; } catch (e) { hataGoster(e); }
    });
  },

  async testler() {
    const testler = await api('/api/testler');
    const turAd = { GenelQuiz: 'Genel quiz', EnIyiFilm: 'En iyi film', Oyuncu5Yapim: 'Oyuncunun 5 yapımı' };
    $app.innerHTML = `
      <div class="satir" style="justify-content:space-between"><h1>Sinema testleri</h1>
        <a href="#/test-oner"><button>+ Test öner</button></a></div>
      <div class="izgara">
        ${testler.map((t) => `
          <a class="kart" href="#/test/${t.TestID}">
            <h3>${esc(t.Baslik)}</h3>
            <div class="soluk">${turAd[t.TestTuru] || esc(t.TestTuru)} · ${t.SoruSayisi} soru</div>
            <div class="soluk">Hazırlayan: ${esc(t.Olusturan)}</div>
            ${t.EnYuksekPuan != null ? `<div class="puan">En yüksek: ${t.EnYuksekPuan}</div>` : ''}
          </a>`).join('') || '<p class="soluk">Yayında test yok.</p>'}
      </div>`;
  },

  async test([id]) {
    const t = await api(`/api/testler/${id}`);
    $app.innerHTML = `
      <h1>${esc(t.Baslik)}</h1>
      ${t.sorular.length ? `
      <form id="testForm">
        ${t.sorular.map((s, i) => `
          <div class="soru kart">
            <strong>${i + 1}. ${esc(s.SoruMetni)}</strong>
            <div class="secenekler">
              ${['A', 'B', 'C', 'D'].map((h) => `
                <label class="secenek" data-soru="${s.SoruID}" data-harf="${h}">
                  <input type="radio" name="${s.SoruID}" value="${h}" required> ${h}) ${esc(s['Secenek' + h])}
                </label>`).join('')}
            </div>
          </div>`).join('')}
        <button>Cevapları gönder</button>
      </form>
      <div id="sonuc"></div>` : '<p class="soluk">Bu testte henüz soru yok.</p>'}
      <h2>Skor tablosu</h2>
      <table class="liste-tablo"><thead><tr><th>Kullanıcı</th><th>Puan</th><th>Tarih</th></tr></thead><tbody>
        ${t.skorlar.map((s) => `<tr><td>${esc(s.KullaniciAdi)}</td><td class="puan">${s.Puan}</td><td>${tarih(s.TamamlanmaTarihi)}</td></tr>`).join('')
          || '<tr><td colspan="3" class="soluk">Henüz skor yok.</td></tr>'}
      </tbody></table>`;
    document.getElementById('testForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      const cevaplar = Object.fromEntries(new FormData(e.target));
      try {
        const r = await api(`/api/testler/${id}/coz`, { method: 'POST', body: { cevaplar } });
        $app.querySelectorAll('.secenek').forEach((el) => {
          const dogru = r.dogrular[el.dataset.soru];
          if (el.dataset.harf === dogru) el.classList.add('dogru');
          else if (cevaplar[el.dataset.soru] === el.dataset.harf) el.classList.add('yanlis');
        });
        e.target.querySelector('button').disabled = true;
        document.getElementById('sonuc').innerHTML = `<div class="sonuc">Puanınız: <span class="puan">${r.puan}</span>
          <span class="soluk">(${r.dogruSayisi}/${r.toplam} doğru)</span></div>
          <p class="soluk">${r.kaydedildi ? 'Skorunuz kaydedildi.' : 'Skorun kaydedilmesi için giriş yapmalısınız.'}</p>
          <button class="ikincil" onclick="yonlendir()">Tekrar çöz</button>`;
      } catch (err) { hataGoster(err); }
    });
  },

  async 'test-oner'() {
    if (!girisIste()) return;
    $app.innerHTML = `
      <h1>Test öner</h1>
      <p class="soluk">Önerdiğiniz test yönetici onayından sonra yayına alınır.</p>
      <form class="form" id="onerForm" style="max-width:700px">
        <label>Başlık <input name="baslik" required maxlength="150"></label>
        <label>Test türü <select name="testTuru">
          <option value="GenelQuiz">Genel quiz</option><option value="EnIyiFilm">En iyi film</option>
          <option value="Oyuncu5Yapim">Oyuncunun 5 yapımı</option></select></label>
        <div id="sorular"></div>
        <div class="satir"><button type="button" class="ikincil" id="soruEkle">+ Soru ekle</button><button>Öneriyi gönder</button></div>
      </form>`;
    const kap = document.getElementById('sorular');
    const soruEkle = () => {
      const n = kap.children.length + 1;
      kap.insertAdjacentHTML('beforeend', `
        <fieldset class="kart form" data-soru style="max-width:none">
          <legend>Soru ${n}</legend>
          <label>Soru metni <input data-k="soruMetni" maxlength="400"></label>
          ${['a', 'b', 'c', 'd'].map((h) => `<label>${h.toUpperCase()} şıkkı <input data-k="${h}" maxlength="150"></label>`).join('')}
          <label>Doğru cevap <select data-k="dogru"><option>A</option><option>B</option><option>C</option><option>D</option></select></label>
        </fieldset>`);
    };
    soruEkle();
    document.getElementById('soruEkle').onclick = soruEkle;
    document.getElementById('onerForm').addEventListener('submit', async (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const sorular = [...kap.querySelectorAll('[data-soru]')].map((fs) =>
        Object.fromEntries([...fs.querySelectorAll('[data-k]')].map((i) => [i.dataset.k, i.value.trim()])));
      try {
        const r = await api('/api/testler', { method: 'POST', body: { baslik: fd.get('baslik'), testTuru: fd.get('testTuru'), sorular } });
        bildir(`Öneriniz gönderildi (${r.soruSayisi} soru). Onay bekleniyor.`); location.hash = '#/testler';
      } catch (err) { hataGoster(err); }
    });
  },

  async profil() {
    if (!girisIste()) return;
    const p = await api('/api/profil');
    $app.innerHTML = `
      <h1>${esc(p.kullanici.KullaniciAdi)}</h1>
      <p class="soluk">${esc(p.kullanici.Eposta || '')} ${esc(p.kullanici.TelefonNo || '')} · ${p.kullanici.Rol}</p>
      <h2>İzleme günlüğüm (${p.gunluk.length})</h2>
      <table class="liste-tablo"><thead><tr><th>Tarih</th><th>Film</th><th>Puan</th><th>İnceleme</th></tr></thead><tbody>
        ${p.gunluk.map((g) => `<tr><td>${tarih(g.IzlenmeTarihi)}</td><td><a href="#/film/${g.FilmID}">${esc(g.Baslik)}</a></td>
          <td class="puan">${yildiz(g.Puan)}</td><td class="soluk">${esc((g.IncelemeMetni || '').slice(0, 80))}</td></tr>`).join('')
          || '<tr><td colspan="4" class="soluk">Henüz kayıt yok.</td></tr>'}
      </tbody></table>
      <h2>İzleneceklerim (${p.izlenecekler.length})</h2>
      <p>${p.izlenecekler.map((f) => `<a class="etiket" href="#/film/${f.FilmID}">${esc(f.Baslik)} (${f.VizyonYili})</a>`).join('') || '<span class="soluk">Boş.</span>'}</p>
      <h2>Listelerim</h2>
      <p>${p.listeler.map((l) => `<a class="etiket" href="#/liste/${l.ListeID}">${esc(l.ListeAdi)}${l.HerkeseAcikMi ? '' : ' 🔒'}</a>`).join('') || '<span class="soluk">Liste yok.</span>'}</p>
      <h2>Test skorlarım</h2>
      <table class="liste-tablo"><tbody>
        ${p.skorlar.map((s) => `<tr><td><a href="#/test/${s.TestID}">${esc(s.Baslik)}</a></td><td class="puan">${s.Puan}</td><td>${tarih(s.TamamlanmaTarihi)}</td></tr>`).join('')
          || '<tr><td class="soluk">Henüz test çözülmedi.</td></tr>'}
      </tbody></table>`;
  },

  async admin() {
    if (!girisIste()) return;
    const testler = await api('/api/admin/testler');
    $app.innerHTML = `
      <h1>Yönetim · Test önerileri</h1>
      <table class="liste-tablo"><thead><tr><th>Başlık</th><th>Öneren</th><th>Soru</th><th>Durum</th><th></th></tr></thead><tbody>
        ${testler.map((t) => `<tr>
          <td><a href="#/test/${t.TestID}">${esc(t.Baslik)}</a></td><td>${esc(t.Olusturan)}</td><td>${t.SoruSayisi}</td>
          <td class="durum-${t.Durum}">${t.Durum}</td>
          <td class="satir">${t.Durum !== 'Yayinda' ? `<button data-karar="Yayinda" data-id="${t.TestID}">Yayına al</button>` : ''}
            ${t.Durum !== 'Reddedildi' ? `<button class="ikincil" data-karar="Reddedildi" data-id="${t.TestID}">Reddet</button>` : ''}</td>
        </tr>`).join('')}
      </tbody></table>`;
    $app.querySelectorAll('[data-karar]').forEach((b) => { b.onclick = async () => {
      try { await api(`/api/admin/testler/${b.dataset.id}/karar`, { method: 'POST', body: { durum: b.dataset.karar } });
        bildir('Test durumu güncellendi.'); yonlendir(); } catch (e) { hataGoster(e); }
    }; });
  },

  async 'film-ekle'() {
    if (!girisIste()) return;
    const turler = await api('/api/turler');
    $app.innerHTML = `
      <h1>Film ekle</h1>
      <form class="form" id="filmForm">
        <label>Başlık <input name="baslik" required maxlength="150"></label>
        <label>Orijinal başlık <input name="orijinalBaslik" maxlength="150"></label>
        <div class="satir">
          <label>Vizyon yılı <input name="vizyonYili" type="number" min="1888" max="2100" required></label>
          <label>Süre (dk) <input name="sureDakika" type="number" min="1"></label>
        </div>
        <label>Özet <textarea name="ozet"></textarea></label>
        <div class="satir">${turler.map((t) => `<label class="yan"><input type="checkbox" name="tur" value="${t.TurID}"> ${esc(t.TurAdi)}</label>`).join('')}</div>
        <div><button>Kaydet</button></div>
      </form>`;
    document.getElementById('filmForm').addEventListener('submit', async (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const body = Object.fromEntries(fd); body.turIdleri = fd.getAll('tur');
      try { const r = await api('/api/admin/filmler', { method: 'POST', body }); location.hash = `#/film/${r.FilmID}`; }
      catch (err) { hataGoster(err); }
    });
  },

  async giris() {
    $app.innerHTML = `
      <h1>Giriş yap</h1>
      <form class="form" id="girisForm">
        <label>Kullanıcı adı <input name="kullaniciAdi" required autocomplete="username"></label>
        <label>Şifre <input name="sifre" type="password" required autocomplete="current-password"></label>
        <div><button>Giriş</button></div>
        <p class="soluk">Hesabınız yok mu? <a href="#/kayit">Kayıt olun</a>.</p>
      </form>`;
    document.getElementById('girisForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try { ben = await api('/api/giris', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
        oturumCiz(); bildir(`Hoş geldin, ${ben.KullaniciAdi}!`); location.hash = '#/filmler'; } catch (err) { hataGoster(err); }
    });
  },

  async kayit() {
    $app.innerHTML = `
      <h1>Kayıt ol</h1>
      <form class="form" id="kayitForm">
        <label>Kullanıcı adı <input name="kullaniciAdi" required maxlength="50"></label>
        <label>E-posta <input name="eposta" type="email" maxlength="100"></label>
        <label>Telefon <input name="telefon" maxlength="15" placeholder="05xx…"></label>
        <label>Şifre <input name="sifre" type="password" required minlength="4" autocomplete="new-password"></label>
        <p class="soluk">E-posta veya telefondan en az birini girin.</p>
        <div><button>Kayıt ol</button></div>
      </form>`;
    document.getElementById('kayitForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try { ben = await api('/api/kayit', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
        oturumCiz(); bildir('Hesabınız oluşturuldu.'); location.hash = '#/filmler'; } catch (err) { hataGoster(err); }
    });
  },
};

// ---------- yönlendirme ----------
async function yonlendir() {
  const [yol, sorgu] = (location.hash.slice(2) || 'filmler').split('?');
  const [ad, ...args] = yol.split('/');
  const sayfa = sayfalar[ad] || sayfalar.filmler;
  document.querySelectorAll('nav a').forEach((a) => a.classList.toggle('aktif', a.getAttribute('href') === `#/${ad}`));
  try {
    await sayfa(args, new URLSearchParams(sorgu || ''));
  } catch (e) {
    $app.innerHTML = `<h1>Bir sorun oluştu</h1><p>${esc(e.message)}</p>${e.veri?.ayrinti ? `<pre class="kart">${esc(e.veri.ayrinti)}</pre>` : ''}`;
  }
  window.scrollTo(0, 0);
}
window.yonlendir = yonlendir;
window.addEventListener('hashchange', yonlendir);

(async () => {
  try {
    await api('/api/saglik');
  } catch (e) {
    const el = document.getElementById('baglanti');
    el.hidden = false;
    el.innerHTML = `⚠ Veri tabanına bağlanılamadı: <code>${esc(e.veri?.ayrinti || e.message)}</code> — terminalde <code>npm run test-db</code> çalıştırıp README'deki adımları kontrol edin.`;
  }
  try { ben = await api('/api/ben'); } catch (_) { ben = null; }
  oturumCiz();
  yonlendir();
})();
