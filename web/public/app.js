// Cinelog – tek sayfalık arayüz (framework yok, saf JavaScript)
const $app = document.getElementById('app');
let ben = null;
let aktifTemizle = null;

// ---------- yardımcılar ----------
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tarih = (d) => (d ? new Date(d).toLocaleDateString('tr-TR') : '');
const tarihInput = (d) => (d ? String(d).slice(0, 10) : '');
const bugun = () => new Date().toISOString().slice(0, 10);
const yildiz = (p) => (p == null ? '–' : `★ ${Number(p).toFixed(1)}`);
const bas = (s) => esc((s || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase());
const turEtiket = { GenelQuiz: 'Genel quiz', EnIyiFilm: 'En iyi film', Oyuncu5Yapim: 'Oyuncunun 5 yapımı' };

function sureFormat(sn) {
  if (sn == null || !Number.isFinite(Number(sn))) return '–';
  const s = Math.max(0, Math.round(Number(sn)));
  if (s < 60) return `${s} sn`;
  const dk = Math.floor(s / 60);
  const kal = s % 60;
  return `${dk} dk ${String(kal).padStart(2, '0')} sn`;
}

function saatFormat(sn) {
  const s = Math.max(0, Math.round(Number(sn) || 0));
  const dk = Math.floor(s / 60);
  const kal = s % 60;
  return `${String(dk).padStart(2, '0')}:${String(kal).padStart(2, '0')}`;
}

function kisiAvatar(k, sinif = '') {
  const ad = k?.AdSoyad || k?.ad || '?';
  const url = k?.FotoURL || k?.gorsel;
  if (!url) return `<span class="avatar ${sinif}">${bas(ad)}</span>`;
  return `<span class="avatar ${sinif}"><img src="${esc(url)}" alt="${esc(ad)}" loading="lazy" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span hidden>${bas(ad)}</span></span>`;
}

const YILDIZ_SVG = `<svg viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><path d="M12 2.4l2.92 5.92 6.53.95-4.72 4.6 1.11 6.5L12 17.3l-5.84 3.07 1.11-6.5-4.72-4.6 6.53-.95L12 2.4z"/></svg>`;

function yildizGoruntu(puan) {
  if (puan == null) return '<span class="soluk">Puansız</span>';
  const p = Number(puan);
  const yildizlar = [1, 2, 3, 4, 5].map((i) => {
    const oran = p >= i ? 100 : p >= i - 0.5 ? 50 : 0;
    return `<span class="yildiz-kutu"><span class="yildiz-bos">${YILDIZ_SVG}</span><span class="yildiz-dolu" style="width:${oran}%">${YILDIZ_SVG}</span></span>`;
  }).join('');
  return `<span class="yildiz-mini" title="${p.toFixed(1)} / 5.0">${yildizlar}</span>`;
}

function yildizSeciciHtml(name = 'puan', baslangic = null, ekstraSinif = '') {
  const deger = baslangic != null && baslangic !== '' ? Number(baslangic).toFixed(1) : '';
  const kutular = [1, 2, 3, 4, 5].map((i) => `
    <span class="yildiz-kutu">
      <span class="yildiz-bos">${YILDIZ_SVG}</span>
      <span class="yildiz-dolu">${YILDIZ_SVG}</span>
      <span class="yildiz-yarim sol" data-deger="${(i - 0.5).toFixed(1)}" title="${(i - 0.5).toFixed(1)} yıldız"></span>
      <span class="yildiz-yarim sag" data-deger="${i.toFixed(1)}" title="${i.toFixed(1)} yıldız"></span>
    </span>`).join('');
  return `
    <div class="yildiz-secici ${ekstraSinif} ${deger ? 'secili' : ''}" data-yildiz-secici>
      <input type="hidden" name="${esc(name)}" value="${esc(deger)}">
      <div class="yildiz-grup">${kutular}</div>
      <span class="yildiz-metin ${deger ? '' : 'bos'}" data-yildiz-metin>${deger ? `${deger} / 5.0` : 'Puansız'}</span>
      <button type="button" class="ikincil kucuk" data-yildiz-temizle ${deger ? '' : 'hidden'}>Temizle</button>
    </div>`;
}

function yildizSeciciBagla(kok = $app) {
  kok.querySelectorAll('[data-yildiz-secici]').forEach((wrap) => {
    const input = wrap.querySelector('input[type="hidden"]');
    const metin = wrap.querySelector('[data-yildiz-metin]');
    const temizle = wrap.querySelector('[data-yildiz-temizle]');
    const dolular = [...wrap.querySelectorAll('.yildiz-dolu')];

    const ciz = (val, onizleme = false) => {
      const n = val ? Number(val) : 0;
      dolular.forEach((d, idx) => {
        const yildizNo = idx + 1;
        d.style.width = n >= yildizNo ? '100%' : n >= yildizNo - 0.5 ? '50%' : '0%';
      });
      wrap.classList.toggle('secili', Boolean(input.value));
      wrap.classList.toggle('onizleme', onizleme);
      const goster = val ? Number(val).toFixed(1) : '';
      metin.textContent = goster ? `${goster} / 5.0` : 'Puansız';
      metin.classList.toggle('bos', !goster);
      temizle.hidden = !input.value;
    };

    ciz(input.value, false);

    wrap.querySelectorAll('.yildiz-yarim').forEach((bolge) => {
      bolge.addEventListener('mouseenter', () => ciz(bolge.dataset.deger, true));
      bolge.addEventListener('click', () => {
        input.value = input.value === bolge.dataset.deger ? '' : bolge.dataset.deger;
        ciz(input.value, false);
      });
    });

    wrap.querySelector('.yildiz-grup').addEventListener('mouseleave', () => ciz(input.value, false));
    temizle.addEventListener('click', () => {
      input.value = '';
      ciz('', false);
    });
  });
}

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

function afis(f, ekstra = '') {
  if (!f.AfisURL) return `<div class="afis"><span>${bas(f.Baslik)}</span>${ekstra}</div>`;
  return `<div class="afis"><img src="${esc(f.AfisURL)}" alt="${esc(f.Baslik)}" loading="lazy" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span hidden>${bas(f.Baslik)}</span>${ekstra}</div>`;
}

function oyFormat(n) {
  const s = Number(n);
  if (!Number.isFinite(s) || s <= 0) return '';
  if (s >= 1_000_000) return `${(s / 1_000_000).toFixed(1).replace('.', ',')}M oy`;
  if (s >= 1_000) return `${Math.round(s / 1_000)}B oy`;
  return `${s} oy`;
}

function afisPuanRozeti(f) {
  if (f.ImdbPuani != null) {
    return `<span class="afis-puan-rozet imdb-kose" title="IMDb Puanı"><span class="imdb-mini-etiket">IMDb</span> ${Number(f.ImdbPuani).toFixed(1)}</span>`;
  }
  if (f.OrtalamaPuan != null) {
    return `<span class="afis-puan-rozet">${yildiz(f.OrtalamaPuan)}</span>`;
  }
  return '';
}

function mcRenkSinif(p) {
  const n = Number(p);
  if (n >= 61) return 'mc-yesil';
  if (n >= 40) return 'mc-sari';
  return 'mc-kirmizi';
}

function platformMiniRozetlerHtml(f) {
  const parcalar = [];
  if (f.ImdbPuani != null) {
    parcalar.push(`<span class="plat-mini imdb" title="IMDb Puanı"><strong>IMDb</strong> ${Number(f.ImdbPuani).toFixed(1)}</span>`);
  }
  if (f.LetterboxdPuani != null) {
    parcalar.push(`<span class="plat-mini lb" title="Letterboxd Puanı"><strong>LB</strong> ${Number(f.LetterboxdPuani).toFixed(2)}</span>`);
  }
  if (f.RottenTomatoesPuani != null) {
    parcalar.push(`<span class="plat-mini rt" title="Rotten Tomatoes Tomatometer">🍅 %${f.RottenTomatoesPuani}</span>`);
  }
  if (f.MetacriticPuani != null) {
    parcalar.push(`<span class="plat-mini mc ${mcRenkSinif(f.MetacriticPuani)}" title="Metacritic Metascore"><strong>MC</strong> ${f.MetacriticPuani}</span>`);
  }
  return parcalar.join('');
}

function kisaListeAdi(ad) {
  return String(ad || '')
    .replace(/^BFI Sight & Sound\s*[—-].*$/i, 'BFI Sight & Sound Top 100')
    .replace(/^AFI Top 100\s*[—-].*$/i, 'AFI Top 100')
    .replace(/^Rotten Tomatoes\s*[—-].*$/i, 'Rotten Tomatoes Top 100')
    .replace(/^Metacritic\s*[—-].*$/i, 'Metacritic Top 100')
    .replace(/^Letterboxd Official Top 100$/i, 'Letterboxd Top 100');
}

function platformDetayPanelHtml(f) {
  const kartlar = [];
  if (f.ImdbPuani != null) {
    kartlar.push(`
      <div class="plat-kart imdb">
        <div class="plat-ust"><span class="plat-logo imdb">IMDb</span><span class="plat-olcek">/ 10</span></div>
        <div class="plat-deger">${Number(f.ImdbPuani).toFixed(1)}</div>
        <div class="plat-alt">${esc(oyFormat(f.ImdbOySayisi) || 'Resmi IMDb puanı')}</div>
      </div>`);
  }
  if (f.LetterboxdPuani != null) {
    kartlar.push(`
      <div class="plat-kart lb">
        <div class="plat-ust"><span class="plat-logo lb"><span class="lb-noktalar"><i></i><i></i><i></i></span>Letterboxd</span><span class="plat-olcek">/ 5.0</span></div>
        <div class="plat-deger">${Number(f.LetterboxdPuani).toFixed(2)}</div>
        <div class="plat-alt">Sinefil topluluk ortalaması</div>
      </div>`);
  }
  if (f.RottenTomatoesPuani != null) {
    const rt = Number(f.RottenTomatoesPuani);
    kartlar.push(`
      <div class="plat-kart rt">
        <div class="plat-ust"><span class="plat-logo rt">🍅 Rotten Tomatoes</span></div>
        <div class="plat-deger">%${rt}</div>
        <div class="plat-alt">${rt >= 75 ? 'Eleştirmen Onaylı (Certified Fresh)' : rt >= 60 ? 'Olumlu (Fresh)' : 'Karışık (Rotten)'}</div>
      </div>`);
  }
  if (f.MetacriticPuani != null) {
    const mc = Number(f.MetacriticPuani);
    kartlar.push(`
      <div class="plat-kart mc">
        <div class="plat-ust"><span class="plat-logo mc">Metacritic</span><span class="plat-olcek">/ 100</span></div>
        <div class="plat-deger-satir"><span class="mc-kutu ${mcRenkSinif(mc)}">${mc}</span><span class="plat-alt-yan">${mc >= 81 ? 'Evrensel Beğeni' : mc >= 61 ? 'Genel Beğeni' : 'Karışık Eleştiri'}</span></div>
      </div>`);
  }
  kartlar.push(`
    <div class="plat-kart cinelog">
      <div class="plat-ust"><span class="plat-logo cinelog">Cinelog</span><span class="plat-olcek">/ 5.0</span></div>
      <div class="plat-deger-satir">
        <span class="plat-deger" style="font-size:1.3rem">${f.OrtalamaPuan != null ? Number(f.OrtalamaPuan).toFixed(1) : '–'}</span>
        ${yildizGoruntu(f.OrtalamaPuan)}
      </div>
      <div class="plat-alt">${f.KayitSayisi} üye değerlendirmesi</div>
    </div>`);

  const siralamalar = (f.siralamalar || []).map((s) =>
    `<a href="#/liste/${s.ListeID}" class="siralama-hap" title="${esc(s.ListeAdi)} listesinde #${s.SiraNo}. sırada">🏆 ${esc(kisaListeAdi(s.ListeAdi))} <strong>#${s.SiraNo}</strong></a>`
  ).join('');

  return `
    <div class="platform-puan-seridi">${kartlar.join('')}</div>
    ${siralamalar ? `<div class="siralama-kusagi">${siralamalar}</div>` : ''}`;
}

function gunlukSatirHtml(g, silButonu = false) {
  const turler = (g.Turler || '').split(',').map((s) => s.trim()).filter(Boolean);
  const altMeta = [
    g.OrijinalBaslik && g.OrijinalBaslik !== g.Baslik ? g.OrijinalBaslik : '',
    g.VizyonYili,
    g.SureDakika ? `${g.SureDakika} dk` : '',
  ].filter(Boolean).join(' · ');

  return `
    <article class="gunluk-satir">
      <a href="#/film/${g.FilmID}">
        ${afis(g, g.Puan != null ? `<span class="afis-puan-rozet">${yildiz(g.Puan)}</span>` : '')}
      </a>
      <div class="gunluk-govde">
        <div class="satir" style="justify-content:space-between;align-items:flex-start;gap:.75rem">
          <div>
            <a href="#/film/${g.FilmID}" class="gunluk-baslik">${esc(g.Baslik)}</a>
            <div class="soluk" style="font-size:.86rem;margin-top:.2rem">${esc(altMeta)}</div>
          </div>
          <div class="satir">
            <span class="etiket" style="margin:0">📅 ${tarih(g.IzlenmeTarihi)}</span>
            ${silButonu ? `<button type="button" class="ikincil kucuk" data-gunluk-sil="${g.GunlukID}">Sil</button>` : ''}
          </div>
        </div>
        <div class="satir" style="gap:.5rem">
          <div class="gunluk-puan-satir">
            ${yildizGoruntu(g.Puan)}
            ${g.Puan != null ? `<span class="puan">${Number(g.Puan).toFixed(1)} / 5.0</span>` : ''}
          </div>
          ${turler.map((t) => `<span class="etiket" style="margin:0">${esc(t)}</span>`).join('')}
        </div>
        ${g.IncelemeMetni
          ? `<p class="gunluk-inceleme">${esc(g.IncelemeMetni)}</p>`
          : '<p class="soluk" style="margin:0;font-size:.88rem">İnceleme notu eklenmemiş.</p>'}
      </div>
    </article>`;
}

function sekmeBagla(kok, varsayilan) {
  const butonlar = [...kok.querySelectorAll('[data-sekme-btn]')];
  const paneller = [...kok.querySelectorAll('[data-sekme-panel]')];
  const sec = (ad) => {
    butonlar.forEach((b) => b.classList.toggle('aktif', b.dataset.sekmeBtn === ad));
    paneller.forEach((p) => { p.hidden = p.dataset.sekmePanel !== ad; });
  };
  butonlar.forEach((b) => b.addEventListener('click', () => sec(b.dataset.sekmeBtn)));
  sec(varsayilan);
}

function filmFormHtml(turler, film = null, seciliTurIdleri = []) {
  const seciliSet = new Set(seciliTurIdleri.map(Number));
  return `
    <form class="form kart" id="filmForm" style="max-width:660px;padding:1.4rem">
      <label>Başlık <input name="baslik" required maxlength="150" value="${esc(film?.Baslik || '')}"></label>
      <label>Orijinal başlık <input name="orijinalBaslik" maxlength="150" value="${esc(film?.OrijinalBaslik || '')}"></label>
      <div class="satir">
        <label>Vizyon yılı <input name="vizyonYili" type="number" min="1888" max="2100" required value="${esc(film?.VizyonYili || '')}"></label>
        <label>Süre (dk) <input name="sureDakika" type="number" min="1" value="${esc(film?.SureDakika || '')}"></label>
      </div>
      <div class="satir">
        <label style="flex:1;min-width:120px">IMDb (/10) <input name="imdbPuani" type="number" step="0.1" min="0" max="10" placeholder="8.8" value="${esc(film?.ImdbPuani ?? '')}"></label>
        <label style="flex:1;min-width:120px">Letterboxd (/5) <input name="letterboxdPuani" type="number" step="0.01" min="0" max="5" placeholder="4.35" value="${esc(film?.LetterboxdPuani ?? '')}"></label>
        <label style="flex:1;min-width:120px">Rotten Tomatoes (%) <input name="rottenTomatoesPuani" type="number" min="0" max="100" placeholder="94" value="${esc(film?.RottenTomatoesPuani ?? '')}"></label>
        <label style="flex:1;min-width:120px">Metacritic (/100) <input name="metacriticPuani" type="number" min="0" max="100" placeholder="88" value="${esc(film?.MetacriticPuani ?? '')}"></label>
      </div>
      <label>Afiş URL (isteğe bağlı) <input name="afisUrl" maxlength="300" placeholder="https://… veya /img/afis.jpg" value="${esc(film?.AfisURL || '')}"></label>
      <label>Özet <textarea name="ozet">${esc(film?.Ozet || '')}</textarea></label>
      <div>
        <div class="soluk" style="font-size:.88rem;margin-bottom:.4rem">Türler</div>
        <div class="satir">${turler.map((t) => `<label class="yan"><input type="checkbox" name="tur" value="${t.TurID}" ${seciliSet.has(t.TurID) ? 'checked' : ''}> ${esc(t.TurAdi)}</label>`).join('')}</div>
      </div>
      <div class="satir">
        <button>Kaydet</button>
        <a href="${film ? `#/film/${film.FilmID}` : '#/filmler'}"><button type="button" class="ikincil">Vazgeç</button></a>
      </div>
    </form>`;
}

// ---------- oturum çubuğu ----------
function oturumCiz() {
  const el = document.getElementById('oturum');
  el.innerHTML = ben
    ? `<a href="#/profil" class="kullanici-rozet"><span class="avatar">${bas(ben.KullaniciAdi)}</span><span>${esc(ben.KullaniciAdi)}</span></a><button class="ikincil kucuk" id="cikis">Çıkış</button>`
    : `<a href="#/giris">Giriş yap</a><a href="#/kayit"><button class="kucuk">Kayıt ol</button></a>`;
  document.querySelector('[data-admin]').hidden = ben?.Rol !== 'Admin';
  document.querySelector('[data-giris]').hidden = !ben;
  document.getElementById('cikis')?.addEventListener('click', async () => {
    await api('/api/cikis', { method: 'POST' }); ben = null; oturumCiz(); location.hash = '#/filmler';
  });
}

// ---------- sayfalar ----------
const sayfalar = {
  async filmler(_, params) {
    const ara = params.get('ara') || '';
    const tur = params.get('tur') || '';
    const sirala = params.get('sirala') || 'imdb';
    const [turler, filmler] = await Promise.all([
      api('/api/turler'),
      api(`/api/filmler?ara=${encodeURIComponent(ara)}&tur=${encodeURIComponent(tur)}&sirala=${encodeURIComponent(sirala)}`),
    ]);
    const toplamKayit = filmler.reduce((t, f) => t + (f.KayitSayisi || 0), 0);

    $app.innerHTML = `
      <section class="vitrin">
        <div>
          <h1>Sinema Günlüğün</h1>
          <p>İzlediğin filmleri puanla, incelemelerini paylaş, kendi listelerini kur, bilgi testleri ve turnuva oyunlarında yarış.</p>
        </div>
        <div class="vitrin-istat">
          <div><strong>${filmler.length}</strong><span>Film</span></div>
          <div><strong>${toplamKayit}</strong><span>İnceleme</span></div>
          <div><strong>${turler.length}</strong><span>Tür</span></div>
        </div>
      </section>

      <form class="arac" id="filtre">
        <input name="ara" placeholder="Film veya orijinal ad ara…" value="${esc(ara)}" style="flex:1;min-width:210px">
        <select name="tur"><option value="">Tüm türler</option>
          ${turler.map((t) => `<option value="${t.TurID}" ${String(t.TurID) === tur ? 'selected' : ''}>${esc(t.TurAdi)}</option>`).join('')}
        </select>
        <select name="sirala">
          <option value="imdb" ${sirala === 'imdb' ? 'selected' : ''}>IMDb puanı (Yüksek → Düşük)</option>
          <option value="puan" ${sirala === 'puan' ? 'selected' : ''}>Cinelog puanı (Yüksek → Düşük)</option>
          <option value="populer" ${sirala === 'populer' ? 'selected' : ''}>En çok incelenen</option>
          <option value="yeni" ${sirala === 'yeni' ? 'selected' : ''}>Vizyon yılı (En yeni)</option>
          <option value="eski" ${sirala === 'eski' ? 'selected' : ''}>Vizyon yılı (En eski)</option>
          <option value="ad" ${sirala === 'ad' ? 'selected' : ''}>Ada göre (A–Z)</option>
        </select>
        <button>Ara</button>
        ${ben?.Rol === 'Admin' ? '<a href="#/film-ekle"><button type="button" class="ikincil">+ Film ekle</button></a>' : ''}
      </form>

      <div class="tur-seridi">
        <a class="hap ${!tur ? 'aktif' : ''}" href="#/filmler?ara=${encodeURIComponent(ara)}&sirala=${encodeURIComponent(sirala)}">Tümü</a>
        ${turler.map((t) => `<a class="hap ${String(t.TurID) === tur ? 'aktif' : ''}" href="#/filmler?ara=${encodeURIComponent(ara)}&tur=${t.TurID}&sirala=${encodeURIComponent(sirala)}">${esc(t.TurAdi)}</a>`).join('')}
      </div>

      ${filmler.length ? '' : '<p class="soluk">Aradığınız kriterde film bulunamadı.</p>'}
      <div class="izgara">
        ${filmler.map((f) => `
          <a class="film-kart" href="#/film/${f.FilmID}">
            ${afis(f, afisPuanRozeti(f))}
            <h3 title="${esc(f.Baslik)}">${esc(f.Baslik)}</h3>
            <div class="film-meta">
              <span>${f.VizyonYili}${f.SureDakika ? ` · ${f.SureDakika} dk` : ''}</span>
              <span>${f.OrtalamaPuan != null ? `<span class="puan">${yildiz(f.OrtalamaPuan)}</span>` : (f.LetterboxdPuani != null ? `LB ${Number(f.LetterboxdPuani).toFixed(1)}` : `${f.KayitSayisi} kayıt`)}</span>
            </div>
            <div class="film-turler">${esc(f.Turler || '')}</div>
          </a>`).join('')}
      </div>`;

    document.getElementById('filtre').addEventListener('submit', (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      location.hash = `#/filmler?ara=${encodeURIComponent(fd.get('ara'))}&tur=${fd.get('tur')}&sirala=${fd.get('sirala')}`;
    });
  },

  async film([id]) {
    const admin = ben?.Rol === 'Admin';
    const [f, profil, tumKisiler] = await Promise.all([
      api(`/api/filmler/${id}`),
      ben ? api('/api/profil') : Promise.resolve({ listeler: [] }),
      admin ? api('/api/admin/kisiler') : Promise.resolve([]),
    ]);
    const listelerim = profil.listeler || [];
    const yonetmenler = f.kadro.filter((k) => k.RolTipi === 'Yonetmen');

    $app.innerHTML = `
      <section class="film-sahne">
        <div class="film-arkaplan"></div>
        <div class="film-karartma"></div>
        <div class="film-ust">
          ${afis(f)}
          <div>
            <div class="satir" style="justify-content:space-between;align-items:flex-start">
              <div>
                <h1>${esc(f.Baslik)}</h1>
                <p class="soluk" style="margin:.2rem 0 .6rem">
                  ${esc(f.OrijinalBaslik || '')}${f.OrijinalBaslik ? ' · ' : ''}${f.VizyonYili}${f.SureDakika ? ` · ${f.SureDakika} dk` : ''}
                  ${yonetmenler.length ? ` · Yönetmen: ${yonetmenler.map((y) => `<a href="#/kisi/${y.KisiID}">${esc(y.AdSoyad)}</a>`).join(', ')}` : ''}
                </p>
              </div>
              ${admin ? `<div class="satir">
                <a href="#/film-duzenle/${f.FilmID}"><button class="ikincil kucuk">Düzenle</button></a>
                <button class="tehlike kucuk" id="filmSil">Sil</button>
              </div>` : ''}
            </div>

            ${platformDetayPanelHtml(f)}

            <p>${f.turler.map((t) => `<a class="etiket" href="#/filmler?tur=${t.TurID}">${esc(t.TurAdi)}</a>`).join('')}</p>
            <p style="color:var(--ikincil-yazi);max-width:68ch">${esc(f.Ozet || 'Özet bilgisi eklenmemiş.')}</p>

            <div class="satir" style="margin-top:1rem">
              <button id="izlenecek" class="${f.izlenecekteMi ? '' : 'ikincil'}">${f.izlenecekteMi ? '✓ İzleneceklerimde' : '+ İzleneceklere ekle'}</button>
              ${listelerim.length ? `<select id="listeSec"><option value="">Listeye ekle…</option>
                ${listelerim.map((l) => `<option value="${l.ListeID}">${esc(l.ListeAdi)}</option>`).join('')}</select>` : ''}
            </div>
          </div>
        </div>
      </section>

      <h2>Kadro (${f.kadro.length})</h2>
      <div class="kadro-izgara">
        ${f.kadro.map((k) => `
          <div class="kadro-kart">
            <a href="#/kisi/${k.KisiID}" class="kadro-dikey-link">
              <div class="kadro-foto">
                ${k.FotoURL
                  ? `<img src="${esc(k.FotoURL)}" alt="${esc(k.AdSoyad)}" loading="lazy" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span hidden>${bas(k.AdSoyad)}</span>`
                  : `<span>${bas(k.AdSoyad)}</span>`}
                ${k.RolTipi === 'Yonetmen' ? '<span class="kadro-rozet">Yönetmen</span>' : ''}
              </div>
              <div class="kadro-bilgi">
                <span class="kadro-ad" title="${esc(k.AdSoyad)}">${esc(k.AdSoyad)}</span>
                <span class="kadro-rol">${k.RolTipi === 'Yonetmen' ? 'Yönetmen' : esc(k.KarakterAdi || 'Oyuncu')}</span>
              </div>
            </a>
            ${admin ? `<button class="ikincil kucuk kadro-sil-btn" data-kadro-sil="${k.KadroID}" title="Kadrodan çıkar">×</button>` : ''}
          </div>`).join('') || '<p class="soluk">Kadro bilgisi yok.</p>'}
      </div>
      ${admin ? `
      <details class="kart" style="margin-top:.85rem"><summary>+ Kadroya kişi ekle</summary>
        <form class="arac" id="kadroForm" style="margin-top:.75rem;margin-bottom:0">
          <select name="kisiId" required>
            <option value="">Kişi seçin…</option>
            ${tumKisiler.map((k) => `<option value="${k.KisiID}">${esc(k.AdSoyad)}</option>`).join('')}
          </select>
          <select name="rolTipi" id="kadroRol">
            <option value="Oyuncu">Oyuncu</option>
            <option value="Yonetmen">Yönetmen</option>
          </select>
          <input name="karakterAdi" id="kadroKarakter" placeholder="Karakter adı (oyuncu için)" maxlength="100">
          <button>Ekle</button>
        </form>
      </details>` : ''}

      <h2>Günlüğe ekle ve puanla</h2>
      ${ben ? `
      <form class="form kart gunluk-genis" id="gunlukForm">
        <div class="gunluk-ust">
          <div>
            <div class="soluk" style="font-size:.88rem;margin-bottom:.45rem">Puanınız (yarım yıldız için yıldızın sol yarısına tıklayın)</div>
            ${yildizSeciciHtml('puan', null, 'buyuk')}
          </div>
          <label>İzlenme tarihi <input type="date" name="izlenmeTarihi" value="${bugun()}" max="${bugun()}"></label>
        </div>
        <label>İnceleme <textarea name="inceleme" placeholder="Film hakkında düşünceleriniz (isteğe bağlı)" style="min-height:110px"></textarea></label>
        <div class="satir" style="justify-content:flex-end"><button>Günlüğe kaydet</button></div>
      </form>` : '<div class="kart"><p class="soluk" style="margin:0"><a href="#/giris">Giriş yapın</a>, filmi 5 yıldız üzerinden puanlayın ve inceleme yazın.</p></div>'}

      <h2>İncelemeler (${f.incelemeler.length})</h2>
      <div class="inceleme-listesi">
        ${f.incelemeler.map((i) => {
          const benim = ben && ben.KullaniciID === i.KullaniciID;
          return `
          <div class="inceleme" data-gunluk-kutu="${i.GunlukID}">
            <div class="satir" style="justify-content:space-between">
              <div class="satir">
                <a href="#/kullanici/${i.KullaniciID}" class="satir" style="gap:.5rem">
                  <span class="avatar">${bas(i.KullaniciAdi)}</span>
                  <strong style="color:var(--yazi)">${esc(i.KullaniciAdi)}</strong>
                </a>
                ${i.Puan != null ? `${yildizGoruntu(i.Puan)} <span class="puan">${Number(i.Puan).toFixed(1)}</span>` : '<span class="soluk">Puansız</span>'}
              </div>
              <span class="soluk" style="font-size:.84rem">${tarih(i.IzlenmeTarihi)}</span>
            </div>
            ${i.IncelemeMetni ? `<p>${esc(i.IncelemeMetni)}</p>` : ''}
            <div class="satir" style="margin-top:.55rem">
              <button class="begen ${i.BegendimMi ? 'aktif' : ''}" data-begen="${i.GunlukID}">♥ ${i.BegeniSayisi}</button>
              ${benim ? `<button class="ikincil kucuk" data-duzenle="${i.GunlukID}">Düzenle</button>
                <button class="ikincil kucuk" data-sil="${i.GunlukID}">Sil</button>` : ''}
            </div>
            ${benim ? `
            <form class="form duzenle-form" data-duzenle-form="${i.GunlukID}" hidden style="margin-top:.85rem;max-width:none">
              <div class="satir" style="justify-content:space-between">
                <div>
                  <div class="soluk" style="font-size:.84rem;margin-bottom:.3rem">Puanınız</div>
                  ${yildizSeciciHtml('puan', i.Puan)}
                </div>
                <label>Tarih <input type="date" name="izlenmeTarihi" value="${tarihInput(i.IzlenmeTarihi)}" max="${bugun()}"></label>
              </div>
              <label>İnceleme <textarea name="inceleme">${esc(i.IncelemeMetni || '')}</textarea></label>
              <div class="satir">
                <button>Güncelle</button>
                <button type="button" class="ikincil" data-iptal="${i.GunlukID}">İptal</button>
              </div>
            </form>` : ''}
          </div>`;
        }).join('') || '<p class="soluk">Henüz inceleme yazılmamış.</p>'}
      </div>`;

    const bg = $app.querySelector('.film-arkaplan');
    if (bg && f.AfisURL) bg.style.backgroundImage = `url("${f.AfisURL.replace(/["\\]/g, '')}")`;

    yildizSeciciBagla($app);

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
    $app.querySelectorAll('[data-duzenle]').forEach((b) => { b.onclick = () => {
      const form = $app.querySelector(`[data-duzenle-form="${b.dataset.duzenle}"]`);
      if (form) form.hidden = !form.hidden;
    }; });
    $app.querySelectorAll('[data-iptal]').forEach((b) => { b.onclick = () => {
      const form = $app.querySelector(`[data-duzenle-form="${b.dataset.iptal}"]`);
      if (form) form.hidden = true;
    }; });
    $app.querySelectorAll('[data-duzenle-form]').forEach((form) => {
      form.addEventListener('submit', async (e) => {
        e.preventDefault();
        try {
          await api(`/api/gunluk/${form.dataset.duzenleForm}`, { method: 'PUT', body: Object.fromEntries(new FormData(form)) });
          bildir('Günlük kaydı güncellendi.'); yonlendir();
        } catch (err) { hataGoster(err); }
      });
    });
    $app.querySelectorAll('[data-sil]').forEach((b) => { b.onclick = async () => {
      if (!confirm('Bu kayıt silinsin mi?')) return;
      try { await api(`/api/gunluk/${b.dataset.sil}`, { method: 'DELETE' }); bildir('Kayıt silindi.'); yonlendir(); } catch (e) { hataGoster(e); }
    }; });
    document.getElementById('filmSil')?.addEventListener('click', async () => {
      if (!confirm(`"${f.Baslik}" filmi ve ilişkili tüm günlük/liste kayıtları silinsin mi?`)) return;
      try { await api(`/api/admin/filmler/${id}`, { method: 'DELETE' }); bildir('Film silindi.'); location.hash = '#/filmler'; }
      catch (e) { hataGoster(e); }
    });
    document.getElementById('kadroRol')?.addEventListener('change', (e) => {
      const k = document.getElementById('kadroKarakter');
      if (k) k.hidden = e.target.value !== 'Oyuncu';
    });
    document.getElementById('kadroForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await api(`/api/admin/filmler/${id}/kadro`, { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
        bildir('Kadroya eklendi.'); yonlendir(); } catch (err) { hataGoster(err); }
    });
    $app.querySelectorAll('[data-kadro-sil]').forEach((b) => { b.onclick = async () => {
      try { await api(`/api/admin/filmler/${id}/kadro/${b.dataset.kadroSil}`, { method: 'DELETE' });
        bildir('Kadro kaydı kaldırıldı.'); yonlendir(); } catch (e) { hataGoster(e); }
    }; });
  },

  async kisi([id]) {
    const k = await api(`/api/kisiler/${id}`);
    $app.innerHTML = `
      <div class="satir" style="gap:1rem;margin-bottom:.6rem">
        ${kisiAvatar(k, 'buyuk')}
        <div>
          <h1>${esc(k.AdSoyad)}</h1>
          <p class="soluk" style="margin:0">${[k.Ulke, k.DogumTarihi ? `Doğum: ${tarih(k.DogumTarihi)}` : ''].filter(Boolean).join(' · ') || 'Sanatçı'}</p>
        </div>
      </div>
      <h2>Filmografi (${k.filmler.length})</h2>
      <div class="izgara">
        ${k.filmler.map((f) => `
          <a class="film-kart" href="#/film/${f.FilmID}">
            ${afis(f, afisPuanRozeti(f))}
            <h3>${esc(f.Baslik)}</h3>
            <div class="film-meta"><span>${f.VizyonYili}</span><span>${f.RolTipi === 'Yonetmen' ? 'Yönetmen' : 'Oyuncu'}</span></div>
            ${f.KarakterAdi ? `<div class="film-turler">${esc(f.KarakterAdi)}</div>` : ''}
          </a>`).join('') || '<p class="soluk">Henüz kayıtlı film yok.</p>'}
      </div>`;
  },

  async kullanici([id]) {
    const p = await api(`/api/kullanicilar/${id}`);
    $app.innerHTML = `
      <div class="satir" style="gap:1rem">
        <span class="avatar buyuk">${bas(p.kullanici.KullaniciAdi)}</span>
        <div>
          <h1>${esc(p.kullanici.KullaniciAdi)} ${p.kullanici.Rol === 'Admin' ? '<span class="etiket">Yönetici</span>' : ''}</h1>
          <p class="soluk" style="margin:0">Üyelik: ${tarih(p.kullanici.KayitTarihi)}</p>
        </div>
      </div>
      <div class="ozet-izgara">
        <div class="kart"><div class="soluk">İzlenen film</div><div class="ozet-sayi">${p.istatistik.IzlenenSayisi}</div></div>
        <div class="kart"><div class="soluk">Ortalama puan</div><div class="ozet-sayi puan">${yildiz(p.istatistik.OrtalamaPuan)}</div></div>
        <div class="kart"><div class="soluk">Listeler</div><div class="ozet-sayi">${p.listeler.length}</div></div>
      </div>
      <h2>Listeleri</h2>
      <div class="izgara-genis">
        ${p.listeler.map((l) => `
          <a class="kart" href="#/liste/${l.ListeID}">
            <h3>${esc(l.ListeAdi)} ${l.HerkeseAcikMi ? '' : '🔒'}</h3>
            <div class="soluk">${l.FilmSayisi} film</div>
            <p style="margin:.4rem 0 0;color:var(--ikincil-yazi)">${esc(l.Aciklama || '')}</p>
          </a>`).join('') || '<p class="soluk">Herkese açık liste yok.</p>'}
      </div>
      <h2>Son izlemeleri (${p.gunluk.length})</h2>
      <div class="gunluk-liste">
        ${p.gunluk.map((g) => gunlukSatirHtml(g, false)).join('') || '<p class="soluk">Henüz izleme kaydı yok.</p>'}
      </div>`;
  },

  async listeler() {
    const listeler = await api('/api/listeler');
    const buyukSayisi = listeler.filter((l) => Number(l.FilmSayisi) >= 50).length;
    const toplamSecim = listeler.reduce((t, l) => t + (Number(l.FilmSayisi) || 0), 0);

    $app.innerHTML = `
      <section class="vitrin">
        <div>
          <h1>Film Listeleri ve Küresel Sıralamalar</h1>
          <p>IMDb Top 250, Sight &amp; Sound, Letterboxd, AFI, Rotten Tomatoes ve Metacritic gibi saygın sinema otoritelerinin tam sıralamaları ve özel koleksiyonlar.</p>
        </div>
        <div class="vitrin-istat">
          <div><strong>${listeler.length}</strong><span>Liste</span></div>
          <div><strong>${buyukSayisi}</strong><span>Top Sıralama</span></div>
          <div><strong>${toplamSecim}</strong><span>Liste Kaydı</span></div>
        </div>
      </section>

      ${ben ? `
      <details class="kart" style="margin-bottom:1.15rem"><summary style="cursor:pointer;font-weight:700">+ Yeni liste oluştur</summary>
        <form class="form" id="listeForm" style="margin-top:.9rem">
          <label>Liste adı <input name="listeAdi" required maxlength="100"></label>
          <label>Açıklama <textarea name="aciklama" maxlength="1000"></textarea></label>
          <label class="yan"><input type="checkbox" name="herkeseAcik" checked> Herkese açık</label>
          <div><button>Oluştur</button></div>
        </form></details>` : ''}

      <div class="arac" id="listelerArac">
        <input id="listelerAra" placeholder="Liste adı veya açıklama ara… (örn. IMDb, BFI, AFI, Bilim Kurgu)" style="flex:1;min-width:220px">
        <select id="listelerKategori">
          <option value="tumu">Tüm listeler (${listeler.length})</option>
          <option value="platform">Prestijli Top Listeleri (${buyukSayisi})</option>
          <option value="ozel">Tematik Koleksiyonlar (${listeler.length - buyukSayisi})</option>
        </select>
        <select id="listelerSirala">
          <option value="varsayilan">Öne çıkan sıralama</option>
          <option value="film_cok">Film sayısı (çok → az)</option>
          <option value="yeni">En yeni oluşturulan</option>
          <option value="ad">Liste adı (A–Z)</option>
        </select>
      </div>

      <div id="listelerIzgara" class="izgara-genis"></div>`;

    const $ara = document.getElementById('listelerAra');
    const $kat = document.getElementById('listelerKategori');
    const $sir = document.getElementById('listelerSirala');
    const $izgara = document.getElementById('listelerIzgara');

    const cizListeler = () => {
      const qStr = ($ara.value || '').trim().toLocaleLowerCase('tr-TR');
      const kat = $kat.value;
      const sir = $sir.value;

      let secili = listeler.filter((l) => {
        const buyukMu = Number(l.FilmSayisi) >= 50;
        if (kat === 'platform' && !buyukMu) return false;
        if (kat === 'ozel' && buyukMu) return false;
        if (qStr) {
          const metin = `${l.ListeAdi || ''} ${l.Aciklama || ''} ${l.KullaniciAdi || ''}`.toLocaleLowerCase('tr-TR');
          if (!metin.includes(qStr)) return false;
        }
        return true;
      });

      secili = [...secili];
      if (sir === 'film_cok') secili.sort((a, b) => (Number(b.FilmSayisi) || 0) - (Number(a.FilmSayisi) || 0));
      else if (sir === 'yeni') secili.sort((a, b) => new Date(b.OlusturmaTarihi || 0) - new Date(a.OlusturmaTarihi || 0));
      else if (sir === 'ad') secili.sort((a, b) => String(a.ListeAdi || '').localeCompare(String(b.ListeAdi || ''), 'tr'));

      if (!secili.length) {
        $izgara.innerHTML = '<p class="soluk">Aradığınız kriterde liste bulunamadı.</p>';
        return;
      }

      $izgara.innerHTML = secili.map((l) => {
        const buyukMu = Number(l.FilmSayisi) >= 50;
        const afisler = (l.Afisler || '').split('|').filter(Boolean);
        const hucreler = [0, 1, 2, 3].map((idx) => afisler[idx]
          ? `<div class="afis-kolaj-hucre">
               <img src="${esc(afisler[idx])}" alt="" loading="lazy">
               ${buyukMu ? `<span class="kolaj-sira-etiket">#${idx + 1}</span>` : ''}
             </div>`
          : `<div class="afis-kolaj-hucre">·</div>`).join('');
        return `
          <a class="kart liste-kart ${buyukMu ? 'prestij' : ''}" href="#/liste/${l.ListeID}">
            <div class="afis-kolaj">${hucreler}</div>
            <div class="satir" style="justify-content:space-between;gap:.45rem;margin-bottom:.35rem">
              ${buyukMu
                ? `<span class="prestij-rozet">🏆 Top Sıralama · ${l.FilmSayisi} film</span>`
                : `<span class="etiket" style="margin:0">${l.FilmSayisi} film</span>`}
              <span class="soluk" style="font-size:.8rem">${esc(l.KullaniciAdi)}</span>
            </div>
            <h3 style="margin-bottom:.35rem">${esc(l.ListeAdi)} ${l.HerkeseAcikMi ? '' : '🔒'}</h3>
            <p class="liste-kart-aciklama">${esc(l.Aciklama || '')}</p>
          </a>`;
      }).join('');
    };

    [$ara, $kat, $sir].forEach((el) => {
      el.addEventListener('input', cizListeler);
      el.addEventListener('change', cizListeler);
    });
    cizListeler();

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
    const tumFilmler = sahibim ? await api('/api/filmler?sirala=ad') : [];
    const listedekiler = new Set(l.filmler.map((f) => f.FilmID));
    const eklenebilir = tumFilmler.filter((f) => !listedekiler.has(f.FilmID));

    const turSet = new Set();
    l.filmler.forEach((f) => {
      (f.Turler || '').split(',').map((t) => t.trim()).filter(Boolean).forEach((t) => turSet.add(t));
    });
    const mevcutTurler = [...turSet].sort((a, b) => a.localeCompare(b, 'tr'));
    const yillar = l.filmler.map((f) => Number(f.VizyonYili)).filter(Boolean);
    const yilAralik = yillar.length ? `${Math.min(...yillar)}–${Math.max(...yillar)}` : '–';

    $app.innerHTML = `
      <section class="kart liste-baslik-kart">
        <div class="satir" style="justify-content:space-between;align-items:flex-start;gap:1rem">
          <div style="flex:1;min-width:240px">
            <div class="satir" style="gap:.5rem;margin-bottom:.45rem">
              <a href="#/listeler" class="etiket" style="margin:0">← Tüm listeler</a>
              ${l.filmler.length >= 50 ? '<span class="prestij-rozet">🏆 Küresel Sinema Sıralaması</span>' : ''}
              ${l.HerkeseAcikMi ? '' : '<span class="etiket" style="margin:0">🔒 Gizli</span>'}
            </div>
            <h1 style="margin-bottom:.35rem">${esc(l.ListeAdi)}</h1>
            <p class="soluk" style="margin:0 0 .65rem">
              <a href="#/kullanici/${l.KullaniciID}">${esc(l.KullaniciAdi)}</a> tarafından · ${tarih(l.OlusturmaTarihi)} · <strong>${l.filmler.length} film</strong>${yillar.length ? ` · Dönem: ${yilAralik}` : ''}
            </p>
            ${l.Aciklama ? `<p style="margin:0;color:var(--ikincil-yazi);max-width:82ch;line-height:1.6">${esc(l.Aciklama)}</p>` : ''}
          </div>
        </div>

        ${sahibim ? `
        <div class="liste-sahip-cubuk">
          ${eklenebilir.length ? `
          <form class="satir" id="listeFilmEkle" style="flex:1">
            <input id="ekleFilmFiltre" placeholder="Eklenecek filmi yazarak filtrele…" style="min-width:200px">
            <select name="filmId" id="ekleFilmSec" required style="flex:1;min-width:230px"></select>
            <button>Listeye ekle</button>
          </form>` : '<span class="soluk">Veritabanındaki tüm filmler bu listede yer alıyor.</span>'}
          <div class="satir">
            <button type="button" class="ikincil kucuk" id="duzenleAcBtn">Listeyi düzenle</button>
            <button type="button" class="tehlike kucuk" id="listeSil">Listeyi sil</button>
          </div>
        </div>
        <form class="form duzenle-form" id="listeDuzenle" hidden style="margin-top:.9rem;max-width:680px">
          <label>Liste adı <input name="listeAdi" required maxlength="100" value="${esc(l.ListeAdi)}"></label>
          <label>Açıklama <textarea name="aciklama" maxlength="1000">${esc(l.Aciklama || '')}</textarea></label>
          <label class="yan"><input type="checkbox" name="herkeseAcik" ${l.HerkeseAcikMi ? 'checked' : ''}> Herkese açık</label>
          <div class="satir"><button>Güncelle</button><button type="button" class="ikincil" id="duzenleKapatBtn">Kapat</button></div>
        </form>` : ''}
      </section>

      ${l.filmler.length ? `
      <div class="arac liste-filtre-cubuk">
        <input id="listeFilmAra" placeholder="Film adı, orijinal başlık veya yönetmen ara…" style="flex:1;min-width:210px">
        <select id="listeTurSec">
          <option value="">Tüm türler (${mevcutTurler.length})</option>
          ${mevcutTurler.map((t) => `<option value="${esc(t)}">${esc(t)}</option>`).join('')}
        </select>
        <select id="listeDonemSec">
          <option value="">Tüm dönemler</option>
          <option value="2020">2020'ler</option>
          <option value="2010">2010'lar</option>
          <option value="2000">2000'ler</option>
          <option value="1990">1990'lar</option>
          <option value="1980">1980'ler</option>
          <option value="1970">1970'ler</option>
          <option value="1960">1960'lar</option>
          <option value="1950">1950 ve öncesi</option>
        </select>
        <select id="listeSiralaSec">
          <option value="sira">Liste sırası (#1 → #${l.filmler.length})</option>
          <option value="sira_ters">Liste sırası (#${l.filmler.length} → #1)</option>
          <option value="imdb">IMDb puanı (yüksek → düşük)</option>
          <option value="puan">Cinelog puanı (yüksek → düşük)</option>
          <option value="yeni">Vizyon yılı (yeni → eski)</option>
          <option value="eski">Vizyon yılı (eski → yeni)</option>
          <option value="sure">Süre (uzun → kısa)</option>
          <option value="ad">Film adı (A–Z)</option>
        </select>
        <div class="gorunum-secici" role="group" aria-label="Görünüm modu">
          <button type="button" class="gorunum-btn aktif" data-gorunum="detayli">☰ Sıralı Liste</button>
          <button type="button" class="gorunum-btn" data-gorunum="izgara">⊞ Poster Izgarası</button>
        </div>
      </div>
      <div class="satir" style="justify-content:space-between;margin-bottom:.85rem">
        <span class="soluk" id="listeSayac" style="font-size:.88rem"></span>
        <button type="button" class="ikincil kucuk" id="listeFiltreSifirla" hidden>Filtreleri sıfırla</button>
      </div>
      <div id="listeFilmlerAlani"></div>` : '<div class="kart"><p class="soluk" style="margin:0">Liste boş. Yukarıdan veya film sayfalarından film ekleyebilirsiniz.</p></div>'}`;

    // Sahibin hızlı film ekleme seçicisi
    const $ekleFiltre = document.getElementById('ekleFilmFiltre');
    const $ekleSec = document.getElementById('ekleFilmSec');
    if ($ekleSec) {
      const doldurSec = (filtreStr = '') => {
        const qf = filtreStr.trim().toLocaleLowerCase('tr-TR');
        const uygun = qf
          ? eklenebilir.filter((f) => `${f.Baslik || ''} ${f.OrijinalBaslik || ''} ${f.VizyonYili || ''}`.toLocaleLowerCase('tr-TR').includes(qf))
          : eklenebilir;
        $ekleSec.innerHTML = `<option value="">Listeye eklenecek filmi seçin (${uygun.length} film)…</option>`
          + uygun.slice(0, 250).map((f) => `<option value="${f.FilmID}">${esc(f.Baslik)} (${f.VizyonYili})</option>`).join('');
        if (qf && uygun.length === 1) $ekleSec.value = String(uygun[0].FilmID);
      };
      doldurSec();
      $ekleFiltre?.addEventListener('input', () => doldurSec($ekleFiltre.value));
    }

    document.getElementById('duzenleAcBtn')?.addEventListener('click', () => {
      const frm = document.getElementById('listeDuzenle');
      if (frm) frm.hidden = !frm.hidden;
    });
    document.getElementById('duzenleKapatBtn')?.addEventListener('click', () => {
      const frm = document.getElementById('listeDuzenle');
      if (frm) frm.hidden = true;
    });

    if (l.filmler.length) {
      let gorunum = 'detayli';
      const $fAra = document.getElementById('listeFilmAra');
      const $fTur = document.getElementById('listeTurSec');
      const $fDonem = document.getElementById('listeDonemSec');
      const $fSirala = document.getElementById('listeSiralaSec');
      const $sayac = document.getElementById('listeSayac');
      const $sifirla = document.getElementById('listeFiltreSifirla');
      const $alan = document.getElementById('listeFilmlerAlani');

      const siraSinif = (no) => (no === 1 ? 'altin' : no === 2 ? 'gumus' : no === 3 ? 'bronz' : '');

      const cikarBagla = () => {
        $alan.querySelectorAll('[data-cikar]').forEach((b) => {
          b.onclick = async (ev) => {
            ev.preventDefault();
            ev.stopPropagation();
            try {
              await api(`/api/listeler/${id}/filmler/${b.dataset.cikar}`, { method: 'DELETE' });
              yonlendir();
            } catch (e) { hataGoster(e); }
          };
        });
      };

      const cizListeFilmleri = () => {
        const qf = ($fAra.value || '').trim().toLocaleLowerCase('tr-TR');
        const secTur = $fTur.value;
        const secDonem = $fDonem.value;
        const secSir = $fSirala.value;

        let liste = l.filmler.filter((f) => {
          if (qf) {
            const m = `${f.Baslik || ''} ${f.OrijinalBaslik || ''} ${f.Yonetmen || ''} ${f.VizyonYili || ''}`.toLocaleLowerCase('tr-TR');
            if (!m.includes(qf)) return false;
          }
          if (secTur) {
            const tArr = (f.Turler || '').split(',').map((x) => x.trim());
            if (!tArr.includes(secTur)) return false;
          }
          if (secDonem) {
            const y = Number(f.VizyonYili) || 0;
            const d = Number(secDonem);
            if (d === 1950) { if (y >= 1960) return false; }
            else if (y < d || y >= d + 10) return false;
          }
          return true;
        });

        liste = [...liste];
        if (secSir === 'sira') liste.sort((a, b) => (a.SiraNo ?? 999999) - (b.SiraNo ?? 999999));
        else if (secSir === 'sira_ters') liste.sort((a, b) => (b.SiraNo ?? 0) - (a.SiraNo ?? 0));
        else if (secSir === 'imdb') liste.sort((a, b) => (Number(b.ImdbPuani) || 0) - (Number(a.ImdbPuani) || 0) || (a.SiraNo ?? 999999) - (b.SiraNo ?? 999999));
        else if (secSir === 'puan') liste.sort((a, b) => (Number(b.OrtalamaPuan) || 0) - (Number(a.OrtalamaPuan) || 0) || (a.SiraNo ?? 999999) - (b.SiraNo ?? 999999));
        else if (secSir === 'yeni') liste.sort((a, b) => (Number(b.VizyonYili) || 0) - (Number(a.VizyonYili) || 0) || (a.SiraNo ?? 999999) - (b.SiraNo ?? 999999));
        else if (secSir === 'eski') liste.sort((a, b) => (Number(a.VizyonYili) || 0) - (Number(b.VizyonYili) || 0) || (a.SiraNo ?? 999999) - (b.SiraNo ?? 999999));
        else if (secSir === 'sure') liste.sort((a, b) => (Number(b.SureDakika) || 0) - (Number(a.SureDakika) || 0));
        else if (secSir === 'ad') liste.sort((a, b) => String(a.Baslik || '').localeCompare(String(b.Baslik || ''), 'tr'));

        const filtreAktif = Boolean(qf || secTur || secDonem || secSir !== 'sira');
        $sifirla.hidden = !filtreAktif;
        $sayac.textContent = `${liste.length} / ${l.filmler.length} film gösteriliyor`;

        if (!liste.length) {
          $alan.innerHTML = '<div class="kart"><p class="soluk" style="margin:0">Seçilen filtrelere uyan film bulunamadı.</p></div>';
          return;
        }

        if (gorunum === 'izgara') {
          $alan.innerHTML = `<div class="izgara">${liste.map((f) => {
            const rozetler = [
              f.SiraNo != null ? `<span class="afis-sira-rozet ${siraSinif(f.SiraNo)}">#${f.SiraNo}</span>` : '',
              afisPuanRozeti(f),
            ].join('');
            return `
              <div class="film-kart">
                <a href="#/film/${f.FilmID}" style="color:inherit;display:contents">
                  ${afis(f, rozetler)}
                  <h3 title="${esc(f.Baslik)}">${esc(f.Baslik)}</h3>
                </a>
                <div class="film-meta">
                  <span>${f.VizyonYili}${f.SureDakika ? ` · ${f.SureDakika} dk` : ''}</span>
                  ${sahibim ? `<button type="button" class="ikincil kucuk" style="padding:.15rem .45rem;font-size:.74rem" data-cikar="${f.FilmID}">Çıkar</button>` : `<span>${esc((f.Yonetmen || '').split(',')[0] || '')}</span>`}
                </div>
                <div class="film-turler">${esc(f.Turler || '')}</div>
              </div>`;
          }).join('')}</div>`;
        } else {
          $alan.innerHTML = `<div class="liste-sira-kapsayici">${liste.map((f, idx) => {
            const no = f.SiraNo ?? (idx + 1);
            const turler = (f.Turler || '').split(',').map((t) => t.trim()).filter(Boolean);
            const orijinalFarkli = f.OrijinalBaslik && f.OrijinalBaslik.toLocaleLowerCase('tr-TR') !== f.Baslik.toLocaleLowerCase('tr-TR');
            return `
              <article class="liste-sira-kart">
                <div class="liste-sira-no ${siraSinif(no)}">#${no}</div>
                <a href="#/film/${f.FilmID}" class="liste-sira-afis">
                  ${afis(f)}
                </a>
                <div class="liste-sira-govde">
                  <div class="satir" style="justify-content:space-between;align-items:flex-start;gap:.75rem">
                    <div>
                      <a href="#/film/${f.FilmID}" class="liste-sira-baslik">${esc(f.Baslik)}</a>
                      <div class="soluk" style="font-size:.86rem;margin-top:.18rem">
                        ${orijinalFarkli ? `<span>${esc(f.OrijinalBaslik)}</span> · ` : ''}
                        <span>${f.VizyonYili}</span>
                        ${f.SureDakika ? ` · <span>${f.SureDakika} dk</span>` : ''}
                        ${f.Yonetmen ? ` · <span>Yönetmen: <strong style="color:var(--ikincil-yazi);font-weight:600">${esc(f.Yonetmen)}</strong></span>` : ''}
                      </div>
                    </div>
                    <div class="satir" style="gap:.4rem;justify-content:flex-end">
                      ${platformMiniRozetlerHtml(f)}
                      ${f.OrtalamaPuan != null
                        ? `<span class="etiket" style="margin:0;color:var(--altin);border-color:rgba(251,191,36,.35)">${yildiz(f.OrtalamaPuan)}</span>`
                        : ''}
                      ${sahibim ? `<button type="button" class="ikincil kucuk" data-cikar="${f.FilmID}">Çıkar</button>` : ''}
                    </div>
                  </div>
                  ${turler.length ? `<div class="satir" style="gap:.35rem;margin-top:.55rem">${turler.map((t) => `<span class="etiket" style="margin:0">${esc(t)}</span>`).join('')}</div>` : ''}
                </div>
              </article>`;
          }).join('')}</div>`;
        }
        cikarBagla();
      };

      [$fAra, $fTur, $fDonem, $fSirala].forEach((el) => {
        el.addEventListener('input', cizListeFilmleri);
        el.addEventListener('change', cizListeFilmleri);
      });
      $sifirla.addEventListener('click', () => {
        $fAra.value = '';
        $fTur.value = '';
        $fDonem.value = '';
        $fSirala.value = 'sira';
        cizListeFilmleri();
      });
      $app.querySelectorAll('[data-gorunum]').forEach((btn) => {
        btn.addEventListener('click', () => {
          gorunum = btn.dataset.gorunum;
          $app.querySelectorAll('[data-gorunum]').forEach((b) => b.classList.toggle('aktif', b === btn));
          cizListeFilmleri();
        });
      });

      cizListeFilmleri();
    }

    document.getElementById('listeFilmEkle')?.addEventListener('submit', async (e) => {
      e.preventDefault(); const filmId = new FormData(e.target).get('filmId');
      if (!filmId) return;
      try { await api(`/api/listeler/${id}/filmler`, { method: 'POST', body: { filmId } });
        bildir('Film listeye eklendi.'); yonlendir(); } catch (err) { hataGoster(err); }
    });
    document.getElementById('listeDuzenle')?.addEventListener('submit', async (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      try { await api(`/api/listeler/${id}`, { method: 'PUT',
        body: { listeAdi: fd.get('listeAdi'), aciklama: fd.get('aciklama'), herkeseAcik: fd.get('herkeseAcik') === 'on' } });
      bildir('Liste güncellendi.'); yonlendir(); } catch (err) { hataGoster(err); }
    });
    document.getElementById('listeSil')?.addEventListener('click', async () => {
      if (!confirm('Liste kalıcı olarak silinsin mi?')) return;
      try { await api(`/api/listeler/${id}`, { method: 'DELETE' }); location.hash = '#/listeler'; } catch (e) { hataGoster(e); }
    });
  },

  async testler(_, params) {
    const sekme = params.get('sekme') || 'tumu';
    const [turnuvalar, testler, rekorlar] = await Promise.all([
      api('/api/turnuvalar'),
      api('/api/testler'),
      api('/api/rekorlar'),
    ]);
    const madalya = (idx) => ['🥇', '🥈', '🥉'][idx] || `${idx + 1}.`;

    const turnuvaKartHtml = (tr) => {
      const gorseller = (tr.OnizlemeGorseller || '').split('|').filter(Boolean);
      const hucreler = [0, 1, 2, 3].map((idx) => gorseller[idx]
        ? `<div class="turnuva-kolaj-hucre"><img src="${esc(gorseller[idx])}" alt="" loading="lazy"></div>`
        : `<div class="turnuva-kolaj-hucre">★</div>`).join('');
      const lider = tr.EnCokKazanan;
      const liderYuzde = lider
        ? Number(lider.Yuzde ?? ((lider.Galibiyet * 100) / Math.max(1, tr.OynanmaSayisi || lider.Galibiyet))).toFixed(1)
        : null;
      return `
        <a class="kart" href="#/turnuva/${esc(tr.Slug)}">
          <div class="turnuva-kolaj">${hucreler}</div>
          <div class="satir" style="justify-content:space-between;gap:.4rem">
            <span class="etiket">${tr.Kategori === 'Film' ? '🎬 Film Oyunu' : '🎭 Kişi Oyunu'}</span>
            <span class="soluk" style="font-size:.8rem">${tr.AdaySayisi} aday</span>
          </div>
          <h3 style="margin-top:.45rem">${esc(tr.Baslik)}</h3>
          <p class="soluk" style="font-size:.86rem;margin:.2rem 0 .5rem">${esc(tr.Aciklama || '')}</p>
          <div class="satir" style="justify-content:space-between;font-size:.82rem">
            <span class="puan">${lider ? `🥇 1. ${esc(lider.Ad)} · %${liderYuzde} (${lider.Galibiyet} kişi)` : 'Henüz 1. seçilen yok'}</span>
            <span class="soluk">${tr.OynanmaSayisi} katılım</span>
          </div>
        </a>`;
    };

    const testKartHtml = (t) => `
      <a class="kart" href="#/test/${t.TestID}">
        <span class="etiket">${turEtiket[t.TestTuru] || esc(t.TestTuru)}</span>
        <h3 style="margin-top:.35rem">${esc(t.Baslik)}</h3>
        <div class="soluk" style="font-size:.86rem">${t.SoruSayisi} soru · ${t.CozulmeSayisi} çözüm · Hazırlayan: ${esc(t.Olusturan)}</div>
        ${t.EnYuksekPuan != null
          ? `<div class="puan" style="margin-top:.55rem">🏆 Rekor: ${t.EnYuksekPuan} puan · ${sureFormat(t.EnHizliSure)}${t.Rekortmen ? ` (${esc(t.Rekortmen)})` : ''}</div>`
          : '<div class="soluk" style="margin-top:.55rem;font-size:.84rem">Henüz rekor yok — ilk rekoru sen kır!</div>'}
      </a>`;

    $app.innerHTML = `
      <div class="satir" style="justify-content:space-between;margin-bottom:1.1rem">
        <div>
          <h1 style="margin:0">Testler ve Oyunlar</h1>
          <p class="soluk" style="margin:.2rem 0 0">İkili eleme turnuvalarında favorini seç, bilgi testlerinde en yüksek skoru en kısa sürede yap!</p>
        </div>
        <a href="#/test-oner"><button>+ Test öner</button></a>
      </div>

      <div class="sekmeler">
        <button class="sekme-btn" data-sekme-btn="tumu">Tümü</button>
        <button class="sekme-btn" data-sekme-btn="turnuvalar">Turnuva Oyunları (${turnuvalar.length})</button>
        <button class="sekme-btn" data-sekme-btn="quizler">Bilgi Testleri (${testler.length})</button>
        <button class="sekme-btn" data-sekme-btn="rekorlar">En İyi & En Hızlı Rekorlar</button>
      </div>

      <div data-sekme-panel="tumu">
        <h2 style="margin-top:.5rem">🎯 İkili Eleme Oyunları</h2>
        <p class="soluk" style="margin:-.2rem 0 1rem;font-size:.9rem">Her turda karşına çıkan iki seçenekten birini seçerek turnuva ağacında 1.yi belirle; hangi seçeneğin kaç kişi tarafından ve yüzde kaç oranında 1. seçildiğini gör.</p>
        <div class="izgara-genis">${turnuvalar.map(turnuvaKartHtml).join('')}</div>

        <h2>⚡ Bilgi Testleri</h2>
        <div class="izgara-genis">${testler.map(testKartHtml).join('') || '<p class="soluk">Yayında test yok.</p>'}</div>

        <h2>⏱ Test Rekorları (En Yüksek Puan & En Kısa Süre)</h2>
        <table class="liste-tablo"><thead><tr><th>Test</th><th>Rekortmen</th><th>Puan</th><th>En Kısa Süre</th><th>Tarih</th></tr></thead><tbody>
          ${rekorlar.testRekorlari.map((r) => `<tr>
            <td><a href="#/test/${r.TestID}"><strong>${esc(r.Baslik)}</strong></a></td>
            <td>${r.KullaniciID ? `<a href="#/kullanici/${r.KullaniciID}">${esc(r.KullaniciAdi)}</a>` : '<span class="soluk">–</span>'}</td>
            <td class="puan">${r.Puan != null ? r.Puan : '–'}</td>
            <td>${r.SureSaniye != null ? `<span class="sure-rozet">⏱ ${sureFormat(r.SureSaniye)}</span>` : '<span class="soluk">–</span>'}</td>
            <td class="soluk">${tarih(r.TamamlanmaTarihi)}</td>
          </tr>`).join('') || '<tr><td colspan="5" class="soluk">Henüz rekor yok.</td></tr>'}
        </tbody></table>
      </div>

      <div data-sekme-panel="turnuvalar" hidden>
        <div class="izgara-genis">${turnuvalar.map(turnuvaKartHtml).join('')}</div>
      </div>

      <div data-sekme-panel="quizler" hidden>
        <div class="izgara-genis">${testler.map(testKartHtml).join('') || '<p class="soluk">Yayında test yok.</p>'}</div>
      </div>

      <div data-sekme-panel="rekorlar" hidden>
        <h2 style="margin-top:.5rem">Test Bazında Rekor Sahipleri</h2>
        <table class="liste-tablo"><thead><tr><th>Test</th><th>Rekortmen</th><th>En Yüksek Puan</th><th>En Kısa Süre</th><th>Tarih</th></tr></thead><tbody>
          ${rekorlar.testRekorlari.map((r) => `<tr>
            <td><a href="#/test/${r.TestID}"><strong>${esc(r.Baslik)}</strong></a></td>
            <td>${r.KullaniciID ? `<a href="#/kullanici/${r.KullaniciID}">${esc(r.KullaniciAdi)}</a>` : '<span class="soluk">–</span>'}</td>
            <td class="puan">${r.Puan != null ? r.Puan : '–'}</td>
            <td>${r.SureSaniye != null ? `<span class="sure-rozet">⏱ ${sureFormat(r.SureSaniye)}</span>` : '<span class="soluk">–</span>'}</td>
            <td class="soluk">${tarih(r.TamamlanmaTarihi)}</td>
          </tr>`).join('')}
        </tbody></table>

        <h2>Genel En İyi & En Hızlı Dereceler (İlk 15)</h2>
        <table class="liste-tablo"><thead><tr><th>Sıra</th><th>Kullanıcı</th><th>Test</th><th>Puan</th><th>Süre</th><th>Tarih</th></tr></thead><tbody>
          ${rekorlar.genelEnIyiler.map((r, idx) => `<tr>
            <td>${madalya(idx)}</td>
            <td><a href="#/kullanici/${r.KullaniciID}">${esc(r.KullaniciAdi)}</a></td>
            <td><a href="#/test/${r.TestID}">${esc(r.TestBaslik)}</a></td>
            <td class="puan">${r.Puan}</td>
            <td><span class="sure-rozet">⏱ ${sureFormat(r.SureSaniye)}</span></td>
            <td class="soluk">${tarih(r.TamamlanmaTarihi)}</td>
          </tr>`).join('') || '<tr><td colspan="6" class="soluk">Henüz skor yok.</td></tr>'}
        </tbody></table>
      </div>`;

    sekmeBagla($app, ['tumu', 'turnuvalar', 'quizler', 'rekorlar'].includes(sekme) ? sekme : 'tumu');
  },

  async turnuva([slug], params) {
    const istenenBoyut = params.get('boyut') || '';
    const veri = await api(`/api/turnuvalar/${encodeURIComponent(slug)}${istenenBoyut ? `?boyut=${encodeURIComponent(istenenBoyut)}` : ''}`);
    const tr = veri.turnuva;
    const adaylar = veri.adaylar || [];
    if (adaylar.length < 2) {
      $app.innerHTML = `<h1>${esc(tr.Baslik)}</h1><p class="soluk">Bu turnuva için yeterli aday bulunamadı.</p><a href="#/testler?sekme=turnuvalar"><button class="ikincil">Geri dön</button></a>`;
      return;
    }

    const turAdi = (kalan) => ({ 2: 'Final', 4: 'Yarı Final', 8: 'Çeyrek Final', 16: 'Son 16', 32: 'Son 32' }[kalan] || `${kalan} Kişi`);
    const turlar = [];
    let macSayisi = adaylar.length / 2;
    let aktifAdaylar = adaylar.slice();
    while (macSayisi >= 1) {
      const maclar = [];
      for (let i = 0; i < macSayisi; i++) {
        maclar.push({
          a: turlar.length === 0 ? aktifAdaylar[i * 2] : null,
          b: turlar.length === 0 ? aktifAdaylar[i * 2 + 1] : null,
          kazanan: null,
        });
      }
      turlar.push({ ad: turAdi(macSayisi * 2), maclar });
      macSayisi = Math.floor(macSayisi / 2);
    }

    let turIdx = 0;
    let macIdx = 0;
    let tamamlananMac = 0;
    const toplamMac = adaylar.length - 1;
    let sampiyon = null;
    let kilitli = false;
    let sonSonucVerisi = {
      toplamSecim: veri.toplamSecim,
      enCokKazananlar: veri.enCokKazananlar || [],
      sonSonuclar: veri.sonSonuclar || [],
    };

    const tusDinle = (ev) => {
      if (sampiyon || kilitli) return;
      if (ev.target && ['INPUT', 'TEXTAREA', 'SELECT'].includes(ev.target.tagName)) return;
      if (ev.key === '1' || ev.key === 'ArrowLeft') { ev.preventDefault(); secimYap('a'); }
      if (ev.key === '2' || ev.key === 'ArrowRight') { ev.preventDefault(); secimYap('b'); }
    };
    window.addEventListener('keydown', tusDinle);
    aktifTemizle = () => {
      window.removeEventListener('keydown', tusDinle);
    };

    function agacHtml() {
      return `
        <div class="agac-sarmal">
          <div class="agac">
            ${turlar.map((tur, rI) => `
              <div class="agac-sutun">
                <div class="agac-baslik">${esc(tur.ad)}</div>
                <div class="agac-maclar">
                  ${tur.maclar.map((m, mI) => {
                    const aktif = !sampiyon && rI === turIdx && mI === macIdx;
                    const takimHtml = (aday) => {
                      if (!aday) return '<div class="agac-takim bos"><span>Bekleniyor…</span></div>';
                      const kaz = m.kazanan && m.kazanan.id === aday.id;
                      const elendi = m.kazanan && m.kazanan.id !== aday.id;
                      return `<div class="agac-takim ${kaz ? 'kazandi' : elendi ? 'elendi' : ''}">
                        ${aday.gorsel ? `<img src="${esc(aday.gorsel)}" alt="">` : ''}
                        <span title="${esc(aday.ad)}">${esc(aday.ad)}</span>
                      </div>`;
                    };
                    return `<div class="agac-mac ${aktif ? 'aktif' : ''}">${takimHtml(m.a)}${takimHtml(m.b)}</div>`;
                  }).join('')}
                </div>
              </div>`).join('')}
            <div class="agac-sutun">
              <div class="agac-baslik">🥇 1. Seçim</div>
              <div class="agac-maclar">
                <div class="agac-mac ${sampiyon ? 'aktif' : ''}">
                  ${sampiyon
                    ? `<div class="agac-takim kazandi">${sampiyon.gorsel ? `<img src="${esc(sampiyon.gorsel)}" alt="">` : ''}<span>${esc(sampiyon.ad)}</span></div>`
                    : '<div class="agac-takim bos"><span>1. Seçilecek</span></div>'}
                </div>
              </div>
            </div>
          </div>
        </div>`;
    }

    function kartHtml(aday, taraf, tus) {
      const gorsel = aday.gorsel
        ? `<img src="${esc(aday.gorsel)}" alt="${esc(aday.ad)}" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span hidden>${bas(aday.ad)}</span>`
        : `<span>${bas(aday.ad)}</span>`;
      return `
        <button type="button" class="arena-kart" data-sec="${taraf}">
          <div class="arena-gorsel">
            ${gorsel}
            <span class="arena-tus-ipucu">Tuş: ${tus}</span>
          </div>
          <div>
            <div class="arena-ad">${esc(aday.ad)}</div>
            ${aday.altAd ? `<div class="soluk" style="font-size:.86rem">${esc(aday.altAd)}</div>` : ''}
            <div class="arena-meta" style="margin-top:.25rem">${esc(aday.meta || '')}${aday.puan != null ? ` · <span class="puan">★ ${Number(aday.puan).toFixed(1)}</span>` : ''}</div>
            ${aday.aciklama || aday.ekBilgi ? `<div class="arena-aciklama" style="margin-top:.4rem">${esc(aday.aciklama || `Öne çıkanlar: ${aday.ekBilgi}`)}</div>` : ''}
          </div>
        </button>`;
    }

    function ciz() {
      const aktifTur = turlar[turIdx];
      const aktifMac = aktifTur?.maclar[macIdx];
      const yuzde = Math.round((tamamlananMac / toplamMac) * 100);
      const toplamKatilim = sonSonucVerisi.toplamSecim != null
        ? Number(sonSonucVerisi.toplamSecim)
        : sonSonucVerisi.enCokKazananlar.reduce((t, x) => t + Number(x.Galibiyet || 0), 0);

      let birinciIstatHtml = '';
      if (sampiyon) {
        const kayit = sonSonucVerisi.enCokKazananlar.find((k) => Number(k.KazananID) === Number(sampiyon.id));
        const kisiSayisi = kayit ? Number(kayit.Galibiyet) : 1;
        const payda = Math.max(toplamKatilim, kisiSayisi, 1);
        const oran = kayit?.Yuzde != null ? Number(kayit.Yuzde).toFixed(1) : ((kisiSayisi * 100) / payda).toFixed(1);
        birinciIstatHtml = `
          <div class="birinci-istat-kutu">
            <div class="satir" style="justify-content:space-between;margin-bottom:.45rem">
              <span><strong>${kisiSayisi} kişi</strong> tarafından 1. seçildi <span class="soluk">(toplam ${payda} katılım)</span></span>
              <span class="puan" style="font-size:1.05rem">%${oran}</span>
            </div>
            <div class="oran-bar"><div class="oran-dolgu" style="width:${Math.min(100, Number(oran))}%"></div></div>
          </div>`;
      }

      $app.innerHTML = `
        <div class="arena-ust">
          <div>
            <a href="#/testler?sekme=turnuvalar" class="soluk" style="font-size:.86rem">← Testler ve Oyunlar</a>
            <h1 style="margin:.2rem 0 0">${esc(tr.Baslik)}</h1>
            <p class="soluk" style="margin:.15rem 0 0">${esc(tr.Aciklama || '')}</p>
          </div>
          <div class="satir">
            ${veri.uygunBoyutlar.map((b) => `
              <a href="#/turnuva/${esc(tr.Slug)}?boyut=${b}">
                <button type="button" class="${b === veri.boyut ? '' : 'ikincil'} kucuk">${b}'li</button>
              </a>`).join('')}
            <button type="button" class="ikincil kucuk" id="turnuvaYenile">Karıştır & Yeniden Başlat</button>
          </div>
        </div>

        ${sampiyon ? `
          <div class="sampiyon-kart">
            <div class="arena-gorsel" style="max-height:290px">
              ${sampiyon.gorsel ? `<img src="${esc(sampiyon.gorsel)}" alt="${esc(sampiyon.ad)}">` : `<span>${bas(sampiyon.ad)}</span>`}
            </div>
            <div>
              <span class="etiket" style="border-color:var(--vurgu);color:var(--vurgu-acik)">🥇 1. SEÇİMİN</span>
              <h2 style="margin:.55rem 0 .25rem;font-size:1.75rem">${esc(sampiyon.ad)}</h2>
              <p class="soluk" style="margin:0">${esc(sampiyon.meta || '')}</p>
              ${birinciIstatHtml}
              ${sampiyon.aciklama || sampiyon.ekBilgi ? `<p style="color:var(--ikincil-yazi);margin:0 0 1rem">${esc(sampiyon.aciklama || `Filmleri: ${sampiyon.ekBilgi}`)}</p>` : ''}
              <div class="satir">
                <a href="${esc(sampiyon.link)}"><button type="button">Detay Sayfasına Git</button></a>
                <button type="button" class="ikincil" id="tekrarOyna">Tekrar Oyna</button>
              </div>
            </div>
          </div>
        ` : `
          <div class="arena-ilerleme">
            <div class="satir" style="justify-content:space-between">
              <strong>${esc(aktifTur.ad)} · Maç ${macIdx + 1} / ${aktifTur.maclar.length}</strong>
              <span class="soluk" style="font-size:.86rem">${tamamlananMac} / ${toplamMac} seçim tamamlandı (${veri.boyut}'li eleme · Klavyeden 1 veya 2 ile de seçebilirsin)</span>
            </div>
            <div class="arena-bar-dis"><div class="arena-bar-ic" style="width:${yuzde}%"></div></div>
          </div>

          <div class="arena-kapsayici">
            ${kartHtml(aktifMac.a, 'a', '1 / ←')}
            <div class="arena-vs">VS</div>
            ${kartHtml(aktifMac.b, 'b', '2 / →')}
          </div>
        `}

        <h2>Turnuva Ağacı</h2>
        ${agacHtml()}

        <div class="iki-sutun">
          <div>
            <h2>1. Seçilme Oranları ${toplamKatilim ? `<span class="soluk" style="font-size:.88rem;font-weight:500">(${toplamKatilim} katılım)</span>` : ''}</h2>
            <table class="liste-tablo"><thead><tr><th>Sıra</th><th>Seçenek</th><th>Kaç Kişi 1. Seçti</th><th>1. Seçilme Oranı</th></tr></thead><tbody>
              ${sonSonucVerisi.enCokKazananlar.map((k, idx) => {
                const oran = k.Yuzde != null
                  ? Number(k.Yuzde).toFixed(1)
                  : ((Number(k.Galibiyet) * 100) / Math.max(1, toplamKatilim)).toFixed(1);
                return `<tr>
                  <td>${idx + 1}.</td>
                  <td>
                    <a href="#/${k.KazananTipi === 'Film' ? 'film' : 'kisi'}/${k.KazananID}" class="satir" style="gap:.5rem;flex-wrap:nowrap">
                      ${k.Gorsel ? `<img class="mini-afis" src="${esc(k.Gorsel)}" alt="">` : ''}
                      <strong>${esc(k.Ad)}</strong>
                    </a>
                  </td>
                  <td><strong>${k.Galibiyet} kişi</strong></td>
                  <td>
                    <div class="oran-satir">
                      <div class="oran-bar"><div class="oran-dolgu" style="width:${Math.min(100, Number(oran))}%"></div></div>
                      <span class="oran-yazi">%${oran}</span>
                    </div>
                  </td>
                </tr>`;
              }).join('') || '<tr><td colspan="4" class="soluk">Henüz tamamlanan oyun yok.</td></tr>'}
            </tbody></table>
          </div>
          <div>
            <h2>Son Turnuva Seçimleri</h2>
            <table class="liste-tablo"><thead><tr><th>Kullanıcı</th><th>1. Seçilen</th><th>Boyut</th><th>Tarih</th></tr></thead><tbody>
              ${sonSonucVerisi.sonSonuclar.map((s) => `<tr>
                <td>${s.KullaniciID ? `<a href="#/kullanici/${s.KullaniciID}">${esc(s.KullaniciAdi)}</a>` : esc(s.KullaniciAdi)}</td>
                <td><a href="#/${s.KazananTipi === 'Film' ? 'film' : 'kisi'}/${s.KazananID}">${esc(s.Ad)}</a></td>
                <td class="soluk">${s.Boyut}'li</td>
                <td class="soluk">${tarih(s.TamamlanmaTarihi)}</td>
              </tr>`).join('') || '<tr><td colspan="4" class="soluk">Henüz kayıt yok.</td></tr>'}
            </tbody></table>
          </div>
        </div>`;

      document.getElementById('turnuvaYenile')?.addEventListener('click', () => yonlendir());
      document.getElementById('tekrarOyna')?.addEventListener('click', () => yonlendir());
      $app.querySelectorAll('[data-sec]').forEach((btn) => {
        btn.onclick = () => secimYap(btn.dataset.sec);
      });
    }

    async function secimYap(taraf) {
      if (kilitli || sampiyon) return;
      kilitli = true;
      const aktifTur = turlar[turIdx];
      const aktifMac = aktifTur.maclar[macIdx];
      const kazanan = taraf === 'a' ? aktifMac.a : aktifMac.b;
      $app.querySelector(`[data-sec="${taraf}"]`)?.classList.add('secildi');

      await new Promise((r) => setTimeout(r, 170));
      aktifMac.kazanan = kazanan;
      tamamlananMac++;

      if (turIdx + 1 < turlar.length) {
        const sonrakiMac = turlar[turIdx + 1].maclar[Math.floor(macIdx / 2)];
        if (macIdx % 2 === 0) sonrakiMac.a = kazanan;
        else sonrakiMac.b = kazanan;
      }

      if (macIdx + 1 < aktifTur.maclar.length) {
        macIdx++;
      } else if (turIdx + 1 < turlar.length) {
        turIdx++;
        macIdx = 0;
      } else {
        sampiyon = kazanan;
        try {
          const r = await api(`/api/turnuvalar/${encodeURIComponent(tr.Slug)}/sonuc`, {
            method: 'POST',
            body: { kazananId: kazanan.id, boyut: veri.boyut },
          });
          sonSonucVerisi = {
            toplamSecim: r.toplamSecim,
            enCokKazananlar: r.enCokKazananlar || [],
            sonSonuclar: r.sonSonuclar || [],
          };
          bildir(`🥇 1. seçiminiz: ${kazanan.ad}`);
        } catch (err) { hataGoster(err); }
      }
      kilitli = false;
      ciz();
    }

    ciz();
  },

  async test([id]) {
    const t = await api(`/api/testler/${id}`);
    const admin = ben?.Rol === 'Admin';
    const madalya = (idx) => ['🥇', '🥈', '🥉'][idx] || `${idx + 1}.`;
    const baslangicMs = Date.now();
    let bitti = false;
    const timer = t.Durum === 'Yayinda' && t.sorular.length
      ? setInterval(() => {
        if (bitti) return;
        const el = document.getElementById('testSayac');
        if (el) el.textContent = `⏱ ${saatFormat(Math.floor((Date.now() - baslangicMs) / 1000))}`;
      }, 500)
      : null;
    if (timer) aktifTemizle = () => clearInterval(timer);

    $app.innerHTML = `
      <div class="satir" style="justify-content:space-between;margin-bottom:1rem">
        <div>
          <a href="#/testler?sekme=quizler" class="soluk" style="font-size:.86rem">← Testler ve Oyunlar</a>
          <div class="satir" style="margin-top:.35rem">
            <span class="etiket">${turEtiket[t.TestTuru] || esc(t.TestTuru)}</span>
            <span class="etiket durum-${t.Durum}">${t.Durum}</span>
          </div>
          <h1 style="margin-top:.4rem">${esc(t.Baslik)}</h1>
          <p class="soluk" style="margin:0">Hazırlayan: ${esc(t.Olusturan || '')} · ${t.sorular.length} soru</p>
        </div>
        <div class="satir">
          ${t.Durum === 'Yayinda' && t.sorular.length ? '<span class="sure-rozet" id="testSayac">⏱ 00:00</span>' : ''}
          ${admin && t.Durum !== 'Yayinda' ? `
            <button data-karar="Yayinda">Yayına al</button>
            ${t.Durum !== 'Reddedildi' ? '<button class="ikincil" data-karar="Reddedildi">Reddet</button>' : ''}` : ''}
        </div>
      </div>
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
        ${t.Durum === 'Yayinda' ? '<button>Cevapları gönder</button>' : '<p class="soluk">Bu test henüz yayında olmadığı için çözülemez (yönetici önizlemesi).</p>'}
      </form>
      <div id="sonuc"></div>` : '<p class="soluk">Bu testte henüz soru yok.</p>'}
      <h2>Skor Tablosu (En Yüksek Puan & En Kısa Süre)</h2>
      <table class="liste-tablo"><thead><tr><th>Sıra</th><th>Kullanıcı</th><th>Puan</th><th>Süre</th><th>Tarih</th></tr></thead><tbody>
        ${t.skorlar.map((s, idx) => `<tr>
          <td>${madalya(idx)}</td>
          <td><a href="#/kullanici/${s.KullaniciID}">${esc(s.KullaniciAdi)}</a></td>
          <td class="puan">${s.Puan}</td>
          <td>${s.SureSaniye != null ? `<span class="sure-rozet">⏱ ${sureFormat(s.SureSaniye)}</span>` : '<span class="soluk">–</span>'}</td>
          <td class="soluk">${tarih(s.TamamlanmaTarihi)}</td>
        </tr>`).join('')
          || '<tr><td colspan="5" class="soluk">Henüz skor yok.</td></tr>'}
      </tbody></table>`;

    $app.querySelectorAll('[data-karar]').forEach((b) => { b.onclick = async () => {
      try { await api(`/api/admin/testler/${id}/karar`, { method: 'POST', body: { durum: b.dataset.karar } });
        bildir('Test durumu güncellendi.'); yonlendir(); } catch (e) { hataGoster(e); }
    }; });

    document.getElementById('testForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (t.Durum !== 'Yayinda' || bitti) return;
      bitti = true;
      if (timer) clearInterval(timer);
      const sureSaniye = Math.max(1, Math.round((Date.now() - baslangicMs) / 1000));
      const cevaplar = Object.fromEntries(new FormData(e.target));
      try {
        const r = await api(`/api/testler/${id}/coz`, { method: 'POST', body: { cevaplar, sureSaniye } });
        $app.querySelectorAll('.secenek').forEach((el) => {
          const dogru = r.dogrular[el.dataset.soru];
          if (el.dataset.harf === dogru) el.classList.add('dogru');
          else if (cevaplar[el.dataset.soru] === el.dataset.harf) el.classList.add('yanlis');
        });
        e.target.querySelector('button').disabled = true;
        document.getElementById('sonuc').innerHTML = `<div class="kart" style="margin-top:1rem">
          <div class="sonuc">Puanınız: <span class="puan">${r.puan}</span> <span class="soluk">(${r.dogruSayisi}/${r.toplam} doğru · ⏱ ${sureFormat(r.sureSaniye ?? sureSaniye)})</span></div>
          <p class="soluk">${r.kaydedildi ? 'Skorunuz ve süreniz kaydedildi.' : 'Skorun kaydedilmesi için giriş yapmalısınız.'}</p>
          <button class="ikincil" onclick="yonlendir()">Tekrar çöz</button></div>`;
      } catch (err) { bitti = false; hataGoster(err); }
    });
  },

  async 'test-oner'() {
    if (!girisIste()) return;
    $app.innerHTML = `
      <h1>Test öner</h1>
      <p class="soluk">Önerdiğiniz test yönetici onayından sonra yayına alınır.</p>
      <form class="form" id="onerForm" style="max-width:720px">
        <label>Başlık <input name="baslik" required maxlength="150"></label>
        <label>Test türü <select name="testTuru">
          <option value="GenelQuiz">Genel quiz</option><option value="EnIyiFilm">En iyi film</option>
          <option value="Oyuncu5Yapim">Oyuncunun 5 yapımı</option></select></label>
        <div id="sorular"></div>
        <div class="satir"><button type="button" class="ikincil" id="soruEkle">+ Soru ekle</button><button>Öneriyi gönder</button></div>
      </form>`;
    const kap = document.getElementById('sorular');
    const numarala = () => {
      [...kap.children].forEach((fs, idx) => {
        fs.querySelector('legend span').textContent = `Soru ${idx + 1}`;
        const sil = fs.querySelector('[data-soru-sil]');
        if (sil) sil.hidden = kap.children.length <= 1;
      });
    };
    const soruEkle = () => {
      kap.insertAdjacentHTML('beforeend', `
        <fieldset class="kart form" data-soru style="max-width:none">
          <legend class="satir" style="justify-content:space-between;width:100%">
            <span>Soru</span>
            <button type="button" class="ikincil kucuk" data-soru-sil>Soruyu sil</button>
          </legend>
          <label>Soru metni <input data-k="soruMetni" required maxlength="400"></label>
          ${['a', 'b', 'c', 'd'].map((h) => `<label>${h.toUpperCase()} şıkkı <input data-k="${h}" required maxlength="150"></label>`).join('')}
          <label>Doğru cevap <select data-k="dogru"><option>A</option><option>B</option><option>C</option><option>D</option></select></label>
        </fieldset>`);
      kap.lastElementChild.querySelector('[data-soru-sil]').onclick = (ev) => {
        if (kap.children.length > 1) { ev.target.closest('fieldset').remove(); numarala(); }
      };
      numarala();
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
    const puanlilar = p.gunluk.filter((g) => g.Puan != null);
    const ort = puanlilar.length ? puanlilar.reduce((t, g) => t + Number(g.Puan), 0) / puanlilar.length : null;

    $app.innerHTML = `
      <div class="satir" style="gap:1rem">
        <span class="avatar buyuk">${bas(p.kullanici.KullaniciAdi)}</span>
        <div>
          <h1>${esc(p.kullanici.KullaniciAdi)}</h1>
          <p class="soluk" style="margin:0">${[p.kullanici.Eposta, p.kullanici.Rol].filter(Boolean).map(esc).join(' · ')}</p>
        </div>
      </div>

      <div class="ozet-izgara">
        <div class="kart"><div class="soluk">İzleme kaydı</div><div class="ozet-sayi">${p.gunluk.length}</div></div>
        <div class="kart"><div class="soluk">Ortalama puan</div><div class="ozet-sayi puan">${yildiz(ort)}</div></div>
        <div class="kart"><div class="soluk">İzlenecek</div><div class="ozet-sayi">${p.izlenecekler.length}</div></div>
        <div class="kart"><div class="soluk">Listeler</div><div class="ozet-sayi">${p.listeler.length}</div></div>
      </div>

      <div class="sekmeler">
        <button class="sekme-btn" data-sekme-btn="gunluk">İzleme Günlüğüm (${p.gunluk.length})</button>
        <button class="sekme-btn" data-sekme-btn="izlenecek">İzlenecekler (${p.izlenecekler.length})</button>
        <button class="sekme-btn" data-sekme-btn="listeler">Listelerim (${p.listeler.length})</button>
        <button class="sekme-btn" data-sekme-btn="skorlar">Test Skorlarım (${p.skorlar.length})</button>
        <button class="sekme-btn" data-sekme-btn="turnuvalar">Turnuva Seçimlerim (${(p.turnuvalar || []).length})</button>
      </div>

      <div data-sekme-panel="gunluk">
        <div class="arac" id="gunlukFiltreArac">
          <input id="gunlukAra" placeholder="Film adı veya inceleme ara…" style="flex:1;min-width:200px">
          <select id="gunlukTur"><option value="">Tüm türler</option></select>
          <select id="gunlukPuan">
            <option value="">Tüm puanlar</option>
            <option value="5">★ 5.0 (Tam puan)</option>
            <option value="4.5">★ 4.5 ve üzeri</option>
            <option value="4">★ 4.0 ve üzeri</option>
            <option value="3">★ 3.0 ve üzeri</option>
            <option value="puansiz">Puansız kayıtlar</option>
          </select>
          <select id="gunlukSirala">
            <option value="tarih_yeni">İzlenme tarihi (En yeni)</option>
            <option value="tarih_eski">İzlenme tarihi (En eski)</option>
            <option value="puan_yuksek">Verdiğim puan (Yüksek → Düşük)</option>
            <option value="puan_dusuk">Verdiğim puan (Düşük → Yüksek)</option>
            <option value="yil_yeni">Vizyon yılı (Yeni → Eski)</option>
            <option value="yil_eski">Vizyon yılı (Eski → Yeni)</option>
            <option value="ad">Film adı (A–Z)</option>
          </select>
          <button type="button" class="ikincil kucuk" id="gunlukSifirla" hidden>Sıfırla</button>
        </div>
        <div class="soluk" id="gunlukSayac" style="font-size:.85rem;margin:-.35rem 0 .85rem"></div>
        <div class="gunluk-liste" id="gunlukListeKap"></div>
      </div>

      <div data-sekme-panel="izlenecek" hidden>
        <div class="arac" id="izlenecekFiltreArac">
          <input id="izlenecekAra" placeholder="Film veya orijinal ad ara…" style="flex:1;min-width:200px">
          <select id="izlenecekTur"><option value="">Tüm türler</option></select>
          <select id="izlenecekSirala">
            <option value="eklenme_yeni">Eklenme tarihi (En yeni)</option>
            <option value="eklenme_eski">Eklenme tarihi (En eski)</option>
            <option value="rastgele">🎲 Rastgele sırala (Shuffle)</option>
            <option value="imdb_yuksek">IMDb puanı (Yüksek → Düşük)</option>
            <option value="puan_yuksek">Cinelog puanı (Yüksek → Düşük)</option>
            <option value="yil_yeni">Vizyon yılı (Yeni → Eski)</option>
            <option value="yil_eski">Vizyon yılı (Eski → Yeni)</option>
            <option value="sure_kisa">Süre (Kısa → Uzun)</option>
            <option value="sure_uzun">Süre (Uzun → Kısa)</option>
            <option value="ad">Film adı (A–Z)</option>
          </select>
          <button type="button" class="karistir-btn" id="izlenecekKaristirBtn" title="İzlenecekler listesini rastgele karıştır ve bir film öner">🎲 Karıştır</button>
          <button type="button" class="ikincil kucuk" id="izlenecekSifirla" hidden>Sıfırla</button>
        </div>
        <div class="soluk" id="izlenecekSayac" style="font-size:.85rem;margin:-.35rem 0 .85rem"></div>
        <div id="izlenecekRastgeleOneri" hidden></div>
        <div class="izgara" id="izlenecekListeKap"></div>
      </div>

      <div data-sekme-panel="listeler" hidden>
        <div class="izgara-genis">
          ${p.listeler.map((l) => `
            <a class="kart" href="#/liste/${l.ListeID}">
              <h3>${esc(l.ListeAdi)} ${l.HerkeseAcikMi ? '' : '🔒'}</h3>
              <div class="soluk">${l.FilmSayisi} film</div>
              <p style="margin:.35rem 0 0;color:var(--ikincil-yazi)">${esc(l.Aciklama || '')}</p>
            </a>`).join('') || '<p class="soluk">Henüz liste oluşturmadınız.</p>'}
        </div>
      </div>

      <div data-sekme-panel="skorlar" hidden>
        <table class="liste-tablo"><thead><tr><th>Test</th><th>Puan</th><th>Süre</th><th>Tarih</th></tr></thead><tbody>
          ${p.skorlar.map((s) => `<tr><td><a href="#/test/${s.TestID}">${esc(s.Baslik)}</a></td><td class="puan">${s.Puan}</td><td>${s.SureSaniye != null ? `<span class="sure-rozet">⏱ ${sureFormat(s.SureSaniye)}</span>` : '–'}</td><td class="soluk">${tarih(s.TamamlanmaTarihi)}</td></tr>`).join('')
            || '<tr><td colspan="4" class="soluk">Henüz test çözmediniz.</td></tr>'}
        </tbody></table>
      </div>

      <div data-sekme-panel="turnuvalar" hidden>
        <table class="liste-tablo"><thead><tr><th>Turnuva</th><th>1. Seçimim</th><th>Boyut</th><th>Tarih</th></tr></thead><tbody>
          ${(p.turnuvalar || []).map((t) => `<tr>
            <td><a href="#/turnuva/${esc(t.Slug)}">${esc(t.TurnuvaBaslik)}</a></td>
            <td><a href="#/${t.KazananTipi === 'Film' ? 'film' : 'kisi'}/${t.KazananID}"><strong>🥇 ${esc(t.KazananAd)}</strong></a></td>
            <td class="soluk">${t.Boyut}'li</td>
            <td class="soluk">${tarih(t.TamamlanmaTarihi)}</td>
          </tr>`).join('') || '<tr><td colspan="4" class="soluk">Henüz turnuva tamamlamadınız.</td></tr>'}
        </tbody></table>
      </div>`;

    sekmeBagla($app, 'gunluk');

    // Tür listelerini doldur
    const turleriTopla = (dizi) => [...new Set(
      dizi.flatMap((x) => (x.Turler || '').split(',').map((s) => s.trim()).filter(Boolean))
    )].sort((a, b) => a.localeCompare(b, 'tr'));

    const gunlukTurSel = document.getElementById('gunlukTur');
    turleriTopla(p.gunluk).forEach((t) => gunlukTurSel.insertAdjacentHTML('beforeend', `<option value="${esc(t)}">${esc(t)}</option>`));

    const izlTurSel = document.getElementById('izlenecekTur');
    turleriTopla(p.izlenecekler).forEach((t) => izlTurSel.insertAdjacentHTML('beforeend', `<option value="${esc(t)}">${esc(t)}</option>`));

    const gunlukCiz = () => {
      const ara = document.getElementById('gunlukAra').value.trim().toLocaleLowerCase('tr');
      const tur = gunlukTurSel.value;
      const puanFiltre = document.getElementById('gunlukPuan').value;
      const sirala = document.getElementById('gunlukSirala').value;

      let liste = p.gunluk.filter((g) => {
        if (ara) {
          const metin = `${g.Baslik || ''} ${g.OrijinalBaslik || ''} ${g.IncelemeMetni || ''} ${g.Turler || ''}`.toLocaleLowerCase('tr');
          if (!metin.includes(ara)) return false;
        }
        if (tur) {
          const tList = (g.Turler || '').split(',').map((s) => s.trim());
          if (!tList.includes(tur)) return false;
        }
        if (puanFiltre === 'puansiz') {
          if (g.Puan != null) return false;
        } else if (puanFiltre) {
          if (g.Puan == null || Number(g.Puan) < Number(puanFiltre)) return false;
        }
        return true;
      });

      liste = liste.slice().sort((a, b) => {
        if (sirala === 'tarih_eski') return new Date(a.IzlenmeTarihi) - new Date(b.IzlenmeTarihi) || a.GunlukID - b.GunlukID;
        if (sirala === 'puan_yuksek') return (Number(b.Puan ?? -1) - Number(a.Puan ?? -1)) || (new Date(b.IzlenmeTarihi) - new Date(a.IzlenmeTarihi));
        if (sirala === 'puan_dusuk') return (Number(a.Puan ?? 99) - Number(b.Puan ?? 99)) || (new Date(b.IzlenmeTarihi) - new Date(a.IzlenmeTarihi));
        if (sirala === 'yil_yeni') return (b.VizyonYili - a.VizyonYili) || a.Baslik.localeCompare(b.Baslik, 'tr');
        if (sirala === 'yil_eski') return (a.VizyonYili - b.VizyonYili) || a.Baslik.localeCompare(b.Baslik, 'tr');
        if (sirala === 'ad') return a.Baslik.localeCompare(b.Baslik, 'tr');
        return new Date(b.IzlenmeTarihi) - new Date(a.IzlenmeTarihi) || b.GunlukID - a.GunlukID;
      });

      const filtreVar = Boolean(ara || tur || puanFiltre || sirala !== 'tarih_yeni');
      document.getElementById('gunlukSifirla').hidden = !filtreVar;
      document.getElementById('gunlukSayac').textContent = p.gunluk.length
        ? `${p.gunluk.length} izleme kaydından ${liste.length} tanesi gösteriliyor`
        : '';

      const kap = document.getElementById('gunlukListeKap');
      kap.innerHTML = liste.length
        ? liste.map((g) => gunlukSatirHtml(g, true)).join('')
        : `<p class="soluk">${p.gunluk.length ? 'Seçtiğiniz filtreye uygun izleme kaydı bulunamadı.' : 'Henüz izleme kaydınız yok.'}</p>`;

      kap.querySelectorAll('[data-gunluk-sil]').forEach((b) => {
        b.onclick = async () => {
          if (!confirm('Bu günlük kaydı silinsin mi?')) return;
          try { await api(`/api/gunluk/${b.dataset.gunlukSil}`, { method: 'DELETE' }); bildir('Kayıt silindi.'); yonlendir(); } catch (e) { hataGoster(e); }
        };
      });
    };

    let rastgeleSiraMap = new Map();
    const fisherYatesKaristir = () => {
      const ids = p.izlenecekler.map((f) => f.FilmID);
      for (let i = ids.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [ids[i], ids[j]] = [ids[j], ids[i]];
      }
      rastgeleSiraMap = new Map(ids.map((fid, idx) => [fid, idx]));
    };

    const izlenecekCiz = () => {
      const ara = document.getElementById('izlenecekAra').value.trim().toLocaleLowerCase('tr');
      const tur = izlTurSel.value;
      const sirala = document.getElementById('izlenecekSirala').value;

      if (sirala === 'rastgele' && rastgeleSiraMap.size === 0) {
        fisherYatesKaristir();
      }

      let liste = p.izlenecekler.filter((f) => {
        if (ara) {
          const metin = `${f.Baslik || ''} ${f.OrijinalBaslik || ''} ${f.Turler || ''}`.toLocaleLowerCase('tr');
          if (!metin.includes(ara)) return false;
        }
        if (tur) {
          const tList = (f.Turler || '').split(',').map((s) => s.trim());
          if (!tList.includes(tur)) return false;
        }
        return true;
      });

      liste = liste.slice().sort((a, b) => {
        if (sirala === 'rastgele') return (rastgeleSiraMap.get(a.FilmID) ?? 0) - (rastgeleSiraMap.get(b.FilmID) ?? 0);
        if (sirala === 'eklenme_eski') return new Date(a.EklenmeTarihi) - new Date(b.EklenmeTarihi);
        if (sirala === 'imdb_yuksek') return (Number(b.ImdbPuani ?? -1) - Number(a.ImdbPuani ?? -1)) || a.Baslik.localeCompare(b.Baslik, 'tr');
        if (sirala === 'puan_yuksek') return (Number(b.OrtalamaPuan ?? -1) - Number(a.OrtalamaPuan ?? -1)) || (Number(b.ImdbPuani ?? -1) - Number(a.ImdbPuani ?? -1));
        if (sirala === 'yil_yeni') return (b.VizyonYili - a.VizyonYili) || a.Baslik.localeCompare(b.Baslik, 'tr');
        if (sirala === 'yil_eski') return (a.VizyonYili - b.VizyonYili) || a.Baslik.localeCompare(b.Baslik, 'tr');
        if (sirala === 'sure_kisa') return (Number(a.SureDakika ?? 9999) - Number(b.SureDakika ?? 9999)) || a.Baslik.localeCompare(b.Baslik, 'tr');
        if (sirala === 'sure_uzun') return (Number(b.SureDakika ?? 0) - Number(a.SureDakika ?? 0)) || a.Baslik.localeCompare(b.Baslik, 'tr');
        if (sirala === 'ad') return a.Baslik.localeCompare(b.Baslik, 'tr');
        return new Date(b.EklenmeTarihi) - new Date(a.EklenmeTarihi);
      });

      const filtreVar = Boolean(ara || tur || sirala !== 'eklenme_yeni');
      document.getElementById('izlenecekSifirla').hidden = !filtreVar;
      document.getElementById('izlenecekSayac').textContent = p.izlenecekler.length
        ? `${p.izlenecekler.length} filmden ${liste.length} tanesi gösteriliyor${sirala === 'rastgele' ? ' · 🎲 Rastgele (Shuffle) sıralama aktif' : ''}`
        : '';

      const oneriKap = document.getElementById('izlenecekRastgeleOneri');
      if (sirala === 'rastgele' && liste.length > 0) {
        const secilen = liste[0];
        oneriKap.hidden = false;
        oneriKap.innerHTML = `
          <div class="rastgele-oneri-kart">
            <a href="#/film/${secilen.FilmID}" class="rastgele-oneri-afis">${afis(secilen)}</a>
            <div class="rastgele-oneri-govde">
              <div class="prestij-rozet" style="width:fit-content;margin-bottom:.35rem">🎲 Bugün Ne İzlesem? — Rastgele Seçim</div>
              <h3 style="margin:0 0 .25rem;font-size:1.25rem"><a href="#/film/${secilen.FilmID}" style="color:var(--yazi)">${esc(secilen.Baslik)}</a></h3>
              <div class="soluk" style="font-size:.88rem;margin-bottom:.55rem">
                ${secilen.OrijinalBaslik && secilen.OrijinalBaslik !== secilen.Baslik ? `${esc(secilen.OrijinalBaslik)} · ` : ''}${secilen.VizyonYili}${secilen.SureDakika ? ` · ${secilen.SureDakika} dk` : ''}${secilen.Turler ? ` · ${esc(secilen.Turler)}` : ''}
              </div>
              <div class="satir" style="gap:.45rem;margin-bottom:.75rem">${platformMiniRozetlerHtml(secilen)}</div>
              <div class="satir">
                <a href="#/film/${secilen.FilmID}"><button type="button" class="kucuk">Filme git →</button></a>
                <button type="button" class="ikincil kucuk" id="tekrarKaristirBtn">🎲 Tekrar karıştır</button>
              </div>
            </div>
          </div>`;
        document.getElementById('tekrarKaristirBtn').onclick = () => {
          fisherYatesKaristir();
          izlenecekCiz();
        };
      } else {
        oneriKap.hidden = true;
        oneriKap.innerHTML = '';
      }

      const kap = document.getElementById('izlenecekListeKap');
      kap.innerHTML = liste.length
        ? liste.map((f) => `
          <div class="film-kart">
            <a href="#/film/${f.FilmID}">${afis(f, afisPuanRozeti(f))}</a>
            <h3 title="${esc(f.Baslik)}"><a href="#/film/${f.FilmID}" style="color:var(--yazi)">${esc(f.Baslik)}</a></h3>
            <div class="film-meta">
              <span>${f.VizyonYili}${f.SureDakika ? ` · ${f.SureDakika} dk` : ''}</span>
              <button type="button" class="ikincil kucuk" data-izlenecek-sil="${f.FilmID}">Çıkar</button>
            </div>
            ${f.Turler ? `<div class="film-turler">${esc(f.Turler)}</div>` : ''}
          </div>`).join('')
        : `<p class="soluk" style="grid-column:1/-1">${p.izlenecekler.length ? 'Seçtiğiniz filtreye uygun film bulunamadı.' : 'İzlenecekler listeniz boş.'}</p>`;

      kap.querySelectorAll('[data-izlenecek-sil]').forEach((b) => {
        b.onclick = async () => {
          try { await api(`/api/filmler/${b.dataset.izlenecekSil}/izlenecek`, { method: 'POST' }); bildir('İzleneceklerden çıkarıldı.'); yonlendir(); } catch (e) { hataGoster(e); }
        };
      });
    };

    ['gunlukAra', 'gunlukTur', 'gunlukPuan', 'gunlukSirala'].forEach((id) => {
      document.getElementById(id).addEventListener(id === 'gunlukAra' ? 'input' : 'change', gunlukCiz);
    });
    document.getElementById('gunlukSifirla').onclick = () => {
      document.getElementById('gunlukAra').value = '';
      gunlukTurSel.value = '';
      document.getElementById('gunlukPuan').value = '';
      document.getElementById('gunlukSirala').value = 'tarih_yeni';
      gunlukCiz();
    };

    ['izlenecekAra', 'izlenecekTur', 'izlenecekSirala'].forEach((id) => {
      document.getElementById(id).addEventListener(id === 'izlenecekAra' ? 'input' : 'change', () => {
        if (id === 'izlenecekSirala' && document.getElementById('izlenecekSirala').value === 'rastgele') {
          fisherYatesKaristir();
        }
        izlenecekCiz();
      });
    });
    document.getElementById('izlenecekKaristirBtn').onclick = () => {
      if (!p.izlenecekler.length) {
        bildir('İzlenecekler listenizde henüz film yok.', true);
        return;
      }
      fisherYatesKaristir();
      document.getElementById('izlenecekSirala').value = 'rastgele';
      izlenecekCiz();
    };
    document.getElementById('izlenecekSifirla').onclick = () => {
      document.getElementById('izlenecekAra').value = '';
      izlTurSel.value = '';
      document.getElementById('izlenecekSirala').value = 'eklenme_yeni';
      rastgeleSiraMap.clear();
      izlenecekCiz();
    };

    gunlukCiz();
    izlenecekCiz();
  },

  async admin() {
    if (!girisIste()) return;
    if (ben.Rol !== 'Admin') { bildir('Bu sayfa yalnızca yöneticiler içindir.', true); location.hash = '#/filmler'; return; }
    const [ozet, testler, filmler, kisiler, turler] = await Promise.all([
      api('/api/admin/ozet'),
      api('/api/admin/testler'),
      api('/api/filmler?sirala=ad'),
      api('/api/admin/kisiler'),
      api('/api/turler'),
    ]);

    $app.innerHTML = `
      <h1>Yönetim Paneli</h1>
      <div class="ozet-izgara">
        <div class="kart"><div class="soluk">Filmler</div><div class="ozet-sayi">${ozet.FilmSayisi}</div></div>
        <div class="kart"><div class="soluk">Kullanıcılar</div><div class="ozet-sayi">${ozet.KullaniciSayisi}</div></div>
        <div class="kart"><div class="soluk">Günlük kayıtları</div><div class="ozet-sayi">${ozet.GunlukSayisi}</div></div>
        <div class="kart"><div class="soluk">Onay bekleyen test</div><div class="ozet-sayi puan">${ozet.BekleyenTestSayisi}</div></div>
      </div>

      <div class="sekmeler">
        <button class="sekme-btn" data-sekme-btn="testler">Test Onayları (${testler.length})</button>
        <button class="sekme-btn" data-sekme-btn="filmler">Filmler (${filmler.length})</button>
        <button class="sekme-btn" data-sekme-btn="kisiturler">Kişi & Türler</button>
      </div>

      <div data-sekme-panel="testler">
        <table class="liste-tablo"><thead><tr><th>Başlık</th><th>Öneren</th><th>Soru</th><th>Durum</th><th></th></tr></thead><tbody>
          ${testler.map((t) => `<tr>
            <td><a href="#/test/${t.TestID}">${esc(t.Baslik)}</a></td><td>${esc(t.Olusturan)}</td><td>${t.SoruSayisi}</td>
            <td class="durum-${t.Durum}">${t.Durum}</td>
            <td class="satir">${t.Durum !== 'Yayinda' ? `<button class="kucuk" data-karar="Yayinda" data-id="${t.TestID}">Yayına al</button>` : ''}
              ${t.Durum !== 'Reddedildi' ? `<button class="ikincil kucuk" data-karar="Reddedildi" data-id="${t.TestID}">Reddet</button>` : ''}</td>
          </tr>`).join('') || '<tr><td colspan="5" class="soluk">Henüz test önerisi yok.</td></tr>'}
        </tbody></table>
      </div>

      <div data-sekme-panel="filmler" hidden>
        <div class="satir" style="justify-content:flex-end;margin-bottom:.8rem">
          <a href="#/film-ekle"><button>+ Yeni film ekle</button></a>
        </div>
        <table class="liste-tablo"><thead><tr><th></th><th>Başlık</th><th>Yıl</th><th>Puan</th><th>Kayıt</th><th></th></tr></thead><tbody>
          ${filmler.map((f) => `<tr>
            <td style="width:46px">${f.AfisURL ? `<img class="mini-afis" src="${esc(f.AfisURL)}" alt="">` : ''}</td>
            <td><a href="#/film/${f.FilmID}"><strong>${esc(f.Baslik)}</strong></a></td><td>${f.VizyonYili}</td>
            <td class="puan">${yildiz(f.OrtalamaPuan)}</td><td>${f.KayitSayisi}</td>
            <td class="satir">
              <a href="#/film-duzenle/${f.FilmID}"><button class="ikincil kucuk">Düzenle</button></a>
              <button class="tehlike kucuk" data-film-sil="${f.FilmID}" data-film-ad="${esc(f.Baslik)}">Sil</button>
            </td>
          </tr>`).join('')}
        </tbody></table>
      </div>

      <div data-sekme-panel="kisiturler" hidden>
        <div class="iki-sutun">
          <div class="kart">
            <h2 style="margin-top:0">Yeni kişi ekle (${kisiler.length})</h2>
            <form class="form" id="kisiEkleForm">
              <label>Ad soyad <input name="adSoyad" required maxlength="100"></label>
              <div class="satir">
                <label>Doğum tarihi <input name="dogumTarihi" type="date"></label>
                <label>Ülke <input name="ulke" maxlength="60"></label>
              </div>
              <div><button>Kişi ekle</button></div>
            </form>
            <p style="margin-top:1rem">${kisiler.map((k) => `<a class="etiket" href="#/kisi/${k.KisiID}">${esc(k.AdSoyad)}</a>`).join('')}</p>
          </div>
          <div class="kart">
            <h2 style="margin-top:0">Yeni tür ekle (${turler.length})</h2>
            <form class="arac" id="turEkleForm">
              <input name="turAdi" required maxlength="50" placeholder="Örn: Belgesel">
              <button>Tür ekle</button>
            </form>
            <p>${turler.map((t) => `<a class="etiket" href="#/filmler?tur=${t.TurID}">${esc(t.TurAdi)}</a>`).join('')}</p>
          </div>
        </div>
      </div>`;

    sekmeBagla($app, ozet.BekleyenTestSayisi > 0 ? 'testler' : 'filmler');

    $app.querySelectorAll('[data-karar]').forEach((b) => { b.onclick = async () => {
      try { await api(`/api/admin/testler/${b.dataset.id}/karar`, { method: 'POST', body: { durum: b.dataset.karar } });
        bildir('Test durumu güncellendi.'); yonlendir(); } catch (e) { hataGoster(e); }
    }; });
    $app.querySelectorAll('[data-film-sil]').forEach((b) => { b.onclick = async () => {
      if (!confirm(`"${b.dataset.filmAd}" filmi silinsin mi?`)) return;
      try { await api(`/api/admin/filmler/${b.dataset.filmSil}`, { method: 'DELETE' });
        bildir('Film silindi.'); yonlendir(); } catch (e) { hataGoster(e); }
    }; });
    document.getElementById('kisiEkleForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await api('/api/admin/kisiler', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
        bildir('Kişi eklendi.'); yonlendir(); } catch (err) { hataGoster(err); }
    });
    document.getElementById('turEkleForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try { await api('/api/admin/turler', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
        bildir('Tür eklendi.'); yonlendir(); } catch (err) { hataGoster(err); }
    });
  },

  async 'film-ekle'() {
    if (!girisIste()) return;
    const turler = await api('/api/turler');
    $app.innerHTML = `<h1>Film ekle</h1>${filmFormHtml(turler)}`;
    document.getElementById('filmForm').addEventListener('submit', async (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const body = Object.fromEntries(fd); body.turIdleri = fd.getAll('tur');
      try { const r = await api('/api/admin/filmler', { method: 'POST', body });
        bildir('Film eklendi.'); location.hash = `#/film/${r.FilmID}`; }
      catch (err) { hataGoster(err); }
    });
  },

  async 'film-duzenle'([id]) {
    if (!girisIste()) return;
    const [turler, film] = await Promise.all([api('/api/turler'), api(`/api/filmler/${id}`)]);
    $app.innerHTML = `<h1>Film düzenle: ${esc(film.Baslik)}</h1>${filmFormHtml(turler, film, film.turler.map((t) => t.TurID))}`;
    document.getElementById('filmForm').addEventListener('submit', async (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      const body = Object.fromEntries(fd); body.turIdleri = fd.getAll('tur');
      try { await api(`/api/admin/filmler/${id}`, { method: 'PUT', body });
        bildir('Film güncellendi.'); location.hash = `#/film/${id}`; }
      catch (err) { hataGoster(err); }
    });
  },

  async giris() {
    $app.innerHTML = `
      <h1>Giriş yap</h1>
      <form class="form kart" id="girisForm" style="padding:1.4rem">
        <label>Kullanıcı adı veya E-posta
          <input name="kimlik" required placeholder="kullanici_adi veya ad@ornek.com" autocomplete="username">
        </label>
        <label>
          <span class="satir" style="justify-content:space-between">
            <span>Şifre</span>
            <a href="#/sifremi-unuttum" style="font-size:.83rem">Şifremi unuttum</a>
          </span>
          <span class="sifre-goster">
            <input name="sifre" type="password" required autocomplete="current-password">
            <button type="button" class="ikincil kucuk" data-sifre-goster aria-label="Şifreyi göster" aria-pressed="false">Göster</button>
          </span>
        </label>
        <div><button>Giriş</button></div>
        <p class="soluk" style="margin:0">Hesabınız yok mu? <a href="#/kayit">Kayıt olun</a>.</p>
      </form>`;
    const sifreInput = document.querySelector('#girisForm [name="sifre"]');
    const sifreGoster = document.querySelector('[data-sifre-goster]');
    sifreGoster.addEventListener('click', () => {
      const gorunur = sifreInput.type === 'password';
      sifreInput.type = gorunur ? 'text' : 'password';
      sifreGoster.textContent = gorunur ? 'Gizle' : 'Göster';
      sifreGoster.setAttribute('aria-label', gorunur ? 'Şifreyi gizle' : 'Şifreyi göster');
      sifreGoster.setAttribute('aria-pressed', String(gorunur));
    });
    document.getElementById('girisForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try { ben = await api('/api/giris', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
        oturumCiz(); bildir(`Hoş geldin, ${ben.KullaniciAdi}!`); location.hash = '#/filmler'; } catch (err) { hataGoster(err); }
    });
  },

  async kayit() {
    $app.innerHTML = `
      <h1>Kayıt ol</h1>
      <form class="form kart" id="kayitForm" style="padding:1.4rem">
        <label>Kullanıcı adı <input name="kullaniciAdi" required maxlength="50" placeholder="Örn: sinemasever"></label>
        <label>E-posta <input name="eposta" type="email" required maxlength="100" placeholder="ad@ornek.com" autocomplete="email"></label>
        <label>Şifre <input name="sifre" type="password" required minlength="4" autocomplete="new-password"></label>
        <div><button>Kayıt ol</button></div>
        <p class="soluk" style="margin:0">Zaten hesabınız var mı? <a href="#/giris">Giriş yapın</a>.</p>
      </form>`;

    document.getElementById('kayitForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      try { ben = await api('/api/kayit', { method: 'POST', body: Object.fromEntries(new FormData(e.target)) });
        oturumCiz(); bildir('Hesabınız oluşturuldu.'); location.hash = '#/filmler'; } catch (err) { hataGoster(err); }
    });
  },

  async 'sifremi-unuttum'() {
    let secilenKimlik = '';
    $app.innerHTML = `
      <h1>Şifremi unuttum</h1>
      <p class="soluk" style="margin-top:-.2rem">Hesabınıza bağlı kullanıcı adı veya e-posta adresinizi girerek şifrenizi yenileyebilirsiniz.</p>

      <form class="form kart" id="kodIsteForm" style="padding:1.4rem">
        <label>Kullanıcı adı veya E-posta
          <input name="kimlik" id="sifirlaKimlik" required placeholder="kullanici_adi veya ad@ornek.com">
        </label>
        <div class="satir">
          <button>Doğrulama kodu gönder</button>
          <a href="#/giris"><button type="button" class="ikincil">Giriş ekranına dön</button></a>
        </div>
      </form>

      <div id="sifirlaAdim2" hidden style="margin-top:1.1rem;max-width:560px">
        <div class="kart" id="sifirlaBilgi" style="margin-bottom:1rem;border-color:var(--vurgu)"></div>
        <form class="form kart" id="kodOnaylaForm" style="padding:1.4rem">
          <label>6 Haneli Doğrulama Kodu
            <input name="kod" id="sifirlaKodInput" required pattern="\\d{6}" maxlength="6" placeholder="123456" inputmode="numeric" style="letter-spacing:.25em;font-weight:700;font-size:1.1rem">
          </label>
          <label>Yeni Şifre
            <input name="yeniSifre" type="password" required minlength="4" autocomplete="new-password">
          </label>
          <label>Yeni Şifre (Tekrar)
            <input name="yeniSifreTekrar" type="password" required minlength="4" autocomplete="new-password">
          </label>
          <div><button>Şifremi güncelle</button></div>
        </form>
      </div>`;

    document.getElementById('kodIsteForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      secilenKimlik = document.getElementById('sifirlaKimlik').value.trim();
      try {
        const r = await api('/api/sifre-sifirla/iste', { method: 'POST', body: { kimlik: secilenKimlik } });
        const bilgiEl = document.getElementById('sifirlaBilgi');
        bilgiEl.innerHTML = r.epostaGonderildi
          ? `<strong>📧 E-posta gönderildi!</strong><p class="soluk" style="margin:.35rem 0 0">${esc(r.mesaj)} (15 dakika geçerli)</p>`
          : `<strong>🔑 Doğrulama Kodu Üretildi (${esc(r.hedef)})</strong>
             <p class="soluk" style="margin:.35rem 0 .6rem;font-size:.88rem">${esc(r.mesaj)}</p>
             <div class="satir" style="justify-content:space-between;background:var(--zemin2);padding:.6rem .9rem;border-radius:9px;border:1px solid var(--cizgi-guclu)">
               <span style="font-size:1.3rem;font-weight:800;letter-spacing:.22em;color:var(--vurgu-acik)">${esc(r.gelistirmeKodu)}</span>
               <button type="button" class="ikincil kucuk" id="koduDoldurBtn">Kodu otomatik doldur</button>
             </div>`;
        document.getElementById('sifirlaAdim2').hidden = false;
        document.getElementById('koduDoldurBtn')?.addEventListener('click', () => {
          document.getElementById('sifirlaKodInput').value = r.gelistirmeKodu || '';
        });
        bildir('Doğrulama kodu hazır.');
      } catch (err) { hataGoster(err); }
    });

    document.getElementById('kodOnaylaForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const fd = new FormData(e.target);
      if (fd.get('yeniSifre') !== fd.get('yeniSifreTekrar')) {
        bildir('Girilen yeni şifreler birbiriyle eşleşmiyor.', true);
        return;
      }
      try {
        await api('/api/sifre-sifirla/onayla', {
          method: 'POST',
          body: { kimlik: secilenKimlik, kod: fd.get('kod'), yeniSifre: fd.get('yeniSifre') },
        });
        bildir('Şifreniz başarıyla güncellendi! Giriş yapabilirsiniz.');
        location.hash = '#/giris';
      } catch (err) { hataGoster(err); }
    });
  },
};

// ---------- yönlendirme ----------
async function yonlendir() {
  if (aktifTemizle) { aktifTemizle(); aktifTemizle = null; }
  const [yol, sorgu] = (location.hash.slice(2) || 'filmler').split('?');
  const [ad, ...args] = yol.split('/');
  const sayfa = sayfalar[ad] || sayfalar.filmler;
  const aktifNav = ['test', 'test-oner', 'turnuva'].includes(ad) ? 'testler' : ad;
  document.querySelectorAll('nav a').forEach((a) => a.classList.toggle('aktif', a.getAttribute('href') === `#/${aktifNav}`));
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
