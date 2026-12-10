// Cinelog – tek sayfalık arayüz (framework yok, saf JavaScript)
const $app = document.getElementById('app');
let ben = null;

// ---------- yardımcılar ----------
const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const tarih = (d) => (d ? new Date(d).toLocaleDateString('tr-TR') : '');
const tarihInput = (d) => (d ? String(d).slice(0, 10) : '');
const bugun = () => new Date().toISOString().slice(0, 10);
const yildiz = (p) => (p == null ? '–' : `★ ${Number(p).toFixed(1)}`);
const bas = (s) => esc((s || '?').split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase());
const turEtiket = { GenelQuiz: 'Genel quiz', EnIyiFilm: 'En iyi film', Oyuncu5Yapim: 'Oyuncunun 5 yapımı' };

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

function yildizSeciciHtml(name = 'puan', baslangic = null) {
  const deger = baslangic != null && baslangic !== '' ? Number(baslangic).toFixed(1) : '';
  const kutular = [1, 2, 3, 4, 5].map((i) => `
    <span class="yildiz-kutu">
      <span class="yildiz-bos">${YILDIZ_SVG}</span>
      <span class="yildiz-dolu">${YILDIZ_SVG}</span>
      <span class="yildiz-yarim sol" data-deger="${(i - 0.5).toFixed(1)}" title="${(i - 0.5).toFixed(1)} yıldız"></span>
      <span class="yildiz-yarim sag" data-deger="${i.toFixed(1)}" title="${i.toFixed(1)} yıldız"></span>
    </span>`).join('');
  return `
    <div class="yildiz-secici ${deger ? 'secili' : ''}" data-yildiz-secici>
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
    const sirala = params.get('sirala') || 'puan';
    const [turler, filmler] = await Promise.all([
      api('/api/turler'),
      api(`/api/filmler?ara=${encodeURIComponent(ara)}&tur=${encodeURIComponent(tur)}&sirala=${encodeURIComponent(sirala)}`),
    ]);
    const toplamKayit = filmler.reduce((t, f) => t + (f.KayitSayisi || 0), 0);

    $app.innerHTML = `
      <section class="vitrin">
        <div>
          <h1>Sinema Günlüğün</h1>
          <p>İzlediğin filmleri puanla, incelemelerini paylaş, kendi listelerini kur ve bilgi testlerinde yarış.</p>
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
          <option value="puan" ${sirala === 'puan' ? 'selected' : ''}>En yüksek puan</option>
          <option value="populer" ${sirala === 'populer' ? 'selected' : ''}>En çok izlenen</option>
          <option value="yeni" ${sirala === 'yeni' ? 'selected' : ''}>En yeni</option>
          <option value="eski" ${sirala === 'eski' ? 'selected' : ''}>En eski</option>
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
            ${afis(f, f.OrtalamaPuan != null ? `<span class="afis-puan-rozet">${yildiz(f.OrtalamaPuan)}</span>` : '')}
            <h3 title="${esc(f.Baslik)}">${esc(f.Baslik)}</h3>
            <div class="film-meta">
              <span>${f.VizyonYili}${f.SureDakika ? ` · ${f.SureDakika} dk` : ''}</span>
              <span>${f.KayitSayisi} kayıt</span>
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

            <div class="film-puan-kutu">
              ${yildizGoruntu(f.OrtalamaPuan)}
              <span class="puan" style="font-size:1.15rem">${f.OrtalamaPuan != null ? Number(f.OrtalamaPuan).toFixed(1) : '–'}</span>
              <span class="soluk" style="font-size:.86rem">${f.KayitSayisi} değerlendirme</span>
            </div>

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
            <a href="#/kisi/${k.KisiID}" class="kadro-sol">
              <span class="avatar">${bas(k.AdSoyad)}</span>
              <div style="min-width:0">
                <span class="kadro-ad">${esc(k.AdSoyad)}</span>
                <span class="kadro-rol">${k.RolTipi === 'Yonetmen' ? 'Yönetmen' : esc(k.KarakterAdi || 'Oyuncu')}</span>
              </div>
            </a>
            ${admin ? `<button class="ikincil kucuk" data-kadro-sil="${k.KadroID}" title="Kadrodan çıkar">×</button>` : ''}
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
      <form class="form kart" id="gunlukForm" style="max-width:720px;padding:1.25rem">
        <div class="satir" style="justify-content:space-between">
          <div>
            <div class="soluk" style="font-size:.85rem;margin-bottom:.35rem">Puanınız (yarım yıldız için yıldızın sol yarısına tıklayın)</div>
            ${yildizSeciciHtml('puan')}
          </div>
          <label>İzlenme tarihi <input type="date" name="izlenmeTarihi" value="${bugun()}" max="${bugun()}"></label>
        </div>
        <label>İnceleme <textarea name="inceleme" placeholder="Film hakkında düşünceleriniz (isteğe bağlı)"></textarea></label>
        <div><button>Günlüğe kaydet</button></div>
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
        <span class="avatar buyuk">${bas(k.AdSoyad)}</span>
        <div>
          <h1>${esc(k.AdSoyad)}</h1>
          <p class="soluk" style="margin:0">${[k.Ulke, k.DogumTarihi ? `Doğum: ${tarih(k.DogumTarihi)}` : ''].filter(Boolean).join(' · ') || 'Sanatçı'}</p>
        </div>
      </div>
      <h2>Filmografi (${k.filmler.length})</h2>
      <div class="izgara">
        ${k.filmler.map((f) => `
          <a class="film-kart" href="#/film/${f.FilmID}">
            ${afis(f, f.OrtalamaPuan != null ? `<span class="afis-puan-rozet">${yildiz(f.OrtalamaPuan)}</span>` : '')}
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
      <h2>Son izlemeleri</h2>
      <table class="liste-tablo"><thead><tr><th>Tarih</th><th>Film</th><th>Puan</th><th>İnceleme</th></tr></thead><tbody>
        ${p.gunluk.map((g) => `<tr><td>${tarih(g.IzlenmeTarihi)}</td><td><a href="#/film/${g.FilmID}">${esc(g.Baslik)}</a> (${g.VizyonYili})</td>
          <td class="puan">${yildizGoruntu(g.Puan)}</td><td class="soluk">${esc((g.IncelemeMetni || '').slice(0, 100))}</td></tr>`).join('')
          || '<tr><td colspan="4" class="soluk">Henüz izleme kaydı yok.</td></tr>'}
      </tbody></table>`;
  },

  async listeler() {
    const listeler = await api('/api/listeler');
    $app.innerHTML = `
      <div class="satir" style="justify-content:space-between;margin-bottom:1rem">
        <div><h1 style="margin:0">Film listeleri</h1><p class="soluk" style="margin:.2rem 0 0">Topluluğun seçtiği özel film koleksiyonları</p></div>
      </div>
      ${ben ? `
      <details class="kart" style="margin-bottom:1.25rem"><summary style="cursor:pointer;font-weight:700">+ Yeni liste oluştur</summary>
        <form class="form" id="listeForm" style="margin-top:.9rem">
          <label>Liste adı <input name="listeAdi" required maxlength="100"></label>
          <label>Açıklama <textarea name="aciklama" maxlength="500"></textarea></label>
          <label class="yan"><input type="checkbox" name="herkeseAcik" checked> Herkese açık</label>
          <div><button>Oluştur</button></div>
        </form></details>` : ''}
      <div class="izgara-genis">
        ${listeler.map((l) => {
          const afisler = (l.Afisler || '').split('|').filter(Boolean);
          const hucreler = [0, 1, 2, 3].map((idx) => afisler[idx]
            ? `<div class="afis-kolaj-hucre"><img src="${esc(afisler[idx])}" alt="" loading="lazy"></div>`
            : `<div class="afis-kolaj-hucre">·</div>`).join('');
          return `
          <a class="kart" href="#/liste/${l.ListeID}">
            <div class="afis-kolaj">${hucreler}</div>
            <h3>${esc(l.ListeAdi)} ${l.HerkeseAcikMi ? '' : '🔒'}</h3>
            <div class="soluk" style="font-size:.85rem">${esc(l.KullaniciAdi)} · ${l.FilmSayisi} film</div>
            <p style="margin:.45rem 0 0;color:var(--ikincil-yazi);font-size:.9rem">${esc(l.Aciklama || '')}</p>
          </a>`;
        }).join('') || '<p class="soluk">Henüz liste yok.</p>'}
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
    const tumFilmler = sahibim ? await api('/api/filmler?sirala=ad') : [];
    const listedekiler = new Set(l.filmler.map((f) => f.FilmID));
    const eklenebilir = tumFilmler.filter((f) => !listedekiler.has(f.FilmID));

    $app.innerHTML = `
      <h1>${esc(l.ListeAdi)} ${l.HerkeseAcikMi ? '' : '🔒'}</h1>
      <p class="soluk"><a href="#/kullanici/${l.KullaniciID}">${esc(l.KullaniciAdi)}</a> tarafından · ${tarih(l.OlusturmaTarihi)} · ${l.filmler.length} film</p>
      <p style="color:var(--ikincil-yazi)">${esc(l.Aciklama || '')}</p>
      ${sahibim ? `
      <div class="satir" style="margin:1rem 0">
        ${eklenebilir.length ? `<form class="satir" id="listeFilmEkle">
          <select name="filmId" required><option value="">Listeye film ekle…</option>
            ${eklenebilir.map((f) => `<option value="${f.FilmID}">${esc(f.Baslik)} (${f.VizyonYili})</option>`).join('')}</select>
          <button>Ekle</button>
        </form>` : '<span class="soluk">Tüm filmler zaten bu listede.</span>'}
      </div>
      <details class="kart" style="margin-bottom:1.1rem"><summary style="cursor:pointer;font-weight:600">Listeyi düzenle</summary>
        <form class="form" id="listeDuzenle" style="margin-top:.85rem">
          <label>Liste adı <input name="listeAdi" required maxlength="100" value="${esc(l.ListeAdi)}"></label>
          <label>Açıklama <textarea name="aciklama" maxlength="500">${esc(l.Aciklama || '')}</textarea></label>
          <label class="yan"><input type="checkbox" name="herkeseAcik" ${l.HerkeseAcikMi ? 'checked' : ''}> Herkese açık</label>
          <div><button>Güncelle</button></div>
        </form>
      </details>` : ''}
      <table class="liste-tablo"><thead><tr><th>#</th><th></th><th>Film</th><th>Yıl</th><th></th></tr></thead><tbody>
        ${l.filmler.map((f) => `<tr>
          <td>${f.SiraNo ?? ''}</td>
          <td style="width:46px">${f.AfisURL ? `<img class="mini-afis" src="${esc(f.AfisURL)}" alt="">` : ''}</td>
          <td><a href="#/film/${f.FilmID}"><strong>${esc(f.Baslik)}</strong></a></td>
          <td class="soluk">${f.VizyonYili}</td>
          <td style="text-align:right">${sahibim ? `<button class="ikincil kucuk" data-cikar="${f.FilmID}">Çıkar</button>` : ''}</td>
        </tr>`).join('') || '<tr><td colspan="5" class="soluk">Liste boş. Yukarıdan veya film sayfasından film ekleyebilirsiniz.</td></tr>'}
      </tbody></table>
      ${sahibim ? '<p style="margin-top:1.2rem"><button class="tehlike kucuk" id="listeSil">Listeyi sil</button></p>' : ''}`;

    document.getElementById('listeFilmEkle')?.addEventListener('submit', async (e) => {
      e.preventDefault(); const filmId = new FormData(e.target).get('filmId');
      try { await api(`/api/listeler/${id}/filmler`, { method: 'POST', body: { filmId } });
        bildir('Film listeye eklendi.'); yonlendir(); } catch (err) { hataGoster(err); }
    });
    document.getElementById('listeDuzenle')?.addEventListener('submit', async (e) => {
      e.preventDefault(); const fd = new FormData(e.target);
      try { await api(`/api/listeler/${id}`, { method: 'PUT',
        body: { listeAdi: fd.get('listeAdi'), aciklama: fd.get('aciklama'), herkeseAcik: fd.get('herkeseAcik') === 'on' } });
      bildir('Liste güncellendi.'); yonlendir(); } catch (err) { hataGoster(err); }
    });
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
    $app.innerHTML = `
      <div class="satir" style="justify-content:space-between;margin-bottom:1.1rem">
        <div><h1 style="margin:0">Sinema testleri</h1><p class="soluk" style="margin:.2rem 0 0">Bilgini sına, skor tablosunda zirveye çık</p></div>
        <a href="#/test-oner"><button>+ Test öner</button></a>
      </div>
      <div class="izgara-genis">
        ${testler.map((t) => `
          <a class="kart" href="#/test/${t.TestID}">
            <span class="etiket">${turEtiket[t.TestTuru] || esc(t.TestTuru)}</span>
            <h3 style="margin-top:.35rem">${esc(t.Baslik)}</h3>
            <div class="soluk" style="font-size:.86rem">${t.SoruSayisi} soru · Hazırlayan: ${esc(t.Olusturan)}</div>
            ${t.EnYuksekPuan != null ? `<div class="puan" style="margin-top:.55rem">Rekor: ${t.EnYuksekPuan} puan</div>` : ''}
          </a>`).join('') || '<p class="soluk">Yayında test yok.</p>'}
      </div>`;
  },

  async test([id]) {
    const t = await api(`/api/testler/${id}`);
    const admin = ben?.Rol === 'Admin';
    const madalya = (idx) => ['🥇', '🥈', '🥉'][idx] || `${idx + 1}.`;
    $app.innerHTML = `
      <div class="satir" style="justify-content:space-between;margin-bottom:1rem">
        <div>
          <span class="etiket">${turEtiket[t.TestTuru] || esc(t.TestTuru)}</span>
          <span class="etiket durum-${t.Durum}">${t.Durum}</span>
          <h1 style="margin-top:.4rem">${esc(t.Baslik)}</h1>
          <p class="soluk" style="margin:0">Hazırlayan: ${esc(t.Olusturan || '')} · ${t.sorular.length} soru</p>
        </div>
        ${admin && t.Durum !== 'Yayinda' ? `<div class="satir">
          <button data-karar="Yayinda">Yayına al</button>
          ${t.Durum !== 'Reddedildi' ? '<button class="ikincil" data-karar="Reddedildi">Reddet</button>' : ''}
        </div>` : ''}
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
      <h2>Skor tablosu</h2>
      <table class="liste-tablo"><thead><tr><th>Sıra</th><th>Kullanıcı</th><th>En Yüksek Puan</th><th>Tarih</th></tr></thead><tbody>
        ${t.skorlar.map((s, idx) => `<tr><td>${madalya(idx)}</td><td><a href="#/kullanici/${s.KullaniciID}">${esc(s.KullaniciAdi)}</a></td><td class="puan">${s.Puan}</td><td class="soluk">${tarih(s.TamamlanmaTarihi)}</td></tr>`).join('')
          || '<tr><td colspan="4" class="soluk">Henüz skor yok.</td></tr>'}
      </tbody></table>`;

    $app.querySelectorAll('[data-karar]').forEach((b) => { b.onclick = async () => {
      try { await api(`/api/admin/testler/${id}/karar`, { method: 'POST', body: { durum: b.dataset.karar } });
        bildir('Test durumu güncellendi.'); yonlendir(); } catch (e) { hataGoster(e); }
    }; });

    document.getElementById('testForm')?.addEventListener('submit', async (e) => {
      e.preventDefault();
      if (t.Durum !== 'Yayinda') return;
      const cevaplar = Object.fromEntries(new FormData(e.target));
      try {
        const r = await api(`/api/testler/${id}/coz`, { method: 'POST', body: { cevaplar } });
        $app.querySelectorAll('.secenek').forEach((el) => {
          const dogru = r.dogrular[el.dataset.soru];
          if (el.dataset.harf === dogru) el.classList.add('dogru');
          else if (cevaplar[el.dataset.soru] === el.dataset.harf) el.classList.add('yanlis');
        });
        e.target.querySelector('button').disabled = true;
        document.getElementById('sonuc').innerHTML = `<div class="kart" style="margin-top:1rem">
          <div class="sonuc">Puanınız: <span class="puan">${r.puan}</span> <span class="soluk">(${r.dogruSayisi}/${r.toplam} doğru)</span></div>
          <p class="soluk">${r.kaydedildi ? 'Skorunuz kaydedildi.' : 'Skorun kaydedilmesi için giriş yapmalısınız.'}</p>
          <button class="ikincil" onclick="yonlendir()">Tekrar çöz</button></div>`;
      } catch (err) { hataGoster(err); }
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
          <p class="soluk" style="margin:0">${[p.kullanici.Eposta, p.kullanici.TelefonNo, p.kullanici.Rol].filter(Boolean).map(esc).join(' · ')}</p>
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
      </div>

      <div data-sekme-panel="gunluk">
        <table class="liste-tablo"><thead><tr><th>Tarih</th><th></th><th>Film</th><th>Puan</th><th>İnceleme</th><th></th></tr></thead><tbody>
          ${p.gunluk.map((g) => `<tr>
            <td class="soluk">${tarih(g.IzlenmeTarihi)}</td>
            <td style="width:46px">${g.AfisURL ? `<img class="mini-afis" src="${esc(g.AfisURL)}" alt="">` : ''}</td>
            <td><a href="#/film/${g.FilmID}"><strong>${esc(g.Baslik)}</strong></a></td>
            <td>${yildizGoruntu(g.Puan)}</td>
            <td class="soluk">${esc((g.IncelemeMetni || '').slice(0, 80))}</td>
            <td style="text-align:right"><button class="ikincil kucuk" data-gunluk-sil="${g.GunlukID}">Sil</button></td>
          </tr>`).join('') || '<tr><td colspan="6" class="soluk">Henüz izleme kaydınız yok.</td></tr>'}
        </tbody></table>
      </div>

      <div data-sekme-panel="izlenecek" hidden>
        <div class="izgara">
          ${p.izlenecekler.map((f) => `
            <div class="film-kart">
              <a href="#/film/${f.FilmID}">${afis(f)}</a>
              <h3><a href="#/film/${f.FilmID}" style="color:var(--yazi)">${esc(f.Baslik)}</a></h3>
              <div class="film-meta">
                <span>${f.VizyonYili}</span>
                <button class="ikincil kucuk" data-izlenecek-sil="${f.FilmID}">Çıkar</button>
              </div>
            </div>`).join('') || '<p class="soluk">İzlenecekler listeniz boş.</p>'}
        </div>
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
        <table class="liste-tablo"><thead><tr><th>Test</th><th>Puan</th><th>Tarih</th></tr></thead><tbody>
          ${p.skorlar.map((s) => `<tr><td><a href="#/test/${s.TestID}">${esc(s.Baslik)}</a></td><td class="puan">${s.Puan}</td><td class="soluk">${tarih(s.TamamlanmaTarihi)}</td></tr>`).join('')
            || '<tr><td colspan="3" class="soluk">Henüz test çözmediniz.</td></tr>'}
        </tbody></table>
      </div>`;

    sekmeBagla($app, 'gunluk');

    $app.querySelectorAll('[data-gunluk-sil]').forEach((b) => { b.onclick = async () => {
      if (!confirm('Bu günlük kaydı silinsin mi?')) return;
      try { await api(`/api/gunluk/${b.dataset.gunlukSil}`, { method: 'DELETE' }); bildir('Kayıt silindi.'); yonlendir(); } catch (e) { hataGoster(e); }
    }; });
    $app.querySelectorAll('[data-izlenecek-sil]').forEach((b) => { b.onclick = async () => {
      try { await api(`/api/filmler/${b.dataset.izlenecekSil}/izlenecek`, { method: 'POST' }); bildir('İzleneceklerden çıkarıldı.'); yonlendir(); } catch (e) { hataGoster(e); }
    }; });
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
        <label>Kullanıcı adı <input name="kullaniciAdi" required autocomplete="username"></label>
        <label>Şifre <input name="sifre" type="password" required autocomplete="current-password"></label>
        <div><button>Giriş</button></div>
        <p class="soluk" style="margin:0">Hesabınız yok mu? <a href="#/kayit">Kayıt olun</a>.</p>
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
      <form class="form kart" id="kayitForm" style="padding:1.4rem">
        <label>Kullanıcı adı <input name="kullaniciAdi" required maxlength="50"></label>
        <label>E-posta <input name="eposta" type="email" maxlength="100"></label>
        <label>Telefon <input name="telefon" maxlength="15" placeholder="05xx…"></label>
        <label>Şifre <input name="sifre" type="password" required minlength="4" autocomplete="new-password"></label>
        <p class="soluk" style="margin:0">E-posta veya telefondan en az birini girin.</p>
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
