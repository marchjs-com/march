`ErrorInline`, bir hatayı olduğu yerde gösterir: bir formda, kartta ya da listede; uçup giden bir toast ya da her şeyin
yerine geçen bir sayfa yerine. Ona bir `target` adı verirsin; toplayıcının o hedef için "inline" göstereceği her hata
içinde belirir; bir kapat düğmesiyle ve sunucu döndürdüyse alan hatalarının listesiyle birlikte.

## Ne zaman kullanılır

- Bir formun sunucu tarafı doğrulaması: "Please check the highlighted fields." iletisini ve alan başına mesajları gönder
  düğmesinin üstünde göstermek.
- Kendi başına başarısız olabilen bir kart ya da liste (yüklenemeyen bir parça); sayfanın geri kalanını bozmadan.
- Tüm uygulamayı ilgilendiren sorunlar (oturum bitti): sayfa gösterimi (`ErrorPage`). Kısa bildirimler: toast.

## Nasıl çalışır

Toplayıcı her hedef için bir yuva tutar: `errors.inline(target)`, `AppError | null` türünde bir sinyaldir. `ErrorInline`
o yuvayı okur ve boşken hiçbir şey çizmez. Bir hata yuvaya, onu eşleyen kural `"inline"` diyorsa **ve** hatanın
`error.context.target` değeri varsa gelir:

- Hedefi olan `validation` hataları (HTTP 422, ya da gövdesi alanları adlandıran HTTP 400; alan içermeyen düz 400 sade bir `http` hatasıdır ve toast olur) için yerleşik bir kural bunu yapar.
- Diğer hataları `errors.rule({ … }, "inline")` ile yönlendirebilirsin.
- Bağlamında `target` olmayan bir "inline" hata toast'a düşer.
- Daha önce yakalanmış (örneğin `march/net`'in toast olarak bildirdiği) bir hata `target` ile yeniden yakalanırsa o hedefin
  yuvasında da gösterilir.

Hata varsa `role="alert"` taşıyan bir `div.m-error.m-error-inline` çizer: kullanıcıya dönük metin (`errors.message(error)`;
doğrulamada sunucunun kendi iletisi varsa o), yuvayı temizleyen, "Close" etiketli **×** hayalet düğmesi ve
`error.context.fields` bir nesneyse `ad: ileti` satırları listesi (`march/net`'in `normalizeErrors()` ara katmanı,
`{ errors: { email: "Taken" } }` gibi yaygın sunucu yanıt biçimlerinden `fields`'ı doldurur). Yeni hata yuvadakinin yerini
alır; `errors.clear({ target })` boşaltır.

## Prop'lar

- `target` — metin. Gösterilecek yuva. Canlı okunur: değer değişince bileşen yeni hedefin yuvasını gösterir.

## Örnek

```tsx
import { errors, ErrorInline } from "march/errors";
import { net, normalizeErrors } from "march/net";

net.use(normalizeErrors());           // puts server field errors into error.context.fields
errors.install();

function ProfileForm() {
  let $name = "";
  async function save(ev: SubmitEvent) {
    ev.preventDefault();
    errors.clear({ target: "profile" });
    try { await net.post("/api/profile", { name: $name }, { report: false }); }
    catch (e) { errors.capture(e, { context: { target: "profile" } }); }   // validation errors go inline
  }
  return <form on:submit={save}>
    <ErrorInline target="profile" />
    <input value={$name} on:input={(e) => { $name = (e.target as HTMLInputElement).value; }} />
    <button type="submit">Save</button>
  </form>;
}
```

## Erişilebilirlik

Kapsayıcıda `role="alert"` vardır; ekran okuyucular yeni hata belirince duyurur. Kapat düğmesi erişilebilir adı olan gerçek
bir düğmedir ("Close", çevrilir).

## Sık yapılan hatalar

- `context.target` olmadan yakalamak: hata toast olur ve satır içi yuva boş kalır.
- Aynı `target` ile iki `ErrorInline` kullanmak: ikisi de aynı hatayı gösterir; her alan için ayrı ad kullan.
- Doğrulama dışı hataların (500, çevrimdışı) varsayılan olarak satır içi çıkmasını beklemek:
  `errors.rule({ type: "server" }, "inline")` ekle ve onlara bir hedef ver.
