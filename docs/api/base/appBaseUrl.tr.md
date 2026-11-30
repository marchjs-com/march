`appBaseUrl()`, uygulamanın kök klasörünü bir `URL` nesnesi olarak döndürür: `index.html`, `assets/`, `themes/` ve
genel dosyalarını barındıran klasör. Adres her zaman `/` ile biter. Yönlendirici, parça ön yükleyici, tema stil
dosyaları ve genel dosya yardımcılarının hepsinin kullandığı tek yanıttır; bu sayede uygulama alan adı kökünde, alt
klasörde (`example.com/app/`), `file://` üzerinden ve iframe içinde aynı şekilde çalışır. Tarayıcı dışında `null` döner.

## Ne zaman kullanılır

- Kökü gerçek bir `URL` olarak istediğinde: birkaç dosyayı çözmek, origin karşılaştırmak, `.origin` / `.pathname` okumak.
- Yalnızca yol: `appBase()`.
- Tek bir dosyanın tam adresi: `appUrl("path")`; bu fonksiyonu senin yerine kullanır.
- Kökü taşımak ya da değiştirmek: `setAppBase()`.

## Nasıl çalışır

İlk çağrı kökü bulur ve saklar; sonraki çağrılar aynı `URL` nesnesini döndürür (değiştirmeden önce kopyala). Bulma sırası:
`setAppBase()` değeri, `<base href>`, `march build`'in yazdığı `<meta name="march-base">`, giriş betiği `assets/`
içindeyse onun üstündeki klasör, son olarak alan adı kökü (http) ya da sayfanın klasörü (`file://`). Göreli bir `<meta>`
ya da betik adresi, belgenin **yüklendiği adrese** göre okunur; bu yüzden yönlendiricinin sonradan yaptığı `pushState`
kökü kaydırmaz.

Sonuç yalnızca belge yanıt verebildiğinde (`document.querySelector` varken) önbelleğe alınır; ondan önce her çağrı
yeniden tespit eder. `_resetAppBase()` önbelleği temizler. Adres kurulamazsa `null` döner.

## Dönüş değeri

`URL | null`: `location` yoksa (sunucu, `location`'sız worker) ya da tespit başarısız olursa `null`.

## Örnek

```ts
import { appBaseUrl } from "march/base";

const root = appBaseUrl();             // URL { href: "https://example.com/app/" }
if (root) {
  const logo = new URL("media/logo.svg", root); // https://example.com/app/media/logo.svg
  console.log(root.origin, root.pathname, logo.href);
}
```

## Sık yapılan hatalar

- Sunucuda da çalışabilecek kodda `null` durumunu işlememek.
- Dönen `URL`'yi değiştirmek: paylaşılır; `new URL(x, root)` ile yenisini kur.
- Yolları `location.href`'e göre çözmek: bu, geçerli rotaya bağlıdır; köke göre çöz.
