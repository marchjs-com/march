`errors`, March'ta çalışma zamanında ters giden her şeyin tek toplandığı yerdir. Yakalanmayan istisnalar, yakalanmayan söz
(promise) reddedilmeleri, bileşen sınırlarının (`<Try>`, `<Outlet>`) yakaladığı hatalar ve `march/net`'in başarısız
istekleri hep buraya akar. Her birini bir `AppError`'a çevirir, tekrarları birleştirir, **nasıl gösterileceğine** (toast,
satır içi mesaj, tam sayfa ya da hiç) senin yazdığın kurallarla karar verir ve istersen günlük (log) servisine gönderir.
Bu olmasa her ekran kendi hata yönetimini icat ederdi.

## Ne zaman kullanılır

- Başlangıçta bir kez: `errors.install()` ve birkaç `errors.rule(...)` satırı, tüm uygulamanın hatalara nasıl tepki
  vereceğini söyler.
- Kendi ele aldığın bir sorunu bildirmek için: `errors.capture(e)`.
- Durumu okumak ya da göstermek için: `errors.list`, `errors.page` ve `errors.inline(target)` sinyalleri.
- Tek bir isteğin hatası için `try / catch` ya da söz kullan; `errors`, uygulama genelinde görünmesi ya da kaydedilmesi
  gerekenler içindir.

## Nasıl çalışır

`capture(e, init?)` işin kalbidir. `e`'yi bir `AppError`'a çevirir (bkz. `AppError.from`), daha önce gördüğü hatayı yok
sayar ve **tekrarları birleştirir**: tekrar penceresi içinde (3 sn, `dedupe` seçeneği) aynı tür, kod, durum, ileti ve kaynak
yalnızca ilk kaydın `count` değerini artırır, bir daha bir şey göstermez. Yeni bir hata için **ilk eşleşen kuralı** seçer
(önce seninkiler eklenme sırasıyla, sonra yerleşikler), bir `Captured` kaydını `errors.list`'in başına koyar (en yeni
önce, en çok 50), gösterir, olayları yayar ve raporlayıcıyı çağırır.

Yerleşik kurallar, sırada en sondadır: iptaller ve `info` hatalar sessizdir; uyarı düzeyindeki WebSocket hataları
sessizdir; bir sınırın zaten ele aldığı hata sessizdir; `context.target`'ı olan bir `validation` hatası satır içi
gösterilir; `fatal` sayfaya gider; geri kalan her şey toast olur.

Bir hatayı göstermenin yolları:

- `"toast"`: arayüzün toast bileşeniyle bir ileti (gerektiğinde yüklenir); uyarı, bilgi ya da tehlike görünümü önem
  derecesine göre seçilir.
- `"inline"`: `errors.inline(error.context.target)` yuvasına yazılır; `<ErrorInline target="…" />` onu gösterir.
  `target` yoksa toast'a düşer.
- `"page"`: `errors.page` sinyaline yazılır; `<ErrorPage>` onu çizer.
- `"silent"`: toplanır ve raporlanır ama gösterilmez.
- Başka her şey için `(error) => void` fonksiyonu.

`errors.message(e)` kullanıcıya gösterilecek metni verir: hata türüne göre çevrilmiş, dostça cümleler ("You are
offline.", "Please sign in again."). Sunucunun kendi iletisi yalnızca `validation`, `conflict` ve düz `http` hatalarında
kullanılır (çıplak "HTTP 500" asla). Gövdesinde alan hatası olmayan düz bir HTTP 400 sade `http` hatasıdır; 400 yalnız
gövdesi alanları adlandırınca (`errors` / `fields`) `validation` olur, 422 her zaman `validation`'dır.

## Üyeler

- `install({ window, boundaries, dev, dedupe })` — toplamaya başlar. `window` (varsayılan açık): `error` ve
  `unhandledrejection` dinleyicileri (bir kez eklenir; iptal edilmiş isteğin reddi yutulur). `boundaries` (varsayılan
  açık): `<Try>` / `<Outlet>`'in yakaladığı hatalar. Ayrıca `march/net` ve soketleri `setErrorSink` ile bağlar. `dev: true`
  geliştirici katmanını gösterir. `dedupe` pencere süresi, ms. Tekrar çağırmak güvenlidir.
- `rule(match, show)` — `match`, hatanın `type`, `code`, `status`, `severity`, `source` alanlarıyla `===` karşılaştırılan
  bir nesne ya da `(error) => boolean` fonksiyonudur. Kuralı kaldıran bir fonksiyon döndürür.
- `display(name, fn)` — `"toast"`, `"inline"` ya da `"page"`nin çalışmasını değiştirir (örneğin kendi toast'ın).
- `capture(e, init?)` — fırlatılmış her değeri kendin bildir; `AppError` döndürür.
- `report(fn)` — tekrarları birleştirilmiş her hata için bir kez, JSON ile uyumlu bir kopya (yanıt gövdesi ve DOM yok)
  ve kayıtla çağrılır; iptaller atlanır; `fn` içindeki hata yok sayılır. `report(null)` kaldırır. Varsayılan olarak hiçbir
  yere raporlanmaz.
- `on(name, fn)` — `error:captured`, `error:shown`, `error:reported`, `error:cleared` (hata `clear()` ile temizlendi)
  olayları; aboneliği bırakan bir fonksiyon döndürür.
- `list`, `page`, `inline(target)` — yukarıda anlatılan sinyaller.
- `clear(what?)` — `"page"`, `{ target }` ya da hepsi için hiçbir şey (sayfa, satır içi yuvalar, liste, tekrar hafızası).
  Kaldırdığı her hata için `error:cleared` yayar.
- `dev(on)` — geliştirici katmanını gösterir ya da gizler.
- `message(e)` — kullanıcıya dönük metin.

## Örnek

```tsx
import { errors, ErrorPage, ErrorInline } from "march/errors";
import { net } from "march/net";
import { Outlet } from "march/router";

// start-up
errors.install({ dev: import.meta.env?.DEV });
errors.rule({ type: "auth" }, "page");                                  // session ended: full page
errors.rule({ status: 429 }, (e) => console.info("slow down", e.message)); // custom handling
errors.report((e) => navigator.sendBeacon("/log", JSON.stringify(e)));  // send to your logger

// a form: validation errors land next to the form
async function save(data: object) {
  try { await net.post("/api/profile", data, { report: false }); }   // we report it ourselves
  catch (e) { errors.capture(e, { context: { target: "profile" } }); }
}

function App() {
  return <ErrorPage><Outlet /></ErrorPage>;
}
function ProfileForm() {
  return <form on:submit={(ev) => { ev.preventDefault(); void save({}); }}>
    <ErrorInline target="profile" />
    <button type="submit">Save</button>
  </form>;
}
```

## Sık yapılan hatalar

- `install()`'ı ilk isteklerden sonra çağırmak: ondan önceki hatalar toplanmaz; en başta çağır.
- Her hatanın gösterileceğini beklemek: 3 saniye içindeki tekrarlar sayılır, yeniden gösterilmez; iptaller sessizdir.
- Kuralı, kendisinden önceki bir hata için işe yarar sanmak: kurallar hata yakalandığı anda uygulanır, geriye dönük değil.
- İç içe bir nesneyle eşleştirmek: `match` yalnızca sayılan beş alanı karşılaştırır; başka her şey için fonksiyon kullan.
- `net` zaten bildirmiş bir hatayı hedefle yeniden yakalamak: hata iki kez sayılmaz ya da bildirilmez ve şimdi verdiğin
  hedef onu satır içi gösterir; ama ilk bildirim hedefsizdi ve zaten toast oldu. Yalnız satır içi ileti için isteğe
  `report: false` ver ve hatayı kendin hedefle yakala.
- `error.context.target`'ı kuralsız beklemek: varsayılan olarak yalnızca hedefli doğrulama hataları satır içi gider;
  diğer türler için kural ekle.
