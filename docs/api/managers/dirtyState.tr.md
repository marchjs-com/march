`dirtyState()`, kaydedilmemiş değişiklik yöneticisini döndürür. Kullanıcının henüz kaydetmediği düzenlemeleri tutan
uygulama parçalarının (profil formu, taslak not, açık belge) listesini tutar ve onları korur: kullanıcı sekmeyi
kapatırsa ya da yenilerse tarayıcı kendi "Siteden ayrılsın mı?" uyarısını gösterir; uygulama içinde başka sayfaya
giderse March hepsi için tek bir soru sorar. Ayrıca kirli olan her şeyi tek çağrıyla kaydetmeni sağlar.

## Ne zaman kullanılır

- Girdi kaybının can yakacağı formlar, editörler ve taslaklar: bileşenden **dirtyState().track(...)**.
- Yalnızca kendi tanımınla "kaydedilmemiş" olan işler (süren bir yükleme): `mark` ve `clean` ile elle.
- Form içi değişiklik tespiti ("Kaydet yalnızca bir şey değiştiyse açık olsun"): değerleri formun kendisinde karşılaştır;
  dirtyState, uygulamadan ayrılma sorusu ve formlar arası durumlar içindir.
- Geri alma geçmişi: `() => !undoStack().atSaved()` izlenirse belge tam olarak kaydedilmiş durumdan farklıyken kirli sayılır.

## Nasıl çalışır

Yönetici `{ id, label, dirty, save? }` kayıtlarının listesini tutar. Bir kayıt yalnızca `dirty()` true döndürdüğü sürece
sayılır; `list`, bu kayıtlardan türetilmiş bir değerdir, dolayısıyla `any()`, `is(id)` ve `list()` reaktiftir ve bir
rozeti ya da "Hepsini kaydet" düğmesini sürebilir.

- `track(id, dirty, label?, save?)` reaktif bir kaynak kaydeder: `dirty` bir türetilmiş değerle sarılır, içindeki
  sinyaller değişince yeniden hesaplanır. `off` döndürür; ayrıca geçerli sahip (bileşen) temizlenince kaldırılır. Aynı
  `id` yeniden kaydedilirse eski kaydın yerine geçer. `label` varsayılan olarak id'dir.
- `mark(id, label?, save?)`, sen `clean(id)` çağırana kadar kirli olan bir kayıt oluşturur. `clean` yalnızca `mark` ile
  yapılan kayıtları kaldırır; izlenen kayıt, kaynağı öyle dediğinde kendiliğinden temizlenir.
- `confirmLeave()` hiçbir şey kirli değilse hemen `true` ile çözülür. Aksi hâlde sorar: yapılandırmadaki `confirm(items)`
  ya da varsayılan olarak etiketleri listeleyen, "Leave" ve "Stay" düğmeli bir "Leave without saving?" tehlike diyaloğu.
- `guardRoutes` (varsayılan) açıkken router her geçişten önce `confirmLeave()` çağırır; kullanıcıya tek soru sorulur.
  `warnOnUnload` (varsayılan) açıkken sekmeyi kapatmak ya da yenilemek tarayıcının kendi uyarısını tetikler; tarayıcılar
  burada özel metne izin vermez.
- `saveAll()` kaydı olan her kirli girdinin `save()`'ini sırayla çalıştırır ve kaç tane çalıştığıyla çözülür. Elle
  işaretlenen kayıt, kaydedildikten sonra temizlenir. Bir `save` hata fırlatırsa `saveAll` reddedilir ve sonraki
  kayıtlar çalışmaz.
- Değişiklikler `dirty:change` olayı (`{ dirty, ids }`) olarak, ayrıca `dirty:leave`, `dirty:stay`,
  `dirty:unload-warning` ve `dirty:save-all` olarak bildirilir.

## Metotlar

- `track(id, dirty, label?, save?)` → `off`. `mark(id, label?, save?)`. `clean(id)`.
- `any()` — bir şey kirli mi. `is(id)` — o kayıt kirli mi. `list()` — kirli kayıtlar (reaktif).
- `confirmLeave()` → `Promise<boolean>`. `saveAll()` → `Promise<number>`.

## Örnek

```tsx
import { dirtyState } from "march/managers";

function ProfileForm(props: { user: { name: string }; save: (name: string) => Promise<void> }) {
  let $name = props.user.name;
  const dirty = dirtyState();

  // dirty while the field differs from the saved name; removed when the form unmounts
  dirty.track("profile", () => $name !== props.user.name, "Profile form", () => props.save($name));

  return <form on:submit={(e) => { e.preventDefault(); props.save($name); }}>
    <input bind:value={$name} />
    <button type="submit" disabled={!dirty.is("profile")}>Save</button>
  </form>;
}

// a toolbar elsewhere: <button on:click={() => dirtyState().saveAll()}>Save all</button>
```

## Sık yapılan hatalar

- `track`'e fonksiyon yerine boolean vermek: kayıt sinyalleri izlesin diye `() => …` ver.
- İzlenen bir kayıt için `clean(id)` çağırmak: hiçbir şey yapmaz. Kaynağı düzelt (veriyi kaydet).
- İzlemeden sonra `configureDirty` çağırmak: örnek yeniden kurulur ve kayıtlar kaybolur.
- Sekme kapatma uyarısında özel metin beklemek: tarayıcılar yalnızca kendi mesajlarını gösterir.
